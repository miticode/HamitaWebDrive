import type { ReactNode } from "react";

/*
  TÊN ĐẦU VIỆC — tô màu khi việc đã có người. Anh yêu cầu 25/12/2026, ngay sau
  khi ô tên người được tô ("tô màu cả tên việc nữa cho dễ nhìn").

  Cùng sắc "nhân sự" (xanh ngọc) với ô người trong `NutViec`, để tên việc và
  người làm đọc thành một cặp; việc chưa có người giữ màu chữ thường, nên một
  buổi năm sáu việc liếc là thấy dòng nào còn trống. Không dùng xanh lá: đó là
  màu "Đã làm" của ô trạng thái.

  Một thành phần cho mọi trang có tên việc (lịch chụp, đầu việc, hậu kỳ, hợp
  đồng) — tô ở bốn chỗ bằng tay là sớm muộn bốn kiểu khác nhau.
*/
export function TenViec({
  ten,
  coNguoi,
  lop,
  lopChuaCo,
}: {
  ten: ReactNode;
  coNguoi: boolean;
  /** Lớp chung (cỡ chữ, bề rộng) — KHÔNG gồm độ đậm, thành phần tự lo. */
  lop?: string;
  /** Lớp thêm cho việc CHƯA có người, ví dụ chữ vàng ở trang Hậu kỳ. */
  lopChuaCo?: string;
}) {
  return (
    <span
      data-sac={coNguoi ? "nhan-su" : undefined}
      className={`${lop ?? ""} ${coNguoi ? "font-semibold text-[var(--sac)]" : `font-medium ${lopChuaCo ?? ""}`}`}
    >
      {ten}
    </span>
  );
}
