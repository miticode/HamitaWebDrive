"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { duyetPhatSinhAction } from "../actionsPhatSinh";

/**
 * Nút "Duyệt" ngay trên Tổng quan — anh yêu cầu 02/01/2027 ("khi quản lý vào
 * đây sẽ thấy được việc của quản lý phải làm trong ngày"). Duyệt tại chỗ,
 * không phải mở từng hợp đồng. Quyền kiểm ở máy chủ (`duyetPhatSinhAction`).
 */
export function DuyetPhatSinhNhanh({ id }: { id: string }) {
  const router = useRouter();
  const [dang, batDau] = useTransition();
  const [loi, setLoi] = useState<string | null>(null);
  const [baoKy, setBaoKy] = useState<string | null>(null);

  if (loi) return <span className="text-xs text-red-700">{loi}</span>;
  if (baoKy) return <span className="text-xs font-medium text-amber-800">{baoKy}</span>;
  return (
    <button
      type="button"
      disabled={dang}
      onClick={() =>
        batDau(async () => {
          const kq = await duyetPhatSinhAction(id, true);
          if ("loi" in kq) setLoi(kq.loi);
          else {
            if (kq.canhBao) setBaoKy(kq.canhBao);
            router.refresh();
          }
        })
      }
      className="btn btn-gon border-amber-300 bg-amber-50 font-medium text-amber-900"
    >
      {dang ? "Đang duyệt…" : "Duyệt"}
    </button>
  );
}
