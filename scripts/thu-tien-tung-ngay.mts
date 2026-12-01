/**
 * TIỀN CỦA TÔI THEO TỪNG NGÀY — anh yêu cầu 01/12/2026.
 *
 *   npx tsx scripts/thu-tien-tung-ngay.mts
 *
 * Phép kiểm quan trọng nhất: cộng từng ngày lại PHẢI bằng con số bảng lương
 * tháng đưa ra. Nếu hai nơi lệch, nhân viên cộng tay cả tháng ra một số, phiếu
 * lương ra số khác, và không ai biết bên nào đúng.
 *
 * CHỈ ĐỌC, không ghi gì.
 */
import { config as loadEnv } from "dotenv";
loadEnv({ path: ".env.local", quiet: true });

const { getPrisma } = await import("../src/lib/db");
const { tienTheoNgay, tinhThuKyLuong } = await import("../src/lib/luong");
const p = getPrisma();

let truot = 0;
const kiem = (ten: string, duoc: unknown, mong: unknown) => {
  const ok = JSON.stringify(duoc) === JSON.stringify(mong);
  if (!ok) truot++;
  console.log(`${ok ? "  ok " : "TRUOT"} ${ten} → ${JSON.stringify(duoc)} (mong ${JSON.stringify(mong)})`);
};

/* Tháng 11/2026 là tháng gần nhất có dữ liệu thật đủ ba nguồn. */
const NAM = 2026;
const THANG = 11;

const bangThang = await tinhThuKyLuong(NAM, THANG);
console.log(`Bảng lương ${THANG}/${NAM}: ${bangThang.length} người\n`);

/* ── Cộng từng ngày phải bằng bảng tháng, kiểm MỌI người ─────────── */
let lechSP = 0, lechThuong = 0, lechPhat = 0, lechNgay = 0, lechCong = 0;
for (const d of bangThang) {
  const ng = await tienTheoNgay(d.maNV, NAM, THANG);
  if (ng.tong.tienViec !== d.luongSP) lechSP++;
  if (ng.tong.thuong !== d.thuong) lechThuong++;
  if (ng.tong.phat !== d.phat) lechPhat++;
  if (Math.abs(ng.tong.ngayCong - d.soNgayLam) > 0.001) lechNgay++;
  /* Tiền công: null khi chưa khai lương cứng, lúc đó bảng tháng ra 0. */
  const mong = ng.luongCung === null ? 0 : ng.tong.tienCong;
  if (mong !== d.luongThang) lechCong++;
}
console.log("— Cộng từng ngày so với bảng lương tháng —");
kiem("tiền việc khớp", lechSP, 0);
kiem("thưởng khớp", lechThuong, 0);
kiem("phạt khớp", lechPhat, 0);
kiem("số ngày công khớp", lechNgay, 0);
kiem("tiền công khớp", lechCong, 0);

/* ── Lương cứng chưa khai phải ra null, KHÔNG phải 0 ─────────────── */
const mauNguoi = bangThang[0];
if (mauNguoi) {
  const ng = await tienTheoNgay(mauNguoi.maNV, NAM, THANG);
  console.log("\n— Một người thật, tháng 11 —");
  console.log(`  ${ng.dong.length} ngày có phát sinh · lương cứng ${ng.luongCung === null ? "CHƯA KHAI (null)" : "đã có"} · ngày công tháng ${ng.ngayCongThang}`);
  kiem("mọi dòng đều có ngày", ng.dong.every((x) => /^\d{4}-\d{2}-\d{2}$/.test(x.ngay)), true);
  kiem("ngày mới nhất đứng đầu", ng.dong.length < 2 || ng.dong[0].ngay > ng.dong[1].ngay, true);
  kiem(
    "không ngày nào rỗng trơn",
    ng.dong.every((x) => x.soNgayCong > 0 || x.soViec > 0 || x.thuong > 0 || x.phat > 0),
    true,
  );
  kiem(
    "tienCong là null khi và chỉ khi chưa khai lương cứng",
    ng.dong.every((x) => (x.tienCong === null) === (ng.luongCung === null)),
    true,
  );
}

/* ── Người chưa khai lương cứng ở đâu cả ─────────────────────────── */
const ngKhang = await tienTheoNgay("NTMK2104", NAM, THANG);
console.log("\n— Nguyễn Từ Minh Khang (chưa khai lương cứng ở đâu) —");
kiem("lương cứng ra null", ngKhang.luongCung, null);
kiem("tiền công tổng ra null, không phải 0", ngKhang.tong.tienCong, null);
kiem("từng ngày cũng null", ngKhang.dong.every((x) => x.tienCong === null), true);

/* ── Tháng không có gì thì danh sách rỗng, không nổ ──────────────── */
const trong = await tienTheoNgay("NTMK2104", 2020, 1);
kiem("tháng trống trả danh sách rỗng", trong.dong.length, 0);
kiem("tháng trống: tiền việc 0", trong.tong.tienViec, 0);

/* ── In thử vài ngày để đọc bằng mắt ─────────────────────────────── */
const ai = bangThang.find((x) => x.luongSP > 0)?.maNV;
if (ai) {
  const ng = await tienTheoNgay(ai, NAM, THANG);
  console.log(`\n— Năm ngày gần nhất của một người có việc (không in tiền cụ thể) —`);
  for (const d of ng.dong.slice(0, 5)) {
    console.log(`  ${d.ngay}  công ${d.soNgayCong.toFixed(2)} · ${d.soViec} việc · thưởng ${d.thuong > 0 ? "có" : "—"} · phạt ${d.phat > 0 ? "có" : "—"}`);
  }
}

console.log(truot === 0 ? "\nTẤT CẢ ĐỀU ĐÚNG" : `\nCÓ ${truot} PHÉP TRƯỢT`);
await p.$disconnect();
process.exit(truot === 0 ? 0 : 1);
