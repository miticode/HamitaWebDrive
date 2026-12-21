"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { tien } from "@/lib/constants";
import { docTien } from "@/lib/studioNoiBo";
import { LOAI_DANH_GIA } from "@/lib/danhGiaChung";
import { suaLuongCungAction, themDanhGiaAction, xoaDanhGiaAction } from "../../actionsNhanSu";
import { ONgay } from "@/components/ONgayGio";

/*
  GHI THƯỞNG / PHẠT VÀ SỬA LƯƠNG CỨNG — anh yêu cầu 21/12/2026.

  Chỉ là nút: quyền kiểm lại trong từng server action (nguyên tắc 3).

  Ghi xong KHÔNG tự tính lại bảng lương — xem chú thích ở `luong.ts`. Kỳ đã có
  bảng lương thì nói rõ phải bấm "Tính lại kỳ này", không để quản lý tưởng
  khoản vừa ghi đã vào lương.
*/

const NHAC_TINH_LAI = "Kỳ này đã có bảng lương — bấm “Tính lại kỳ này” ở trên để cộng vào.";

/** Ô nhập tiền có dấu chấm ngăn nghìn, giống ô phiếu thu. */
function OTien({
  value,
  onChange,
  nhan,
  lop,
  tuDong,
}: {
  value: number | null;
  onChange: (v: number | null) => void;
  nhan: string;
  lop?: string;
  tuDong?: boolean;
}) {
  return (
    <input
      autoFocus={tuDong}
      value={value === null ? "" : value.toLocaleString("vi-VN")}
      onChange={(e) => onChange(e.target.value.trim() === "" ? null : docTien(e.target.value))}
      inputMode="numeric"
      aria-label={nhan}
      className={`input tabular-nums ${lop ?? ""}`}
    />
  );
}

export function NutGhiThuongPhat({
  nam,
  thang,
  homNay,
  nhanVien,
}: {
  nam: number;
  thang: number;
  homNay: string;
  nhanVien: { maNV: string; ten: string }[];
}) {
  const router = useRouter();
  const [mo, setMo] = useState(false);
  const [dang, batDau] = useTransition();
  const [loi, setLoi] = useState<string | null>(null);
  const [bao, setBao] = useState<string | null>(null);
  const [du, setDu] = useState({
    maNV: "",
    loai: "Thưởng" as string,
    ngay: homNay,
    dienGiai: "",
    mucTien: null as number | null,
    soLan: "1",
    ghiChu: "",
  });
  const soLan = Number(du.soLan.replace(",", "."));
  const tong = du.mucTien && Number.isFinite(soLan) ? Math.round(du.mucTien * soLan) : 0;

  const luu = () =>
    batDau(async () => {
      setLoi(null);
      setBao(null);
      const kq = await themDanhGiaAction(nam, thang, { ...du, mucTien: du.mucTien ?? 0, soLan });
      if ("loi" in kq) {
        setLoi(kq.loi);
        return;
      }
      /* Giữ người và loại — thường ghi liền mấy khoản cho cùng một người. */
      setDu((c) => ({ ...c, dienGiai: "", mucTien: null, soLan: "1", ghiChu: "" }));
      setMo(false);
      setBao(kq.canTinhLai ? `Đã ghi. ${NHAC_TINH_LAI}` : "Đã ghi.");
      router.refresh();
    });

  if (!mo) {
    return (
      <span className="inline-flex flex-wrap items-center gap-3">
        <button type="button" className="btn" onClick={() => setMo(true)}>
          Ghi thưởng / phạt
        </button>
        {bao && <span className="text-xs text-fg-muted" role="status">{bao}</span>}
      </span>
    );
  }

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        luu();
      }}
      className="mt-3 grid basis-full gap-3 rounded-md border border-line bg-bg-raised p-4"
    >
      <div className="grid gap-3 sm:grid-cols-6">
        <label className="block sm:col-span-2">
          <span className="eyebrow block">Nhân viên</span>
          <select
            autoFocus
            value={du.maNV}
            onChange={(e) => setDu((c) => ({ ...c, maNV: e.target.value }))}
            className="input mt-1.5"
          >
            <option value="">— chọn người —</option>
            {nhanVien.map((n) => (
              <option key={n.maNV} value={n.maNV}>
                {n.ten}
              </option>
            ))}
          </select>
        </label>
        <div className="block">
          <span className="eyebrow block">Loại</span>
          <div className="mt-1.5 flex gap-1.5">
            {LOAI_DANH_GIA.map((l) => (
              <button
                key={l}
                type="button"
                onClick={() => setDu((c) => ({ ...c, loai: l }))}
                aria-pressed={du.loai === l}
                className={`btn flex-1 px-2 ${
                  du.loai === l
                    ? l === "Phạt"
                      ? "border-amber-700 bg-amber-50 text-amber-900"
                      : "border-emerald-700 bg-emerald-50 text-emerald-900"
                    : ""
                }`}
              >
                {l}
              </button>
            ))}
          </div>
        </div>
        <label className="block">
          <span className="eyebrow block">Ngày</span>
          <ONgay
            value={du.ngay}
            onChange={(v) => setDu((c) => ({ ...c, ngay: v }))}
            className="input mt-1.5"
          />
        </label>
        <label className="block sm:col-span-2">
          <span className="eyebrow block">Lý do</span>
          <input
            value={du.dienGiai}
            onChange={(e) => setDu((c) => ({ ...c, dienGiai: e.target.value }))}
            placeholder={du.loai === "Phạt" ? "VD: đi trễ 30 phút" : "VD: khách khen trên Facebook"}
            className="input mt-1.5"
          />
        </label>
        <label className="block sm:col-span-2">
          <span className="eyebrow block">Mức tiền mỗi lần</span>
          <OTien
            value={du.mucTien}
            onChange={(v) => setDu((c) => ({ ...c, mucTien: v }))}
            nhan="Mức tiền mỗi lần"
            lop="mt-1.5"
          />
        </label>
        <label className="block">
          <span className="eyebrow block">Số lần</span>
          <input
            value={du.soLan}
            onChange={(e) => setDu((c) => ({ ...c, soLan: e.target.value.replace(/[^\d.,]/g, "") }))}
            inputMode="decimal"
            className="input mt-1.5 tabular-nums"
          />
        </label>
        <label className="block sm:col-span-3">
          <span className="eyebrow block">Ghi chú</span>
          <input
            value={du.ghiChu}
            onChange={(e) => setDu((c) => ({ ...c, ghiChu: e.target.value }))}
            className="input mt-1.5"
          />
        </label>
      </div>

      {loi && <p className="rounded-md border border-red-300 bg-red-50 px-3 py-2 text-sm text-red-800">{loi}</p>}

      <div className="flex flex-wrap items-center gap-2">
        <button type="submit" className="btn-primary px-4" disabled={dang}>
          {dang ? "Đang lưu…" : `Lưu ${du.loai.toLowerCase()}${tong ? ` ${tien(tong)}đ` : ""}`}
        </button>
        <button type="button" className="btn" onClick={() => setMo(false)} disabled={dang}>
          Thôi
        </button>
        <span className="text-xs text-fg-muted">
          Tính vào lương tháng {String(thang).padStart(2, "0")}/{nam}.
        </span>
      </div>
    </form>
  );
}

