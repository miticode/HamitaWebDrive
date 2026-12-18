import type { ReactNode } from "react";

/**
 * Tên khách kèm Ô CHỮ CÁI ĐẦU màu xanh dương (sắc "khách", nguyên tắc 70) —
 * 18/12/2026, anh yêu cầu tô màu danh sách hợp đồng / lịch / đầu việc.
 *
 * Danh sách dài toàn chữ thì mắt phải đọc từng dòng mới biết dòng nào của
 * nhà nào; một ô tròn có chữ cái ở đầu mỗi dòng là cái neo để dò dọc, và mang
 * màu khách nên ở trang nào cũng nhận ra "đây là cột khách".
 *
 * Chữ cái lấy từ tên cặp "Duy Khang - Thùy Linh 13/2" → "DT": chữ đầu mỗi
 * bên. Tên một người → hai chữ đầu của hai từ đầu.
 */
export function TenKhach({ ten, children }: { ten: string; children?: ReactNode }) {
  return (
    <span data-sac="khach" className="flex min-w-0 items-start gap-2.5">
      <span
        aria-hidden
        className="mt-0.5 grid size-7 shrink-0 place-items-center rounded-full bg-[var(--sac-nhat)] text-[11px] font-bold text-[var(--sac)]"
      >
        {chuDau(ten)}
      </span>
      <span className="min-w-0">{children ?? ten}</span>
    </span>
  );
}

function chuDau(ten: string): string {
  const sach = ten.replace(/[\d/,.()]+/g, " ").trim();
  const ben = sach.split(/\s+[-–&]\s+|\s*&\s*/).filter(Boolean);
  const chu = (s: string) => (s.trim()[0] ?? "").toUpperCase();
  if (ben.length >= 2) return chu(ben[0]) + chu(ben[1]);
  const tu = sach.split(/\s+/).filter(Boolean);
  return (chu(tu[0] ?? "") + chu(tu[1] ?? "")) || "·";
}
