"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { tinhNgayCong, tinhSoGio } from "@/lib/chamCongChung";
import { ghiBuGioRaAction } from "../../actionsChamCong";

/**
 * Ô ghi bù giờ ra cho MỘT lượt quên bấm — chỉ quản lý thấy (xem `ghiBuGioRa`
 * trong `src/lib/chamCong.ts`).
 *
 * Hiện luôn số giờ và số công SẼ GHI ngay khi gõ giờ: ghi nhầm "8:00" thay vì
 * "18:00" là người ta mất trọn một ngày công, nhìn thấy "0 giờ · 0 công" trước
 * khi bấm thì không ai nhầm nổi. Phép tính dùng đúng hàm máy chủ dùng.
 */
export function GhiBuGioRa({
  id,
  ten,
  ngay,
  gioVaoIso,
  gioRaSan,
  caiDat,
}: {
  id: string;
  ten: string;
  /** "dd/mm" — chỉ để viết câu hỏi xác nhận. */
  ngay: string;
  gioVaoIso: string;
  /** "HH:MM" nếu đã ghi bù trước đó (sửa lại), rỗng nếu chưa. */
  gioRaSan: string;
  caiDat: { gioBatDau: string | null; gioKetThuc: string | null; gioNghiGiuaBuoi: number | null };
}) {
  const router = useRouter();
  const [gio, setGio] = useState(gioRaSan);
  const [loi, setLoi] = useState<string | null>(null);
  const [dang, batDau] = useTransition();

  const ngayIso = new Date(new Date(gioVaoIso).getTime() + 7 * 3_600_000).toISOString().slice(0, 10);
  const ra = /^\d{2}:\d{2}$/.test(gio) ? new Date(`${ngayIso}T${gio}:00+07:00`) : null;
  const vao = new Date(gioVaoIso);
  const soGio = ra && ra > vao ? tinhSoGio(vao, ra, caiDat.gioNghiGiuaBuoi) : null;
  const cong = soGio == null ? null : tinhNgayCong(soGio, caiDat.gioBatDau, caiDat.gioKetThuc, caiDat.gioNghiGiuaBuoi);
  const khongDoi = gioRaSan !== "" && gio === gioRaSan;

  function ghi() {
    setLoi(null);
    if (soGio == null) {
      setLoi("Giờ ra phải sau giờ vào.");
      return;
    }
    if (!confirm(`Ghi giờ ra ${gio} cho ${ten} ngày ${ngay}? Tính ${soGio} giờ · ${cong} công.`)) return;
    batDau(async () => {
      const kq = await ghiBuGioRaAction(id, gio);
      if ("loi" in kq) setLoi(kq.loi);
      else router.refresh();
    });
  }

  return (
    <div className="grid gap-1.5">
      <div className="flex flex-wrap items-center gap-2">
        <input
          type="time"
          aria-label={`Giờ ra của ${ten} ngày ${ngay}`}
          className="input btn-gon w-32 tabular-nums"
          value={gio}
          onChange={(e) => setGio(e.target.value)}
        />
        <button type="button" className="btn btn-gon" disabled={dang || !gio || khongDoi} onClick={ghi}>
          {dang ? "Đang ghi…" : gioRaSan ? "Sửa giờ ra" : "Ghi giờ ra"}
        </button>
        {soGio != null && (
          <span className="text-xs text-fg-muted tabular-nums">
            {soGio} giờ · {cong} công
          </span>
        )}
      </div>
      {loi && <p className="text-xs text-red-700">{loi}</p>}
    </div>
  );
}
