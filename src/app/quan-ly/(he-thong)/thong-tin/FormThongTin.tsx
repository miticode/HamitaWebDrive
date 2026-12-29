"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { suaThongTinStudioAction, type DuLieuThongTin } from "../../actionsStudio";
import { chuanToaDo, linkBanDo, TRAN_SO_TAI_KHOAN } from "@/lib/studioNoiBo";
import { OGio } from "@/components/ONgayGio";

/** Ô sửa phần nội bộ của thông tin studio. */
export function FormThongTin({ banDau }: { banDau: DuLieuThongTin }) {
  const router = useRouter();
  const [du, setDu] = useState(banDau);
  const [loi, setLoi] = useState<string | null>(null);
  const [daLuu, setDaLuu] = useState(false);
  const [dangLuu, start] = useTransition();

  const doi = (k: Exclude<keyof DuLieuThongTin, "soTaiKhoan">, v: string) => {
    setDu((c) => ({ ...c, [k]: v }));
    setDaLuu(false);
  };

  /* Danh sách số tài khoản — anh yêu cầu 02/12/2026. */
  const doiTaiKhoan = (ds: string[]) => {
    setDu((c) => ({ ...c, soTaiKhoan: ds }));
    setDaLuu(false);
  };
  const suaMot = (i: number, v: string) =>
    doiTaiKhoan(du.soTaiKhoan.map((x, j) => (j === i ? v : x)));
  const xoaMot = (i: number) => doiTaiKhoan(du.soTaiKhoan.filter((_, j) => j !== i));
  const themMot = () => doiTaiKhoan([...du.soTaiKhoan, ""]);

  /*
    So MẢNG bằng nội dung, không bằng tham chiếu: thêm một ô rồi xoá lại là
    về đúng danh sách cũ, mà so tham chiếu thì nút Lưu vẫn sáng như có gì
    đó chưa lưu.
  */
  const coDoi =
    du.soTaiKhoan.join("\n") !== banDau.soTaiKhoan.join("\n") ||
    (Object.keys(du) as (keyof DuLieuThongTin)[]).some(
      (k) => k !== "soTaiKhoan" && du[k] !== banDau[k],
    );

  const luu = () =>
    start(async () => {
      const kq = await suaThongTinStudioAction(du);
      if (kq.loi) {
        setLoi(kq.loi);
        return;
      }
      setLoi(null);
      setDaLuu(true);
      router.refresh();
    });

  const o = "grid gap-1 text-xs text-fg-muted";
  const toaDoDung = du.toaDo.trim() ? chuanToaDo(du.toaDo) : null;
  const toaDo2Dung = du.toaDo2.trim() ? chuanToaDo(du.toaDo2) : null;

  return (
    <div className="grid gap-4">
      <label className={o}>
        Người đại diện
        <input id="tt-dai-dien" className="input" value={du.nguoiDaiDien} onChange={(e) => doi("nguoiDaiDien", e.target.value)} />
      </label>

      {/*
        SỐ TÀI KHOẢN LÀ MỘT DANH SÁCH — anh yêu cầu 02/12/2026 ("hãy thêm cho
        a nút thêm số tài khoản").

        Trước đó cứng đúng hai ô, nên tiệm mở thêm tài khoản thứ ba là phải
        sửa mã nguồn. Nay thêm bớt bao nhiêu cũng được, lưu chung một lượt với
        cả form — không có nút Lưu riêng cho từng dòng, vì cả khối này vốn đã
        một nút Lưu rồi, thêm nút thứ hai là mời người ta bấm nhầm.

        Ô vẫn là CHỮ TỰ DO, giữ nguyên như cũ ("9797722972 vcb"): tách thành ô
        số và ô ngân hàng thì đẹp hơn nhưng bắt anh gõ lại từ đầu, mà anh chỉ
        xin thêm một cái nút.
      */}
      <div className={o}>
        Số tài khoản
        <div className="grid gap-2">
          {du.soTaiKhoan.length === 0 && (
            <p className="text-fg-faint">Chưa có số tài khoản nào.</p>
          )}
          {du.soTaiKhoan.map((v, i) => (
            <div key={i} className="flex items-center gap-2">
              <input
                className="input min-w-0 flex-1"
                value={v}
                placeholder="VD: 9797722972 vcb"
                aria-label={`Số tài khoản ${i + 1}`}
                onChange={(e) => suaMot(i, e.target.value)}
              />
              <button
                type="button"
                onClick={() => xoaMot(i)}
                title={`Bỏ số tài khoản ${i + 1}`}
                className="btn btn-gon shrink-0"
              >
                Bỏ
              </button>
            </div>
          ))}
          {/* Chạm trần thì nói rõ vì sao hết nút, đừng để nút biến mất không lời nào. */}
          {du.soTaiKhoan.length < TRAN_SO_TAI_KHOAN ? (
            <button type="button" onClick={themMot} className="btn btn-gon justify-self-start">
              + Thêm số tài khoản
            </button>
          ) : (
            <p className="text-fg-faint">Đã tối đa {TRAN_SO_TAI_KHOAN} số tài khoản.</p>
          )}
        </div>
      </div>

      <div className="grid grid-cols-2 gap-4 sm:grid-cols-5">
        <label className={o}>
          Giờ bắt đầu
          <OGio id="tt-gio-bat-dau" className="input" value={du.gioBatDau} onChange={(v) => doi("gioBatDau", v)} />
        </label>
        <label className={o}>
          Giờ kết thúc
          <OGio id="tt-gio-ket-thuc" className="input" value={du.gioKetThuc} onChange={(v) => doi("gioKetThuc", v)} />
        </label>
        <label className={o}>
          Vào ca muộn nhất
          <OGio id="tt-gio-vao-muon" className="input" value={du.gioVaoMuonNhat} onChange={(v) => doi("gioVaoMuonNhat", v)} />
        </label>
        <label className={o}>
          Nghỉ giữa buổi (giờ)
          <input id="tt-gio-nghi" inputMode="decimal" className="input" value={du.gioNghiGiuaBuoi} onChange={(e) => doi("gioNghiGiuaBuoi", e.target.value)} />
        </label>
        <label className={o}>
          Ngày công / tháng
          <input id="tt-ngay-cong" inputMode="numeric" className="input" value={du.ngayCongThang} onChange={(e) => doi("ngayCongThang", e.target.value)} />
        </label>
      </div>

      {/*
        HAI toạ độ, vì tiệm có hai cơ sở (thêm 13/11/2026 cho chấm công).
        Không phải đoán: gom cụm 6.114 lượt chấm bên AppSheet ra một cụm 1.248
        lượt cách Wedding House 411m — đó là Hami Baby. Chỉ khai một toạ độ thì
        mọi lượt chấm ở cơ sở kia đều bị bảng công gọi là "ngoài tiệm".
      */}
      <div className="grid gap-5 sm:grid-cols-2">
        <label className={o}>
          Toạ độ Wedding House — 377 (vĩ độ, kinh độ)
          <input id="tt-toa-do" className="input" placeholder="10.437096, 106.476095" value={du.toaDo} onChange={(e) => doi("toaDo", e.target.value)} />
          {/* Mở bản đồ ngay để quản lý tự nhìn thấy toạ độ có đúng là tiệm không. */}
          {toaDoDung && (
            <a href={linkBanDo(toaDoDung)} target="_blank" rel="noreferrer" className="justify-self-start underline underline-offset-2 hover:text-accent">
              Xem vị trí trên bản đồ ↗
            </a>
          )}
        </label>

        <label className={o}>
          Toạ độ Hami Baby — 337 (vĩ độ, kinh độ)
          <input id="tt-toa-do-2" className="input" placeholder="10.438454, 106.472579" value={du.toaDo2} onChange={(e) => doi("toaDo2", e.target.value)} />
          {toaDo2Dung && (
            <a href={linkBanDo(toaDo2Dung)} target="_blank" rel="noreferrer" className="justify-self-start underline underline-offset-2 hover:text-accent">
              Xem vị trí trên bản đồ ↗
            </a>
          )}
        </label>
      </div>

      {loi && <p className="text-sm text-red-700">{loi}</p>}
      {daLuu && !coDoi && <p className="text-sm text-emerald-700">Đã lưu.</p>}

      <div>
        <button type="button" className="btn-primary" disabled={!coDoi || dangLuu} onClick={luu}>
          {dangLuu ? "Đang lưu…" : "Lưu"}
        </button>
      </div>
    </div>
  );
}
