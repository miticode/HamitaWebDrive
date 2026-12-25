"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

type So = { them: number; sua: number; choSua: number; giuWeb: number; trungWeb: number; mat: number };
type SoSinhViec = { hopDong: number; them: number; don: number; giu: number; trung?: unknown[]; gop?: unknown[] };
type KetQua = { bang: Record<string, So>; viecTuSinh: SoSinhViec; tienCongLai?: unknown[]; giay: number };

const TEN: Record<string, string> = {
  khachHang: "Khách hàng",
  hopDong: "Hợp đồng",
  chiTiet: "Dòng dịch vụ",
  phieuThu: "Phiếu thu",
  lich: "Lịch chụp",
  congViec: "Đầu việc",
  chi: "Khoản chi",
  chamCong: "Chấm công",
  donTu: "Đơn từ",
  danhGia: "Đánh giá",
  kyLuong: "Kỳ lương",
  luongNV: "Lương nhân viên",
  tiemNang: "Khách tiềm năng",
  buoc: "Bước hợp đồng",
  taiLieu: "Tài liệu",
  suCo: "Sự cố",
};

const cong = (kq: KetQua, k: keyof So) => Object.values(kq.bang).reduce((s, b) => s + b[k], 0);

/**
 * Nút "Đồng bộ ngay" — XEM TRƯỚC RỒI MỚI GHI (viết lại 16/12/2026).
 *
 * Bản cũ bấm một cái là chép đè ngay: đo 16/12 thì một lần bấm sẽ đè 154 hợp
 * đồng, kéo 15 hợp đồng vừa đổi bước trên web về bước cũ, và xoá cả đầu việc
 * đã giao. Anh kể lần trước bấm là "mất hết phải làm lại".
 *
 * Giờ bấm chỉ ĐỌC và hiện bảng số; anh chọn một trong hai cách ghi:
 *  - "Chỉ thêm dòng mới" — mặc định, không sửa dòng nào trên web.
 *  - "Thêm + cập nhật" — cập nhật thêm những dòng AppSheet sửa mà web CHƯA
 *    ĐỤNG. Dòng web đã sửa thì không cách nào bị đè.
 */
