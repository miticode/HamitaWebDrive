/**
 * Phuc hoi tu mot ban sao luu.
 *
 *   npm run db:restore                              — liet ke cac ban dang co
 *   npm run db:restore -- <tep>                     — XEM TRUOC, khong ghi gi
 *   npm run db:restore -- <tep> --ghi               — ghi that
 *   npm run db:restore -- <tep> --album <slug> --ghi — chi phuc hoi mot album
 *
 * HAI NGUYEN TAC AN TOAN, co y dat cung nhau:
 *
 * 1. MAC DINH LA XEM TRUOC. Phai go them --ghi moi dong vao database. Mot lenh
 *    phuc hoi go nham ma chay ngay thi con tai hai hon la khong co lenh nao.
 *
 * 2. CHI THEM, KHONG BAO GIO GHI DE HAY XOA. Ban ghi nao con ton tai thi bo
 *    qua va bao ro. Ly do: truong hop can phuc hoi thuc te gan nhu luon la
 *    "xoa nham mot album", chu khong phai "muon quay ca database ve hom qua".
 *    Ghi de thi mot lan phuc hoi nham se xoa mat nhung lua chon khach vua lam
 *    hom nay — dung cai ma ban sao luu sinh ra de bao ve.
 *
 * Ban sao luu KHONG chua phieu dang nhap Google. Phuc hoi xong phai vao trang
 * quan ly bam "Ket noi lai" — xem chu thich trong backup-db.mts.
 */
import { config as loadEnv } from "dotenv";
loadEnv({ path: ".env.local", quiet: true });

import { readFile, readdir } from "node:fs/promises";
import { isAbsolute, join } from "node:path";
import { gunzipSync } from "node:zlib";

const { getPrisma, databaseIsConfigured } = await import("../src/lib/db");
const { BANG_THEM_2412 } = await import("../src/lib/saoLuu");

const THU_MUC = join(process.cwd(), "data", "sao-luu");

/** Cac cot kieu ngay o tung bang — JSON chi giu duoc chuoi, phai doi lai. */
const COT_NGAY: Record<string, string[]> = {
  gallery: ["createdAt", "syncedAt", "expiresAt", "selectionsDoneAt"],
  selectionList: [],
  selection: ["createdAt"],
  mucXong: ["xongLuc"],
  pushSub: ["createdAt"],
  googleAccount: ["connectedAt"],
  // Tu ban sao luu phien ban 2 (15/09/2026):
  biaMuc: [],
  goiMuc: [],
  anhGioiThieu: [],
  // Ba bang them 28/09/2026:
  moMuc: ["luc"],
  mucDichVu: ["taoLuc"],
  anhNhanVien: ["capNhatLuc"],
  moc: ["luc"],
  nhanVien: ["ngayVaoLam", "dangNhapLuc", "taoLuc", "capNhatLuc"],
  nhatKy: ["luc"],
  thongTinStudio: ["capNhatLuc"],
  noiQuy: ["taoLuc", "capNhatLuc"],
  // Tu 15/09/2026 (van phien ban 2, chi them bang):
  dichVu: ["taoLuc", "capNhatLuc"],
  giaHangMuc: ["taoLuc"],
  khachHang: ["taoLuc", "matBenAppSheet"],
  hopDong: ["taoLuc", "matBenAppSheet"],
  chiTietHopDong: ["taoLuc", "matBenAppSheet"],
  phieuThu: ["taoLuc", "matBenAppSheet"],
  lichChup: ["taoLuc", "matBenAppSheet"],
  congViec: ["taoLuc", "matBenAppSheet"],
  // 17 bang them 24/12/2026 — xem BANG_THEM_2412 trong src/lib/saoLuu.ts:
  loaiBuoi: ["taoLuc", "capNhatLuc"],
  dichVuBuoi: ["taoLuc"],
  danhMuc: ["taoLuc", "capNhatLuc"],
  buocHopDong: ["taoLuc"],
  maAlbum: ["taoLuc", "capNhatLuc"],
  viecPhatSinh: ["taoLuc", "capNhatLuc"],
  khachTiemNang: ["taoLuc", "suaLuc", "matBenAppSheet"],
  albumHopDong: ["taoLuc"],
  guiIn: ["luc"],
  chamCong: ["gioVao", "gioRa", "taoLuc", "matBenAppSheet"],
  donTu: ["taoLuc", "matBenAppSheet"],
  danhGia: ["taoLuc", "matBenAppSheet"],
  kyLuong: ["taoLuc", "matBenAppSheet"],
  luongNhanVien: ["taoLuc", "matBenAppSheet"],
  chiTieu: ["taoLuc", "matBenAppSheet"],
  taiLieu: ["taoLuc", "matBenAppSheet"],
  suCo: ["taoLuc", "xongLuc", "matBenAppSheet"],
  pushNhanVien: ["taoLuc"],
};

