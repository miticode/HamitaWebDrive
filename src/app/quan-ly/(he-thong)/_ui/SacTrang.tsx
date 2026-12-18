"use client";

import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { sacCuaDuong } from "./sac";

/**
 * Bọc nội dung mỗi trang quản lý trong sắc của chính trang đó (xem `sac.ts`).
 * Nhờ vậy 23 trang dùng `Bang` tự có đầu bảng đúng màu, nhãn nhỏ (`eyebrow`)
 * đúng màu — không phải sửa từng trang. Khối nào thuộc loại khác (khối Tiền
 * trong trang hợp đồng) thì tự gắn `data-sac` riêng, đè lên sắc trang.
 *
 * Phải là client: layout không biết đường dẫn hiện tại, `usePathname` thì có.
 */
export function SacTrang({ children }: { children: ReactNode }) {
  return <div data-sac={sacCuaDuong(usePathname())}>{children}</div>;
}
