import type { Metadata } from "next";
import { Plus_Jakarta_Sans } from "next/font/google";
import { STUDIO_NAME, siteUrl } from "@/lib/constants";
import { scriptLuiAnh } from "@/lib/luiAnh";
import "./globals.css";

/*
  MỘT PHÔNG CHO CẢ WEB: Plus Jakarta Sans — anh yêu cầu 18/12/2026 "kiểu chữ
  hiện đại nhất có thể … ưu tiên giao diện điện thoại".

  Trước đó là cặp Cormorant Garamond (tiêu đề, nét mảnh 300) + Be Vietnam Pro
  (chữ thường). Đo cùng cỡ chữ 100px: chữ thường của Cormorant cao 39px, của
  Plus Jakarta Sans 54px — tiêu đề cỡ 24px (dùng ở 51 chỗ) trên điện thoại vì
  thế trông nhỏ và nhạt hơn cỡ thật. So với Be Vietnam Pro thì chữ thường cao
  ngang nhau (54 / 53) nhưng hẹp hơn 7% (câu mẫu 1919 / 2056px), nên dòng chữ
  trên màn 375px chứa được nhiều chữ hơn mà không nhỏ đi.

  Đã loại khi so: Manrope (gần giống, kém nét hơn ở dấu), Lexend (rộng như Be
  Vietnam Pro), Bricolage Grotesque (lỗi nạp trong Turbopack). Cả web chỉ còn
  một tệp phông biến thiên thay cho tám tệp tĩnh — nhẹ hơn trên 4G.

  Hai biến `--font-display` / `--font-body` vẫn giữ để 129 chỗ `font-display`
  không phải sửa: tiêu đề khác chữ thường ở ĐỘ ĐẬM và KHOẢNG CHỮ (xem
  `.font-display` trong globals.css), không còn khác phông. Có đủ dấu tiếng
  Việt và số đều cột (`tabular-nums` đo được: "1111" = "0000" = 240px).
*/
const jakarta = Plus_Jakarta_Sans({
  variable: "--font-body",
  subsets: ["latin", "vietnamese"],
  style: ["normal", "italic"],
});

export const metadata: Metadata = {
  metadataBase: siteUrl(),
  title: STUDIO_NAME,
  description: "Album ảnh trực tuyến",
};

// Ảnh tự đi qua Vercel khi Cloudflare hết lượt miễn phí trong ngày (28/12/2026).
// Phải nằm trong <head> để chạy TRƯỚC khi trình duyệt dựng ảnh — xem luiAnh.ts.
const LUI_ANH = scriptLuiAnh(process.env.NEXT_PUBLIC_ANH_WORKER_URL);

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="vi"
      className={`${jakarta.variable} h-full antialiased`}
    >
      <head>
        {LUI_ANH && <script dangerouslySetInnerHTML={{ __html: LUI_ANH }} />}
      </head>
      <body className="flex min-h-full flex-col">{children}</body>
    </html>
  );
}
