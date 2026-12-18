"use client";

import { usePathname } from "next/navigation";
import { BieuTuong } from "../BieuTuong";
import { mucCuaDuong } from "./sac";

/**
 * Ô biểu tượng to cạnh tiêu đề trang — 18/12/2026 (nguyên tắc 70).
 *
 * Mượn đúng hình + sắc của mục thanh bên đang mở, nên tiêu đề "Lịch chụp" có
 * cùng ô chàm với mục Lịch chụp bên trái: mắt nối được hai chỗ. Sắc lấy từ
 * `SacTrang` bọc ngoài, ở đây chỉ dùng biến.
 *
 * Client vì cần `usePathname` — trang dùng nó (KhungTrang và vài trang tự
 * dựng đầu trang) đều là server component, không biết đường dẫn.
 */
export function BieuTuongTrang() {
  return (
    <span
      aria-hidden
      className="grid size-10 shrink-0 place-items-center rounded-xl bg-[var(--sac-nhat)] text-[var(--sac)] [&>svg]:size-[22px]"
    >
      <BieuTuong href={mucCuaDuong(usePathname())} />
    </span>
  );
}
