/**
 * ĐO CHO TIMELINE "LỊCH HÔM NAY" — 01/12/2026.
 *
 *   npx tsx scripts/thu-lich-hom-nay.mts
 *
 * Hai câu hỏi: ngày đông nhất có bao nhiêu buổi (để chốt SO_TOI_DA), và loại
 * buổi thật có lên màu không. Chỉ ĐỌC, không ghi gì.
 */
import { config as loadEnv } from "dotenv";
loadEnv({ path: ".env.local", quiet: true });

const { getPrisma } = await import("../src/lib/db");
const { nhomCuaBuoi, TEN_NHOM } = await import("../src/lib/lichChung");
const { docMauTheoBuoi, mauTheoBuoi } = await import("../src/lib/loaiBuoi");
const p = getPrisma();

/* ── 1. Ngày đông nhất ───────────────────────────────────────────── */
const theoNgay = await p.lichChup.groupBy({
  by: ["ngay"],
  where: { matBenAppSheet: null, ngay: { not: null } },
  _count: { _all: true },
  orderBy: { _count: { id: "desc" } },
  take: 8,
});
console.log("— Tám ngày đông nhất —");
for (const d of theoNgay) console.log(`  ${d.ngay}  ${d._count._all} buổi`);

const tongNgay = await p.lichChup.groupBy({
  by: ["ngay"],
  where: { matBenAppSheet: null, ngay: { not: null } },
  _count: { _all: true },
});
const dem = tongNgay.map((x) => x._count._all).sort((a, b) => a - b);
const vtri = (q: number) => dem[Math.min(dem.length - 1, Math.floor(dem.length * q))];
console.log(
  `\n  ${dem.length} ngày có buổi · trung vị ${vtri(0.5)} · 90% số ngày ≤ ${vtri(0.9)} · 99% ≤ ${vtri(0.99)} · nhiều nhất ${dem[dem.length - 1]}`,
);

/* ── 2. Màu có lên không, trên loại buổi THẬT ────────────────────── */
const mauBuoi = await docMauTheoBuoi();
const loai = await p.lichChup.groupBy({
  by: ["loai"],
  where: { matBenAppSheet: null },
  _count: { _all: true },
  orderBy: { _count: { id: "desc" } },
  take: 12,
});
console.log("\n— Mười hai loại buổi hay gặp nhất, và màu chúng ra —");
let xam = 0;
let tong = 0;
for (const l of loai) {
  const nhom = nhomCuaBuoi({ loai: l.loai, mau: mauTheoBuoi(mauBuoi, l.loai), tuThem: false });
  if (nhom === "chua") xam += l._count._all;
  tong += l._count._all;
  console.log(`  ${String(l._count._all).padStart(4)}  ${(l.loai ?? "(trống)").padEnd(28)} → ${TEN_NHOM[nhom]}`);
}
console.log(`\n  Trong 12 loại này: ${xam}/${tong} buổi ra màu xám ("chưa phân loại")`);

/* ── 3. Truy vấn thật của trang Tổng quan có chạy không ──────────── */
const ngayDong = theoNgay[0]?.ngay ?? null;
if (ngayDong) {
  const ds = await p.lichChup.findMany({
    where: { matBenAppSheet: null, ngay: ngayDong },
    select: {
      id: true,
      gio: true,
      loai: true,
      tuThem: true,
      hopDongId: true,
      hopDong: { select: { tenKhach: true } },
    },
    orderBy: [{ gio: { sort: "asc", nulls: "last" } }],
  });
  console.log(`\n— Truy vấn thật của trang Tổng quan, thử trên ngày ${ngayDong} —`);
  for (const b of ds.slice(0, 8)) {
    const nhom = nhomCuaBuoi({ loai: b.loai, mau: mauTheoBuoi(mauBuoi, b.loai), tuThem: b.tuThem });
    console.log(
      `  ${(b.gio ?? "—").padEnd(6)} ${(b.hopDong?.tenKhach ?? "(không tên)").padEnd(30)} ${(b.loai ?? "").padEnd(22)} ${TEN_NHOM[nhom]}`,
    );
  }
  const khongGio = ds.filter((x) => !x.gio).length;
  console.log(`  …tổng ${ds.length} buổi, ${khongGio} buổi chưa khai giờ (phải nằm CUỐI)`);
  const viTriDau = ds.findIndex((x) => !x.gio);
  console.log(
    viTriDau === -1 || viTriDau === ds.length - khongGio
      ? "  ok  thứ tự đúng: buổi chưa khai giờ nằm cuối"
      : "  TRƯỢT  buổi chưa khai giờ KHÔNG nằm cuối",
  );
}

await p.$disconnect();
