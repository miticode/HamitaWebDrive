"use client";

import type { Dispatch, SetStateAction } from "react";
import type { DongLichMoi } from "@/lib/hopDongChung";
import { Khung, O } from "../ChonDichVu";
import { OGio, ONgay } from "@/components/ONgayGio";

/*
  MỖI DÒNG LỊCH MANG CĂN CƯỚC RIÊNG — sửa 21/12/2026 sau bản soát quy trình.

  Trước đó mọi thứ trỏ vào lịch bằng VỊ TRÍ: dòng dịch vụ thứ i giữ "các dòng
  lịch từ vị trí X", đầu việc giữ "buổi số 2". Bỏ một dòng lịch là mọi vị trí
  phía sau dồn lên một nấc — đo trên web thật: bỏ buổi "Chụp hình cổng" thì
  việc ảnh cổng nhảy sang nhà gái, việc Vu Quy nhảy sang nhà trai, việc Tân
  Hôn rơi khỏi lịch. Lưu lúc đó là thợ bị xếp sai ngày.

  Giờ trỏ bằng `uid`, không bao giờ đổi. Dòng do một gói sinh ra còn ghi
  `chu` (uid dòng dịch vụ) và `k` (buổi thứ mấy của gói) — gói tìm lại buổi
  của mình theo hai thứ đó, nên dòng khác thêm bớt thế nào cũng không lệch.

  Ba trường này CHỈ SỐNG TRONG FORM, bóc ra trước khi gửi lên máy chủ.
*/
export type DongLichForm = DongLichMoi & {
  uid: string;
  chu?: string;
  k?: number;
  /**
   * Dòng dịch vụ KHÁC dùng chung buổi này — anh chốt 23/12/2026. Gói chịu lạy
   * khai "nhà gái" thì mượn buổi nhà gái của gói chụp đã có, không đẻ thêm
   * một dòng "nhà gái" thứ hai. Xem `sinhLichChoGoi`.
   */
  muon?: { chu: string; k: number }[];
};

/** Dòng lịch này có phải buổi thứ `k` của dòng dịch vụ `uidDong` — chủ hay mượn. */
export const laBuoiCua = (l: DongLichForm, uidDong: string, k: number): boolean =>
  (l.chu === uidDong && l.k === k) || !!l.muon?.some((m) => m.chu === uidDong && m.k === k);

let dem = 0;
export const taoUid = () => `u${++dem}-${Math.random().toString(36).slice(2, 8)}`;

/** Bóc ba trường chỉ form dùng trước khi gửi lên máy chủ. */
export const boPhanForm = (l: DongLichForm): DongLichMoi => ({
  ngay: l.ngay,
  gio: l.gio,
  loai: l.loai,
  lyDoTrong: l.lyDoTrong,
  ghiChu: l.ghiChu,
  hienThi: l.hienThi,
});

export const dongLichTrang = (loai: string): DongLichForm => ({
  uid: taoUid(),
  ngay: "",
  gio: "",
  loai,
  lyDoTrong: "",
  ghiChu: "",
  hienThi: "",
});

