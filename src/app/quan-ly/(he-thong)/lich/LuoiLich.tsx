"use client";

import Link from "next/link";
import { useMemo, useRef, useState } from "react";
import { ngayVN } from "@/lib/hopDongChung";
import {
  LOP_NHOM,
  TEN_NHOM,
  THU_TU_NHOM,
  nhomCuaBuoi,
  type BuoiLich,
  type ViecBuoi,
} from "@/lib/lichChung";
import { NutSuaViecLich, NutThemViecLich } from "./NutViecLich";
import { NutViec, type NhanVienGon } from "../cong-viec/NutViec";
import {
  NutPhatSinh,
  NutXoaPhatSinh,
  type LoaiPhatSinh,
} from "../hop-dong/[id]/NutPhatSinh";
import { tien } from "@/lib/constants";
import { TenViec } from "../_ui/TenViec";
import { phatSinhCanDuyet } from "@/lib/phatSinh";

const THU = ["T2", "T3", "T4", "T5", "T6", "T7", "CN"];

/** Bao nhiêu chip hiện trong một ô trước khi gom phần còn lại vào "+N". */
const CHIP_MOI_O = 3;
/*
  Điện thoại hiện TỚI 5 buổi mỗi ô, như Lark (ảnh anh gửi 22/12/2026). Ô điện
  thoại hẹp nhưng CAO — cả màn hình chỉ là lưới — nên chỗ dư nằm theo chiều
  dọc. Máy tính giữ 3: ô ở đó thấp, thêm hàng là lưới dài quá màn.
*/
const CHIP_DIEN_THOAI = 5;

