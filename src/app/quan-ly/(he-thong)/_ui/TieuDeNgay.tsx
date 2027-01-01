import type { ReactNode } from "react";
import { ngayVN } from "@/lib/hopDongChung";

/*
  TIÊU ĐỀ MỘT NGÀY TRONG BẢNG CHIA NHÓM THEO NGÀY — anh yêu cầu 01/01/2027
  (trang Hợp đồng, rồi "làm tương tự cho trang phiếu thu và thêm màu vào các
  tiêu đề cho dễ nhìn").

  Nằm trong `HangNhom` của `Bang`. Ngày mang SẮC CỦA TRANG (`var(--sac)`,
  nguyên tắc 70): hợp đồng màu đồng, phiếu thu xanh lá — nhìn màu là biết
  đang đọc bảng nào. Nền của cả dải do CSS `tr[data-nhom]` lo.
*/

const THU = ["Chủ nhật", "Thứ Hai", "Thứ Ba", "Thứ Tư", "Thứ Năm", "Thứ Sáu", "Thứ Bảy"];

/** Tính trên lịch (UTC thuần), không dính múi giờ máy chủ. */
function lechNgay(ngay: string, homNay: string): number {
  return Math.round((Date.parse(`${ngay}T00:00:00Z`) - Date.parse(`${homNay}T00:00:00Z`)) / 86_400_000);
}

export function TieuDeNgay({
  ngay,
  homNay,
  phu,
}: {
  /** "YYYY-MM-DD", hoặc null = dòng chưa ghi ngày. */
  ngay: string | null;
  homNay: string;
  /** Dòng nhỏ bên phải: "8 hợp đồng", "3 phiếu · 5.000.000đ". */
  phu?: ReactNode;
}) {
  const lech = ngay ? lechNgay(ngay, homNay) : null;
  const thu = ngay ? THU[new Date(`${ngay}T00:00:00Z`).getUTCDay()] : null;
  return (
    <span className="flex flex-wrap items-baseline gap-x-2.5 gap-y-0.5">
      <span className="text-base font-semibold tabular-nums text-[var(--sac,var(--fg))]">
        {ngay ? ngayVN(ngay) : "Chưa ghi ngày"}
      </span>
      {thu && <span className="text-sm font-medium text-fg-muted">{thu}</span>}
      {(lech === 0 || lech === -1) && (
        <span className="rounded-full bg-[var(--sac,var(--fg))] px-2 py-px text-[0.6875rem] font-semibold text-bg-raised">
          {lech === 0 ? "hôm nay" : "hôm qua"}
        </span>
      )}
      {phu && <span className="text-xs text-fg-muted tabular-nums sm:ml-auto">{phu}</span>}
    </span>
  );
}
