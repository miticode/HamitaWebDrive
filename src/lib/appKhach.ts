import type { Metadata } from "next";
import { tenKhongMa } from "@/lib/maAlbum";

/*
  TÊN APP KHI KHÁCH ĐẶT ALBUM LÊN MÀN HÌNH CHÍNH — anh yêu cầu 29/12/2026:
  "khi khách thêm vào màn hình chính thì tên của app đang bị lỗi, khách phải
  tự gõ lại đúng tên của mình… tên sẽ tự động lấy tên album để tạo".

  Đo 29/12/2026 trên 284 album thật, trước khi sửa:
    · 267 album mang mã nội bộ ở đầu tên ("HC - ", "HIS - HER - ", "TET - ").
    · 270 album bị cắt short_name còn 12 ký tự: "HC - Văn Thương & Thuý Vy"
      thành "HC - Văn", "HIS - Trường Hậu & Bảo Yến" thành "HIS", "TET -
      Nguyễn Trang" thành "TET". Android lấy short_name làm tên dưới biểu tượng
      nên khách thấy một cái mã vô nghĩa và phải tự gõ lại.
    · iPhone lấy `apple-mobile-web-app-title` = tên đủ CÒN NGUYÊN MÃ.
    · Trang THƯ MỤC CON (`/g/[slug]/[albumId]`, nơi khách xem ảnh lâu nhất)
      không khai gì cả — không manifest, không tên — nên máy điền "Hamita
      Studio" (tiêu đề chung của web) và biểu tượng là ảnh chụp màn hình.

  Cách sửa: MỘT nguồn tên cho mọi chỗ — tên album bỏ hết mã (mã là ký hiệu
  nội bộ, khách không hiểu), KHÔNG cắt theo số ký tự nữa. Tên dài thì màn hình
  điện thoại tự thêm "…" ở cuối, vẫn đọc được tên khách; cắt sẵn ở 12 ký tự
  mới là thứ đẻ ra "HC - Văn".
*/
export function tenApp(gallery: { clientName: string | null; title: string }): string {
  const goc = (gallery.clientName ?? gallery.title).trim();
  return tenKhongMa(goc).replace(/\s+/g, " ").trim() || goc;
}

/**
 * Các thẻ để khách đặt album lên màn hình chính, dùng chung cho trang bìa album
 * và trang thư mục con — hai trang phải ra CÙNG một app, cùng tên, cùng logo.
 *
 * `coManifest = false` cho trang mở bằng LINK CHIA SẺ (nguyên tắc 63): manifest
 * mở về `/g/[slug]` — cả album — trong khi link chia sẻ cố ý giấu các thư mục
 * khác. Không khai manifest thì máy lưu đúng địa chỉ đang xem.
 */
export function theApp(slug: string, ten: string, coManifest = true): Metadata {
  return {
    ...(coManifest ? { manifest: `/g/${slug}/manifest.webmanifest` } : {}),

    /*
      iPhone không đọc "icons" trong bản khai báo, phải khai riêng bằng thẻ
      apple-touch-icon; thiếu nó thì lối tắt trên iPhone hiện ra một ô xám chụp
      màn hình trang, rất xấu. Cũng là logo studio như trong bản khai báo.
    */
    icons: { apple: [{ url: "/icon-app-192.png", sizes: "192x192" }] },

    appleWebApp: {
      capable: true,
      // Ô "Tên" iPhone điền sẵn khi khách bấm "Thêm vào MH chính".
      title: ten,
      // Thanh trạng thái hoà vào nền kem của trang thay vì một dải đen.
      statusBarStyle: "default",
    },

    /*
      Next chỉ sinh thẻ chuẩn mới `mobile-web-app-capable`. iPhone từ iOS 16.4
      (2023) đọc được bản khai báo nên không sao, nhưng máy cũ hơn vẫn chỉ hiểu
      thẻ `apple-mobile-web-app-capable` — thiếu nó thì lối tắt mở ra trong
      Safari kèm thanh địa chỉ, không thành app. Khai thêm tay cho chắc; hai thẻ
      cùng tồn tại không xung đột.
    */
    other: { "apple-mobile-web-app-capable": "yes" },
  };
}