function doiNgay<T extends Record<string, unknown>>(bang: string, dong: T): T {
  const ra = { ...dong } as Record<string, unknown>;
  for (const cot of COT_NGAY[bang] ?? []) {
    if (typeof ra[cot] === "string") ra[cot] = new Date(ra[cot] as string);
  }
  return ra as T;
}

/**
 * Doc mot tep sao luu. Ban tu dong tren Drive nen gzip (.json.gz) — tai ve
 * data/sao-luu roi dung lenh nay nhu thuong, khong can giai nen tay.
 */
async function docTep(duong: string) {
  const tho = await readFile(duong);
  const chu = duong.endsWith(".gz") ? gunzipSync(tho).toString("utf8") : tho.toString("utf8");
  return JSON.parse(chu);
}

async function lietKe() {
  let tep: string[] = [];
  try {
    tep = (await readdir(THU_MUC))
      .filter((t) => t.startsWith("hamita-") && (t.endsWith(".json") || t.endsWith(".json.gz")))
      .sort()
      .reverse();
  } catch {
    /* Chua co thu muc nao. */
  }

  if (tep.length === 0) {
    console.log("Chua co ban sao luu nao. Chay `npm run db:backup` truoc.");
    return;
  }

  console.log(`Co ${tep.length} ban sao luu trong data/sao-luu:\n`);
  for (const t of tep) {
    try {
      const b = await docTep(join(THU_MUC, t));
      console.log(
        `  ${t}   ${String(b.soLuong?.gallery ?? "?").padStart(3)} album · ` +
          `${String(b.soLuong?.selection ?? "?").padStart(5)} lua chon`
      );
    } catch {
      console.log(`  ${t}   (khong doc duoc)`);
    }
  }
  console.log("\nXem truoc mot ban:  npm run db:restore -- <ten tep>");
}

/* ── Bat dau ────────────────────────────────────────────────────────────── */

const args = process.argv.slice(2);
const ghiThat = args.includes("--ghi");
const viTriAlbum = args.indexOf("--album");
const chiAlbum = viTriAlbum >= 0 ? args[viTriAlbum + 1] : null;
const tenTep = args.find((a) => !a.startsWith("--") && a !== chiAlbum);

if (!tenTep) {
  await lietKe();
  process.exit(0);
}

if (!databaseIsConfigured()) {
  console.error("Thieu DATABASE_URL trong .env.local.");
  process.exit(1);
}

const duongDan = isAbsolute(tenTep) ? tenTep : join(THU_MUC, tenTep);
let ban: {
  luc: string;
  bang: Record<string, Record<string, unknown>[]>;
};
try {
  ban = await docTep(duongDan);
} catch {
  console.error(`Khong doc duoc tep: ${duongDan}`);
  process.exit(1);
}

console.log(`Ban sao luu luc ${ban.luc}`);
console.log(ghiThat ? "CHE DO: GHI THAT\n" : "CHE DO: xem truoc, khong ghi gi\n");

const prisma = getPrisma();

/*
  Chon ra dung nhung dong can phuc hoi. Loc theo album thi phai keo theo ca
  danh sach chon va lua chon cua no, neu khong se phuc hoi ra mot album rong.
*/
let dsGallery = ban.bang.gallery ?? [];
if (chiAlbum) {
  dsGallery = dsGallery.filter((g) => g.slug === chiAlbum);
  if (dsGallery.length === 0) {
    console.error(`Khong tim thay album co slug "${chiAlbum}" trong ban nay.`);
    process.exit(1);
  }
}
const idGallery = new Set(dsGallery.map((g) => g.id as string));

