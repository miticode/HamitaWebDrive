import Link from "next/link";
import type { Prisma } from "@/generated/prisma/client";
import { getPrisma } from "@/lib/db";
import { homNayStudio, MUI_GIO, tien } from "@/lib/constants";
import { batBuocDangNhap, batBuocQuyen, laQuanTri, xemTienVaKhach } from "@/lib/phienNhanVien";
import { tenNV, tenTheoMaNV } from "@/lib/hopDongMayChu";
import { BangDongBo } from "../hop-dong/BangDongBo";
import { NutPhieuThu } from "../hop-dong/[id]/NutHopDong";
import { Bang, Hang, HangNhom, O, type CotBang } from "../_ui/Bang";
import { TieuDeNgay } from "../_ui/TieuDeNgay";
import { Chip } from "../Chip";
import { BieuTuongTrang } from "../_ui/BieuTuongTrang";
import { ChipLoc, NganLoc } from "../_ui/ThanhLoc";
import { HinhThuc } from "../_ui/HinhThuc";
import { TenKhach } from "../_ui/TenKhach";

export const dynamic = "force-dynamic";

/*
  CỘT KHAI THEO TÊN, không phải theo chỉ số.

  Bảng này có một cột CHỈ HIỆN VỚI QUẢN LÝ ("Việc"). Khai mảng rồi tra bằng
  `COT[6]` thì chỉ số trượt đúng một nấc với người thường, và mọi ô sau đó
  mang nhầm nhãn — trên điện thoại là nhãn sai chình ình giữa thẻ. Tra bằng
  tên thì thêm bớt cột bao nhiêu cũng không lệch.

  BỎ CỘT "NGÀY" từ 01/01/2027: bảng chia nhóm theo NGÀY THU, mỗi ngày một
  dòng tiêu đề (anh yêu cầu "làm tương tự" trang Hợp đồng). Chia theo ngày
  thu chứ không theo lúc lập phiếu, vì bộ lọc tháng và ô "Đã thu trong
  tháng" đều tính theo ngày thu — đo 01/01: 84/4.679 phiếu hai ngày lệch
  nhau, chia theo lúc lập thì một phiếu có thể nằm dưới ngày của tháng khác.
*/
const COT = {
  khach: { ten: "Khách", chinh: true, lop: "min-w-40" },
  noiDung: { ten: "Nội dung" },
  hinhThuc: { ten: "Hình thức" },
  soTien: { ten: "Số tiền", phai: true },
  trangThai: { ten: "Trạng thái" },
  nguoi: { ten: "Người thu · duyệt" },
  viec: { ten: "Việc", phai: true, rong: true },
} satisfies Record<string, CotBang>;

type Props = { searchParams: Promise<{ thang?: string; ht?: string; tt?: string }> };

/** Tháng hiện tại theo giờ studio, dạng "YYYY-MM". */
function thangNay(): string {
  const p = Object.fromEntries(
    new Intl.DateTimeFormat("en-GB", { timeZone: MUI_GIO, year: "numeric", month: "2-digit" })
      .formatToParts(new Date())
      .map((x) => [x.type, x.value]),
  );
  return `${p.year}-${p.month}`;
}

function doiThang(t: string, buoc: number): string {
  const [y, m] = t.split("-").map(Number);
  const d = new Date(Date.UTC(y, m - 1 + buoc, 1));
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
}

/**
 * Phiếu thu theo tháng — bản chép từ AppSheet. Tổng tháng CHỈ cộng phiếu đã
 * thu; phiếu chờ duyệt tách riêng, vì tiền đó chưa chắc đã vào két.
 */
