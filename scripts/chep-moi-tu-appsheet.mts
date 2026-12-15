/**
 * CHÉP RIÊNG HỢP ĐỒNG + KHÁCH MỚI từ AppSheet — anh yêu cầu 15/12/2026.
 *
 *   npx tsx scripts/chep-moi-tu-appsheet.mts          # chỉ ĐO, không ghi gì
 *   npx tsx scripts/chep-moi-tu-appsheet.mts --ghi    # ghi thật
 *
 * VÌ SAO CÓ TỆP NÀY, KHÔNG DÙNG `npm run` đồng bộ sẵn:
 *
 * `src/lib/dongBoAppSheet.ts` chép MỘT LƯỢT 15 bảng, và sau mỗi lượt nó gọi
 * `sinhDauViecKhiDongBo()` — hàm đó XOÁ đầu việc do web tự sinh
 * (`src/lib/sinhDauViec.ts:221`). Anh đã mất dữ liệu phần quản lý một lần và
 * phải nhập lại từ đầu, nên lần này chỉ đụng đúng bốn bảng cần, và không gọi
 * hàm sinh việc.
 *
 * BỐN BẢNG: KhachHang · HopDong · ChiTietHopDong · PhieuThu.
 * Bốn bảng này đi liền nhau — hợp đồng không có chi tiết thì trang hợp đồng
 * hiện một dòng rỗng: không ngày chụp, không dịch vụ, không số đã thu.
 *
 * CHỈ THÊM, KHÔNG SỬA (anh chốt 15/12/2026). Dòng đã có bên web thì bỏ qua
 * hẳn, dù bên AppSheet vừa đổi giá hay đổi trạng thái. Đổi lại: bước hoàn
 * thiện nhân viên sửa trên web không bao giờ bị ghi đè về trạng thái AppSheet
 * — đó chính là thứ bản đồng bộ đầy đủ hay nuốt mất.
 *
 * KHÔNG ĐỤNG: bảng Dịch vụ (bản đồng bộ đầy đủ tự thêm mã DV mới, tệp này
 * không), bảng Mốc (`dongBoAppSheet`) — chạy tệp này không làm lượt đồng bộ
 * đầy đủ sau đó tưởng là "file không đổi", và 11 bảng còn lại.
 *
 * ĐƯỜNG LÙI: lượt ghi lưu danh sách mã vừa thêm ra
 * `data/sao-luu/chep-moi-<ts>.json`. Muốn lùi thì xoá đúng những mã đó —
 * tệp ghi sẵn câu lệnh.
 */
import { config as loadEnv } from "dotenv";
import { mkdirSync, writeFileSync } from "node:fs";
import { createHash } from "node:crypto";

loadEnv({ path: ".env.local", quiet: true });

const GHI = process.argv.includes("--ghi");

const { docAppSheet, chu, giaTri } = await import("../src/lib/appsheet");
const { chuanSoDienThoai } = await import("../src/lib/nhanVienChung");
const { loaiTuAppSheet } = await import("../src/lib/dichVuChung");
const { tachTrangThai } = await import("../src/lib/hopDongChung");
const { getPrisma } = await import("../src/lib/db");

/* ── Chuyển ô AppSheet ───────────────────────────────────────────────────
   Chép nguyên từ `dongBoAppSheet.ts` (các hàm ở đó không export). Phải GIỐNG
   HỆT: lệch một chỗ là dấu vân tay lệch, và lượt đồng bộ đầy đủ sau sẽ coi
   dòng vừa thêm là "đã đổi" rồi ghi đè lại. */

const ma = (v: unknown): string | null => chu(v)?.replace(/\s+/g, " ") ?? null;

function ngay(v: unknown): string | null {
  const g = giaTri(v);
  if (!(g instanceof Date) || isNaN(g.getTime())) return null;
  return `${g.getUTCFullYear()}-${String(g.getUTCMonth() + 1).padStart(2, "0")}-${String(g.getUTCDate()).padStart(2, "0")}`;
}

