/**
 * MỞ SỔ CHẤM CÔNG TRÊN CRM — anh yêu cầu 01/12/2026.
 *
 *   npx tsx scripts/mo-so-cham-cong.mts            ← chỉ XEM TRƯỚC, không ghi
 *   npx tsx scripts/mo-so-cham-cong.mts --that     ← ghi thật
 *
 * VIỆC MỘT LẦN. Từ 01/12/2026 tiệm chấm công trên CRM thay AppSheet, và anh
 * muốn ngày đầu mọi người đều "đúng giờ" để sổ bắt đầu sạch. Từ ngày mai mỗi
 * người tự bấm như bình thường.
 *
 * GHI GÌ — anh chốt qua hai câu hỏi 01/12:
 *
 *   · CHỈ giờ vào 08:30, KHÔNG ghi giờ ra. Lúc chạy mới 12:28, mà 18:00 còn
 *     năm tiếng nữa — ghi sẵn giờ ra là ghi trước một việc chưa xảy ra, và ai
 *     về sớm hay nghỉ nửa buổi vẫn được tính đủ công. Chiều họ tự bấm ra ca,
 *     số giờ và ngày công tính từ lần bấm thật đó.
 *   · 14 người đang làm VÀ có mã nhân viên. Bỏ Nguyễn Tấn Đạt (Media) vì chưa
 *     có mã — bảng chấm công tra theo mã, dòng không mã thì không ai đọc được.
 *
 * ĐỂ LẠI DẤU VẾT: mỗi dòng mang `ghiChu` nói rõ đây là dòng quản lý mở sổ,
 * không phải lượt ai đó tự bấm. Chấm công chạy thẳng vào bảng lương (xem chú
 * thích ở `raCa`), nên sau này nhìn lại phải phân biệt được hai thứ.
 *
 * HAI HÀNG RÀO:
 *   · Chỉ chạy đúng ngày 01/12/2026 — chạy nhầm ngày khác thì từ chối.
 *   · Người nào đã có dòng chấm hôm nay thì BỎ QUA, không ghi đè. Giờ vào thật
 *     của người ta quý hơn giờ 08:30 đặt sẵn.
 */
import { config as loadEnv } from "dotenv";
loadEnv({ path: ".env.local", quiet: true });

const { getPrisma } = await import("../src/lib/db");
const { docCaiDatCham } = await import("../src/lib/chamCong");
const { xepGioVao } = await import("../src/lib/chamCongChung");
const { homNayStudio, MUI_GIO } = await import("../src/lib/constants");
const p = getPrisma();

const THAT = process.argv.includes("--that");
const NGAY_CHO_PHEP = "2026-12-01";
const GHI_CHU = "Quản lý mở sổ chấm công trên CRM ngày đầu (01/12/2026) — giờ vào đặt sẵn 08:30, không phải lượt tự bấm.";

const ngay = homNayStudio();
if (ngay !== NGAY_CHO_PHEP) {
  console.error(`DỪNG: script này chỉ dành cho ngày ${NGAY_CHO_PHEP}, hôm nay là ${ngay}.`);
  console.error("Đây là việc mở sổ một lần, không phải việc chạy hằng ngày.");
  process.exit(1);
}

const caiDat = await docCaiDatCham();
if (!caiDat.gioBatDau) {
  console.error("DỪNG: studio chưa khai giờ bắt đầu, không biết thế nào là đúng giờ.");
  process.exit(1);
}

/* 08:30 GIỜ VIỆT NAM của đúng ngày hôm nay, viết thẳng +07:00 cho khỏi lệ
   thuộc múi giờ của máy đang chạy (nguyên tắc 35). */
const gioVao = new Date(`${ngay}T${caiDat.gioBatDau}:00+07:00`);
const trangThaiVao = xepGioVao(
  Number(caiDat.gioBatDau.slice(0, 2)) * 60 + Number(caiDat.gioBatDau.slice(3, 5)),
  caiDat.gioBatDau,
);

const nhanVien = await p.nhanVien.findMany({
  where: { dangLam: true, maNV: { not: null } },
  select: { maNV: true, ten: true, phongBan: true },
  orderBy: { ten: "asc" },
});

/* Ai đã có dòng hôm nay rồi thì để yên. */
const daCo = await p.chamCong.findMany({
  where: { ngay, matBenAppSheet: null },
  select: { maNV: true, gioVao: true, bamAppSheet: true },
});
const daChamMa = new Set(daCo.map((x) => (x.maNV ?? "").trim().toLowerCase()).filter(Boolean));

const seGhi = nhanVien.filter((n) => !daChamMa.has((n.maNV ?? "").trim().toLowerCase()));
const boQua = nhanVien.filter((n) => daChamMa.has((n.maNV ?? "").trim().toLowerCase()));

console.log(`Ngày ${ngay} · giờ vào đặt ${caiDat.gioBatDau} (${gioVao.toLocaleString("vi-VN", { timeZone: MUI_GIO })}) · trạng thái "${trangThaiVao}"`);
console.log(`${nhanVien.length} người đang làm và có mã · ${seGhi.length} sẽ ghi · ${boQua.length} bỏ qua vì đã có dòng\n`);

for (const n of seGhi) {
  console.log(`  ${THAT ? "ghi " : "sẽ ghi"}  ${(n.maNV ?? "").padEnd(12)} ${(n.ten ?? "").padEnd(26)} ${n.phongBan ?? "—"}`);
}
for (const n of boQua) {
  console.log(`  BỎ QUA  ${(n.maNV ?? "").padEnd(12)} ${(n.ten ?? "").padEnd(26)} đã có dòng hôm nay`);
}

if (!THAT) {
  console.log("\n(XEM TRƯỚC — chưa ghi gì. Thêm --that để ghi thật.)");
  await p.$disconnect();
  process.exit(0);
}

await p.chamCong.createMany({
  data: seGhi.map((n) => ({
    maNV: n.maNV,
    phongBan: n.phongBan,
    ngay,
    gioVao,
    trangThai: "Đi làm",
    trangThaiVao,
    ghiChu: GHI_CHU,
  })),
});

/* ── Đo lại để xác nhận, không tin là đã ghi ────────────────────── */
const sau = await p.chamCong.findMany({
  where: { ngay, matBenAppSheet: null, bamAppSheet: null },
  select: { maNV: true, gioVao: true, gioRa: true, trangThaiVao: true, soGio: true, ghiChu: true },
  orderBy: { maNV: "asc" },
});
console.log(`\n— Đo lại sau khi ghi —`);
console.log(`  ${sau.length} dòng web cho ngày ${ngay}`);
const sai = sau.filter(
  (x) =>
    x.trangThaiVao !== trangThaiVao ||
    x.gioVao?.getTime() !== gioVao.getTime() ||
    x.gioRa !== null ||
    x.soGio !== null,
);
console.log(
  sai.length === 0
    ? `  ok  cả ${sau.length} dòng: giờ vào ${caiDat.gioBatDau}, "${trangThaiVao}", chưa có giờ ra, chưa tính số giờ`
    : `  TRƯỢT  ${sai.length} dòng không đúng khuôn: ${sai.map((x) => x.maNV).join(", ")}`,
);
const thieuGhiChu = sau.filter((x) => x.ghiChu !== GHI_CHU).length;
console.log(`  ${thieuGhiChu === 0 ? "ok " : "TRƯỢT"}  ghi chú dấu vết có trên ${sau.length - thieuGhiChu}/${sau.length} dòng`);

await p.$disconnect();
process.exit(sai.length === 0 && thieuGhiChu === 0 ? 0 : 1);
