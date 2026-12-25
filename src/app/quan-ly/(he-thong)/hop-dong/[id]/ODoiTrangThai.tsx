"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { doiTrangThaiAction } from "../../../actionsHopDong";

/**
 * Ô ĐỔI TRẠNG THÁI ngay dưới dải tiến độ — anh yêu cầu 25/12/2026 cho quản lý
 * và sale tự đổi, khỏi phải mở form "Sửa hợp đồng".
 *
 * CHỌN RỒI BẤM "LƯU", không đổi ngay khi chọn: trạng thái kéo theo album và
 * đầu việc, một cú chạm nhầm vào ô chọn trên điện thoại không được nhảy bước
 * của cả một nhà. Nút Lưu chỉ sáng khi đã chọn khác trạng thái đang có.
 *
 * Không có hộp hỏi lại, cùng lẽ với các nút đổi bước khác: chọn sai thì chọn
 * lại là xong, và mỗi lần đổi đều vào nhật ký.
 */
export function ODoiTrangThai({
  hopDongId,
  hienTai,
  cacBuoc,
}: {
  hopDongId: string;
  hienTai: string | null;
  cacBuoc: string[];
}) {
  const router = useRouter();
  const [chon, setChon] = useState(hienTai ?? "");
  const [loi, setLoi] = useState<string | null>(null);
  const [xong, setXong] = useState<string | null>(null);
  const [dangChay, start] = useTransition();

  const doi = chon !== "" && chon !== (hienTai ?? "");

  const luu = () =>
    start(async () => {
      setLoi(null);
      setXong(null);
      const kq = await doiTrangThaiAction(hopDongId, chon);
      if ("loi" in kq) {
        setLoi(kq.loi);
        return;
      }
      setXong(`Đã chuyển sang “${kq.den}”`);
      router.refresh();
    });

  return (
    <div className="mt-3 flex flex-wrap items-center gap-2">
      <label htmlFor="o-doi-trang-thai" className="text-xs font-medium text-fg-muted">
        Đổi trạng thái
      </label>
      <select
        id="o-doi-trang-thai"
        value={chon}
        onChange={(e) => {
          setChon(e.target.value);
          setXong(null);
          setLoi(null);
        }}
        disabled={dangChay}
        className="input w-auto max-w-full"
      >
        {hienTai === null && <option value="">— chưa gõ bước —</option>}
        {hienTai !== null && !cacBuoc.includes(hienTai) && <option value={hienTai}>{hienTai}</option>}
        {cacBuoc.map((b) => (
          <option key={b} value={b}>
            {b}
          </option>
        ))}
      </select>
      <button type="button" onClick={luu} disabled={!doi || dangChay} className="btn">
        {dangChay ? "Đang lưu…" : "Lưu"}
      </button>
      {doi && !dangChay && (
        <button type="button" onClick={() => setChon(hienTai ?? "")} className="text-xs text-fg-muted underline">
          Huỷ
        </button>
      )}
      {xong && <span className="text-xs text-emerald-700">{xong}</span>}
      {loi && <span className="text-xs text-red-700">{loi}</span>}
    </div>
  );
}
