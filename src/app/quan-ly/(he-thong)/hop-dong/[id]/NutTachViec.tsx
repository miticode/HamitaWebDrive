"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { tachViecAction } from "../../../actionsViec";

/*
  Nút TÁCH trên việc có số lượng ≥ 2 — anh chọn 01/01/2027, xem
  `tachViecAction`. Mỗi lần bấm tách 1 phần ra thành việc riêng chưa giao ai,
  để giao cho thợ khác (con chụp trước, mẹ chụp sau).

  Không hỏi xác nhận: tách không mất gì — tổng tiền giữ nguyên, việc mới chưa
  giao ai, nhầm thì giao chung một người là ra đúng như cũ.
*/
export function NutTachViec({ id, soLuong }: { id: string; soLuong: number }) {
  const router = useRouter();
  const [dang, batDau] = useTransition();
  const [loi, setLoi] = useState<string | null>(null);
  return (
    <>
      <button
        type="button"
        disabled={dang}
        title={`Tách 1 phần ra thành việc riêng để giao người khác — việc này còn ${soLuong - 1} phần`}
        onClick={() => {
          setLoi(null);
          batDau(async () => {
            const kq = await tachViecAction(id);
            if ("loi" in kq) setLoi(kq.loi);
            else router.refresh();
          });
        }}
        className="rounded-full border border-line-strong px-2.5 py-0.5 text-xs text-fg-muted hover:bg-bg-soft disabled:opacity-50"
      >
        {dang ? "Đang tách…" : "Tách"}
      </button>
      {loi && <span className="w-full text-right text-xs text-amber-800">{loi}</span>}
    </>
  );
}