function luc(v: unknown): Date | undefined {
  const g = giaTri(v);
  return g instanceof Date && !isNaN(g.getTime()) ? new Date(g.getTime() - 7 * 3600e3) : undefined;
}

function tien(v: unknown): number {
  const n = Number(giaTri(v));
  return Number.isFinite(n) ? Math.round(n) : 0;
}

function soThuc(v: unknown): number {
  const n = Number(giaTri(v));
  return Number.isFinite(n) ? n : 0;
}

const bam = (o: unknown) => createHash("sha1").update(JSON.stringify(o)).digest("hex");

/* ── Chạy ──────────────────────────────────────────────────────────────── */

const batDau = Date.now();
const prisma = getPrisma();

console.log(GHI ? "CHẾ ĐỘ GHI THẬT\n" : "CHỈ ĐO — không ghi gì. Thêm --ghi để ghi thật.\n");

const bang = await docAppSheet();

/* Dịch vụ: CHỈ TRA, không thêm mã mới. Chi tiết nào trỏ tới mã DV web chưa
   có thì vẫn chép được — cột `maDV` và `tenDV` giữ nguyên chữ AppSheet, chỉ
   `dichVuId` để trống. */
const dvTheoMa = new Map(
  (await prisma.dichVu.findMany({ select: { id: true, maDV: true } })).map((d) => [d.maDV, d.id]),
);

/* ── 1. Khách hàng ─────────────────────────────────────────────────────── */

const khCo = new Map(
  (await prisma.khachHang.findMany({ where: { maAppSheet: { not: null } }, select: { id: true, maAppSheet: true } }))
    .map((k) => [k.maAppSheet!, k.id]),
);

const khThem: { maAppSheet: string; bamAppSheet: string; [k: string]: unknown }[] = [];
const khDaThay = new Set<string>();
let khTrung = 0;
for (const d of bang("Khách hàng")) {
  const m = ma(d["Mã KH"]);
  if (!m) continue;
  if (khDaThay.has(m)) {
    khTrung++;
    continue;
  }
  khDaThay.add(m);
  if (khCo.has(m)) continue;
  const sdt = chu(d["Số điện thoại"]);
  const data = {
    ten: chu(d["Tên Khách hàng"]) ?? m,
    soDienThoai: chuanSoDienThoai(sdt) || sdt,
    tinh: chu(d["Tỉnh"]),
    ghiChu: chu(d["Ghi chú"]),
    nguoiTaoMaNV: chu(d["Người tạo"]),
    taoLuc: luc(d["Ngày tạo"]),
  };
  khThem.push({ ...data, maAppSheet: m, bamAppSheet: bam(data) });
}

/* ── 2. Hợp đồng ───────────────────────────────────────────────────────── */

const hdCo = new Map(
  (await prisma.hopDong.findMany({ select: { id: true, maHD: true } })).map((h) => [h.maHD, h.id]),
);

/* Mã khách sẽ có SAU khi thêm — để hợp đồng mới của khách mới vẫn ghép được. */
const khSeCo = new Set([...khCo.keys(), ...khThem.map((k) => k.maAppSheet)]);

