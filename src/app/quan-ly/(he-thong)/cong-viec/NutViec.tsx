"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { TRANG_THAI_VIEC } from "@/lib/hopDongChung";
import { doiTrangThaiViecAction, giaoViecAction, type CanSoTam } from "../../actionsViec";
import { duyetPhatSinhAction } from "../../actionsPhatSinh";
import { tien } from "@/lib/constants";

/*
  Ô trạng thái TÔ THEO GIÁ TRỊ — 18/12/2026 (nguyên tắc 70). Cùng ba nghĩa của
  Chip: chưa ai nhận = cảnh báo (vàng), đang làm = nhấn (đồng), xong = yên
  (xanh). Cả cột liếc dọc là thấy việc nào còn bơ vơ. Toàn lớp đã có bản tối
  trong globals.css (bg-amber-50, text-amber-900, bg-emerald-50…).
*/
const MAU_TRANG_THAI: Record<string, string> = {
  "Chưa giao việc": "border-amber-300 bg-amber-50 text-amber-900",
  "Đang làm": "border-accent bg-accent-soft text-fg",
  "Đã làm": "border-emerald-300 bg-emerald-50 text-emerald-800",
};

export type NhanVienGon = { maNV: string; ten: string };

/**
 * Hai ô chọn trên mỗi dòng đầu việc: giao cho ai, và đang ở trạng thái nào.
 *
 * Chọn xong là lưu ngay, không có nút "Lưu" — một bảng ba chục dòng mà mỗi
 * dòng một nút lưu thì không ai bấm đúng dòng. Lưu hỏng thì câu báo lỗi hiện
 * ngay dưới ô đó và ô quay về giá trị cũ.
 *
 * Người không phải quản lý chỉ thấy hai lựa chọn trong ô người: để trống (việc
 * chưa giao) và chính mình — nhưng chặn thật nằm trong server action, ở đây
 * chỉ là đỡ bấm nhầm (nguyên tắc 3).
 */