/*
  KHỐI LỊCH CHỤP trong form lập hợp đồng — tách khỏi FormHopDongMoi 22/11/2026.

  Khối sạch nhất của bước ba: chỉ sáu thứ từ cha, và cả sáu đều là dữ liệu
  của chính nó. Không chạm tới khách, dịch vụ, tiền hay đầu việc.

  KHÔNG đổi một dòng logic nào — mã, lớp CSS, chữ, thứ tự y nguyên.
*/
export function KhoiLichChup({
  lich,
  setLich,
  dsLoai,
  dsLyDo,
  loaiDau,
  ngayChupChuaCoLich,
  soViecCuaBuoi,
}: {
  lich: DongLichForm[];
  setLich: Dispatch<SetStateAction<DongLichForm[]>>;
  /** Loại buổi để đổ vào ô chọn, đọc từ bảng LoaiBuoi. */
  dsLoai: readonly { ten: string; maAlbum: string | null }[];
  /** Lý do một buổi chưa có ngày — "Khách chưa chốt ngày", "Đã hoãn"… */
  dsLyDo: string[];
  /** Loại buổi mặc định cho dòng mới. */
  loaiDau: string;
  /** Ngày chụp đã gõ ở dòng dịch vụ mà lịch chưa có — để bấm lấy sang một lượt. */
  ngayChupChuaCoLich: string[];
  /** Bao nhiêu đầu việc đang trỏ vào buổi này — để nút Bỏ hỏi lại. */
  soViecCuaBuoi: (uid: string) => number;
}) {
  const boBuoi = (l: DongLichForm) => {
    /*
      Bỏ buổi đang có việc thì HỎI LẠI — 21/12/2026. Việc không mất, nhưng
      chuyển về "Làm sau, không ra buổi": không ai thấy nó trên lịch ngày nào.
    */
    const n = soViecCuaBuoi(l.uid);
    if (
      n > 0 &&
      !window.confirm(
        `Buổi này đang có ${n} đầu việc. Bỏ buổi thì các việc đó chuyển về “Làm sau, không ra buổi” — không hiện ở ngày nào trên lịch.\n\nVẫn bỏ buổi?`,
      )
    )
      return;
    setLich((ds) => ds.filter((x) => x.uid !== l.uid));
  };
  return (
        <Khung
          ten="Lịch chụp"
          sac="lich"
          bieuTuong="/quan-ly/lich"
          chu="Mỗi buổi quay/chụp một dòng. Chưa biết ngày thì cứ chọn loại buổi và để trống ngày — buổi vẫn được lưu."
        >
          {ngayChupChuaCoLich.length > 0 && (
            <button
              type="button"
              className="btn mb-3"
              onClick={() =>
                setLich((ds) => [
                  ...ds,
                  ...ngayChupChuaCoLich.map((ngay) => ({ ...dongLichTrang(loaiDau), ngay })),
                ])
              }
            >
              Lấy {ngayChupChuaCoLich.length} ngày chụp ở trên vào lịch
            </button>
          )}

          <div className="grid gap-3">
            {lich.map((l, i) => (
              <div
                key={l.uid}
                className={`grid gap-3 rounded-lg ${
                  l.ngay ? "" : "border border-amber-300 bg-amber-50 p-3"
                }`}
              >
              <div className="grid gap-3 sm:grid-cols-[9rem_6rem_11rem_1fr_auto]">
                <O nhan="Ngày">
                  <ONgay
                    value={l.ngay}
                    onChange={(v) => setLich((ds) => ds.map((x, j) => (i === j ? { ...x, ngay: v } : x)))}
                    className="input"
                  />
                </O>
                <O nhan="Giờ">
                  <OGio
                    value={l.gio}
                    onChange={(v) => setLich((ds) => ds.map((x, j) => (i === j ? { ...x, gio: v } : x)))}
                    className="input tabular-nums"
                  />
                </O>
                <O nhan="Loại">
                  <select
                    value={l.loai}
                    onChange={(e) => setLich((ds) => ds.map((x, j) => (i === j ? { ...x, loai: e.target.value } : x)))}
                    className="input"
                  >
                    {dsLoai.map(({ ten: x }) => (
                      <option key={x} value={x}>
                        {x}
                      </option>
                    ))}
                  </select>
                </O>
                <O nhan="Ghi chú">
                  <input
                    value={l.ghiChu}
                    onChange={(e) => setLich((ds) => ds.map((x, j) => (i === j ? { ...x, ghiChu: e.target.value } : x)))}
                    className="input"
                  />
                </O>
                <div className="flex items-end">
                  <button type="button" className="btn btn-danger" onClick={() => boBuoi(l)}>
                    Bỏ
                  </button>
                </div>
              </div>

              {/*
                Buổi ĐÃ CHỌN LOẠI mà chưa có ngày thì vẫn lưu (anh chốt
                19/11/2026) — ba tình huống: gói prewedding đặt trước chưa chốt
                ngày, trọn gói mà chưa chụp prewedding, và hoãn ngày cưới.

                Ô lý do chỉ hiện khi ngày trống, vì nó chỉ có nghĩa lúc đó. Hai
                lý do khác nhau ở việc phải làm: chưa chốt thì gọi nhắc, còn đã
                hoãn thì phải báo lại ekip đã xếp người và váy.
              */}
              {!l.ngay && (
                <div className="grid gap-3 sm:grid-cols-[1fr_15rem] sm:items-end">
                  <p className="text-xs text-amber-900">
                    Buổi này sẽ lưu là <strong>chưa có ngày</strong>. Nó đứng ở khu “Chờ xếp ngày” của
                    trang Lịch chụp cho tới khi ai đó điền ngày.
                  </p>
                  <O nhan="Vì sao chưa có ngày">
                    <select
                      value={l.lyDoTrong || dsLyDo[0]}
                      onChange={(e) =>
                        setLich((ds) => ds.map((x, j) => (i === j ? { ...x, lyDoTrong: e.target.value } : x)))
                      }
                      className="input"
                    >
                      {dsLyDo.map((x) => (
                        <option key={x} value={x}>
                          {x}
                        </option>
                      ))}
                    </select>
                  </O>
                </div>
              )}
              </div>
            ))}
          </div>

          <button
            type="button"
            className="btn mt-3"
            onClick={() => setLich((ds) => [...ds, dongLichTrang(loaiDau)])}
          >
            Thêm dòng lịch
          </button>
        </Khung>
  );
}
