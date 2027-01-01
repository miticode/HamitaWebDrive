import Link from "next/link";
import type { Prisma } from "@/generated/prisma/client";
import { getPrisma } from "@/lib/db";
import { homNayStudio, ngayStudio, tien } from "@/lib/constants";
import { batBuocDangNhap, batBuocQuyen, laQuanTri, lapHopDong, xemHopDong } from "@/lib/phienNhanVien";
import { boDau } from "@/lib/dichVuChung";
import { BUOC_CHO_KHACH, ngayVN, tachTrangThai } from "@/lib/hopDongChung";
import { BangDongBo } from "./BangDongBo";
import { ChipLoc, HangLoc, ThanhLoc } from "../_ui/ThanhLoc";
import { NutLapHopDong } from "./NutLapHopDong";
import { ChipTrangThai } from "./ChipTrangThai";
import { ChonLoc } from "./ChonLoc";
import { Bang, Hang, HangNhom, O, type CotBang } from "../_ui/Bang";
import { BieuTuongTrang } from "../_ui/BieuTuongTrang";
import { TenKhach } from "../_ui/TenKhach";
import { OTimTuDong } from "@/components/OTimTuDong";

export const dynamic = "force-dynamic";

type Props = { searchParams: Promise<{ q?: string; tt?: string; loai?: string; no?: string; so?: string }> };

/*
  CỘT CỦA BẢNG HỢP ĐỒNG.

  KHÁCH ĐỨNG ĐẦU, không phải ngày đặt — anh chốt 18/11/2026. Người ta tìm một
  hợp đồng bằng TÊN KHÁCH; ngày đặt chỉ là thứ tra sau khi đã thấy đúng nhà.
  Để ngày ở cột đầu thì mắt lướt danh sách gặp một cột số trước khi gặp thứ
  mình cần. `chinh` cũng vì vậy: trên điện thoại tên khách là tiêu đề thẻ.

  BỎ CỘT "NGÀY ĐẶT" từ 01/01/2027: bảng chia nhóm theo NGÀY LẬP, ngày đứng
  riêng một dòng tiêu đề, nên cột ấy chỉ lặp lại đúng ngày của tiêu đề ở
  93% số dòng. 7% còn lại (ngày đặt ghi khác ngày lập — hợp đồng AppSheet
  ghi lùi ngày, hoặc gõ nhầm như "28/05/2027" cho một hợp đồng lập 28/10)
  hiện thành một dòng nhỏ dưới tên khách.
*/
const COT = {
  khach: { ten: "Khách", chinh: true, lop: "min-w-48" },
  sapChup: { ten: "Sắp chụp" },
  loai: { ten: "Loại" },
  trangThai: { ten: "Trạng thái" },
  tongTien: { ten: "Tổng tiền", phai: true },
  conLai: { ten: "Còn lại", phai: true },
} satisfies Record<string, CotBang>;

const MOI_LUOT = 100;

const THU = ["Chủ nhật", "Thứ Hai", "Thứ Ba", "Thứ Tư", "Thứ Năm", "Thứ Sáu", "Thứ Bảy"];

/** "2027-01-01" → "Thứ Sáu · hôm nay". Tính trên lịch, không dính múi giờ. */
function thuCua(ngay: string, homNay: string): string {
  const [y, m, d] = ngay.split("-").map(Number);
  const thu = THU[new Date(Date.UTC(y, m - 1, d)).getUTCDay()];
  const lech = Math.round((Date.UTC(y, m - 1, d) - Date.parse(`${homNay}T00:00:00Z`)) / 86_400_000);
  return lech === 0 ? `${thu} · hôm nay` : lech === -1 ? `${thu} · hôm qua` : thu;
}

/**
 * Danh sách hợp đồng — bản chép từ AppSheet (giai đoạn song song, xem
 * src/lib/dongBoAppSheet.ts). Ai đăng nhập cũng xem được hết, kể cả tiền:
 * studio chốt 15/09 cho nhân viên xem như sale, chỉ không sửa.
 */