export function NutViec({
  id,
  nguoiPhuTrachMaNV,
  trangThai,
  nhanVien,
  tenNguoiLam,
  quanTri,
  maToi,
  canDuyet = false,
}: {
  id: string;
  nguoiPhuTrachMaNV: string | null;
  trangThai: string | null;
  nhanVien: NhanVienGon[];
  /**
   * Tên người đang giữ việc này — anh yêu cầu 20/11/2026 ("việc đã có người
   * nhận thì hãy hiển thị tên người đó").
   *
   * Máy chủ tra sẵn rồi truyền xuống, thay vì gửi cả danh sách nhân viên cho
   * người thường tự tra: cái cần ở đây là TÊN CỦA MỘT NGƯỜI trên một việc cụ
   * thể, không phải danh bạ cả tiệm (nguyên tắc 55).
   */
  tenNguoiLam: string | null;
  quanTri: boolean;
  maToi: string | null;
  /**
   * Phát sinh ghi tay — chỉ quản lý duyệt mới tính lương (anh chốt
   * 02/01/2027, `phatSinhCanDuyet`). Có cờ này thì ô trạng thái thay bằng
   * nhãn "Chờ duyệt / Đã duyệt" và nút của quản lý.
   */
  canDuyet?: boolean;
}) {
  const router = useRouter();
  const [dangChay, start] = useTransition();
  const [loi, setLoi] = useState<string | null>(null);
  /* Tích xong vào kỳ lương đã chốt (30/12/2026) — câu báo ở lại tới lần bấm sau. */
  const [canhBao, setCanhBao] = useState<string | null>(null);
  /* Việc hậu kỳ theo tấm vừa chọn "Đã làm": máy chủ hỏi số tấm — xem `CanSoTam`. */
  const [hoiTam, setHoiTam] = useState<CanSoTam | null>(null);
  const [soTam, setSoTam] = useState("");
  /* Photoshop album mà album chưa đặt gói: người làm gõ số tấm của gói. */
  const [goiGo, setGoiGo] = useState("");

  const chay = (viec: () => Promise<{ loi: string } | { ok: true; canhBao?: string } | { canSoTam: CanSoTam }>) =>
    start(async () => {
      setLoi(null);
      setCanhBao(null);
      const kq = await viec();
      if ("loi" in kq) {
        setLoi(kq.loi);
        return;
      }
      if ("canSoTam" in kq) {
        setHoiTam(kq.canSoTam);
        setSoTam(kq.canSoTam.anhChon > 0 ? String(kq.canSoTam.anhChon) : "");
        setGoiGo("");
        return;
      }
      setHoiTam(null);
      if ("canhBao" in kq && kq.canhBao) setCanhBao(kq.canhBao);
      router.refresh();
    });
  const tamSo = Number(soTam);
  const tamHopLe = Number.isInteger(tamSo) && tamSo >= 1 && tamSo <= 5000;
  /*
    PHOTOSHOP ALBUM TRỌN GÓI — anh chốt 25/12/2026: số tấm không nhân đơn
    giá, chỉ để ra phần vượt gói (mỗi tấm vượt + donGiaVuot).
  */
  const album = hoiTam?.album ?? null;
  const goiSo = album?.goi ?? Number(goiGo);
  const goiHopLe = !album || (Number.isInteger(goiSo) && goiSo >= 1 && goiSo <= 5000);
  const vuotSo = album && tamHopLe && goiHopLe ? Math.max(0, tamSo - goiSo) : 0;
  const duGhi = tamHopLe && goiHopLe;
  const xacNhan = () =>
    chay(() => doiTrangThaiViecAction(id, "Đã làm", tamSo, album && album.goi === null ? goiSo : undefined));

  const dsNguoi = quanTri ? nhanVien : nhanVien.filter((n) => n.maNV === maToi);
  /*
    Việc đang của NGƯỜI KHÁC, với người thường.

    Máy chủ đã chặn họ đụng vào (xem `duocDung` trong actionsViec.ts). Ở đây
    khoá ô luôn, để không ai bấm rồi mới nhận lời từ chối — và để con mắt
    nhận ra ngay việc nào còn nhận được.
  */
  const cuaNguoiKhac =
    !quanTri && !!nguoiPhuTrachMaNV && nguoiPhuTrachMaNV.toLowerCase() !== (maToi ?? "").toLowerCase();
  /* Việc chưa ai nhận: người thường nhận được về mình, nên hai ô vẫn mở. */
  const tt = trangThai && (TRANG_THAI_VIEC as readonly string[]).includes(trangThai) ? trangThai : "";

  /*
    ĐÁNH DẤU XONG RỒI THÌ KHOÁ — anh chốt 24/11/2026.

    Vì tiền: ngày hoàn thành ghi lúc tick chính là thứ quyết định việc đó rơi
    vào lương tháng nào. Máy chủ đã từ chối (`daDanhDauXong` trong
    actionsViec.ts), khoá ở đây để không ai bấm rồi mới nhận lời từ chối.

    Quản lý không bị khoá — tick nhầm thì phải có người mở lại được.
  */
  const daXong = !quanTri && tt === "Đã làm";
  const khoa = dangChay || cuaNguoiKhac || daXong;
  const viSao = daXong
    ? "Đã đánh dấu xong — nhờ quản lý mở lại nếu cần sửa."
    : cuaNguoiKhac
      ? "Việc của người khác."
      : undefined;

  return (
    <div className="grid gap-1.5">
      <div className="flex flex-wrap items-center gap-1.5">
        <select
          value={nguoiPhuTrachMaNV ?? ""}
          disabled={khoa}
          title={viSao}
          aria-label="Người làm"
          onChange={(e) => chay(() => giaoViecAction(id, e.target.value))}
          /*
            ĐÃ CÓ NGƯỜI THÌ TÔ MÀU TÊN — anh yêu cầu 25/12/2026, ở lịch chụp:
            "những việc đã có người nhận hoặc đã được giao thì làm nổi bật tên".
            Một buổi năm sáu việc, ô "— chưa giao —" và ô có tên nhìn y nhau;
            tô màu thì liếc là biết buổi nào còn thiếu người.

            Màu là SẮC "nhân sự" (xanh ngọc, `_ui/sac.ts`, nguyên tắc 70) — nói
            "đây là một người". KHÔNG dùng xanh lá: ô trạng thái bên cạnh đã
            dùng xanh lá cho "Đã làm", tô trùng thì việc có người và việc đã
            xong nhìn như nhau. Bản tông tối tự có qua `[data-sac]`.
          */
          data-sac={nguoiPhuTrachMaNV ? "nhan-su" : undefined}
          className={`input btn-gon w-auto min-w-28 max-w-full ${
            nguoiPhuTrachMaNV
              ? "border-[var(--sac-vien)] bg-[var(--sac-nhat)] font-semibold text-[var(--sac)]"
              : ""
          }`}
        >
          <option value="">— chưa giao —</option>
          {dsNguoi.map((n) => (
            <option key={n.maNV} value={n.maNV}>
              {n.ten}
            </option>
          ))}
          {/*
            Mã không có trong danh sách vẫn phải hiện, không thì ô nhảy về
            "chưa giao" và nhìn như việc không của ai. Hai trường hợp khác nhau:

            · Quản lý thấy mã trần — đó là người đã nghỉ hoặc mã cũ bên
              AppSheet, và biết mã nào là việc của họ.
            · Người thường thì MỌI mã đồng nghiệp đều "lạ", vì từ 20/11/2026
              danh sách nhân viên cắt ở máy chủ (nguyên tắc 55). Hiện mã trần
              cho họ vừa lộ mã vừa nhìn như lỗi, nên chỉ nói đã có người.
          */}
          {nguoiPhuTrachMaNV && !dsNguoi.some((n) => n.maNV === nguoiPhuTrachMaNV) && (
            <option value={nguoiPhuTrachMaNV}>{tenNguoiLam ?? nguoiPhuTrachMaNV}</option>
          )}
        </select>

        {/*
          KHOÁ TRẠNG THÁI việc của người khác — anh chốt 20/11/2026 ("không
          được chỉnh sửa trạng thái công việc của người đó, còn việc của bản
          thân mình thì được đổi").

          Máy chủ vốn đã từ chối (`duocDung` trong actionsViec.ts); khoá ở đây
          để không ai bấm rồi mới nhận lời từ chối, và để nhìn là biết dòng nào
          của mình.
        */}
        {canDuyet ? (
          /*
            PHÁT SINH: KHÔNG CÓ "CHƯA LÀM / ĐÃ LÀM" — anh hỏi 02/01/2027 "tại
            sao việc phát sinh lại phải tick đã làm hay chưa", rồi chốt "cần
            quản lý duyệt thì mới tính lương". Phát sinh ghi lúc việc đã xảy
            ra rồi, nên câu hỏi thật là "tiệm đã nhận khoản này chưa", không
            phải "làm chưa". Máy chủ chặn cả hai phía (xem actionsPhatSinh).
          */
          tt === "Đã làm" ? (
            <span className="inline-flex items-center gap-2">
              <span className="rounded-full border border-emerald-300 bg-emerald-50 px-2.5 py-1 text-xs font-medium text-emerald-800">
                Đã duyệt
              </span>
              {quanTri && (
                <button
                  type="button"
                  disabled={dangChay}
                  onClick={() => chay(() => duyetPhatSinhAction(id, false))}
                  className="text-xs text-fg-faint underline underline-offset-2 hover:text-fg"
                >
                  Bỏ duyệt
                </button>
              )}
            </span>
          ) : quanTri ? (
            <button
              type="button"
              disabled={dangChay || !nguoiPhuTrachMaNV}
              title={nguoiPhuTrachMaNV ? "Duyệt để tính vào lương" : "Chọn người làm trước"}
              onClick={() => chay(() => duyetPhatSinhAction(id, true))}
              className="btn btn-gon border-amber-300 bg-amber-50 font-medium text-amber-900"
            >
              {dangChay ? "Đang duyệt…" : "Duyệt"}
            </button>
          ) : (
            <span
              title="Quản lý duyệt xong mới tính vào lương"
              className="rounded-full border border-amber-300 bg-amber-50 px-2.5 py-1 text-xs font-medium text-amber-900"
            >
              Chờ quản lý duyệt
            </span>
          )
        ) : (
        <select
          value={tt}
          disabled={khoa}
          title={viSao}
          aria-label="Trạng thái việc"
          onChange={(e) => chay(() => doiTrangThaiViecAction(id, e.target.value))}
          className={`input btn-gon w-auto min-w-28 max-w-full font-medium ${MAU_TRANG_THAI[tt] ?? ""}`}
        >
          {tt === "" && <option value="">— {trangThai ?? "chưa rõ"} —</option>}
          {/*
            Việc chưa có người: quản lý không chọn được "Đang làm"/"Đã làm"
            (máy chủ từ chối — xem `doiTrangThaiViecAction`), nên làm mờ luôn ở
            đây. Người thường thì vẫn chọn được: với họ đó là NHẬN VIỆC VỀ MÌNH.
          */}
          {TRANG_THAI_VIEC.map((t) => (
            <option
              key={t}
              value={t}
              disabled={quanTri && !nguoiPhuTrachMaNV && t !== "Chưa giao việc"}
            >
              {t}
            </option>
          ))}
        </select>
        )}
      </div>
      {/*
        HỎI SỐ TẤM — anh chốt 25/12/2026, xem `laViecTheoTam`. Điền sẵn số ảnh
        khách thả tim ở thư mục file gốc; tách theo thư mục để người làm bớt
        phần không phải của việc mình (một hợp đồng có hai việc Photoshop thì
        mỗi việc một phần, đừng cùng lấy cả tổng).
      */}
      {hoiTam && (
        <div data-sac="nhan-su" className="grid max-w-md gap-2 rounded-md border border-[var(--sac-vien)] bg-[var(--sac-nhat)] p-3 text-sm">
          <p className="text-xs leading-relaxed text-fg-muted">
            {hoiTam.coAlbum ? (
              hoiTam.anhChon > 0 ? (
                <>
                  Khách thả tim <b className="text-fg">{hoiTam.anhChon} ảnh</b>
                  {hoiTam.theoMuc.length > 1 && (
                    <> ({hoiTam.theoMuc.map((m) => `${m.tenMuc} ${m.so}`).join(" · ")})</>
                  )}
                  {album ? "." : ". Sửa lại nếu việc này chỉ làm một phần."}
                </>
              ) : (
                `Album của hợp đồng chưa có ảnh nào được thả tim — gõ số tấm ${album ? "khách chọn" : "đã chỉnh"}.`
              )
            ) : (
              `Hợp đồng chưa nối album nên web không đếm được — gõ số tấm ${album ? "khách chọn" : "đã chỉnh"}.`
            )}
            {album && (
              <>
                {" "}
                Photoshop album tính trọn gói <b className="text-fg">{tien(hoiTam.donGia)}đ</b>
                {album.goi ? <> cho {album.goi} tấm của gói</> : null}, mỗi tấm vượt gói thêm{" "}
                {tien(album.donGiaVuot)}đ.
              </>
            )}
          </p>
          <div className="flex flex-wrap items-center gap-2">
            <label className="flex items-center gap-1.5">
              <span>Số tấm</span>
              <input
                type="number"
                inputMode="numeric"
                min={1}
                max={5000}
                value={soTam}
                autoFocus
                onChange={(e) => setSoTam(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && duGhi) xacNhan();
                  if (e.key === "Escape") setHoiTam(null);
                }}
                className="input btn-gon w-24 tabular-nums"
              />
            </label>
            {album && album.goi === null && (
              <label className="flex items-center gap-1.5">
                <span>Gói có</span>
                <input
                  type="number"
                  inputMode="numeric"
                  min={1}
                  max={5000}
                  value={goiGo}
                  onChange={(e) => setGoiGo(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && duGhi) xacNhan();
                    if (e.key === "Escape") setHoiTam(null);
                  }}
                  className="input btn-gon w-20 tabular-nums"
                />
                <span>tấm</span>
              </label>
            )}
            {album ? (
              <span className="text-xs text-fg-muted tabular-nums">
                {tien(hoiTam.donGia)}đ
                {vuotSo > 0 && (
                  <>
                    {" "}+ {vuotSo} tấm vượt × {tien(album.donGiaVuot)}đ
                  </>
                )}{" "}
                ={" "}
                <b className="text-fg">{duGhi ? tien(hoiTam.donGia + vuotSo * album.donGiaVuot) : "—"}đ</b>
              </span>
            ) : (
              <span className="text-xs text-fg-muted tabular-nums">
                × {tien(hoiTam.donGia)}đ = <b className="text-fg">{tamHopLe ? tien(tamSo * hoiTam.donGia) : "—"}đ</b>
              </span>
            )}
          </div>
          <div className="flex gap-2">
            <button
              type="button"
              disabled={!duGhi || dangChay}
              onClick={xacNhan}
              className="btn-primary btn-gon"
            >
              {dangChay ? "Đang ghi…" : "Xác nhận đã làm"}
            </button>
            <button type="button" onClick={() => setHoiTam(null)} className="btn btn-gon">
              Huỷ
            </button>
          </div>
        </div>
      )}
      {loi && <span className="text-xs text-red-700">{loi}</span>}
      {canhBao && <span className="max-w-md text-xs font-medium text-amber-800">{canhBao}</span>}
    </div>
  );
}