const hdThem: { maHD: string; bamAppSheet: string; maKhach: string | null; [k: string]: unknown }[] = [];
const hdDaThay = new Set<string>();
let hdTrung = 0;
for (const d of bang("Hợp đồng")) {
  const m = ma(d["Mã HĐ"]);
  if (!m) continue;
  if (hdDaThay.has(m)) {
    hdTrung++;
    continue;
  }
  hdDaThay.add(m);
  if (hdCo.has(m)) continue;
  const maKhach = ma(d["Khách hàng"]);
  const tt = chu(d["Trạng thái"]);
  const data = {
    /* Đặt null ở đây để dấu vân tay khớp bản đồng bộ đầy đủ; id thật điền lúc ghi. */
    khachHangId: null as string | null,
    tenKhach: chu(d["Tên khách hàng"]) ?? "",
    loaiDV: chu(d["Loại DV"]),
    danhSachDV: chu(d["Danh sách DV"]),
    ngayDat: ngay(d["Ngày đặt HĐ"]),
    thanhTien: tien(d["Thành tiền"]),
    khuyenMai: tien(d["Khuyến mãi DV"]),
    tongTien: tien(d["Tổng tiền"]),
    daThu: tien(d["Thanh toán"]),
    conLai: tien(d["Còn lại"]),
    trangThai: tt,
    buoc: tachTrangThai(tt).buoc,
    ngayHoanThanh: ngay(d["Ngày HT"]),
    diaChi: chu(d["Địa Chỉ"]),
    ghiChu: chu(d["Ghi chú"]),
    nguoiLapMaNV: chu(d["Người lập"]),
    taoLuc: luc(d["Thời gian tạo"]),
  };
  /*
    Vân tay tính trên data CÓ `khachHangId` đã ghép, đúng như bản đồng bộ đầy
    đủ làm. Khách chưa có bên web thì bên kia cũng ghép ra null, nên tính
    trước bằng tập mã sẽ có.
  */
  const khId = maKhach && khSeCo.has(maKhach) ? "SE-GHEP" : null;
  hdThem.push({
    ...data,
    maHD: m,
    maKhach: khId ? maKhach : null,
    bamAppSheet: "", // điền sau khi biết id thật
  });
}

/* ── 3. Chi tiết hợp đồng ──────────────────────────────────────────────── */

/* `ChiTietHopDong.maAppSheet` là cột BẮT BUỘC (khác ba bảng kia) — dòng lập
   thẳng trên web cũng mang một mã, nên không lọc `not: null` được. */
const ctCo = new Set(
  (await prisma.chiTietHopDong.findMany({ select: { maAppSheet: true } })).map((c) => c.maAppSheet),
);
const hdSeCo = new Set([...hdCo.keys(), ...hdThem.map((h) => h.maHD)]);

const ctThem: { maAppSheet: string; maHD: string; [k: string]: unknown }[] = [];
const ctDaThay = new Set<string>();
let ctTrung = 0;
let ctKhongGhep = 0;
let ctThieuDV = 0;
for (const d of bang("Hợp đồng CT")) {
  const m = ma(d["Mã chi tiết HĐ"]);
  if (!m) continue;
  if (ctDaThay.has(m)) {
    ctTrung++;
    continue;
  }
  ctDaThay.add(m);
  if (ctCo.has(m)) continue;
  const maHD = ma(d["Mã HĐ"]);
  if (!maHD || !hdSeCo.has(maHD)) {
    ctKhongGhep++;
    continue;
  }
  const maDV = ma(d["Mã DV"]);
  if (maDV && !dvTheoMa.has(maDV)) ctThieuDV++;
  const data = {
    loai: loaiTuAppSheet(chu(d["Loại"])),
    ngayChup: ngay(d["Ngày chụp"]),
    maDV,
    tenDV: chu(d["Tên dịch vụ"]),
    chiTiet: chu(d["Chi tiết"]),
    donGia: tien(d["Đơn giá"]),
    soLuong: soThuc(d["Số lượng"]),
    thanhTien: tien(d["Thành tiền"]),
    ghiChu: chu(d["Ghi chú"]),
    nguoiLapMaNV: chu(d["Người lập"]),
    taoLuc: luc(d["Thời gian tạo"]),
  };
  ctThem.push({ ...data, maAppSheet: m, maHD });
}

/* ── 4. Phiếu thu ──────────────────────────────────────────────────────── */

const thuCo = new Set(
  (await prisma.phieuThu.findMany({ where: { maAppSheet: { not: null } }, select: { maAppSheet: true } }))
    .map((t) => t.maAppSheet!),
);