export default async function HopDongPage({ searchParams }: Props) {
  const nguoi = await batBuocDangNhap();
  // Hợp đồng dính tiền và công nợ cả tiệm: chỉ quản lý và sale (anh chốt 21/09/2026).
  batBuocQuyen(xemHopDong(nguoi));
  const duocLap = lapHopDong(nguoi);
  const sp = await searchParams;
  const q = (sp.q ?? "").trim();
  const tt = sp.tt ?? "";
  const loai = sp.loai ?? "";
  const no = sp.no === "1";
  const so = Math.max(MOI_LUOT, Math.floor(Number(sp.so)) || MOI_LUOT);

  const where: Prisma.HopDongWhereInput = { matBenAppSheet: null };
  if (loai) where.loaiDV = loai;
  if (tt === "cho-khach") where.buoc = { in: BUOC_CHO_KHACH };
  else if (/^\d{1,2}$/.test(tt)) where.buoc = Number(tt);
  if (no) where.conLai = { gt: 0 };

  const prisma = getPrisma();
  const [ds, demTrangThai, demLoai, tongNo, lichSapToi] = await Promise.all([
    prisma.hopDong.findMany({
      where,
      select: {
        id: true,
        maHD: true,
        tenKhach: true,
        loaiDV: true,
        ngayDat: true,
        taoLuc: true,
        tongTien: true,
        conLai: true,
        trangThai: true,
        khachHang: { select: { ten: true, soDienThoai: true } },
      },
      /*
        THEO NGÀY LẬP — anh yêu cầu 01/01/2027. `taoLuc` là lúc bấm lập trên
        web, hoặc cột "Ngày tạo" của AppSheet với dòng chép sang (đo 01/01:
        5/5 hợp đồng web có ngày đặt = ngày lập). Không xếp theo `ngayDat`
        nữa: đó là ô gõ tay, gõ nhầm năm là hợp đồng nhảy lên đầu danh sách
        (dòng "Kim anh - kỷ yếu" ghi 28/05/2027 đứng đầu suốt hai tháng).
      */
      orderBy: [{ taoLuc: "desc" }, { maHD: "desc" }],
    }),
    prisma.hopDong.groupBy({ by: ["trangThai"], where: { matBenAppSheet: null }, _count: { _all: true } }),
    prisma.hopDong.groupBy({ by: ["loaiDV"], where: { matBenAppSheet: null }, _count: { _all: true } }),
    prisma.hopDong.aggregate({
      where: { matBenAppSheet: null, conLai: { gt: 0 } },
      _sum: { conLai: true },
      _count: { _all: true },
    }),
    /*
      BUỔI CHỤP SẮP TỚI của từng hợp đồng — anh yêu cầu 18/11/2026.

      MỘT truy vấn gộp cho cả bảng, không phải đọc lịch kèm từng hợp đồng:
      danh sách này lấy cả 2.400 hợp đồng một lượt, kèm lịch vào là 2.400 lần
      đọc thêm. Đo 18/11: chỉ 46 hợp đồng có lịch từ hôm nay trở đi (68 buổi
      trên tổng 1.454), nên bảng tra này nhỏ xíu.

      Chỉ lấy buổi TỪ HÔM NAY TRỞ ĐI. Buổi đã qua không giúp gì cho việc
      chuẩn bị, mà hiện ra thì cột này đầy ngày cũ của 2.400 hợp đồng xong
      từ lâu.
    */
    prisma.lichChup.groupBy({
      by: ["hopDongId"],
      where: { matBenAppSheet: null, ngay: { gte: homNayStudio() } },
      _min: { ngay: true },
    }),
  ]);

  // Tìm bằng máy chủ web chứ không bằng database: database không tìm được "khong dau".
  const tim = boDau(q);
  const soQ = q.replace(/\D/g, "");
  const loc = !q
    ? ds
    : ds.filter(
        (h) =>
          boDau(`${h.maHD} ${h.tenKhach} ${h.khachHang?.ten ?? ""}`).includes(tim) ||
          (soQ.length >= 3 && (h.khachHang?.soDienThoai ?? "").includes(soQ)),
      );
  const hien = loc.slice(0, so).map((h) => ({ ...h, ngayLap: ngayStudio(h.taoLuc) }));
  /* Đếm theo CẢ kết quả lọc, không theo phần đang hiện: ngày cuối trang bị
     "Xem thêm" cắt ngang vẫn phải nói đúng ngày ấy có bao nhiêu hợp đồng. */
  const demNgay = new Map<string, number>();
  for (const h of loc) {
    const n = ngayStudio(h.taoLuc);
    demNgay.set(n, (demNgay.get(n) ?? 0) + 1);
  }
  const homNay = homNayStudio();
  const conLaiLoc = loc.reduce((s, h) => s + Math.max(0, h.conLai), 0);

  const dsTrangThai = demTrangThai
    .filter((d) => d.trangThai)
    .map((d) => ({ ...tachTrangThai(d.trangThai), goc: d.trangThai!, so: d._count._all }))
    .sort((a, b) => (a.buoc ?? 99) - (b.buoc ?? 99));
  const soChoKhach = dsTrangThai.filter((d) => d.buoc !== null && BUOC_CHO_KHACH.includes(d.buoc)).reduce((s, d) => s + d.so, 0);
  const dsLoai = demLoai.filter((d) => d.loaiDV).sort((a, b) => b._count._all - a._count._all);

  const link = (thay: Record<string, string>) => {
    const p = new URLSearchParams({ q, tt, loai, no: no ? "1" : "", ...thay });
    for (const [k, v] of [...p.entries()]) if (!v) p.delete(k);
    return `/quan-ly/hop-dong?${p}`;
  };
  /*
    Hợp đồng nào sắp chụp, và còn mấy ngày nữa.

    Đếm ngày bằng cách trừ hai mốc UTC của chuỗi "YYYY-MM-DD", KHÔNG dùng
    `new Date()` trực tiếp: giờ studio lệch UTC bảy tiếng, nên trừ theo giờ
    máy sẽ ra lệch một ngày với mọi buổi chụp buổi sáng (nguyên tắc 35).
  */
  const sapChup = new Map(
    lichSapToi.filter((x) => x.hopDongId && x._min.ngay).map((x) => [x.hopDongId!, x._min.ngay!]),
  );
  const nay = homNayStudio();
  const conMayNgay = (ngay: string): number =>
    Math.round((Date.parse(`${ngay}T00:00:00Z`) - Date.parse(`${nay}T00:00:00Z`)) / 86_400_000);

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="flex items-center gap-3.5 font-display text-[1.75rem] font-medium">
          <BieuTuongTrang />
          Hợp đồng{" "}
          <span className="rounded-full bg-[var(--sac-nhat)] px-2.5 py-0.5 text-base font-semibold text-[var(--sac)] tabular-nums">
            {loc.length}
          </span>
        </h1>
        {/*
          Nút lập hợp đồng chỉ hiện với người được lập (quản lý + sale, anh chốt
          21/09/2026). Giấu nút CHỈ để đỡ bấm nhầm — chặn thật nằm ở
          `batBuocQuyen(lapHopDong(...))` trong chính trang /hop-dong/moi và
          trong server action (nguyên tắc 3).
        */}
        {duocLap && <NutLapHopDong />}
      </div>
      <BangDongBo quanTri={laQuanTri(nguoi)} />

      <ThanhLoc lop="mt-5">
        <form action="/quan-ly/hop-dong" className="flex flex-wrap items-center gap-2">
          {no && <input type="hidden" name="no" value="1" />}
          <OTimTuDong
            id="tim-hop-dong"
            name="q"
            defaultValue={q}
            placeholder="Tìm tên khách, số điện thoại, mã HĐ…"
            className="min-w-0 flex-1 sm:w-64 sm:flex-none"
          />
          <ChonLoc
            ten="tt"
            nhan="Trạng thái"
            giaTri={tt}
            muc={[
              { giaTri: "", chu: "Mọi trạng thái" },
              { giaTri: "cho-khach", chu: `Đang chờ khách chọn / duyệt (${soChoKhach})` },
              ...dsTrangThai
                .filter((d) => d.buoc !== null)
                .map((d) => ({ giaTri: String(d.buoc), chu: `${d.buoc}. ${d.ten} (${d.so})` })),
            ]}
          />
          <ChonLoc
            ten="loai"
            nhan="Loại"
            giaTri={loai}
            muc={[
              { giaTri: "", chu: "Mọi loại" },
              ...dsLoai.map((d) => ({ giaTri: d.loaiDV!, chu: `${d.loaiDV} (${d._count._all})` })),
            ]}
          />
        </form>

        <HangLoc>
          <ChipLoc href={link({ no: no ? "" : "1" })} bat={no} kieu="canh-bao">
            Còn nợ · {tongNo._count._all} hợp đồng · {tien(tongNo._sum.conLai ?? 0)}đ
          </ChipLoc>
          {(q || tt || loai || no) && (
            <Link
              href="/quan-ly/hop-dong"
              className="text-xs text-fg-muted underline underline-offset-2 hover:text-accent"
            >
              Bỏ lọc
            </Link>
          )}
        </HangLoc>
      </ThanhLoc>

      <Bang
        lop="mt-4"
        cot={Object.values(COT)}
        trong={
          /* Trạng thái rỗng phải có LỐI RA, đừng để người mới kẹt (mục P2-3). */
          <>
            Không có hợp đồng nào khớp bộ lọc.{" "}
            {(q || tt || loai || no) && (
              <Link href="/quan-ly/hop-dong" className="text-accent underline underline-offset-2">
                Bỏ lọc
              </Link>
            )}
          </>
        }
      >
        {hien.flatMap((h, i) => [
          ...(i === 0 || hien[i - 1].ngayLap !== h.ngayLap
            ? [
                <HangNhom key={`ngay-${h.ngayLap}`} soCot={Object.keys(COT).length}>
                  <span className="flex flex-wrap items-baseline gap-x-2.5 gap-y-0.5">
                    <span className="text-base font-semibold tabular-nums text-fg">{ngayVN(h.ngayLap)}</span>
                    <span className="text-sm text-fg-muted">{thuCua(h.ngayLap, homNay)}</span>
                    <span className="text-xs text-fg-faint tabular-nums">
                      {demNgay.get(h.ngayLap) ?? 0} hợp đồng
                    </span>
                  </span>
                </HangNhom>,
              ]
            : []),
          <Hang key={h.id} lop="align-top transition hover:bg-bg-soft">
            <O cot={COT.khach}>
              <TenKhach ten={h.tenKhach || h.khachHang?.ten || h.maHD}>
                <Link href={`/quan-ly/hop-dong/${h.id}`} className="font-medium hover:text-accent">
                  {h.tenKhach || h.khachHang?.ten || h.maHD}
                </Link>
                {h.khachHang?.soDienThoai && (
                  <span className="block text-xs text-fg-faint tabular-nums">{h.khachHang.soDienThoai}</span>
                )}
                {h.ngayDat && h.ngayDat !== h.ngayLap && (
                  <span className="block text-xs text-fg-faint">
                    ngày đặt ghi <span className="tabular-nums">{ngayVN(h.ngayDat)}</span>
                  </span>
                )}
              </TenKhach>
            </O>
            <O cot={COT.sapChup} lop="whitespace-nowrap">
              {(() => {
                const ngay = sapChup.get(h.id);
                if (!ngay) return <span className="text-fg-faint">—</span>;
                const con = conMayNgay(ngay);
                /* Trong tuần tới thì tô vàng: đó là việc cần lo ngay. Xa hơn
                   thì mang sắc "lịch" (chàm) — vẫn là ngày chụp, chỉ chưa gấp. */
                const gan = con <= 7;
                return (
                  <span data-sac="lich" className={gan ? "font-medium text-amber-800" : "text-[var(--sac)]"}>
                    <span className="tabular-nums">{ngayVN(ngay)}</span>
                    {/*
                      "còn 3 ngày" xuống dòng riêng trong bảng, nhưng trên thẻ
                      điện thoại thì nằm ngay sau ngày — `inline md:block`.
                      Để `block` cả hai nơi thì ô trên thẻ cao gấp đôi mà chỉ
                      chứa hai chữ.
                    */}
                    <span className="ml-1.5 text-xs md:ml-0 md:block">
                      {con === 0 ? "hôm nay" : con === 1 ? "ngày mai" : `còn ${con} ngày`}
                    </span>
                  </span>
                );
              })()}
            </O>
            <O cot={COT.loai} lop="whitespace-nowrap">
              {/* Viên tím = sắc "dịch vụ" (nguyên tắc 70). */}
              {h.loaiDV && (
                <span
                  data-sac="dich-vu"
                  className="inline-flex rounded-full bg-[var(--sac-nhat)] px-2.5 py-0.5 text-xs font-medium text-[var(--sac)]"
                >
                  {h.loaiDV}
                </span>
              )}
            </O>
            <O cot={COT.trangThai}>
              <ChipTrangThai trangThai={h.trangThai} />
            </O>
            {/* Tổng tiền mang sắc "tiền" (xanh lá); cột còn nợ bên cạnh vẫn là
                màu TRẠNG THÁI (vàng = khách còn nợ). */}
            <O cot={COT.tongTien} lop="whitespace-nowrap tabular-nums">
              <span data-sac="tien" className="font-medium text-[var(--sac)]">
                {tien(h.tongTien)}đ
              </span>
            </O>
            {/* Số ÂM là studio THU DƯ — nói rõ, đừng để nó chìm vào màu xám. */}
            <O
              cot={COT.conLai}
              lop={`whitespace-nowrap tabular-nums ${
                h.conLai > 0 ? "font-medium text-amber-800" : h.conLai < 0 ? "text-accent" : "text-fg-faint"
              }`}
            >
              {h.conLai > 0 ? `${tien(h.conLai)}đ` : h.conLai < 0 ? `dư ${tien(-h.conLai)}đ` : "—"}
            </O>
          </Hang>,
        ])}
      </Bang>

      <div className="mt-3 flex flex-wrap justify-between gap-2 text-sm text-fg-muted">
        {loc.length > hien.length ? (
          <p>
            Đang hiện <span className="tabular-nums">{hien.length}/{loc.length}</span>.{" "}
            <Link href={link({ so: String(so + MOI_LUOT) })} className="text-accent underline underline-offset-2">
              Xem thêm
            </Link>
          </p>
        ) : (
          <span />
        )}
        {loc.length > 0 && conLaiLoc > 0 && (
          <p>
            Còn phải thu của {loc.length === ds.length && !q ? "các hợp đồng này" : "kết quả lọc"}:{" "}
            <span className="font-medium text-fg tabular-nums">{tien(conLaiLoc)}đ</span>
          </p>
        )}
      </div>
    </div>
  );
}