export default async function PhieuThuPage({ searchParams }: Props) {
  const nguoi = await batBuocDangNhap();
  // Tiền và số điện thoại của hàng trăm nhà khách: chỉ quản lý (anh chốt 21/09/2026).
  batBuocQuyen(xemTienVaKhach(nguoi));
  const quanTri = laQuanTri(nguoi);
  const sp = await searchParams;
  const choDuyet = sp.tt === "cho-duyet";
  const thang = /^\d{4}-\d{2}$/.test(sp.thang ?? "") ? sp.thang! : thangNay();
  const ht = sp.ht === "Tiền mặt" || sp.ht === "Chuyển khoản" ? sp.ht : "";

  const where: Prisma.PhieuThuWhereInput = {
    matBenAppSheet: null,
    ...(choDuyet ? { trangThai: "Chờ duyệt" } : { ngayThu: { startsWith: thang } }),
    ...(ht ? { hinhThuc: ht } : {}),
  };
  const prisma = getPrisma();
  const [ds, soChoDuyet, bangTen] = await Promise.all([
    prisma.phieuThu.findMany({
      where,
      include: { hopDong: { select: { id: true, tenKhach: true } } },
      orderBy: [{ ngayThu: { sort: "desc", nulls: "last" } }, { taoLuc: "desc" }],
    }),
    prisma.phieuThu.count({ where: { matBenAppSheet: null, trangThai: "Chờ duyệt" } }),
    tenTheoMaNV(),
  ]);

  const daThu = ds.filter((p) => p.trangThai !== "Chờ duyệt");
  const cong = (loc: (p: (typeof ds)[number]) => boolean) => daThu.filter(loc).reduce((s, p) => s + p.soTien, 0);
  const tong = cong(() => true);
  const tienMat = cong((p) => p.hinhThuc === "Tiền mặt");
  const chuyenKhoan = cong((p) => p.hinhThuc === "Chuyển khoản");

  const link = (thay: Record<string, string>) => {
    const p = new URLSearchParams({ thang, ht, tt: choDuyet ? "cho-duyet" : "", ...thay });
    for (const [k, v] of [...p.entries()]) if (!v) p.delete(k);
    return `/quan-ly/phieu-thu?${p}`;
  };
  const [nam, thangSo] = thang.split("-");
  const homNay = homNayStudio();

  /*
    Mỗi ngày: bao nhiêu phiếu, thu bao nhiêu. Tiền ngày CHỈ cộng phiếu đã thu,
    cùng luật với ô "Đã thu trong tháng" — cộng cả phiếu chờ duyệt thì tổng
    các ngày không khớp tổng tháng. Ở ngăn "Chờ duyệt" thì mọi phiếu đều chờ,
    nên cộng hết và nói rõ là tiền chờ duyệt.
  */
  const theoNgay = new Map<string, { so: number; tien: number }>();
  for (const p of ds) {
    const k = p.ngayThu ?? "";
    const x = theoNgay.get(k) ?? { so: 0, tien: 0 };
    x.so++;
    if (choDuyet || p.trangThai !== "Chờ duyệt") x.tien += p.soTien;
    theoNgay.set(k, x);
  }
  const phuNgay = (k: string) => {
    const x = theoNgay.get(k) ?? { so: 0, tien: 0 };
    return `${x.so} phiếu · ${choDuyet ? "" : "thu "}${tien(x.tien)}đ${choDuyet ? " chờ duyệt" : ""}`;
  };
  const soCot = quanTri ? 7 : 6;

  return (
    <div>
      <h1 className="flex items-center gap-3.5 font-display text-[1.75rem] font-medium">
        <BieuTuongTrang />
        Phiếu thu
      </h1>
      <BangDongBo quanTri={laQuanTri(nguoi)} />

      <div className="mt-5 flex flex-wrap items-center gap-2">
        {!choDuyet && (
          <span className="mr-2 inline-flex items-center gap-1">
            <Link href={link({ thang: doiThang(thang, -1) })} className="btn px-3" aria-label="Tháng trước">‹</Link>
            {/* Tháng đang xem là thứ quyết định mọi con số bên dưới — cho nó nền sắc trang. */}
            <span className="min-w-32 rounded-lg bg-[var(--sac-nhat)] px-3 py-1.5 text-center font-semibold text-[var(--sac)] tabular-nums">
              Tháng {thangSo}/{nam}
            </span>
            <Link href={link({ thang: doiThang(thang, 1) })} className="btn px-3" aria-label="Tháng sau">›</Link>
          </span>
        )}
        <ChipLoc href={link({ ht: "" })} bat={!ht}>Mọi hình thức</ChipLoc>
        <ChipLoc href={link({ ht: "Tiền mặt" })} bat={ht === "Tiền mặt"}>Tiền mặt</ChipLoc>
        <ChipLoc href={link({ ht: "Chuyển khoản" })} bat={ht === "Chuyển khoản"}>Chuyển khoản</ChipLoc>
        <NganLoc />
        {/* Số chờ duyệt nền vàng — việc đang treo, cùng nghĩa Chip "cảnh báo". */}
        <ChipLoc href={link({ tt: choDuyet ? "" : "cho-duyet" })} bat={choDuyet} so={soChoDuyet} kieu="canh-bao">
          Chờ duyệt
        </ChipLoc>
      </div>

      {!choDuyet && (
        <div className="mt-5 grid gap-3 sm:grid-cols-3">
          {/*
            Ô TỔNG đậm nhất (nền + viền sắc tiền) — câu hỏi đầu tiên ai cũng hỏi.
            Hai ô tách theo hình thức chỉ viền trái sắc tiền, số vẫn xanh lá.
          */}
          <div className="rounded-lg border-2 border-[var(--sac-vien)] bg-[var(--sac-nhat)] p-4">
            <p className="text-xs font-semibold text-[var(--sac)]">Đã thu trong tháng</p>
            <p className="mt-1 font-display text-2xl font-semibold text-[var(--sac)] tabular-nums">{tien(tong)}đ</p>
            <p className="mt-1 text-xs text-fg-muted">{daThu.length} phiếu</p>
          </div>
          <div className="rounded-lg border border-line border-l-4 border-l-[var(--sac)] bg-bg-raised p-4">
            <p className="text-xs text-fg-muted">Tiền mặt</p>
            <p className="mt-1 font-display text-2xl font-medium text-[var(--sac)] tabular-nums">{tien(tienMat)}đ</p>
          </div>
          <div className="rounded-lg border border-line border-l-4 border-l-[var(--sac)] bg-bg-raised p-4">
            <p className="text-xs text-fg-muted">Chuyển khoản</p>
            <p className="mt-1 font-display text-2xl font-medium text-[var(--sac)] tabular-nums">{tien(chuyenKhoan)}đ</p>
          </div>
        </div>
      )}

      <Bang
        lop="mt-5"
        /* Cột "Việc" chỉ quản lý thấy — và cũng chỉ họ gọi được hai action đó. */
        cot={[
          COT.khach,
          COT.noiDung,
          COT.hinhThuc,
          COT.soTien,
          COT.trangThai,
          COT.nguoi,
          ...(quanTri ? [COT.viec] : []),
        ]}
        trong={choDuyet ? "Không có phiếu nào chờ duyệt." : "Tháng này chưa có phiếu thu nào."}
      >
        {ds.flatMap((p, i) => [
          ...(i === 0 || ds[i - 1].ngayThu !== p.ngayThu
            ? [
                <HangNhom key={`ngay-${p.ngayThu ?? ""}`} soCot={soCot}>
                  <TieuDeNgay ngay={p.ngayThu} homNay={homNay} phu={phuNgay(p.ngayThu ?? "")} />
                </HangNhom>,
              ]
            : []),
          <Hang key={p.id} lop="align-top transition hover:bg-bg-soft">
            <O cot={COT.khach}>
              {p.hopDong ? (
                <TenKhach ten={p.hopDong.tenKhach || "?"}>
                  <Link href={`/quan-ly/hop-dong/${p.hopDong.id}`} className="font-medium hover:text-accent">
                    {p.hopDong.tenKhach || "(không tên)"}
                  </Link>
                </TenKhach>
              ) : (
                <span className="text-fg-faint">—</span>
              )}
            </O>
            <O cot={COT.noiDung}>
              {p.noiDung ?? "—"}
              {p.ghiChu && <span className="block text-xs text-fg-muted">{p.ghiChu}</span>}
            </O>
            <O cot={COT.hinhThuc} lop="whitespace-nowrap text-fg-muted">
              <HinhThuc chu={p.hinhThuc} />
              {p.taiKhoan && <span className="block text-xs text-fg-faint">{p.taiKhoan}</span>}
            </O>
            <O cot={COT.soTien} lop="whitespace-nowrap font-semibold text-[var(--sac)] tabular-nums">
              {tien(p.soTien)}đ
            </O>
            {/* Cùng nhãn trạng thái với Sổ quỹ: chờ duyệt vàng, đã duyệt xanh. */}
            <O cot={COT.trangThai} lop="whitespace-nowrap">
              <Chip chu={p.trangThai} kieu={p.trangThai === "Chờ duyệt" ? "cho" : "xong"} />
            </O>
            <O cot={COT.nguoi} lop="whitespace-nowrap text-fg-muted">
              {tenNV(bangTen, p.nguoiTaoMaNV) ?? "—"}
              {p.nguoiDuyetMaNV && (
                <span className="block text-xs text-fg-faint">duyệt: {tenNV(bangTen, p.nguoiDuyetMaNV)}</span>
              )}
            </O>
            {quanTri && (
              <O cot={COT.viec}>
                <NutPhieuThu id={p.id} choDuyet={p.trangThai === "Chờ duyệt"} />
              </O>
            )}
          </Hang>,
        ])}
      </Bang>
    </div>
  );
}