const thuThem: { maAppSheet: string; maHD: string | null; [k: string]: unknown }[] = [];
const thuDaThay = new Set<string>();
let thuTrung = 0;
for (const d of bang("Thu")) {
  const m = ma(d["Id"]);
  if (!m) continue;
  if (thuDaThay.has(m)) {
    thuTrung++;
    continue;
  }
  thuDaThay.add(m);
  if (thuCo.has(m)) continue;
  const maHD = ma(d["Hợp đồng"]);
  const data = {
    hinhThuc: chu(d["Loại thu"]),
    taiKhoan: chu(d["Tài khoản"]),
    noiDung: chu(d["Loại thanh toán"]),
    ngayThu: ngay(d["Ngày thu"]),
    soTien: tien(d["Số tiền thu"]),
    trangThai: chu(d["Trạng thái"]),
    ghiChu: chu(d["Ghi chú"]),
    nguoiTaoMaNV: chu(d["Người tạo"]),
    nguoiDuyetMaNV: chu(d["Người duyệt"]),
    anhAppSheet: chu(d["Hình ảnh đính kèm"]),
    taoLuc: luc(d["Ngày tạo"]),
  };
  thuThem.push({ ...data, maAppSheet: m, maHD: maHD && hdSeCo.has(maHD) ? maHD : null });
}

/* ── Báo cáo ───────────────────────────────────────────────────────────── */

const dong = (ten: string, so: number, them = "") =>
  console.log(`  ${ten.padEnd(18)} ${String(so).padStart(5)} dòng mới${them}`);

console.log("SẼ THÊM:");
dong("Khách hàng", khThem.length, khTrung ? ` · ${khTrung} mã trùng bên AppSheet, bỏ qua` : "");
dong("Hợp đồng", hdThem.length, hdTrung ? ` · ${hdTrung} mã trùng, bỏ qua` : "");
dong("Chi tiết HĐ", ctThem.length,
  [ctKhongGhep ? `${ctKhongGhep} không ghép được hợp đồng` : "", ctTrung ? `${ctTrung} mã trùng` : "", ctThieuDV ? `${ctThieuDV} mã DV web chưa có` : ""]
    .filter(Boolean).map((s) => ` · ${s}`).join(""));
dong("Phiếu thu", thuThem.length, thuTrung ? ` · ${thuTrung} mã trùng, bỏ qua` : "");

const tong = khThem.length + hdThem.length + ctThem.length + thuThem.length;
console.log(`\nTổng ${tong} dòng. KHÔNG sửa, KHÔNG xoá, KHÔNG đánh dấu "mất bên AppSheet" dòng nào.`);

if (hdThem.length) {
  console.log("\nVài hợp đồng mới đầu danh sách:");
  for (const h of hdThem.slice(0, 8)) {
    console.log(`  ${String(h.maHD).padEnd(14)} ${String(h.tenKhach).padEnd(28)} ${h.ngayDat ?? "—"}  ${Number(h.tongTien).toLocaleString("vi-VN")}đ`);
  }
  if (hdThem.length > 8) console.log(`  … còn ${hdThem.length - 8} hợp đồng nữa`);
}

if (!GHI) {
  console.log(`\nXong phép đo trong ${Math.round((Date.now() - batDau) / 1000)} giây. Chưa ghi gì cả.`);
  await prisma.$disconnect();
  process.exit(0);
}

if (tong === 0) {
  console.log("\nKhông có gì mới để chép.");
  await prisma.$disconnect();
  process.exit(0);
}

/* ── Ghi ───────────────────────────────────────────────────────────────── */

console.log("\nĐang ghi…");

/* 1. Khách hàng. */
for (let i = 0; i < khThem.length; i += 1000) {
  await prisma.khachHang.createMany({ data: khThem.slice(i, i + 1000) as never, skipDuplicates: true });
}
const khTheoMa = new Map(
  (await prisma.khachHang.findMany({ where: { maAppSheet: { not: null } }, select: { id: true, maAppSheet: true } }))
    .map((k) => [k.maAppSheet!, k.id]),
);

