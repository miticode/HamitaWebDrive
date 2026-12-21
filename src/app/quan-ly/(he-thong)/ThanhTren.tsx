"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { NutDoiTong } from "@/app/admin/NutDoiTong";
import type { MucMenu } from "./ThanhBen";

/**
 * THANH TRÊN CỦA KHU QUẢN LÝ — anh yêu cầu 01/12/2026 ("thiết kế lại giao
 * diện cho hiện đại và thân thiện với người dùng", kèm ảnh một CRM mẫu).
 *
 * Giải hai thứ đã ghi trong KE-HOACH-GIAO-DIEN.md mà chưa làm:
 *
 *   · C3 — "Không có breadcrumb; đang ở trang con chỉ có một link ← Hợp đồng".
 *   · Nút đổi tông sáng/tối CHỈ CÓ Ở /admin. Đo 01/12: `/quan-ly/layout.tsx`
 *     đọc cookie `admin-tong` để dựng tông, nhưng trong cả 29 trang của khu
 *     quản lý không có một nút nào đổi được nó. Nghĩa là người chỉ vào CRM —
 *     phần lớn nhân viên, vì /admin giới hạn ở quản lý + Media — bị khoá cứng
 *     ở tông sáng mà không biết vì sao.
 *
 * KHÔNG LÀM Ô TÌM KIẾM VÀ CHUÔNG THÔNG BÁO dù ảnh mẫu có cả hai: web chưa có
 * đường tìm kiếm toàn cục nào, và thông báo của studio đang nằm trong trang
 * Tổng quan. Bày một ô tìm kiếm gõ vào không ra gì, hay một chuông không bao
 * giờ kêu, là hứa hão — tệ hơn là không có.
 *
 * Nằm TRONG cột nội dung chứ không chạy ngang hết màn hình: thanh bên đã cao
 * hết màn hình và tự dính, hai thanh dính lồng nhau thì mép trái trông như bị
 * cắt rời. Cách này cũng đúng với ảnh mẫu anh gửi.
 */
export function ThanhTren({
  menu,
  toi,
  ten,
  vaiTro,
}: {
  menu: MucMenu[];
  /** Tông hiện tại, đọc từ cookie ở máy chủ nên không nháy sáng rồi mới tối. */
  toi: boolean;
  ten: string;
  vaiTro: string;
}) {
  const duongDan = usePathname();

  /*
    Tên khu đang mở: lấy mục menu khớp DÀI NHẤT, không phải mục khớp đầu tiên.
    "/quan-ly" là tiền tố của mọi đường dẫn khác, nên khớp đầu tiên luôn ra
    "Tổng quan" dù đang đứng ở đâu.
  */
  const khu = menu
    .filter((m) => (m.href === "/quan-ly" ? duongDan === m.href : duongDan.startsWith(m.href)))
    .sort((a, b) => b.href.length - a.href.length)[0];

  /*
    Trang con thì nói rõ là trang con, nhưng KHÔNG đoán tên nó.
    `/quan-ly/hop-dong/abc123` → "Hợp đồng › Chi tiết", chứ không phải lôi mã
    hợp đồng trong đường dẫn ra làm nhãn — mã đó là cuid, không ai đọc được.
    Tên thật của trang con đã nằm ở tiêu đề ngay bên dưới (KhungTrang).
  */
  const laTrangCon = !!khu && khu.href !== "/quan-ly" && duongDan !== khu.href;
  /*
    Đuôi "/moi" và "/sua" thì GỌI ĐÚNG TÊN — anh duyệt 21/12/2026. Trang lập
    hợp đồng trước đó ghi "Hợp đồng › Chi tiết" như thể đang xem một hợp đồng
    có sẵn. Hai đuôi này là chữ cố định do mình đặt, không phải mã cuid, nên
    gọi tên được mà không phải đoán gì.
  */
  const tenTrangCon = /\/moi$/.test(duongDan) ? "Tạo mới" : /\/sua$/.test(duongDan) ? "Sửa" : "Chi tiết";

  const chuCai = ten.trim().slice(0, 1).toUpperCase() || "?";

  return (
    <header className="sticky top-0 z-20 flex items-center gap-3 border-b border-line bg-bg/85 px-5 py-2.5 backdrop-blur sm:px-8">
      <nav aria-label="Đường dẫn" className="flex min-w-0 items-center gap-2 text-sm">
        {/*
          Mắt xích đầu LUÔN bấm được về Tổng quan. Trên điện thoại giấu đi:
          ở đó thanh bên là hàng ngang ngay bên trên, mục Tổng quan đứng đầu
          hàng đó — hai lối về cùng một chỗ cách nhau 40px là thừa.
        */}
        <Link
          href="/quan-ly"
          className="hidden shrink-0 text-fg-faint transition hover:text-accent sm:inline"
        >
          Quản lý
        </Link>
        {khu && khu.href !== "/quan-ly" && (
          <>
            <span className="hidden text-fg-faint sm:inline" aria-hidden>
              ›
            </span>
            {laTrangCon ? (
              <Link href={khu.href} className="truncate text-fg-muted transition hover:text-accent">
                {khu.ten}
              </Link>
            ) : (
              <span className="truncate font-medium">{khu.ten}</span>
            )}
          </>
        )}
        {laTrangCon && (
          <>
            <span className="text-fg-faint" aria-hidden>
              ›
            </span>
            <span className="shrink-0 font-medium">{tenTrangCon}</span>
          </>
        )}
        {khu?.href === "/quan-ly" && <span className="font-medium">Tổng quan</span>}
      </nav>

      <div className="ml-auto flex shrink-0 items-center gap-4">
        <NutDoiTong toiBanDau={toi} />
        {/*
          Chấm tên: chỉ để nhận ra "mình đang đăng nhập bằng ai" ở tầm mắt,
          không phải menu — bấm vào là sang trang tài khoản. Tên đầy đủ và vai
          trò vẫn nằm ở chân thanh bên, đây chỉ nhắc lại cho gọn.

          Giấu dưới 640px: ở đó thanh bên nằm ngang phía trên và đã mang đủ
          tên lẫn vai trò, nhắc thêm một chấm nữa chỉ chiếm chỗ.
        */}
        <Link
          href="/quan-ly/toi"
          title={`${ten} · ${vaiTro}`}
          className="hidden size-8 shrink-0 items-center justify-center rounded-full bg-accent-soft text-xs font-medium text-accent transition hover:bg-accent hover:text-bg-raised sm:flex"
        >
          {chuCai}
        </Link>
      </div>
    </header>
  );
}
