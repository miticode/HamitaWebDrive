/**
 * CỘT "CHI TIẾT" CỦA NHẬT KÝ ĐỌC ĐƯỢC CHƯA — 01/12/2026.
 *
 *   npx tsx scripts/thu-nhat-ky.mts
 *
 * Anh chỉ ra 01/12: cột Chi tiết hiện ra "0: — → — · 1: — → — · …", không ai
 * hiểu gì. Script chạy chính hàm của trang trên TOÀN BỘ dòng thật trong
 * database, rồi bắt lỗi bằng ba phép kiểm. CHỈ ĐỌC, không ghi gì.
 */
import { config as loadEnv } from "dotenv";
loadEnv({ path: ".env.local", quiet: true });

const { getPrisma } = await import("../src/lib/db");
const { tomTat } = await import("../src/lib/nhatKyTomTat");
const p = getPrisma();

let truot = 0;
const kiem = (ten: string, duoc: unknown, mong: unknown) => {
  const ok = JSON.stringify(duoc) === JSON.stringify(mong);
  if (!ok) truot++;
  console.log(`${ok ? "  ok " : "TRUOT"} ${ten} → ${JSON.stringify(duoc)} (mong ${JSON.stringify(mong)})`);
};

/* ── 1. Khuôn hỏng cũ không còn xuất hiện ────────────────────────── */
const ds = await p.nhatKy.findMany({ select: { hanhDong: true, chiTiet: true } });
const ra = ds.map((d) => tomTat(d.chiTiet));

/* "0: — → —" là dấu vết của việc tách chuỗi thành từng ký tự. */
const dayGach = ra.filter((x) => /\b0: — → —/.test(x));
console.log(`${ds.length} dòng nhật ký thật\n`);
kiem("không còn dòng nào ra dãy gạch", dayGach.length, 0);

/* Dòng có chiTiet mà tóm tắt ra rỗng = thông tin biến mất. */
const coChiTiet = ds.filter((d) => d.chiTiet && typeof d.chiTiet === "object" && Object.keys(d.chiTiet).length > 0);
const rong = coChiTiet.filter((d) => tomTat(d.chiTiet).trim() === "");
kiem("không dòng nào có chi tiết mà tóm tắt rỗng", rong.length, 0);

/* Không được lọt "[object Object]" hay "undefined" ra màn hình. */
const racKyThuat = ra.filter((x) => x.includes("[object Object]") || x.includes("undefined"));
kiem("không lọt rác kỹ thuật", racKyThuat.length, 0);

/* ── 2. Vài câu cụ thể, đọc bằng mắt ─────────────────────────────── */
kiem('doi là CHUỖI → "đổi …"', tomTat({ doi: "ảnh bìa" }), "đổi ảnh bìa");
kiem(
  "doi là OBJECT → trước → sau",
  tomTat({ doi: { "trạng thái": { truoc: "Chưa làm", sau: "Đã làm" } } }),
  "trạng thái: Chưa làm → Đã làm",
);
kiem("khoá phụ không còn bị bỏ", tomTat({ doi: "gói ảnh", soAnhTrongGoi: 8 }), "đổi gói ảnh · số ảnh trong gói: 8");
kiem("boolean đọc được", tomTat({ doi: "cho khách tải ảnh", choTai: false }), "đổi cho khách tải ảnh · cho khách tải: không");
kiem("mã thư mục Drive bị giấu", tomTat({ ten: "GD - Cẩm Vân", thuMucDrive: "1R3FKYE6INN" }), "GD - Cẩm Vân");
kiem("mảng đọc được", tomTat({ album: ["HIS - An", "HER - Bình"] }), "album: HIS - An, HER - Bình");

/* ── 3. Mười dòng thật, in ra để đọc ─────────────────────────────── */
console.log("\n— Mười dòng thật, trước là hành động, sau là cột Chi tiết —");
const mau = ds.filter((d) => tomTat(d.chiTiet).trim() !== "").slice(0, 10);
for (const d of mau) console.log(`  ${d.hanhDong.padEnd(22)} ${tomTat(d.chiTiet).slice(0, 110)}`);

console.log(truot === 0 ? "\nTẤT CẢ ĐỀU ĐÚNG" : `\nCÓ ${truot} PHÉP TRƯỢT`);
await p.$disconnect();
process.exit(truot === 0 ? 0 : 1);
