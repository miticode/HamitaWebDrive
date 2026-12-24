import Link from "next/link";
import { notFound } from "next/navigation";
import { getPrisma } from "@/lib/db";
import { MUI_GIO } from "@/lib/constants";
import { TEN_LOAI, laLoaiDichVu } from "@/lib/dichVuChung";
import { ngayVN } from "@/lib/hopDongChung";
import { khoaCuaToi, tenNV, tenTheoMaNV } from "@/lib/hopDongMayChu";
import { albumCuaHopDong } from "@/lib/noiAlbum";
import { albumDungChung } from "@/lib/albumChung";
import { buocTiepTheo, docBuocDayDu, laBuocXong } from "@/lib/buocHopDong";
import type { NguoiDung } from "@/lib/phienNhanVien";
import { DaiTienDo } from "./DaiTienDo";
import { TieuDeKhoi } from "./TieuDeKhoi";
import { Bang, Hang, O, type CotBang } from "../../_ui/Bang";

/*
  HỢP ĐỒNG — BẢN CHO NHÂN VIÊN. Anh yêu cầu 24/12/2026: "đôi khi nhân viên cần
  được xem hợp đồng đó có gói gì, gồm dịch vụ gì… nhưng không được biết nhiều
  về số tiền, thoả thuận".

  Trước đó nhân viên bấm "Mở hợp đồng" (trang album), tên khách ở Lịch hay
  Đầu việc đều bị đá về Tổng quan, trông như web hỏng.

  CHẶN Ở CÂU HỎI DATABASE, KHÔNG CHỈ GIẤU Ở GIAO DIỆN (nguyên tắc 3): mọi
  `select` dưới đây liệt kê từng ô được phép. Không có ô tiền nào (đơn giá,
  thành tiền, tổng, đã thu, còn lại, khuyến mãi, phiếu thu, tiền công của
  việc, tiền thu thêm của việc phát sinh) — nên trong dữ liệu gửi xuống máy
  cũng không có, ai mở công cụ trình duyệt ra xem cũng không thấy.

  CÓ:  gói và từng dòng dịch vụ (tên, mô tả gói, số lượng, ngày chụp, ghi chú
       của dòng), tiến độ, lịch từng buổi, đầu việc và ai làm, album, tên và số
       điện thoại khách — thứ người đi chụp cần trong ngày (trang Lịch vốn đã
       cho nhân viên thấy số điện thoại).
  KHÔNG: ghi chú chung của hợp đồng — đo 24/12 đó là chỗ sale ghi thoả thuận
       ("đã tư vấn nâng cấp hc 500k… đợi khách chốt", "tặng bóng số").
       Ghi chú của TỪNG DÒNG thì giữ, vì phần lớn là việc của ngày chụp ("Ngày
       nhà gái", "đi sớm", "9h sáng đi cùng cr đến Châu Đốc") — nhưng che số
       tiền lẫn trong đó, xem `cheTien`.
*/

const COT = {
  ngayChup: { ten: "Ngày chụp" },
  muc: { ten: "Mục", chinh: true, lop: "min-w-64" },
  sl: { ten: "SL", phai: true },
} satisfies Record<string, CotBang>;

const NGAY = new Intl.DateTimeFormat("vi-VN", { timeZone: MUI_GIO, day: "2-digit", month: "2-digit", year: "numeric" });

/**
 * Che số tiền viết lẫn trong ghi chú: "Váy 700k trừ vest sui", "phát sinh
 * 1.500.000đ", "cọc 2tr". Chỉ bắt số có đơn vị tiền hoặc có dấu chấm ngăn
 * hàng nghìn — số trơn như "100 file", "15x21cm", ngày "23/1" thì để nguyên,
 * vì đoán bừa là che mất cả việc của ngày chụp.
 */
function cheTien(s: string): string {
  return s
    .replace(/\d[\d.,]*\s*(k|K|đ|Đ|vnđ|vnd|VND|tr|triệu|nghìn|ngàn)(?![\p{L}])/gu, "…")
    .replace(/\d{1,3}(\.\d{3})+/g, "…");
}