/*
  LƯỚI LỊCH KIỂU LARK — anh yêu cầu 15/11/2026.

  Khác bản cũ ở ba chỗ, đều là chỗ anh chỉ trong ảnh Lark:

    1. Chip có MÀU theo loại buổi, nhìn một cái biết hôm đó makeup hay chụp.
    2. BẤM VÀO NGÀY thì danh sách buổi hôm đó hiện ngay dưới lưới. Trước đây
       ô chỉ hiện được ba dòng chữ cắt cụt, buổi thứ tư trở đi không có cách
       nào đọc.
    3. Lưới chạy CẢ TRÊN ĐIỆN THOẠI. Bản cũ giấu lưới dưới 768px vì "mỗi ô
       còn 40px, đọc không ra chữ nào" — đúng, nhưng Lark giải chuyện đó bằng
       chính mục 2: ô nhỏ chỉ để NHÌN ra ngày nào dày, còn đọc thì ở panel.

  CHẠY Ở TRÌNH DUYỆT, không phải máy chủ. Cả tháng đã tải sẵn trong một lần
  truy vấn rồi, nên bấm ngày chỉ là lọc lại mảng có sẵn: đổi ngày là tức thì,
  và không đánh thức database thêm lần nào (nguyên tắc 53 — Neon tính tiền
  theo thời gian database thức).
*/
export function LuoiLich({
  ds,
  thang,
  nay,
  moHopDong,
  laQuanLy,
  nhanVien,
  quanTri,
  maToi,
  loaiPhatSinh,
}: {
  ds: BuoiLich[];
  /** "YYYY-MM" đang xem. */
  thang: string;
  /** Hôm nay theo giờ studio, "YYYY-MM-DD". */
  nay: string;
  /** Người này có được mở hợp đồng không — không thì tên khách là chữ trơn. */
  moHopDong: boolean;
  /** Quản lý mới thêm/sửa được việc tự tay ghi vào lịch (anh chốt 20/11/2026). */
  laQuanLy: boolean;
  /** Nhân viên còn làm, để ô chọn người của từng đầu việc có cái mà bày. */
  nhanVien: NhanVienGon[];
  /**
   * Danh mục việc phát sinh — anh yêu cầu 01/12/2026 ("nhân viên có thể tự
   * thêm việc phát sinh trên đầu việc có tên mình"). Rỗng thì không hiện nút.
   */
  loaiPhatSinh: LoaiPhatSinh[];
  quanTri: boolean;
  /** Mã của chính người đang xem — người thường chỉ nhận việc về mình. */
  maToi: string | null;
}) {
  /*
    Mặc định mở ngày hôm nay, nhưng chỉ khi hôm nay nằm trong tháng đang xem.
    Lật sang tháng khác mà vẫn mở một ngày của tháng cũ thì panel nói một
    đằng, lưới nói một nẻo.
  */
  const [ngayChon, setNgayChon] = useState<string | null>(() => (nay.startsWith(thang) ? nay : null));

  /*
    Đổi tháng thì chọn lại — `thang` là prop, không tự reset theo state.

    Chỉnh NGAY TRONG RENDER theo mẫu "chỉnh state khi prop đổi" của React chứ
    không qua `useEffect`: effect thì lưới vẽ xong một lượt với ngày của tháng
    cũ rồi mới vẽ lại đúng, người dùng thấy một nhịp nháy. Mốc so là một chuỗi
    ghép nên so theo GIÁ TRỊ, không lo mỗi render một tham chiếu mới.
  */
  const moc = `${thang}|${nay}`;
  const [mocTruoc, setMocTruoc] = useState(moc);
  if (moc !== mocTruoc) {
    setMocTruoc(moc);
    setNgayChon(nay.startsWith(thang) ? nay : null);
  }

  const theoNgay = useMemo(() => {
    const m = new Map<string, BuoiLich[]>();
    for (const l of ds) {
      if (!l.ngay) continue;
      const co = m.get(l.ngay);
      if (co) co.push(l);
      else m.set(l.ngay, [l]);
    }
    return m;
  }, [ds]);

  const [nam, thangSo] = thang.split("-").map(Number);
  const soNgay = new Date(Date.UTC(nam, thangSo, 0)).getUTCDate();
  /* Thứ Hai đứng đầu tuần như lịch Việt Nam: Chủ nhật (0) đẩy xuống cuối. */
  const troTruoc = (new Date(Date.UTC(nam, thangSo - 1, 1)).getUTCDay() + 6) % 7;

  /*
    Ô của lưới: ngày trong tháng, cộng ngày tháng trước lấp đầu tuần đầu và
    ngày tháng sau lấp cuối tuần cuối — anh yêu cầu 23/12/2026 ("hiện tiếp
    ngày của tháng sau lên luôn chứ không chừa trống"). Trang đã đọc buổi
    theo đúng khoảng này.
  */
  const dauLuoi = Date.UTC(nam, thangSo - 1, 1) - troTruoc * 86_400_000;
  const oLuoi = Array.from({ length: Math.ceil((troTruoc + soNgay) / 7) * 7 }, (_, i) => {
    const d = new Date(dauLuoi + i * 86_400_000);
    return {
      ngay: d.toISOString().slice(0, 10),
      so: d.getUTCDate(),
      thangSo: d.getUTCMonth() + 1,
      ngoai: i < troTruoc || i >= troTruoc + soNgay,
    };
  });

  const cuaNgay = ngayChon ? (theoNgay.get(ngayChon) ?? []) : [];

  /*
    Bao nhiêu đầu việc của buổi này chưa có người.

    Con số này mới là thứ quản lý mở lịch ra để tìm — danh sách việc thì dài,
    mà câu hỏi của họ chỉ là "nhà này đủ người chưa". In nó ngay cạnh tiêu đề
    khối, trước khi phải đọc từng dòng.
  */
  const chuaGiao = (l: BuoiLich) => l.viec.filter((v) => !v.nguoiPhuTrachMaNV).length;

  /*
    VIỆC PHÁT SINH ĐỨNG DƯỚI ĐÚNG VIỆC ĐẺ RA NÓ — anh yêu cầu 01/12/2026.

    Ba hàm dưới đây làm cùng một việc với `KhoiViec` ở trang hợp đồng, chỉ
    khác chỗ dữ liệu vào. Không tách ra dùng chung vì hai bên nhận hai kiểu
    khác nhau (`ViecBuoi` và `ViecHopDong`), mà gộp kiểu lại thì trang lịch
    phải mang theo mấy trường nó không dùng tới.
  */

  /** Việc đứng ở hàng chính: việc trong gói, và phát sinh đã mất việc gốc. */
  const chinhCuaBuoi = (l: BuoiLich) => {
    const coTrongBuoi = new Set(l.viec.map((v) => v.id));
    return l.viec.filter((v) => !v.viecGocId || !coTrongBuoi.has(v.viecGocId));
  };

  /** Phát sinh của một đầu việc cụ thể. */
  const conCuaViec = (l: BuoiLich, gocId: string) =>
    l.viec.filter((v) => v.viecGocId === gocId);

  /*
    Việc này có ghi tên người đang xem không.

    Quản lý thì luôn đúng — họ thêm được vào mọi việc. Người thường phải khớp
    mã, so sau khi hạ chữ thường vì mã bên AppSheet viết mỗi nơi một kiểu
    ("Lqk1502" và "LQK1502" là một người).

    Đây CHỈ để giấu nút cho đỡ bấm nhầm. Chặn thật nằm trong
    `themPhatSinhAction`: nó đọc lại việc gốc từ database rồi mới quyết
    (nguyên tắc 3).
  */
  const cuaToi = (v: ViecBuoi) =>
    quanTri ||
    (!!maToi &&
      !!v.nguoiPhuTrachMaNV &&
      v.nguoiPhuTrachMaNV.trim().toLowerCase() === maToi.trim().toLowerCase());
  const panel = useRef<HTMLDivElement>(null);

  /*
    Bấm ngày thì kéo panel vào tầm nhìn — trên điện thoại panel nằm dưới cả
    lưới sáu hàng, không kéo thì bấm xong tưởng như không có gì xảy ra.
    `block: "nearest"` nên panel đang thấy rồi thì màn hình đứng yên.
  */
  const chonNgay = (ngay: string) => {
    setNgayChon(ngay);
    requestAnimationFrame(() => panel.current?.scrollIntoView({ behavior: "smooth", block: "nearest" }));
  };

  return (
    <>
      {/*
        Trên điện thoại lưới TRÀN HAI MÉP màn hình (bù lề `px-5` của main) — thêm
        40px cho bảy cột, mỗi ô rộng ~53px thay vì ~47px. Anh yêu cầu 22/12/2026
        "lịch chụp ở mobile rộng to và dễ nhìn".
      */}
      {/*
        Điện thoại: KHÔNG kẻ ô (giống Lark) — đường kẻ 1px giữa bảy cột hẹp ăn
        mất chỗ chữ và làm lưới rối; chỉ giữ một vạch mảnh trên mỗi tuần.
      */}
      <div className="mt-4 grid grid-cols-7 overflow-hidden border-y border-line max-sm:-mx-5 max-sm:bg-bg-raised sm:mt-5 sm:gap-px sm:rounded-md sm:border-x sm:bg-line">
        {THU.map((t) => (
          /* Hàng thứ trong tuần mang sắc "lịch" (chàm) — nguyên tắc 70. */
          <div key={t} className="bg-[var(--sac-nhat,var(--bg-soft))] px-1 py-1.5 text-center text-[11px] font-semibold text-[var(--sac,var(--fg-muted))] sm:text-xs">
            {t}
          </div>
        ))}
        {oLuoi.map((o) => {
          const ngay = o.ngay;
          const cua = theoNgay.get(ngay) ?? [];
          const laNay = ngay === nay;
          const dangChon = ngay === ngayChon;
          return (
            <button
              key={ngay}
              type="button"
              onClick={() => chonNgay(ngay)}
              aria-pressed={dangChon}
              /*
                `flex flex-col justify-start`: thẻ <button> mặc định căn nội dung
                vào GIỮA theo chiều dọc — ô cao 138px mà ít buổi thì số ngày tụt
                xuống giữa ô, mỗi ô một độ cao (đo 22/12/2026).
              */
              className={`flex min-h-32 cursor-pointer flex-col justify-start border-t border-line px-0.5 pt-1.5 pb-2 text-left transition sm:min-h-24 sm:border-t-0 sm:p-1.5 ${
                dangChon
                  ? "bg-[var(--sac-nhat,var(--accent-soft))] ring-2 ring-[var(--sac,var(--accent))] ring-inset"
                  : o.ngoai
                    /* Ngày tháng bên cạnh: nền nhạt hơn một bậc để mắt vẫn thấy ranh giới tháng. */
                    ? "bg-bg-soft/60 hover:bg-bg-soft"
                    : "bg-bg-raised hover:bg-bg-soft"
              }`}
            >
              <span className="flex items-center justify-between gap-1 max-sm:px-1">
                {/* Số ngày to và rõ trên điện thoại — Lark để cỡ này, mắt bám vào nó để dò. */}
                <span
                  className={`text-sm font-medium tabular-nums sm:text-xs sm:font-normal ${
                    laNay
                      /* Chữ `text-bg-raised`, không `text-white`: bản tối
                         sắc chàm là màu SÁNG, chữ trắng trên đó không đọc được. */
                      ? "inline-flex size-6 items-center justify-center rounded-full bg-[var(--sac,var(--accent))] font-semibold text-bg-raised sm:size-5"
                      : dangChon
                        ? "font-semibold text-[var(--sac,var(--accent))]"
                        : o.ngoai
                          ? "text-fg-faint"
                          : "text-fg sm:text-fg-faint"
                  }`}
                >
                  {/* Mùng 1 của tháng bên cạnh ghi kèm tháng ("1/1") cho khỏi lẫn. */}
                  {o.ngoai && o.so === 1 ? `${o.so}/${o.thangSo}` : o.so}
                </span>
                {/*
                  Badge "+N" nằm CẠNH SỐ NGÀY chứ không ở cuối danh sách chip
                  (bản cũ để ở cuối). Ngày dày việc thì ô đã kín chip, một dòng
                  "+5 nữa" ở dưới cùng bị đẩy khuất; ở trên này thì luôn thấy.
                */}
                {cua.length > CHIP_DIEN_THOAI && (
                  <span className="rounded bg-bg-soft px-1 text-[10px] text-fg-muted tabular-nums sm:hidden">
                    +{cua.length - CHIP_DIEN_THOAI}
                  </span>
                )}
                {cua.length > CHIP_MOI_O && (
                  <span className="rounded bg-bg-soft px-1 text-[10px] text-fg-muted tabular-nums max-sm:hidden">
                    +{cua.length - CHIP_MOI_O}
                  </span>
                )}
              </span>
              <span className="mt-1 block space-y-[3px] sm:mt-0.5 sm:space-y-0.5">
                {cua.slice(0, CHIP_MOI_O).map((l) => (
                  <span key={l.id} className={`chip-lich ${LOP_NHOM[nhomCuaBuoi(l)]}`}>
                    {l.tieuDe || l.tenKhach || l.loai || "—"}
                  </span>
                ))}
                {/*
                  Buổi thứ 4–5 chỉ cho điện thoại. Giấu bằng KHUNG BỌC, không đặt
                  `sm:hidden` thẳng lên chip: `.chip-lich` viết ngoài @layer nên
                  `display: block` của nó thắng lớp tiện ích — đo 22/12/2026 thì
                  máy tính vẫn hiện đủ 5 buổi.
                */}
                {cua.length > CHIP_MOI_O && (
                  <span className="block space-y-[3px] sm:hidden">
                    {cua.slice(CHIP_MOI_O, CHIP_DIEN_THOAI).map((l) => (
                      <span key={l.id} className={`chip-lich ${LOP_NHOM[nhomCuaBuoi(l)]}`}>
                        {l.tieuDe || l.tenKhach || l.loai || "—"}
                      </span>
                    ))}
                  </span>
                )}
              </span>
            </button>
          );
        })}
      </div>

      {/* Chú giải màu — không có nó thì tám màu kia chỉ là màu. */}
      <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1.5">
        {THU_TU_NHOM.map((n) => (
          <span key={n} className={`inline-flex items-center gap-1.5 text-[11px] text-fg-muted ${LOP_NHOM[n]}`}>
            <span className="cham-lich" aria-hidden />
            {TEN_NHOM[n]}
          </span>
        ))}
      </div>

      <div ref={panel} className="mt-4 scroll-mt-4 rounded-md border border-line bg-bg-raised">
        {ngayChon ? (
          <>
            <div className="flex flex-wrap items-baseline justify-between gap-2 rounded-t-md border-b border-[var(--sac-vien,var(--line))] bg-[var(--sac-nhat,transparent)] px-4 py-2.5">
              <h2 className="font-semibold text-[var(--sac,var(--fg))]">
                {ngayVN(ngayChon)}
                {ngayChon === nay && (
                  <span className="ml-2 rounded-full bg-[var(--sac)] px-2 py-0.5 text-xs text-bg-raised">hôm nay</span>
                )}
              </h2>
              <span className="flex items-center gap-3">
                <span className="text-xs text-fg-muted tabular-nums">{cuaNgay.length} buổi</span>
                {/*
                  Nút nằm TRONG panel ngày, không ở đầu trang: bấm nó là thêm
                  việc vào đúng ngày đang mở, khỏi phải chọn lại ngày trong form.
                */}
                {laQuanLy && ngayChon && (
                  <NutThemViecLich ngayGoiY={ngayChon} lop="btn btn-gon px-2.5 py-1 text-xs" />
                )}
              </span>
            </div>
            {cuaNgay.length === 0 ? (
              <p className="px-4 py-6 text-center text-sm text-fg-muted">Ngày này chưa có buổi nào.</p>
            ) : (
              <ul className="divide-y divide-line">
                {cuaNgay.map((l) => (
                  <li key={l.id} className={`flex flex-wrap items-start gap-x-3 gap-y-1 px-4 py-2.5 ${LOP_NHOM[nhomCuaBuoi(l)]}`}>
                    <span className="mt-1.5 cham-lich" aria-hidden />
                    <span className="min-w-0 flex-1">
                      <span className="flex flex-wrap items-baseline gap-x-2">
                        {l.gio && <span className="font-medium tabular-nums">{l.gio}</span>}
                        {l.tuThem ? (
                          <span className="font-medium">{l.tieuDe ?? "Việc của tiệm"}</span>
                        ) : l.hopDongId && l.tenKhach ? (
                          <Link href={`/quan-ly/hop-dong/${l.hopDongId}`} className="font-medium hover:text-accent">
                            {l.tenKhach}
                          </Link>
                        ) : (
                          <span className="text-fg-muted">Không gắn hợp đồng</span>
                        )}
                        {l.tuThem && laQuanLy && (
                          <NutSuaViecLich
                            viec={{ id: l.id, ngay: l.ngay, gio: l.gio, tieuDe: l.tieuDe, ghiChu: l.ghiChu, mau: l.mau }}
                          />
                        )}
                        {/*
                          Khách hẹn chụp mà chưa có hợp đồng — anh yêu cầu 23/12/2026.
                          Việc tự thêm không có đầu việc nên không chia được thợ;
                          lập hợp đồng thì gói tự sinh đầu việc như mọi nhà khác.
                        */}
                        {l.tuThem && moHopDong && (
                          <Link
                            href={`/quan-ly/hop-dong/moi?tuLich=${l.id}`}
                            className="text-xs font-medium text-accent underline-offset-2 hover:underline"
                          >
                            Lập hợp đồng
                          </Link>
                        )}
                        {l.soDienThoai && (
                          <a href={`tel:${l.soDienThoai}`} className="text-xs text-fg-muted tabular-nums hover:text-accent">
                            {l.soDienThoai}
                          </a>
                        )}
                      </span>
                      <span className="mt-0.5 flex flex-wrap items-center gap-x-2 text-xs text-fg-muted">
                        <span>{l.tuThem ? "Việc của tiệm" : (l.loai ?? "—")}</span>
                        {l.trangThai && (
                          <>
                            <span aria-hidden>·</span>
                            <span>{l.trangThai}</span>
                          </>
                        )}
                      </span>
                      {l.ghiChu && <span className="mt-0.5 block text-xs text-fg-muted">{l.ghiChu}</span>}

                      {/*
                        ĐẦU VIỆC CỦA BUỔI NÀY — anh yêu cầu 19/11/2026, để
                        quản lý chia người ngay trên lịch thay vì mở sang
                        trang Đầu việc rồi dò lại ngày.

                        Đã bỏ việc hậu kỳ ở máy chủ (`laViecHauKy`): anh chốt
                        "chỉ hiện những việc hôm đó làm".

                        Dùng lại `NutViec` của trang Đầu việc, không dựng ô
                        chọn riêng: hai chỗ cùng gọi `giaoViecAction`, mà cái
                        action đó còn kiểm quyền và ghi nhật ký. Chép ra một
                        bản thứ hai là sớm muộn một bên quên mất một phép kiểm.
                      */}
                      {l.viec.length > 0 && (
                        <div data-sac="viec" className="mt-2 grid gap-1.5 rounded-md border border-[var(--sac-vien)] bg-bg px-3 py-2.5">
                          <p className="eyebrow">
                            Đầu việc <span className="tabular-nums opacity-70">{l.viec.length}</span>
                            {chuaGiao(l) > 0 && (
                              <span className="ml-2 font-medium text-amber-800">
                                {chuaGiao(l)} chưa có người
                              </span>
                            )}
                          </p>
                          {chinhCuaBuoi(l).map((v) => (
                            <div
                              key={v.id}
                              className="flex flex-wrap items-center gap-x-3 gap-y-1.5 border-t border-line pt-1.5 first:border-0 first:pt-0"
                            >
                              <TenViec ten={v.loai ?? "—"} coNguoi={!!v.nguoiPhuTrachMaNV} lop="min-w-28 text-sm" />
                              {v.laPhatSinh && <ChuPhatSinh />}
                              {v.tienCong !== null && (
                                <span className="text-xs text-fg-muted tabular-nums">
                                  {tien(v.tienCong)}đ
                                </span>
                              )}
                              {v.laPhatSinh && v.thuKhach !== null && v.thuKhach > 0 && (
                                <span className="text-xs text-emerald-700 tabular-nums">
                                  thu khách {tien(v.thuKhach)}đ
                                </span>
                              )}
                              <span className="ml-auto flex flex-wrap items-center gap-2">
                                <NutViec
                                  id={v.id}
                                  nguoiPhuTrachMaNV={v.nguoiPhuTrachMaNV}
                                  tenNguoiLam={v.tenNguoiLam}
                                  trangThai={v.trangThai}
                                  nhanVien={nhanVien}
                                  quanTri={quanTri}
                                  maToi={maToi}
                                  canDuyet={phatSinhCanDuyet(v)}
                                />
                                {v.laPhatSinh && cuaToi(v) && <NutXoaPhatSinh id={v.id} />}
                                {/*
                                  NÚT CHỈ HIỆN TRÊN VIỆC GHI TÊN MÌNH — anh yêu cầu
                                  01/12/2026. Quản lý thì thấy ở mọi việc.

                                  Cần `l.hopDongId`: phát sinh phải thuộc một hợp
                                  đồng để tiền có chỗ mà cộng vào. Việc tự thêm vào
                                  lịch (họp, giao hàng) không có hợp đồng nào nên
                                  cũng không có phát sinh.
                                */}
                                {!v.laPhatSinh && l.hopDongId && cuaToi(v) && (
                                  <NutPhatSinh
                                    hopDongId={l.hopDongId}
                                    lichChupId={l.id}
                                    loai={loaiPhatSinh}
                                    viecGocId={v.id}
                                    tenViecGoc={v.loai}
                                  />
                                )}
                              </span>

                              {/*
                                GHI CHÚ chiếm trọn hàng dưới — anh yêu cầu
                                02/12/2026. Thợ gõ khoảng giờ ở đây, nên chỗ
                                hiện lại phải là chỗ họ vừa gõ vào.
                              */}
                              {v.ghiChu && (
                                <span className="w-full text-xs whitespace-pre-line text-fg-muted">
                                  {v.ghiChu}
                                </span>
                              )}

                              {/* Phát sinh của việc này, thụt vào, vạch màu đồng. */}
                              {conCuaViec(l, v.id).map((c) => (
                                <div
                                  key={c.id}
                                  className="ml-1 flex w-full flex-wrap items-center gap-x-3 gap-y-1 border-l-2 border-accent/30 pl-3"
                                >
                                  <TenViec ten={c.loai ?? "—"} coNguoi={!!c.nguoiPhuTrachMaNV} lop="text-sm" />
                                  <ChuPhatSinh />
                                  {c.tienCong !== null && (
                                    <span className="text-xs text-fg-muted tabular-nums">
                                      {tien(c.tienCong)}đ
                                    </span>
                                  )}
                                  {c.thuKhach !== null && c.thuKhach > 0 && (
                                    <span className="text-xs text-emerald-700 tabular-nums">
                                      thu khách {tien(c.thuKhach)}đ
                                    </span>
                                  )}
                                  <span className="ml-auto flex flex-wrap items-center gap-2">
                                    <NutViec
                                      id={c.id}
                                      nguoiPhuTrachMaNV={c.nguoiPhuTrachMaNV}
                                      tenNguoiLam={c.tenNguoiLam}
                                      trangThai={c.trangThai}
                                      nhanVien={nhanVien}
                                      quanTri={quanTri}
                                      maToi={maToi}
                                      canDuyet={phatSinhCanDuyet(c)}
                                    />
                                    {cuaToi(c) && <NutXoaPhatSinh id={c.id} />}
                                  </span>
                                  {c.ghiChu && (
                                    <span className="w-full text-xs whitespace-pre-line text-fg-muted">
                                      {c.ghiChu}
                                    </span>
                                  )}
                                </div>
                              ))}
                            </div>
                          ))}
                        </div>
                      )}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </>
        ) : (
          <p className="px-4 py-8 text-center text-sm text-fg-muted">Bấm một ngày trên lưới để xem các buổi hôm đó.</p>
        )}
      </div>
    </>
  );
}

/** Nhãn nhỏ cạnh tên việc, để phân biệt ngay với việc trong gói. */
function ChuPhatSinh() {
  return (
    <span className="chip-phat-sinh">
      phát sinh
    </span>
  );
}