export function NutDongBo() {
  const router = useRouter();
  const [dang, setDang] = useState<null | "doc" | "them" | "them-sua">(null);
  const [xem, setXem] = useState<KetQua | null>(null);
  const [bao, setBao] = useState<string | null>(null);

  async function docTruoc() {
    setDang("doc");
    setBao(null);
    setXem(null);
    try {
      const r = await fetch("/api/cron/dong-bo", { cache: "no-store" });
      const j = await r.json().catch(() => ({}));
      if (!r.ok || !j.ok) setBao(j.error ?? "Chưa đọc được AppSheet, anh thử lại giúp em.");
      else setXem(j.ketQua as KetQua);
    } catch {
      setBao("Mất kết nối giữa chừng, anh thử lại giúp em.");
    } finally {
      setDang(null);
    }
  }

  async function ghi(che: "them" | "them-sua") {
    setDang(che);
    setBao(null);
    try {
      const r = await fetch("/api/cron/dong-bo", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ che }),
      });
      const j = await r.json().catch(() => ({}));
      if (!r.ok || !j.ok) {
        setBao(j.error ?? "Chưa ghi được, anh thử lại giúp em.");
        return;
      }
      const kq = j.ketQua as KetQua;
      const phan = [`thêm ${cong(kq, "them")} dòng`];
      if (che === "them-sua") phan.push(`cập nhật ${cong(kq, "sua")} dòng`);
      if (kq.viecTuSinh.them) phan.push(`sinh ${kq.viecTuSinh.them} đầu việc`);
      if (kq.viecTuSinh.trung?.length) phan.push(`bỏ ${kq.viecTuSinh.trung.length} việc web trùng người với AppSheet`);
      if (kq.viecTuSinh.gop?.length) phan.push(`gộp ${kq.viecTuSinh.gop.length} việc web vào việc AppSheet`);
      if (kq.tienCongLai?.length) phan.push(`cộng lại tiền ${kq.tienCongLai.length} hợp đồng`);
      const giu = cong(kq, "giuWeb");
      setBao(`Xong: ${phan.join(", ")}.${giu ? ` Giữ nguyên ${giu} dòng web đã sửa.` : ""}`);
      setXem(null);
      router.refresh();
    } catch {
      setBao("Mất kết nối giữa chừng — anh bấm lại để xem đã ghi tới đâu.");
    } finally {
      setDang(null);
    }
  }

  const dongBang = xem
    ? Object.entries(xem.bang).filter(([, s]) => s.them || s.choSua || s.giuWeb || s.trungWeb)
    : [];
  const soMoi = xem ? cong(xem, "them") : 0;
  const soChoSua = xem ? cong(xem, "choSua") : 0;
  const v = xem?.viecTuSinh;

  return (
    <>
      <span className="inline-flex flex-wrap items-center gap-3">
        <button type="button" className="btn" disabled={!!dang} onClick={docTruoc}>
          {dang === "doc" ? "Đang đọc AppSheet… (khoảng 10 giây)" : "Đồng bộ ngay"}
        </button>
        {bao && <span className="text-xs" role="status">{bao}</span>}
      </span>

      {xem && (
        <div className="min-w-0 basis-full rounded-md border border-line bg-bg px-4 py-3.5 text-fg">
          {dongBang.length === 0 && !v?.them ? (
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="text-sm">Bên AppSheet không có gì mới.</p>
              <button type="button" className="btn" onClick={() => setXem(null)}>Đóng</button>
            </div>
          ) : (
            <>
              <p className="text-sm font-medium">Chưa ghi gì — đây là những gì bên AppSheet có:</p>

              <div className="mt-3 overflow-x-auto">
                <table className="w-full min-w-[34rem] text-sm tabular-nums">
                  <thead>
                    <tr className="border-b border-line text-left text-xs text-fg-muted">
                      <th className="py-1.5 pr-3 font-normal">Bảng</th>
                      <th className="py-1.5 pr-3 text-right font-normal">Dòng mới</th>
                      <th className="py-1.5 pr-3 text-right font-normal">AppSheet sửa, web chưa đụng</th>
                      <th className="py-1.5 pr-3 text-right font-normal">Web đã sửa — giữ bản web</th>
                      <th className="py-1.5 text-right font-normal">Trùng web — bỏ</th>
                    </tr>
                  </thead>
                  <tbody>
                    {dongBang.map(([k, s]) => (
                      <tr key={k} className="border-b border-line last:border-0">
                        <td className="py-1.5 pr-3">{TEN[k] ?? k}</td>
                        <td className="py-1.5 pr-3 text-right">{s.them || "—"}</td>
                        <td className="py-1.5 pr-3 text-right">{s.choSua || "—"}</td>
                        <td className="py-1.5 pr-3 text-right">{s.giuWeb || "—"}</td>
                        <td className="py-1.5 text-right">{s.trungWeb || "—"}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <ul className="mt-3 space-y-1 text-xs leading-relaxed text-fg-muted">
                <li>
                  Dòng <b className="text-fg">web đã sửa</b> thì không cách nào bị đè, dù chọn cách ghi nào.
                </li>
                {v && (v.them > 0 || v.don > 0 || !!v.trung?.length || !!v.gop?.length) && (
                  <li>
                    Đầu việc: web sinh {v.them} việc cho {v.hopDong} hợp đồng (những dòng dịch vụ chưa có việc)
                    {v.don > 0 && <>, dọn {v.don} việc web tự sinh <b className="text-fg">chưa ai đụng</b> vì bên AppSheet đã có việc thật</>}
                    {v.giu > 0 && <> — {v.giu} việc đã giao hoặc phát sinh thì giữ</>}
                    {!!v.trung?.length && <>; bỏ {v.trung.length} việc web mà <b className="text-fg">chính người đó</b> đã giữ việc AppSheet cùng dòng (tránh trả công hai lần)</>}
                    {!!v.gop?.length && <>; gộp {v.gop.length} việc web đã giao người vào việc AppSheet <b className="text-fg">cùng dòng, cùng tiền</b> còn chưa ai nhận</>}.
                  </li>
                )}
              </ul>

              <div className="mt-3.5 flex flex-wrap items-center gap-2.5">
                <button type="button" className="btn btn-primary" disabled={!!dang} onClick={() => ghi("them")}>
                  {dang === "them" ? "Đang ghi…" : `Chỉ thêm ${soMoi} dòng mới`}
                </button>
                {soChoSua > 0 && (
                  <button type="button" className="btn" disabled={!!dang} onClick={() => ghi("them-sua")}>
                    {dang === "them-sua" ? "Đang ghi…" : `Thêm + cập nhật ${soChoSua} dòng web chưa sửa`}
                  </button>
                )}
                <button
                  type="button"
                  className="px-2 text-sm text-fg-muted underline underline-offset-2 hover:text-fg"
                  disabled={!!dang}
                  onClick={() => setXem(null)}
                >
                  Thôi
                </button>
              </div>
            </>
          )}
        </div>
      )}
    </>
  );
}
