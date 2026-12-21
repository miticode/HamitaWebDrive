"use client";

import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { LOAI_LICH, LY_DO_TRONG_NGAY } from "@/lib/hopDongChung";
import { luuLichAction, type DongLichSua } from "../../../actionsHopDong";

const TRANG_THAI_BUOI = ["Chưa làm", "Đang làm", "Hoàn thành"] as const;

/**
 * Lịch chụp của một hợp đồng — sửa ngay tại trang hợp đồng.
 *
 * Sửa CẢ CỤM rồi bấm Lưu một lần: lịch một hợp đồng thường đổi theo chùm
 * (khách dời ngày là ba buổi dời theo), mỗi dòng một lượt lưu thì nửa chừng
 * hỏng là lịch còn một nửa cũ một nửa mới.
 *
 * Người không được sửa vẫn XEM được danh sách này — lịch chụp là thứ cả tiệm
 * cần biết (nguyên tắc 52).
 */
export function KhoiLich({
  hopDongId,
  banDau,
  duocSua,
  loaiBuoi,
  lyDo,
}: {
  hopDongId: string;
  banDau: DongLichSua[];
  duocSua: boolean;
  /**
   * Loại buổi đang dùng, đọc từ bảng `LoaiBuoi` (anh yêu cầu 18/11/2026).
   *
   * Thiếu thì dùng bảng cứng `LOAI_LICH`. Khối này là chỗ anh phát hiện ra
   * lỗ của em: sửa form lập hợp đồng mà quên trang hợp đồng, nên tắt "đang
   * dùng" ở trang Loại buổi rồi mà ô chọn ở đây vẫn hiện đủ mười hai loại cũ.
   */
  loaiBuoi?: readonly { ten: string }[];
  /**
   * Lý do một buổi chưa có ngày, nhóm `ly-do-trong-ngay` của bảng `DanhMuc`
   * (anh yêu cầu 19/11/2026). Thiếu thì dùng bảng cứng `LY_DO_TRONG_NGAY`.
   */
  lyDo?: readonly string[];
}) {
  const router = useRouter();
  const dsLoai = loaiBuoi && loaiBuoi.length > 0 ? loaiBuoi.map((l) => l.ten) : [...LOAI_LICH];
  const dsLyDo = lyDo && lyDo.length > 0 ? [...lyDo] : [...LY_DO_TRONG_NGAY];
  const loaiDau = dsLoai[0] ?? LOAI_LICH[0];
  const [dong, setDong] = useState<DongLichSua[]>(banDau);
  const [dangLuu, start] = useTransition();
  const [loi, setLoi] = useState<string | null>(null);
  const [daLuu, setDaLuu] = useState(false);

  /*
    CÓ THAY ĐỔI CHƯA LƯU HAY KHÔNG — anh yêu cầu 18/11/2026.

    Khối này sửa được tại chỗ nhưng phải bấm "Lưu lịch" riêng. Trước đó nút
    lúc nào cũng sẵn sàng y như nhau, nên không có gì nói cho người sửa biết
    họ đang có thay đổi treo lơ lửng — rời trang là mất, mà không ai báo.

    So bằng JSON vì mỗi dòng chỉ có năm trường chữ và danh sách nhiều lắm
    năm bảy dòng; so từng trường cho khéo chỉ tốn code chứ không nhanh hơn.

    BỎ DÒNG TRỐNG TRƠN ra khỏi cả hai vế trước khi so — server cũng bỏ chúng
    lúc lưu, nên chúng không phải "thay đổi chưa lưu".

    Từ 19/11/2026 "trống trơn" nghĩa là KHÔNG CÓ CẢ NGÀY LẪN LOẠI BUỔI. Trước
    đó chỉ cần trống ngày là bị loại, vì server cũng loại; giờ buổi có loại mà
    chưa có ngày thì được lưu thật, nên nó PHẢI tính là thay đổi — nếu không
    thì thêm một buổi "chờ ngày" rồi bấm Lưu sẽ không lưu được gì.
  */
  const deSo = (ds: DongLichSua[]) => JSON.stringify(ds.filter((d) => d.ngay || d.loai));
  const coDoi = deSo(dong) !== deSo(banDau);

  /*
    Nhắc trước khi đóng tab hay tải lại trang mà còn thay đổi treo.

    CHỈ bắt `beforeunload` — không chặn được điều hướng trong ứng dụng, mà
    chặn nửa vời thì còn tệ hơn: người ta tin vào lời nhắc rồi bấm sang trang
    khác và vẫn mất. Nên phần còn lại giải bằng cách nói rõ trạng thái ngay
    cạnh nút, xem phía dưới.
  */
  useEffect(() => {
    if (!coDoi) return;
    const nhac = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", nhac);
    return () => window.removeEventListener("beforeunload", nhac);
  }, [coDoi]);

  const doi = (i: number, sua: Partial<DongLichSua>) =>
    setDong((ds) => ds.map((d, j) => (i === j ? { ...d, ...sua } : d)));

  const luu = () =>
    start(async () => {
      setLoi(null);
      const kq = await luuLichAction(hopDongId, dong);
      if ("loi" in kq) {
        setLoi(kq.loi);
        return;
      }
      setDaLuu(true);
      setTimeout(() => setDaLuu(false), 2000);
      router.refresh();
    });

  if (!duocSua) {
    return dong.length === 0 ? (
      <p className="mt-2 text-sm text-fg-muted">Chưa có buổi nào.</p>
    ) : (
      <ul className="mt-2 grid gap-1.5 text-sm">
        {dong.map((d) => (
          <li
            key={d.id}
            className={`rounded-md border px-3.5 py-2 ${
              d.ngay ? "border-line bg-bg-raised" : "border-amber-300 bg-amber-50"
            }`}
          >
            {d.ngay ? (
              <span className="tabular-nums">{d.ngay}</span>
            ) : (
              <span className="font-medium text-amber-900">Chờ ngày</span>
            )}
            {d.gio && <span className="ml-2 font-medium tabular-nums">{d.gio}</span>}
            <span className="mx-2 text-fg-muted">{d.loai}</span>
            <span className="text-xs text-fg-faint">{d.trangThai}</span>
            {!d.ngay && d.lyDoTrong && (
              <span className="block text-xs text-amber-900">{d.lyDoTrong}</span>
            )}
            {d.ghiChu && <span className="block text-xs text-fg-muted">{d.ghiChu}</span>}
          </li>
        ))}
      </ul>
    );
  }

  return (
    <div className="mt-2 grid gap-3">
      {dong.map((d, i) => (
        <div
          key={d.id ?? `moi-${i}`}
          className={`grid gap-2 rounded-md border p-3 ${
            d.ngay ? "border-line bg-bg-raised" : "border-amber-300 bg-amber-50"
          }`}
        >
          {/*
            ĐO THEO KHUNG CHỨA, KHÔNG THEO CỬA SỔ — sửa 25/11/2026.

            Bản cũ dùng `sm:grid-cols-[9rem_6rem_10rem_9rem_1fr_auto]`. Mà `sm:`
            hỏi bề rộng CỬA SỔ, trong khi khối này nằm ở cột trái của trang hợp
            đồng — cột ấy chỉ rộng chừng 650px khi cửa sổ 1280. Sáu cột với 34rem
            bề ngang cứng cộng nút Bỏ cần 687px, nên ô ghi chú bị bóp còn 32px và
            cả hàng tràn khỏi thẻ (đo 25/11 trên đúng ba bề rộng).

            `@container` hỏi khung chứa nên nó thấy đúng 650px ấy. Ngưỡng `@3xl`
            là 48rem = 768px, tức chỉ bày đủ sáu cột khi thật sự đủ chỗ; hẹp hơn
            thì ba cột và các ô tự chảy xuống hàng dưới.
          */}
          <div className="@container">
          <div className="grid gap-2 @md:grid-cols-6 @3xl:grid-cols-[9rem_6rem_10rem_9rem_minmax(7rem,1fr)_auto]">
          <label className="block @md:col-span-2 @3xl:col-span-1">
            <span className="eyebrow block">Ngày</span>
            <input
              type="date"
              value={d.ngay}
              onChange={(e) => doi(i, { ngay: e.target.value })}
              className="input mt-1.5"
            />
          </label>
          {/*
            Giờ đứng NGAY SAU ngày, vì hai thứ đó đi liền nhau trong đầu người
            nhập. Để trống được: 1.454 buổi cũ không buổi nào có giờ.
          */}
          <label className="block @md:col-span-1">
            <span className="eyebrow block">Giờ</span>
            <input
              type="time"
              value={d.gio}
              onChange={(e) => doi(i, { gio: e.target.value })}
              className="input mt-1.5 tabular-nums"
            />
          </label>
          <label className="block @md:col-span-3 @3xl:col-span-1">
            <span className="eyebrow block">Loại buổi</span>
            <select value={d.loai} onChange={(e) => doi(i, { loai: e.target.value })} className="input mt-1.5">
              {/*
                Loại HIỆN TẠI của dòng luôn nằm trong danh sách, kể cả khi nó
                đã ngưng dùng hoặc bị xoá khỏi bảng. Bỏ đi thì mở hợp đồng cũ
                ra là ô chọn nhảy sang loại khác, bấm Lưu một cái là mất loại
                thật của buổi đó — "ngưng dùng" nghĩa là đừng cho chọn MỚI,
                không phải xoá dấu vết của những buổi đã có.
              */}
              {[...new Set([d.loai, ...dsLoai])].filter(Boolean).map((l) => (
                <option key={l} value={l}>
                  {l}
                </option>
              ))}
            </select>
          </label>
          <label className="block @md:col-span-2 @3xl:col-span-1">
            <span className="eyebrow block">Tình trạng</span>
            <select
              value={d.trangThai}
              onChange={(e) => doi(i, { trangThai: e.target.value })}
              className="input mt-1.5"
            >
              {[...new Set([d.trangThai, ...TRANG_THAI_BUOI])].filter(Boolean).map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
          </label>
          <label className="block @md:col-span-3 @3xl:col-span-1">
            <span className="eyebrow block">Ghi chú</span>
            <input value={d.ghiChu} onChange={(e) => doi(i, { ghiChu: e.target.value })} className="input mt-1.5" />
          </label>
          <div className="flex items-end @md:col-span-1">
            <button
              type="button"
              className="btn btn-danger"
              onClick={() => {
                /*
                  BUỔI ĐANG CÓ VIỆC THÌ HỎI LẠI — anh duyệt 21/12/2026.

                  Bỏ buổi là xoá dòng lịch; việc gắn vào nó KHÔNG mất (khoá
                  ngoại `SetNull`) nhưng rơi khỏi lịch: không còn hiện ở ngày
                  nào, thợ đã nhận cũng không thấy nữa. Trước đó nút này bỏ
                  ngay không hỏi — mà cách người ta hay "dời ngày" nhất lại là
                  bỏ dòng cũ, thêm dòng mới, đúng đường làm rơi việc.
                */
                const n = d.id ? (d.soViec ?? 0) : 0;
                if (
                  n > 0 &&
                  !window.confirm(
                    `Buổi này đang có ${n} đầu việc. Bỏ buổi thì các việc đó không còn hiện ở ngày nào trên lịch (vẫn nằm trong hợp đồng).\n\nMuốn dời ngày thì sửa ô Ngày của buổi này thay vì bỏ dòng.\n\nVẫn bỏ buổi?`,
                  )
                )
                  return;
                setDong((ds) => ds.filter((_, j) => j !== i));
              }}
            >
              Bỏ
            </button>
          </div>
          </div>
          </div>

          {/*
            HAI DẤU CỦA RIÊNG BUỔI NÀY — anh yêu cầu 26/11/2026.

            Vì sao cần: bước hợp đồng là MỘT con số, mà một đám cưới hai ngày
            là HAI dòng việc song song. Trước 26/11, gửi ảnh gốc nhà gái xong
            là hợp đồng nhảy sang "13. Đã gửi ảnh gốc tiệc, chờ Khách chọn"
            trong khi nhà trai còn chưa chụp. Đo cùng ngày: 322 hợp đồng nhánh
            tiệc có từ hai buổi, 18 cái đang nói sai như vậy.

            Nay bước TÍNH RA từ hai dấu này: chỉ lên 13 khi MỌI buổi cùng
            nhánh đã đánh dấu gửi (xem `buocTuDauBuoi`).

            Là ô TICK chứ không phải số bước. Bước 11 "đã giao váy" và 13 "đã
            gửi ảnh gốc" là hai việc khác nhau, không phải một thang tăng dần:
            một buổi có thể đã giao váy mà chưa gửi ảnh gốc, và ngược lại. Gán
            số bước cho buổi thì thợ nhìn thấy hai con số — một của buổi, một
            của hợp đồng — và không biết con nào là thật.
          */}
          <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-sm">
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={d.daGiaoVay}
                onChange={(e) => doi(i, { daGiaoVay: e.target.checked })}
                className="size-4 accent-[var(--accent)]"
              />
              <span>Đã giao váy</span>
            </label>
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={d.daGuiAnhGoc}
                onChange={(e) => doi(i, { daGuiAnhGoc: e.target.checked })}
                className="size-4 accent-[var(--accent)]"
              />
              <span>Đã gửi ảnh gốc</span>
            </label>
          </div>

          {/*
            Ô lý do chỉ hiện khi ngày trống — nó chỉ có nghĩa lúc đó, và server
            cũng xoá lý do ngay khi dòng có ngày trở lại.

            Đây là chỗ dùng nhiều nhất của cột này: khách hoãn cưới thì người
            sửa XOÁ NGÀY ở dòng cũ, ô lý do hiện ra ngay bên dưới để chọn "Đã
            hoãn, chờ ngày mới". Ngày cũ không mất — nhật ký đã ghi lại.
          */}
          {!d.ngay && (
            <div className="grid gap-2 sm:grid-cols-[1fr_15rem] sm:items-end">
              <p className="text-xs text-amber-900">
                Buổi này chưa có ngày, nên nó đứng ở khu “Chờ xếp ngày” của trang Lịch chụp.
              </p>
              <label className="block">
                <span className="eyebrow block">Vì sao chưa có ngày</span>
                <select
                  value={d.lyDoTrong || dsLyDo[0]}
                  onChange={(e) => doi(i, { lyDoTrong: e.target.value })}
                  className="input mt-1.5"
                >
                  {[...new Set([d.lyDoTrong, ...dsLyDo])].filter(Boolean).map((x) => (
                    <option key={x} value={x}>
                      {x}
                    </option>
                  ))}
                </select>
              </label>
            </div>
          )}
        </div>
      ))}

      {loi && <p className="rounded-md border border-red-300 bg-red-50 px-3 py-2 text-sm text-red-800">{loi}</p>}

      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          className="btn"
          onClick={() =>
            setDong((ds) => [
              ...ds,
              {
                ngay: "",
                gio: "",
                loai: loaiDau,
                lyDoTrong: "",
                ghiChu: "",
                trangThai: "Chưa làm",
                daGiaoVay: false,
                daGuiAnhGoc: false,
              },
            ])
          }
        >
          Thêm buổi
        </button>
        {/*
          Nút MỜ ĐI khi không có gì để lưu, và ĐỔI CHỮ khi có — người sửa
          nhìn nút là biết mình đang ở trạng thái nào, không phải nhớ.
        */}
        <button
          type="button"
          className={coDoi ? "btn-primary px-4" : "btn px-4"}
          onClick={luu}
          disabled={dangLuu || !coDoi}
        >
          {dangLuu ? "Đang lưu…" : coDoi ? "Lưu thay đổi" : "Đã lưu"}
        </button>
        {daLuu && <span className="text-sm text-accent">Đã lưu ✓</span>}
        {coDoi && !dangLuu && !daLuu && (
          <span className="text-sm font-medium text-amber-800">Có thay đổi chưa lưu</span>
        )}
        <span className="text-xs text-fg-faint">
          Chưa biết ngày thì để trống — buổi vẫn được lưu, kèm lý do.
        </span>
      </div>
    </div>
  );
}