const dsList = (ban.bang.selectionList ?? []).filter((l) =>
  idGallery.has(l.galleryId as string)
);
const idList = new Set(dsList.map((l) => l.id as string));
const dsSelection = (ban.bang.selection ?? []).filter((s) =>
  idList.has(s.listId as string)
);
const dsMucXong = (ban.bang.mucXong ?? []).filter((m) =>
  idGallery.has(m.galleryId as string)
);
// Anh bia va goi anh tung thu muc — chi co tu ban sao luu phien ban 2.
const dsBiaMuc = (ban.bang.biaMuc ?? []).filter((m) => idGallery.has(m.galleryId as string));
const dsGoiMuc = (ban.bang.goiMuc ?? []).filter((m) => idGallery.has(m.galleryId as string));
// Thu muc dua len trang Anh cuoi (tu 17/09/2026) — di theo album nhu GoiMuc.
const dsAnhGioiThieu = (ban.bang.anhGioiThieu ?? []).filter((m) => idGallery.has(m.galleryId as string));
// Lan dau khach mo tung thu muc (tu 28/09/2026) — di theo album.
const dsMoMuc = (ban.bang.moMuc ?? []).filter((m) => idGallery.has(m.galleryId as string));

/*
  PushSub co tinh khong phuc hoi: phieu do gan voi mot trinh duyet cu the va
  het hieu luc khi khach go app. Phuc hoi lai chi tao ra mot dong rac ma lan
  gui dau tien se xoa di.
*/

let daThem = 0;
let boQua = 0;

for (const g of dsGallery) {
  const dangCo = await prisma.gallery.findUnique({
    where: { id: g.id as string },
  });
  const ten = (g.clientName as string) ?? (g.title as string);

  if (dangCo) {
    console.log(`  bo qua   ${String(g.slug).padEnd(36)} ${ten}  (van con trong database)`);
    boQua++;
    continue;
  }

  const listCuaNo = dsList.filter((l) => l.galleryId === g.id);
  const idListCuaNo = new Set(listCuaNo.map((l) => l.id));
  const selCuaNo = dsSelection.filter((s) => idListCuaNo.has(s.listId));
  const mucCuaNo = dsMucXong.filter((m) => m.galleryId === g.id);
  const biaCuaNo = dsBiaMuc.filter((m) => m.galleryId === g.id);
  const goiCuaNo = dsGoiMuc.filter((m) => m.galleryId === g.id);
  const gtCuaNo = dsAnhGioiThieu.filter((m) => m.galleryId === g.id);
  const moMucCuaNo = dsMoMuc.filter((m) => m.galleryId === g.id);

  console.log(
    `  ${ghiThat ? "phuc hoi" : "SE them "} ${String(g.slug).padEnd(36)} ${ten}` +
      `  (${selCuaNo.length} lua chon, ${listCuaNo.length} danh sach)`
  );

  if (ghiThat) {
    /*
      Mot giao dich cho ca album: neu ghi lua chon that bai giua chung thi khong
      de lai mot album rong trong database, kho hieu hon la khong co gi.
    */
    await prisma.$transaction([
      prisma.gallery.create({ data: doiNgay("gallery", g) as never }),
      ...listCuaNo.map((l) =>
        prisma.selectionList.create({ data: doiNgay("selectionList", l) as never })
      ),
      ...selCuaNo.map((s) =>
        prisma.selection.create({ data: doiNgay("selection", s) as never })
      ),
      ...mucCuaNo.map((m) =>
        prisma.mucXong.create({ data: doiNgay("mucXong", m) as never })
      ),
      ...biaCuaNo.map((m) => prisma.biaMuc.create({ data: m as never })),
      ...goiCuaNo.map((m) => prisma.goiMuc.create({ data: m as never })),
      ...gtCuaNo.map((m) => prisma.anhGioiThieu.create({ data: { ...m, taoLuc: new Date(m.taoLuc as string) } as never })),
      ...moMucCuaNo.map((m) => prisma.moMuc.create({ data: doiNgay("moMuc", m) as never })),
    ]);
  }
  daThem++;
}

console.log(
  `\n${ghiThat ? "Da phuc hoi" : "Se phuc hoi"} ${daThem} album` +
    (boQua ? `, bo qua ${boQua} album van con trong database.` : ".")
);

