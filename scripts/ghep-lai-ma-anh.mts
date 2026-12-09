/**
 * GHÉP LẠI MÃ ẢNH THEO TÊN FILE cho một album — anh yêu cầu 09/12/2026.
 *
 * Vì sao cần: thư mục trên Drive bị tải lên lại thì Google cấp MÃ MỚI cho từng
 * file, kể cả khi tên y hệt. Bảng `Selection` lưu mã, nên 150 tấm khách đã chọn
 * trỏ vào chỗ trống — trang "Ảnh khách chọn" trắng hết ảnh.
 *
 * Cách ghép: khớp theo CẶP (tên thư mục con, tên file), không khớp theo tên file
 * trần. Hai thư mục con trong cùng album hay có file trùng tên (nhà trai/nhà gái
 * cùng đánh số từ máy ảnh), khớp tên trần là ghép nhầm sang thư mục kia.
 *
 *   npx tsx scripts/ghep-lai-ma-anh.mts <slug>          # chỉ ĐO, không ghi
 *   npx tsx scripts/ghep-lai-ma-anh.mts <slug> --ghi    # ghi thật
 *
 * Chạy ĐO trước. Có dòng nào "không khớp" hay "tên trùng" thì dừng lại xem,
 * đừng ghi. Lượt ghi tự lưu mã cũ ra tệp JSON cạnh nó để còn lùi được.
 */
import { config as loadEnv } from "dotenv";
import { mkdirSync, writeFileSync } from "node:fs";

loadEnv({ path: ".env.local", quiet: true });

const slug = process.argv[2];
const GHI = process.argv.includes("--ghi");
if (!slug) {
  console.error("Thiếu slug album. Ví dụ: npx tsx scripts/ghep-lai-ma-anh.mts abc-xyz123");
  process.exit(1);
}

const { getPrisma } = await import("../src/lib/db");
const { getGalleryTree } = await import("../src/lib/drive");

const p = getPrisma();

const g = await p.gallery.findUnique({
  where: { slug },
  select: { id: true, slug: true, driveFolderId: true },
});
if (!g) {
  console.error(`Không có album nào mang slug "${slug}".`);
  process.exit(1);
}

/* Đọc THẲNG Drive, bỏ qua cache: cache có thể còn giữ cây cũ với mã đã chết. */
const cay = await getGalleryTree(g.driveFolderId);

/*
  Khoá tra cứu: tên thư mục con + tên file, cả hai đều hạ chữ thường và gọt
  khoảng trắng. `Selection.albumName` do trình duyệt khách gửi lên nên có thể
  lệch hoa/thường với tên thư mục đọc từ Drive.
*/
const khoa = (thuMuc: string, ten: string) =>
  `${thuMuc.trim().toLowerCase()}\u0000${ten.trim().toLowerCase()}`;

const banDo = new Map<string, string>();
const tenTrung: string[] = [];
for (const a of cay.albums) {
  for (const anh of a.photos) {
    const k = khoa(a.name, anh.name);
    if (banDo.has(k)) tenTrung.push(`${a.name} / ${anh.name}`);
    else banDo.set(k, anh.id);
  }
}

console.log(`Album: ${g.slug}`);
console.log(`Trên Drive hiện có ${cay.totalPhotos} ảnh, ${cay.albums.length} thư mục con.`);
if (tenTrung.length > 0) {
  console.log(`⚠ ${tenTrung.length} file TRÙNG TÊN trong cùng thư mục — không ghép mấy cái đó:`);
  for (const t of tenTrung.slice(0, 10)) console.log(`   ${t}`);
}

const ds = await p.selection.findMany({
  where: { list: { galleryId: g.id } },
  select: { id: true, driveFileId: true, fileName: true, albumName: true },
});

const trungSet = new Set(tenTrung.map((t) => khoa(...(t.split(" / ") as [string, string]))));

const canDoi: { id: string; cu: string; moi: string }[] = [];
let dangDung = 0;
let khongKhop = 0;
let boQuaViTrung = 0;
const viDuKhongKhop: string[] = [];