export async function XemChoNhanVien({ id, nguoi }: { id: string; nguoi: NguoiDung }) {
  const prisma = getPrisma();
  const [hd, bangTen, album, dungChung, cacBuoc] = await Promise.all([
    prisma.hopDong.findUnique({
      where: { id },
      select: {
        id: true,
        maHD: true,
        tenKhach: true,
        loaiDV: true,
        ngayDat: true,
        trangThai: true,
        buoc: true,
        diaChi: true,
        khachHang: { select: { ten: true, soDienThoai: true } },
        chiTiet: {
          where: { matBenAppSheet: null },
          orderBy: [{ ngayChup: { sort: "asc", nulls: "last" } }, { taoLuc: "asc" }],
          select: { id: true, loai: true, ngayChup: true, tenDV: true, maDV: true, chiTiet: true, soLuong: true, ghiChu: true },
        },
        lich: {
          where: { matBenAppSheet: null },
          orderBy: [{ ngay: { sort: "asc", nulls: "last" } }, { gio: "asc" }],
          select: { id: true, ngay: true, gio: true, loai: true, ghiChu: true, trangThai: true },
        },
        congViec: {
          where: { matBenAppSheet: null },
          orderBy: [{ thoiHan: { sort: "asc", nulls: "last" } }, { loai: "asc" }],
          select: { id: true, loai: true, nguoiPhuTrachMaNV: true, trangThai: true, thoiHan: true, laPhatSinh: true, ghiChu: true },
        },
      },
    }),
    tenTheoMaNV(),
    albumCuaHopDong(id),
    albumDungChung(id),
    docBuocDayDu(),
  ]);
  if (!hd) notFound();

  const khoaToi = khoaCuaToi(nguoi)?.toLowerCase() ?? null;
  const buocSau = buocTiepTheo(cacBuoc, hd.trangThai);
  const xongNhanh = laBuocXong(cacBuoc, hd.trangThai);
  const sdt = hd.khachHang?.soDienThoai;

  return (
    <div className="max-w-5xl">
      <Link href="/quan-ly/lich" className="eyebrow transition hover:text-accent">← Lịch chụp</Link>
      <h1 className="mt-3 font-display text-[1.75rem] font-medium text-balance">
        {hd.tenKhach || hd.khachHang?.ten || hd.maHD}
      </h1>
      <p className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-fg-muted">
        {hd.loaiDV && <span>{hd.loaiDV}</span>}
        {hd.ngayDat && (
          <>
            <span aria-hidden>·</span>
            <span>đặt {ngayVN(hd.ngayDat)}</span>
          </>
        )}
        {sdt && (
          <>
            <span aria-hidden>·</span>
            <a href={`tel:${sdt}`} className="tabular-nums underline-offset-2 hover:text-accent hover:underline">
              {sdt}
            </a>
          </>
        )}
        {hd.diaChi && (
          <>
            <span aria-hidden>·</span>
            <span>{hd.diaChi}</span>
          </>
        )}
      </p>
      <p className="mt-1 text-xs text-fg-faint">
        {hd.maHD} · bản cho nhân viên — tiền và thoả thuận của hợp đồng chỉ quản lý, sale xem được.
      </p>

      <div className="mt-4">
        <DaiTienDo
          buoc={hd.buoc}
          tenBuoc={hd.trangThai}
          buocSau={buocSau?.ten ?? null}
          aiLo={buocSau?.trachNhiem ?? null}
          xongNhanh={xongNhanh && !!buocSau}
        />
      </div>

      <div className="mt-8 grid gap-8 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <section data-sac="dich-vu" className="min-w-0">
          <TieuDeKhoi bieuTuong="/quan-ly/dich-vu" ten="Gói, dịch vụ, trang phục" so={hd.chiTiet.length} />
          <Bang lop="mt-3" cot={Object.values(COT)} trong="Chưa có dòng nào.">
            {hd.chiTiet.map((c) => (
              <Hang key={c.id} lop="align-top">
                <O cot={COT.ngayChup} lop="whitespace-nowrap text-fg-muted tabular-nums">
                  {ngayVN(c.ngayChup) || "—"}
                </O>
                <O cot={COT.muc}>
                  {c.loai && laLoaiDichVu(c.loai) && (
                    <span className="text-xs text-fg-faint">{TEN_LOAI[c.loai]}</span>
                  )}
                  <span className="block font-medium">{c.tenDV ?? c.maDV ?? "—"}</span>
                  {c.chiTiet && c.chiTiet !== c.tenDV && (
                    <span className="mt-0.5 block text-xs leading-relaxed whitespace-pre-line text-fg-muted">
                      {c.chiTiet}
                    </span>
                  )}
                  {c.ghiChu && (
                    <span className="mt-1 block rounded-sm bg-amber-50 px-1.5 py-1 text-xs text-amber-900">
                      {cheTien(c.ghiChu)}
                    </span>
                  )}
                </O>
                <O cot={COT.sl} lop="tabular-nums">
                  {c.soLuong}
                </O>
              </Hang>
            ))}
          </Bang>
        </section>

        <div className="grid min-w-0 content-start gap-8">
          <section data-sac="lich">
            <TieuDeKhoi bieuTuong="/quan-ly/lich" ten="Lịch chụp" so={hd.lich.length} />
            {hd.lich.length === 0 ? (
              <p className="mt-2 text-sm text-fg-muted">Chưa có buổi nào.</p>
            ) : (
              <ul className="mt-3 divide-y divide-line rounded-md border border-line bg-bg-raised text-sm">
                {hd.lich.map((l) => (
                  <li key={l.id} className="flex items-baseline gap-3 px-4 py-2.5">
                    <span className="w-24 shrink-0 text-fg-muted tabular-nums">
                      {ngayVN(l.ngay) || "—"}
                      {l.gio && <span className="block text-xs">{l.gio}</span>}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="font-medium">{l.loai ?? "Buổi chụp"}</span>
                      {l.ghiChu && <span className="block text-xs text-fg-muted">{cheTien(l.ghiChu)}</span>}
                    </span>
                    {l.trangThai && <span className="shrink-0 text-xs text-fg-muted">{l.trangThai}</span>}
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section data-sac="viec">
            <TieuDeKhoi bieuTuong="/quan-ly/cong-viec" ten="Đầu việc" so={hd.congViec.length} />
            {hd.congViec.length === 0 ? (
              <p className="mt-2 text-sm text-fg-muted">Chưa có đầu việc nào.</p>
            ) : (
              <ul className="mt-3 divide-y divide-line rounded-md border border-line bg-bg-raised text-sm">
                {hd.congViec.map((v) => {
                  const cuaToi = !!khoaToi && v.nguoiPhuTrachMaNV?.toLowerCase() === khoaToi;
                  return (
                    <li key={v.id} className="flex items-baseline gap-3 px-4 py-2.5">
                      <span className="min-w-0 flex-1">
                        <span className="font-medium">{v.loai ?? "—"}</span>
                        {v.laPhatSinh && <span className="ml-1.5 text-xs text-fg-faint">phát sinh</span>}
                        <span className={`block text-xs ${cuaToi ? "font-medium text-[var(--accent-chu)]" : "text-fg-muted"}`}>
                          {cuaToi ? "Anh chị" : (tenNV(bangTen, v.nguoiPhuTrachMaNV) ?? "Chưa giao")}
                          {v.thoiHan ? ` · hạn ${ngayVN(v.thoiHan)}` : ""}
                        </span>
                        {v.ghiChu && <span className="block text-xs text-fg-muted">{cheTien(v.ghiChu)}</span>}
                      </span>
                      <span className="shrink-0 text-xs text-fg-muted">{v.trangThai ?? "—"}</span>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>

          <section data-sac="album">
            <TieuDeKhoi bieuTuong="/admin" ten="Album ảnh" so={album.length + dungChung.length} />
            {album.length + dungChung.length === 0 ? (
              <p className="mt-2 text-sm text-fg-muted">Chưa có album nào.</p>
            ) : (
              <ul className="mt-3 divide-y divide-line rounded-md border border-line bg-bg-raised text-sm">
                {album.map((a) => (
                  <li key={a.id} className="px-4 py-2.5">
                    <Link href={`/admin/${a.slug}`} className="font-medium hover:text-accent">
                      {a.ten}
                    </Link>
                    <span className="block text-xs text-fg-muted">
                      {a.xongLuc ? `Khách báo chọn xong ${NGAY.format(a.xongLuc)}` : "Khách chưa báo chọn xong"}
                      {` · ${a.soTim} tấm chọn in`}
                    </span>
                  </li>
                ))}
                {dungChung.map((a) => (
                  <li key={a.id} className="px-4 py-2.5">
                    <Link href={`/admin/${a.slug}`} className="font-medium hover:text-accent">
                      {a.title}
                    </Link>
                    <span className="block text-xs text-fg-muted">
                      Album dùng chung{a.thuMuc.length ? ` · ${a.thuMuc.join(", ")}` : ""}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