/** Xoá một khoản ghi nhầm — chỉ dựng cho khoản ghi trên web, kỳ chưa chốt. */
export function NutXoaThuongPhat({ id, moTa }: { id: string; moTa: string }) {
  const router = useRouter();
  const [dang, batDau] = useTransition();
  const [bao, setBao] = useState<string | null>(null);

  return (
    <span className="inline-flex flex-col items-end gap-1">
      <button
        type="button"
        disabled={dang}
        className="btn btn-gon disabled:opacity-50"
        onClick={() =>
          batDau(async () => {
            setBao(null);
            if (!confirm(`Xoá khoản ${moTa}?`)) return;
            const kq = await xoaDanhGiaAction(id);
            if ("loi" in kq) setBao(kq.loi);
            else {
              if (kq.canTinhLai) alert(`Đã xoá. ${NHAC_TINH_LAI}`);
              router.refresh();
            }
          })
        }
      >
        Xoá
      </button>
      {bao && <span className="text-xs text-amber-800">{bao}</span>}
    </span>
  );
}

/**
 * Sửa lương cứng một người, ngay tại dòng.
 *
 * Để TRỐNG rồi lưu = xoá số đã khai, máy quay về lấy lương cứng kỳ gần nhất
 * trong lịch sử lương — đúng cách web vẫn làm với 27 người chưa khai.
 */
export function SuaLuongCung({ id, daKhai, ten }: { id: string; daKhai: number | null; ten: string }) {
  const router = useRouter();
  const [mo, setMo] = useState(false);
  const [v, setV] = useState<number | null>(daKhai);
  const [loi, setLoi] = useState<string | null>(null);
  const [dang, batDau] = useTransition();

  if (!mo) {
    return (
      <button
        type="button"
        onClick={() => {
          setV(daKhai);
          setLoi(null);
          setMo(true);
        }}
        className="btn btn-gon"
      >
        Sửa
      </button>
    );
  }

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        batDau(async () => {
          setLoi(null);
          const kq = await suaLuongCungAction(id, v);
          if ("loi" in kq) setLoi(kq.loi);
          else {
            setMo(false);
            router.refresh();
          }
        });
      }}
      className="flex flex-col items-end gap-1"
    >
      <div className="flex items-center gap-1">
        <OTien value={v} onChange={setV} nhan={`Lương cứng của ${ten}`} lop="w-32 text-right" tuDong />
        <button type="submit" disabled={dang} className="btn btn-gon disabled:opacity-50">
          {dang ? "…" : "Lưu"}
        </button>
        <button type="button" disabled={dang} onClick={() => setMo(false)} className="btn btn-gon">
          Thôi
        </button>
      </div>
      <span className="text-xs text-fg-faint">để trống = lấy theo kỳ lương gần nhất</span>
      {loi && <span className="text-xs text-amber-800">{loi}</span>}
    </form>
  );
}