/* 2. Hợp đồng — giờ mới ghép id khách và tính vân tay trên data cuối cùng. */
const hdGhi = hdThem.map((h) => {
  const { maKhach, maHD, ...con } = h;
  /* Bỏ ô vân tay rỗng dựng lúc đo — tính lại trên data cuối cùng ngay dưới. */
  delete (con as Record<string, unknown>).bamAppSheet;
  const day = { ...con, khachHangId: maKhach ? (khTheoMa.get(maKhach) ?? null) : null };
  return { ...day, maHD, bamAppSheet: bam(day) };
});
for (let i = 0; i < hdGhi.length; i += 1000) {
  await prisma.hopDong.createMany({ data: hdGhi.slice(i, i + 1000) as never, skipDuplicates: true });
}
const hdTheoMa = new Map(
  (await prisma.hopDong.findMany({ select: { id: true, maHD: true } })).map((h) => [h.maHD, h.id]),
);

/* 3. Chi tiết. */
const ctGhi = ctThem.flatMap((c) => {
  const { maHD, maAppSheet, ...data } = c;
  const hopDongId = hdTheoMa.get(maHD);
  if (!hopDongId) return [];
  const maDV = data.maDV as string | null;
  const day = { ...data, hopDongId, dichVuId: (maDV && dvTheoMa.get(maDV)) || null };
  return [{ ...day, maAppSheet, bamAppSheet: bam(day) }];
});
for (let i = 0; i < ctGhi.length; i += 1000) {
  await prisma.chiTietHopDong.createMany({ data: ctGhi.slice(i, i + 1000) as never, skipDuplicates: true });
}

/* 4. Phiếu thu. */
const thuGhi = thuThem.map((t) => {
  const { maHD, maAppSheet, ...data } = t;
  const day = { ...data, hopDongId: maHD ? (hdTheoMa.get(maHD) ?? null) : null };
  return { ...day, maAppSheet, bamAppSheet: bam(day) };
});
for (let i = 0; i < thuGhi.length; i += 1000) {
  await prisma.phieuThu.createMany({ data: thuGhi.slice(i, i + 1000) as never, skipDuplicates: true });
}

/* ── Đường lùi ─────────────────────────────────────────────────────────── */

mkdirSync("data/sao-luu", { recursive: true });
const tep = `data/sao-luu/chep-moi-${Date.now()}.json`;
writeFileSync(tep, JSON.stringify({
  luc: new Date().toISOString(),
  ghiChu: "Ma cac dong VUA THEM tu AppSheet. Muon lui thi xoa dung nhung ma nay.",
  cachLui: "npx prisma studio, hoac deleteMany({ where: { maAppSheet: { in: [...] } } }) cho tung bang.",
  khachHang: khThem.map((k) => k.maAppSheet),
  hopDong: hdGhi.map((h) => h.maHD),
  chiTietHopDong: ctGhi.map((c) => c.maAppSheet),
  phieuThu: thuGhi.map((t) => t.maAppSheet),
}, null, 2), "utf8");

/* ── Đo lại ────────────────────────────────────────────────────────────── */

console.log("\nĐO LẠI SAU KHI GHI:");
console.log(`  Khách hàng       ${await prisma.khachHang.count()} dòng`);
console.log(`  Hợp đồng         ${await prisma.hopDong.count()} dòng`);
console.log(`  Chi tiết HĐ      ${await prisma.chiTietHopDong.count()} dòng`);
console.log(`  Phiếu thu        ${await prisma.phieuThu.count()} dòng`);
console.log(`\nXong trong ${Math.round((Date.now() - batDau) / 1000)} giây. Đường lùi: ${tep}`);

await prisma.$disconnect();
