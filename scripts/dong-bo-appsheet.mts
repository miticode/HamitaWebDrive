/**
 * Đồng bộ AppSheet → web chạy tay từ máy — đúng việc nút "Đồng bộ ngay" làm
 * (src/lib/dongBoAppSheet.ts).
 *
 *   npx tsx scripts/dong-bo-appsheet.mts               # CHỈ XEM, không ghi gì
 *   npx tsx scripts/dong-bo-appsheet.mts --them        # chỉ thêm dòng mới
 *   npx tsx scripts/dong-bo-appsheet.mts --them-sua    # thêm + cập nhật dòng web chưa sửa
 *
 * Mặc định CHỈ XEM (16/12/2026): bản cũ chạy là ghi đè ngay. Dòng web đã sửa
 * không bao giờ bị đè, ở cả hai chế độ ghi. Chỉ in số đếm.
 */
import { config as loadEnv } from "dotenv";
loadEnv({ path: ".env.local", quiet: true });

const { dongBoAppSheet } = await import("../src/lib/dongBoAppSheet");
const che = process.argv.includes("--them-sua") ? "them-sua" : process.argv.includes("--them") ? "them" : "xem";
const kq = await dongBoAppSheet(che, "Script đồng bộ");

const v = kq.viecTuSinh;
console.log(`Chế độ: ${che} · ${kq.giay} giây · dịch vụ mới ${kq.dichVuThem}`);
console.log(
  `Đầu việc web tự sinh: ${v.them} cho ${v.hopDong} hợp đồng · dọn ${v.don} việc chưa ai đụng · giữ ${v.giu} việc đã đụng`,
);
console.log("\n  bảng        mới  AS sửa/web chưa đụng  giữ bản web  trùng web  mất bên AS  đã cập nhật");
for (const [ten, s] of Object.entries(kq.bang)) {
  if (!s.them && !s.choSua && !s.giuWeb && !s.trungWeb && !s.mat) continue;
  console.log(
    `  ${ten.padEnd(10)} ${String(s.them).padStart(5)} ${String(s.choSua).padStart(21)} ${String(s.giuWeb).padStart(12)}` +
      ` ${String(s.trungWeb).padStart(10)} ${String(s.mat).padStart(11)} ${String(s.sua).padStart(12)}`,
  );
}