for (const s of ds) {
  const k = khoa(s.albumName, s.fileName);
  if (trungSet.has(k)) {
    boQuaViTrung++;
    continue;
  }
  const moi = banDo.get(k);
  if (!moi) {
    khongKhop++;
    if (viDuKhongKhop.length < 10) viDuKhongKhop.push(`${s.albumName} / ${s.fileName}`);
    continue;
  }
  if (moi === s.driveFileId) dangDung++;
  else canDoi.push({ id: s.id, cu: s.driveFileId, moi });
}

console.log(`\nKhách đã chọn: ${ds.length} ảnh`);
console.log(`  mã vẫn đúng, không phải đụng : ${dangDung}`);
console.log(`  mã đã đổi, ghép lại được     : ${canDoi.length}`);
console.log(`  không tìm thấy trên Drive    : ${khongKhop}`);
if (boQuaViTrung > 0) console.log(`  bỏ qua vì trùng tên          : ${boQuaViTrung}`);
for (const v of viDuKhongKhop) console.log(`     không thấy: ${v}`);

/* Mã mới trùng nhau thì ghi vào sẽ vỡ ràng buộc duy nhất — chặn ngay ở đây. */
const dem = new Map<string, number>();
for (const c of canDoi) dem.set(c.moi, (dem.get(c.moi) ?? 0) + 1);
const dungDo = [...dem.entries()].filter(([, n]) => n > 1);
if (dungDo.length > 0) {
  console.error(`\n✖ ${dungDo.length} mã mới bị gán cho nhiều hơn một dòng. KHÔNG ghi.`);
  process.exit(1);
}

if (!GHI) {
  console.log(`\n(Đây là lượt ĐO, chưa ghi gì. Thêm --ghi để ghi thật.)`);
  await p.$disconnect();
  process.exit(0);
}

if (canDoi.length === 0) {
  console.log(`\nKhông có gì để sửa.`);
  await p.$disconnect();
  process.exit(0);
}

/* Để trong `data/sao-luu/` — thư mục `data` đã nằm trong .gitignore, nên mã ảnh
   của khách không có đường lọt vào một lần commit nào. */
mkdirSync("data/sao-luu", { recursive: true });
const tepLui = `data/sao-luu/ghep-lai-${slug}-${Date.now()}.json`;
writeFileSync(tepLui, JSON.stringify(canDoi, null, 2), "utf8");
console.log(`\nĐã lưu mã cũ ra ${tepLui} — muốn lùi thì đọc tệp này.`);

/*
  MỘT CÂU LỆNH CHO CẢ 150 DÒNG, không phải 150 lệnh gói trong giao dịch.

  Đã thử cách kia trước (09/12/2026) và nó HỎNG THẬT: Prisma cho giao dịch
  tương tác 5 giây, mà 150 lượt đi về Neon mất 5.144ms — quá đúng một nhịp,
  giao dịch hết hạn và lùi sạch. Nới thời gian chỉ là đẩy ngưỡng đi, album
  nhiều ảnh hơn lại vỡ.

  Một câu `UPDATE … FROM (VALUES …)` đi một lượt, Postgres tự coi nó là một
  giao dịch, nên vẫn được tính chất "hoặc xong hết, hoặc không đổi gì".
*/
const { Prisma } = await import("../src/generated/prisma/client");
const bo = Prisma.join(canDoi.map((c) => Prisma.sql`(${c.id}, ${c.moi})`));
const soDong = await p.$executeRaw`
  UPDATE "Selection" AS s
     SET "driveFileId" = v.moi
    FROM (VALUES ${bo}) AS v(id, moi)
   WHERE s.id = v.id
`;
console.log(`Đã ghép lại ${soDong} dòng (dự tính ${canDoi.length}).`);

/* Đo lại từ database, không tin vào biến trong bộ nhớ. */
const sau = await p.selection.findMany({
  where: { list: { galleryId: g.id } },
  select: { driveFileId: true, fileName: true, albumName: true },
});
let dung = 0;
for (const s of sau) if (banDo.get(khoa(s.albumName, s.fileName)) === s.driveFileId) dung++;
console.log(`Đo lại: ${dung}/${sau.length} dòng mang đúng mã Drive hiện tại.`);

await p.$disconnect();