/*
  Nhan vien va nhat ky (ban sao luu tu phien ban 2). Chi phuc hoi khi KHONG
  loc theo album. Cung luat: chi them, khong ghi de. Mat khau KHONG co trong
  ban sao luu, nen nguoi duoc phuc hoi phai duoc quan ly cap lai mat khau.
*/
let nvThem = 0;
let nkThem = 0;
let nqThem = 0;
let ttThem = 0;
let dvThem = 0;
let cpThem = 0;
let mdvThem = 0;
let anvThem = 0;
const dot2: Record<string, number> = {};
if (!chiAlbum) {
  for (const nv of ban.bang.nhanVien ?? []) {
    const dangCo = await prisma.nhanVien.findFirst({
      where: { OR: [{ id: nv.id as string }, { tenDangNhap: nv.tenDangNhap as string }] },
    });
    if (dangCo) continue;
    nvThem++;
    if (ghiThat) {
      await prisma.nhanVien.create({
        data: { ...doiNgay("nhanVien", nv), matKhau: null, doiMatKhau: true } as never,
      });
    }
  }

  const dsNhatKy = ban.bang.nhatKy ?? [];
  if (dsNhatKy.length) {
    const daCo = new Set(
      (
        await prisma.nhatKy.findMany({
          where: { id: { in: dsNhatKy.map((d) => d.id as string) } },
          select: { id: true },
        })
      ).map((d) => d.id),
    );
    const moi = dsNhatKy.filter((d) => !daCo.has(d.id as string));
    nkThem = moi.length;
    if (ghiThat && moi.length) {
      await prisma.nhatKy.createMany({
        // chiTiet null phai bo di: cot Json khong nhan null tran.
        data: moi.map((d) => ({ ...doiNgay("nhatKy", d), chiTiet: d.chiTiet ?? undefined })) as never,
      });
    }
  }

  // Noi quy va thong tin studio: cung luat chi them, khong ghi de.
  for (const nq of ban.bang.noiQuy ?? []) {
    const dangCo = await prisma.noiQuy.findFirst({
      where: { OR: [{ id: nq.id as string }, ...(nq.maNQ ? [{ maNQ: nq.maNQ as string }] : [])] },
    });
    if (dangCo) continue;
    nqThem++;
    if (ghiThat) await prisma.noiQuy.create({ data: doiNgay("noiQuy", nq) as never });
  }
  const tt = (ban.bang.thongTinStudio ?? [])[0];
  if (tt && !(await prisma.thongTinStudio.findUnique({ where: { id: tt.id as string } }))) {
    ttThem = 1;
    if (ghiThat) await prisma.thongTinStudio.create({ data: doiNgay("thongTinStudio", tt) as never });
  }

  /*
    Muc dich vu cua trang gioi thieu (Dam ngo, Dinh hon…) — studio tu tao tren
    web nen khong lay lai duoc tu dau. Ghep theo id hoac key; key la duong dan
    da gui khach nen khong duoc trung.
  */
  for (const m of ban.bang.mucDichVu ?? []) {
    const dangCo = await prisma.mucDichVu.findFirst({
      where: { OR: [{ id: m.id as string }, { key: m.key as string }] },
    });
    if (dangCo) continue;
    mdvThem++;
    if (ghiThat) await prisma.mucDichVu.create({ data: doiNgay("mucDichVu", m) as never });
  }

  /*
    Anh dai dien nhan vien. Luu dang base64 trong tep sao luu (xem saoLuu.ts),
    phai giai nguoc truoc khi ghi. Chi ghi cho nguoi DA CO trong database —
    khoa chinh tro thang toi NhanVien, thieu nguoi thi Postgres nem loi.
  */
  for (const a of ban.bang.anhNhanVien ?? []) {
    const id = a.nhanVienId as string;
    if (await prisma.anhNhanVien.findUnique({ where: { nhanVienId: id } })) continue;
    if (!(await prisma.nhanVien.findUnique({ where: { id } }))) continue;
    anvThem++;
    if (ghiThat) {
      await prisma.anhNhanVien.create({
        data: {
          nhanVienId: id,
          duLieu: Buffer.from(a.duLieu as string, "base64"),
          capNhatLuc: new Date(a.capNhatLuc as string),
        },
      });
    }
  }

  /*
    Dich vu: chi them, ghep theo id hoac ma DV. Chi phi hang muc phuc hoi SAU
    dich vu (tro khoa toi no); dong nao tro toi dich vu khong co thi bo qua.
  */
  for (const dv of ban.bang.dichVu ?? []) {
    const dangCo = await prisma.dichVu.findFirst({
      where: { OR: [{ id: dv.id as string }, { maDV: dv.maDV as string }] },
    });
    if (dangCo) continue;
    dvThem++;
    if (ghiThat) await prisma.dichVu.create({ data: doiNgay("dichVu", dv) as never });
  }
  for (const cp of ban.bang.giaHangMuc ?? []) {
    if (await prisma.giaHangMuc.findUnique({ where: { id: cp.id as string } })) continue;
    if (ghiThat && !(await prisma.dichVu.findUnique({ where: { id: cp.dichVuId as string } }))) continue;
    cpThem++;
    if (ghiThat) await prisma.giaHangMuc.create({ data: doiNgay("giaHangMuc", cp) as never });
  }

  /*
    Bon bang dot 2 (chep tu AppSheet): chi them dong chua co. Dong trung id hay
    trung ma AppSheet thi Postgres tu bo qua (skipDuplicates). Dung thu tu khoa:
    khach → hop dong → chi tiet, phieu thu.
  */
  type UyPhucHoi = {
    findMany(a: unknown): Promise<{ id: string }[]>;
    createMany(a: unknown): Promise<unknown>;
  };
  for (const [ten, uy] of [
    ["khachHang", prisma.khachHang],
    ["hopDong", prisma.hopDong],
    ["chiTietHopDong", prisma.chiTietHopDong],
    ["phieuThu", prisma.phieuThu],
    ["lichChup", prisma.lichChup],
    ["congViec", prisma.congViec],
    /*
      17 bang them 24/12/2026, dung thu tu khai o BANG_THEM_2412 (bang duoc tro
      toi dung truoc). Chay SAU hop dong va album vi AlbumHopDong, GuiIn tro
      toi hai bang ay.
    */
    ...BANG_THEM_2412.map((t) => {
      const k = t[0].toLowerCase() + t.slice(1);
      return [k, (prisma as unknown as Record<string, unknown>)[k]] as [string, unknown];
    }),
  ] as [string, unknown][]) {
    const ds = (ban.bang[ten] ?? []) as Record<string, unknown>[];
    if (!ds.length) continue;
    const u = uy as UyPhucHoi;
    const daCo = new Set((await u.findMany({ select: { id: true } })).map((d) => d.id));
    const moi = ds.filter((d) => !daCo.has(d.id as string));
    dot2[ten] = moi.length;
    if (ghiThat) {
      for (let i = 0; i < moi.length; i += 1000) {
        await u.createMany({ data: moi.slice(i, i + 1000).map((d) => doiNgay(ten, d)), skipDuplicates: true });
      }
    }
  }

  console.log(
    `${ghiThat ? "Da phuc hoi" : "Se phuc hoi"} ${nvThem} nhan vien, ${nkThem} dong nhat ky, ${nqThem} noi quy, ${ttThem} thong tin studio, ${dvThem} dich vu, ${cpThem} chi phi hang muc, ${mdvThem} muc dich vu, ${anvThem} anh nhan vien` +
      (Object.keys(dot2).length ? `, ${Object.entries(dot2).map(([k, n]) => `${n} ${k}`).join(", ")}` : "") +
      "." +
      (nvThem ? " Nho cap lai mat khau cho nhung nguoi nay." : ""),
  );
}

if (!ghiThat && (daThem > 0 || nvThem > 0 || nkThem > 0 || nqThem > 0 || ttThem > 0 || dvThem > 0 || cpThem > 0 || mdvThem > 0 || anvThem > 0 || Object.values(dot2).some((n) => n > 0))) {
  console.log("\nGhi that thi them --ghi vao cuoi lenh.");
}
if (ghiThat && daThem > 0) {
  console.log(
    "\nNho: ban sao luu khong chua phieu Google. Neu vua phuc hoi sau mot su co " +
      "lon thi vao trang quan ly kiem tra muc ket noi Drive."
  );
}
