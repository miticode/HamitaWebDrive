"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { chiaViecAction } from "../../../actionsViec";

/*
  Nút CHIA trên việc một phần — anh chọn 02/01/2027 ("chia đều theo số
  cảnh"). Gói 2 cảnh mà Ngân stylist cảnh 1, Mi tự stylist cảnh 2: bấm Chia →
  2 phần, mỗi phần nửa tiền, rồi giao mỗi người một phần. Xem `chiaViecAction`.

  Bấm Chia mới hiện lựa chọn số phần, để một cú bấm lỡ không đẻ ra việc. Không
  hỏi thêm: chia không mất gì — tổng tiền giữ nguyên, nhầm thì giao chung một
  người là tiền ra như cũ.
*/
const SO_PHAN = [2, 3, 4];

export function NutChiaViec({ id }: { id: string }) {
  const router = useRouter();
  const [mo, setMo] = useState(false);
  const [dang, batDau] = useTransition();
  const [loi, setLoi] = useState<string | null>(null);
  const nut = "rounded-full border border-line-strong px-2.5 py-0.5 text-xs text-fg-muted hover:bg-bg-soft disabled:opacity-50";

  if (!mo) {
    return (
      <button
        type="button"
        title="Chia đều việc này cho nhiều người — ví dụ mỗi người làm một cảnh"
        onClick={() => setMo(true)}
        className={nut}
      >
        Chia
      </button>
    );
  }
  return (
    <>
      <span className="flex items-center gap-1.5">
        <span className="text-xs text-fg-muted">{dang ? "Đang chia…" : "Chia đều làm"}</span>
        {SO_PHAN.map((n) => (
          <button
            key={n}
            type="button"
            disabled={dang}
            onClick={() => {
              setLoi(null);
              batDau(async () => {
                const kq = await chiaViecAction(id, n);
                if ("loi" in kq) setLoi(kq.loi);
                else {
                  setMo(false);
                  router.refresh();
                }
              });
            }}
            className={nut}
          >
            {n} phần
          </button>
        ))}
        <button type="button" disabled={dang} onClick={() => setMo(false)} className="px-1 text-xs text-fg-faint hover:text-fg-muted">
          Thôi
        </button>
      </span>
      {loi && <span className="w-full text-right text-xs text-amber-800">{loi}</span>}
    </>
  );
}
