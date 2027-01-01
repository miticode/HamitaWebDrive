import { getPrisma } from "@/lib/db";
import type { Prisma } from "@/generated/prisma/client";
import { homNayStudio, MUI_GIO } from "@/lib/constants";
import {
  gioChuanMotNgay,
  gioDuocVe,
  goiTenNoiCham,
  RA_SOM,
  VAO_TRE,
  thieuGio,
  tinhNgayCong,
  tinhSoGio,
  xepGioRa,
  xepGioVao,
  type NoiCham,
} from "@/lib/chamCongChung";

/**
 * Chấm công — phần chạm database. Thêm 13/11/2026 (`KE-HOACH-CRM.md` đợt 4).
 *
 * Phần ĐỌC từ AppSheet nằm ở `src/lib/dongBoAppSheet.ts` (mục 8).
 * Phép tính thuần nằm ở `src/lib/chamCongChung.ts`.
 */

export type CaiDatCham = {
  gioBatDau: string | null;
  gioKetThuc: string | null;
  /** Vào ca tới mốc này là đúng giờ, miễn đủ giờ chuẩn (29/12/2026, hiện 10:00). */
  gioVaoMuonNhat: string | null;
  gioNghiGiuaBuoi: number | null;
  /** Số giờ của MỘT ngày công đầy đủ, suy từ giờ làm. Hiện là 8. */
  gioChuan: number | null;
  coSo: { ten: string; toaDo: string | null }[];
};

/**
 * Giờ làm và toạ độ hai cơ sở.
 *
 * HAI cơ sở chứ không một: gom cụm 6.114 lượt chấm bên AppSheet ra một cụm
 * 1.248 lượt cách Wedding House 411m — đó là Hami Baby. Chỉ biết một toạ độ
 * thì mọi lượt chấm ở cơ sở kia đều bị gọi là "ngoài tiệm".
 */
export async function docCaiDatCham(): Promise<CaiDatCham> {
  const t = await getPrisma().thongTinStudio.findFirst({
    select: { gioBatDau: true, gioKetThuc: true, gioVaoMuonNhat: true, gioNghiGiuaBuoi: true, toaDo: true, toaDo2: true },
  });
  return {
    gioBatDau: t?.gioBatDau ?? null,
    gioKetThuc: t?.gioKetThuc ?? null,
    gioVaoMuonNhat: t?.gioVaoMuonNhat ?? null,
    gioNghiGiuaBuoi: t?.gioNghiGiuaBuoi ?? null,
    gioChuan: gioChuanMotNgay(t?.gioBatDau ?? null, t?.gioKetThuc ?? null, t?.gioNghiGiuaBuoi ?? null),
    coSo: [
      { ten: "Wedding House", toaDo: t?.toaDo ?? null },
      { ten: "Hami Baby", toaDo: t?.toaDo2 ?? null },
    ],
  };
}

/** Phút trong ngày theo giờ studio — dùng để xếp đúng giờ / trễ giờ. */
export function phutTheoGioStudio(d: Date): number {
  const p = Object.fromEntries(
    new Intl.DateTimeFormat("en-GB", {
      timeZone: MUI_GIO,
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
    })
      .formatToParts(d)
      .map((x) => [x.type, x.value]),
  );
  return Number(p.hour) * 60 + Number(p.minute);
}

export type LuotHomNay = {
  id: string;
  ngay: string | null;
  gioVao: Date | null;
  gioRa: Date | null;
  soGio: number | null;
  trangThaiVao: string | null;
  /** Tính lúc đọc, không lưu — xem chú thích `xepGioRa`. */
  trangThaiRa: string | null;
  /** Số giờ còn thiếu so với một ngày đầy đủ. Làm dư thì 0. */
  conThieu: number;
  /** "HH:MM" được về hôm nay — giờ vào linh hoạt thì mỗi người một giờ. */
  gioVe: string | null;
  viTri: string | null;
  noiCham: NoiCham;
} | null;

/** Lượt chấm của chính người này trong NGÀY HÔM NAY theo giờ studio. */
export async function luotHomNay(maNV: string, caiDat: CaiDatCham): Promise<LuotHomNay> {
  const d = await getPrisma().chamCong.findFirst({
    /*
      CHỈ dòng lập trên web (`bamAppSheet: null`).

      Trong lúc chạy song song, cùng một ngày có thể có hai dòng: một chép từ
      AppSheet, một người bấm trên web. Màn của nhân viên phải hiện ĐÚNG lượt
      họ vừa bấm trên web, không phải bản chép về lúc 2 giờ sáng.
    */
    where: {
      maNV: { equals: maNV, mode: "insensitive" },
      ngay: homNayStudio(),
      matBenAppSheet: null,
      bamAppSheet: null,
    },
    orderBy: { taoLuc: "desc" },
  });
  if (!d) return null;
  return {
    id: d.id,
    ngay: d.ngay,
    gioVao: d.gioVao,
    gioRa: d.gioRa,
    soGio: d.soGio,
    /* Dòng web: xếp lại theo luật ĐANG DÙNG, khỏi kẹt nhãn của luật cũ. */
    trangThaiVao: d.gioVao ? xepGioVao(phutTheoGioStudio(d.gioVao), caiDat) : d.trangThaiVao,
    trangThaiRa: d.gioRa ? xepGioRa(phutTheoGioStudio(d.gioRa), d.soGio, caiDat) : null,
    conThieu: d.gioRa ? thieuGio(d.soGio, caiDat.gioChuan) : 0,
    gioVe: gioDuocVe(d.gioVao ? phutTheoGioStudio(d.gioVao) : null, caiDat, caiDat.gioNghiGiuaBuoi),
    viTri: d.viTri,
    noiCham: goiTenNoiCham(d.viTri, caiDat.coSo),
  };
}

/**
 * Bấm VÀO CA.
 *
 * Một người một ngày một dòng. Bấm lần hai trong cùng ngày thì KHÔNG tạo dòng
 * mới và cũng không ghi đè giờ vào — giờ vào đầu tiên mới là giờ thật, ghi đè
 * là xoá mất bằng chứng đi trễ.
 *
 * KHÔNG chặn theo vị trí (xem chú thích ở model ChamCong): 39,6% lượt chấm
 * thật cách tiệm hơn 500m vì đi chụp ngoài. Không có vị trí cũng cho chấm —
 * 334 lượt bên AppSheet mang toạ độ "0,0" là máy không lấy được.
 */
export async function vaoCa(
  maNV: string,
  phongBan: string | null,
  viTri: string | null,
  anhKho: string | null,
  caiDat: CaiDatCham,
): Promise<{ loi: string } | { ok: true; daCham: true } | { ok: true; daCham: false; id: string; ngay: string; gioVao: Date }> {
  const prisma = getPrisma();
  const ngay = homNayStudio();

  const da = await prisma.chamCong.findFirst({
    /* Chỉ dòng web — không bao giờ sửa vào bản chép từ AppSheet. */
    where: { maNV: { equals: maNV, mode: "insensitive" }, ngay, matBenAppSheet: null, bamAppSheet: null },
    select: { id: true, gioVao: true },
  });
  if (da?.gioVao) return { ok: true, daCham: true };

  const luc = new Date();
  const data = {
    maNV,
    phongBan,
    ngay,
    gioVao: luc,
    trangThai: "Đi làm",
    trangThaiVao: xepGioVao(phutTheoGioStudio(luc), caiDat),
    viTri,
    anhKho,
  };

  const dong = da
    ? await prisma.chamCong.update({ where: { id: da.id }, data, select: { id: true } })
    : await prisma.chamCong.create({ data, select: { id: true } });
  return { ok: true, daCham: false, id: dong.id, ngay, gioVao: luc };
}

/**
 * Bấm RA CA.
 *
 * Ghi đè được giờ ra (bấm nhầm rồi làm tiếp thì bấm lại), khác hẳn giờ vào.
 * Số giờ và ngày công tính lại mỗi lần bấm.
 *
 * Chưa vào ca mà bấm ra ca thì từ chối — một dòng chỉ có giờ ra là dòng không
 * đọc được, mà bảng lương ở đợt 5 sẽ ăn đúng mấy con số này.
 */
export async function raCa(
  maNV: string,
  viTri: string | null,
  caiDat: CaiDatCham,
): Promise<{ loi: string } | { ok: true }> {
  const prisma = getPrisma();
  const ngay = homNayStudio();

  const d = await prisma.chamCong.findFirst({
    where: { maNV: { equals: maNV, mode: "insensitive" }, ngay, matBenAppSheet: null, bamAppSheet: null },
    select: { id: true, gioVao: true, ghiChu: true },
  });
  if (!d?.gioVao) return { loi: "Chưa bấm vào ca hôm nay nên chưa ra ca được." };
  /* Ngày nghỉ có đơn đã duyệt — công đã ghi sẵn, bấm ra ca là đè mất (xem `ghiCongNgayNghi`). */
  if ((d.ghiChu ?? "").startsWith(DAU_NGHI_PHEP)) {
    return { loi: "Hôm nay anh chị có đơn nghỉ đã duyệt — công ngày nghỉ đã ghi sẵn, không cần bấm ra ca." };
  }

  const luc = new Date();
  const soGio = tinhSoGio(d.gioVao, luc, caiDat.gioNghiGiuaBuoi);
  await prisma.chamCong.update({
    where: { id: d.id },
    data: {
      gioRa: luc,
      soGio,
      soNgayCong: tinhNgayCong(soGio, caiDat.gioBatDau, caiDat.gioKetThuc, caiDat.gioNghiGiuaBuoi),
      /* Vị trí lúc ra ca chỉ ghi đè khi lấy được — không xoá vị trí vào ca. */
      ...(viTri ? { viTri } : {}),
    },
  });
  return { ok: true };
}

/**
 * GHI BÙ GIỜ RA CA — quản lý ghi hộ buổi nhân viên quên bấm (anh yêu cầu
 * 30/12/2026, trước ngày phòng Media bỏ AppSheet).
 *
 * Vì sao cần: xưa nay lượt quên bấm trên web được AppSheet đỡ — đo 01/11–29/12
 * có 47/106 lượt web không có giờ ra, 37 lượt trong đó người ta chấm bên
 * AppSheet cùng ngày. Bỏ AppSheet là ngày quên bấm thành 0 công, mà trước bản
 * này chỉ `vaoCa`/`raCa` ghi được bảng công: chữ nhắc "báo quản lý để ghi bù"
 * không có nút nào cho quản lý bấm.
 *
 * Ba điều phải giữ:
 * - **Chỉ dòng web, chỉ ngày ĐÃ QUA.** Hôm nay người ta có thể còn đang làm;
 *   dòng chép từ AppSheet thì không bao giờ sửa (nguyên tắc 68).
 * - **Ngày đã có dòng AppSheet thì không hiện**: `motDongMoiNgay` giữ bản
 *   AppSheet, ghi bù dòng web cũng không đổi được công của ngày đó.
 * - **Dấu vết ở ngay trên dòng**: `ghiChu` mở đầu bằng `GHI_BU`, kèm tên người
 *   ghi — đọc bảng công là biết giờ ra nào người đó tự bấm, giờ nào quản lý
 *   ghi hộ. Dòng mang dấu này thì quản lý SỬA LẠI được (ghi nhầm giờ); dòng
 *   nhân viên tự bấm ra thì không — đó là giờ thật, không ai sửa.
 */
export const GHI_BU = "Quản lý ghi bù giờ ra";

export type LuotQuenRa = {
  id: string;
  maNV: string;
  ngay: string;
  gioVao: Date;
  /** Có nếu quản lý đã ghi bù rồi — hiện để sửa lại khi ghi nhầm. */
  gioRa: Date | null;
  ghiChu: string | null;
};

/** Lượt quên bấm ra ca (và lượt đã ghi bù) trong một tháng "YYYY-MM". */
export async function luotQuenRa(thang: string): Promise<LuotQuenRa[]> {
  const prisma = getPrisma();
  const homNay = homNayStudio();
  const ds = await prisma.chamCong.findMany({
    where: {
      matBenAppSheet: null,
      bamAppSheet: null,
      ngay: { startsWith: thang, lt: homNay },
      gioVao: { not: null },
      NOT: { trangThai: "Nghỉ làm" },
      OR: [{ gioRa: null }, { ghiChu: { startsWith: GHI_BU } }],
    },
    select: { id: true, maNV: true, ngay: true, gioVao: true, gioRa: true, ghiChu: true },
    orderBy: [{ ngay: "desc" }, { maNV: "asc" }],
  });
  if (!ds.length) return [];

  /* Ngày nào bên AppSheet đã có dòng của người đó thì bỏ — xem chú thích trên. */
  const coAppSheet = new Set(
    (
      await prisma.chamCong.findMany({
        where: { NOT: { bamAppSheet: null }, ngay: { in: [...new Set(ds.map((d) => d.ngay!))] } },
        select: { maNV: true, ngay: true },
      })
    ).map((d) => `${(d.maNV ?? "").toLowerCase()}|${d.ngay}`),
  );
  return ds
    .filter((d) => d.maNV && d.ngay && d.gioVao && !coAppSheet.has(`${d.maNV.toLowerCase()}|${d.ngay}`))
    .map((d) => ({ id: d.id, maNV: d.maNV!, ngay: d.ngay!, gioVao: d.gioVao!, gioRa: d.gioRa, ghiChu: d.ghiChu }));
}

/**
 * Ghi (hoặc sửa lại) giờ ra cho một lượt quên bấm. `gio` là "HH:MM" theo giờ
 * studio, cùng ngày với giờ vào — đo 06–12/2026 chưa có ca nào ra sau nửa đêm.
 */
export async function ghiBuGioRa(
  id: string,
  gio: string,
  nguoiGhi: string,
  caiDat: CaiDatCham,
): Promise<{ loi: string } | { ok: true; maNV: string; ngay: string; gioRaCu: Date | null; gioRa: Date; soGio: number; soNgayCong: number }> {
  const m = /^(\d{2}):(\d{2})$/.exec(gio.trim());
  if (!m || Number(m[1]) > 23 || Number(m[2]) > 59) return { loi: "Giờ ra chưa đúng (ví dụ 18:00)." };

  const prisma = getPrisma();
  const d = await prisma.chamCong.findUnique({
    where: { id },
    select: { maNV: true, ngay: true, gioVao: true, gioRa: true, ghiChu: true, bamAppSheet: true, matBenAppSheet: true, trangThai: true },
  });
  if (!d || !d.maNV || !d.ngay) return { loi: "Không tìm thấy lượt chấm này." };
  if (d.bamAppSheet || d.matBenAppSheet) return { loi: "Lượt này chép từ AppSheet — web không sửa." };
  if (!d.gioVao) return { loi: "Lượt này chưa có giờ vào nên không ghi giờ ra được." };
  if (d.ngay >= homNayStudio()) return { loi: "Chỉ ghi bù cho ngày đã qua — hôm nay nhân viên tự bấm ra ca." };
  const daGhiBu = !!d.ghiChu?.startsWith(GHI_BU);
  if (d.gioRa && !daGhiBu) return { loi: "Nhân viên đã tự bấm ra ca rồi — giờ đó không sửa." };

  /* Giờ studio là UTC+7 cố định (Việt Nam không đổi giờ mùa hè). */
  const gioRa = new Date(`${d.ngay}T${m[1]}:${m[2]}:00+07:00`);
  if (Number.isNaN(gioRa.getTime())) return { loi: "Giờ ra chưa đúng (ví dụ 18:00)." };
  if (gioRa.getTime() <= d.gioVao.getTime()) {
    return { loi: `Giờ ra phải sau giờ vào (${gioChuoi(d.gioVao)}).` };
  }

  const soGio = tinhSoGio(d.gioVao, gioRa, caiDat.gioNghiGiuaBuoi);
  const soNgayCong = tinhNgayCong(soGio, caiDat.gioBatDau, caiDat.gioKetThuc, caiDat.gioNghiGiuaBuoi);
  /*
    updateMany kèm điều kiện thay cho update trơn: giữa lúc quản lý mở trang và
    bấm ghi, chẳng may dòng đã được ai đó ghi giờ ra thì không đè lên.
  */
  const kq = await prisma.chamCong.updateMany({
    where: { id, ...(daGhiBu ? { ghiChu: d.ghiChu } : { gioRa: null }) },
    data: {
      gioRa,
      soGio,
      soNgayCong,
      ghiChu: `${GHI_BU} — ${nguoiGhi}, ${lucGhi(new Date())}`,
    },
  });
  if (kq.count === 0) return { loi: "Lượt này vừa được ghi giờ ra — tải lại trang để xem." };
  return { ok: true, maNV: d.maNV, ngay: d.ngay, gioRaCu: d.gioRa, gioRa, soGio, soNgayCong };
}

/** "30/12 22:54" theo giờ studio. */
/*
  CÔNG CỦA NGÀY NGHỈ CÓ ĐƠN ĐÃ DUYỆT — anh yêu cầu 30/12/2026.

  Soát tài khoản nhân viên trước 01/01/2027 (ngày web bắt đầu tính lương) thấy
  nút Duyệt trên web chỉ đổi trạng thái đơn, không ghi gì vào bảng công — nghỉ
  có lương mà bảng lương không cộng ngày đó. AppSheet thì tự ghi: đo đủ 66/66
  đơn xin nghỉ đã duyệt từ 09/2026 đều có một dòng chấm công cùng ngày, đúng
  một khuôn:

    hưởng lương     → "Đi làm",   1 công, 8 giờ, 08:30–18:00
    không hưởng     → "Nghỉ làm", 0 công, 0 giờ, 08:30–18:00
    ghi chú         → "Xin nghỉ ngày: MM/DD/YYYY"

  Web ghi y khuôn đó (giờ lấy từ Thông tin studio), ghi chú mở đầu bằng
  `DAU_NGHI_PHEP` để `raCa` nhận ra mà không cho bấm đè.

  KHÔNG ĐÈ GIỜ THẬT: ngày đó đã có dòng chép từ AppSheet, hay người đó đã tự
  bấm vào ca trên web (nghỉ rồi lại đi làm), thì để nguyên và báo lại cho quản
  lý — đè lên là xoá mất giờ làm thật.

  Chỉ "Xin nghỉ". "Nghỉ buổi chiều" không tự ghi: cả lịch sử chỉ có 2 đơn,
  đều không lương, chưa có mẫu nào cho nửa ngày có lương để làm theo — buổi
  sáng người đó vẫn tự bấm vào/ra như thường.
*/
export const DAU_NGHI_PHEP = "Xin nghỉ ngày";

type ChoGhiCong = Pick<ReturnType<typeof getPrisma>, "chamCong" | "nhanVien">;

export async function ghiCongNgayNghi(
  maNV: string,
  ngay: string,
  huongLuong: boolean,
  nguoiDuyet: string,
  caiDat: CaiDatCham,
  db: ChoGhiCong = getPrisma(),
): Promise<{ ghi: string } | { boQua: string }> {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(ngay);
  if (!m) return { boQua: "Ngày trên đơn chưa đúng nên web không ghi công." };
  const ngayVN = `${m[3]}/${m[2]}/${m[1]}`;

  const cu = await db.chamCong.findMany({
    where: { maNV: { equals: maNV, mode: "insensitive" }, ngay, matBenAppSheet: null },
    select: { id: true, gioVao: true, ghiChu: true, bamAppSheet: true },
  });
  if (cu.some((c) => c.bamAppSheet)) {
    return { boQua: `Ngày ${ngayVN} đã có dòng chấm công chép từ AppSheet — web giữ nguyên, không ghi công nghỉ.` };
  }
  const tuBam = cu.find((c) => c.gioVao && !(c.ghiChu ?? "").startsWith(DAU_NGHI_PHEP));
  if (tuBam) {
    return { boQua: `Ngày ${ngayVN} người này đã tự bấm vào ca — web giữ nguyên giờ thật, không ghi công nghỉ.` };
  }

  const gioVao = new Date(`${ngay}T${caiDat.gioBatDau ?? "08:30"}:00+07:00`);
  const gioRa = new Date(`${ngay}T${caiDat.gioKetThuc ?? "18:00"}:00+07:00`);
  if (!(gioRa > gioVao)) return { boQua: "Giờ làm trong Thông tin studio chưa đúng nên web không ghi công." };
  const nv = await db.nhanVien.findFirst({
    where: { maNV: { equals: maNV, mode: "insensitive" } },
    select: { phongBan: true },
  });

  /* Ghi kiểu rõ ràng: object rời không bị TypeScript soát cột thừa, gõ sai tên cột là chỉ nổ lúc chạy. */
  const data: Prisma.ChamCongUncheckedCreateInput = {
    maNV,
    phongBan: nv?.phongBan ?? null,
    ngay,
    gioVao,
    gioRa,
    soGio: huongLuong ? (caiDat.gioChuan ?? tinhSoGio(gioVao, gioRa, caiDat.gioNghiGiuaBuoi)) : 0,
    /* Một ngày nghỉ có lương là trọn MỘT công — không tính theo giờ như ngày đi làm. */
    soNgayCong: huongLuong ? 1 : 0,
    trangThai: huongLuong ? "Đi làm" : "Nghỉ làm",
    trangThaiVao: null,
    viTri: null,
    ghiChu: `${DAU_NGHI_PHEP}: ${ngayVN} (${huongLuong ? "hưởng lương" : "không hưởng lương"}) — ${nguoiDuyet} duyệt đơn`,
  };
  const deLen = cu.find((c) => !c.bamAppSheet);
  if (deLen) await db.chamCong.update({ where: { id: deLen.id }, data });
  else await db.chamCong.create({ data });
  return { ghi: huongLuong ? `Đã ghi 1 công cho ngày ${ngayVN} (nghỉ có lương).` : `Đã ghi ngày ${ngayVN} là nghỉ không lương (0 công).` };
}

function lucGhi(d: Date): string {
  const p = Object.fromEntries(
    new Intl.DateTimeFormat("en-GB", { timeZone: MUI_GIO, day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit", hour12: false })
      .formatToParts(d)
      .map((x) => [x.type, x.value]),
  );
  return `${p.day}/${p.month} ${p.hour}:${p.minute}`;
}

function gioChuoi(d: Date): string {
  const p = phutTheoGioStudio(d);
  return `${String(Math.floor(p / 60)).padStart(2, "0")}:${String(p % 60).padStart(2, "0")}`;
}

/**
 * MỘT NGƯỜI MỘT NGÀY CHỈ ĐẾM MỘT LẦN.
 *
 * Trong lúc chạy song song (anh cho tiệm dùng thử 13/11/2026), ai chấm cả bên
 * AppSheet lẫn trên web trong cùng một ngày sẽ sinh RA HAI DÒNG cho cùng một
 * buổi — một chép về lúc 2 giờ sáng, một do họ bấm. Cộng cả hai là **ngày công
 * nhân đôi, và lương trả dư**.
 *
 * Giữ dòng nào: ưu tiên bản CHÉP TỪ APPSHEET, vì tới ngày chuyển hẳn AppSheet
 * vẫn là bản gốc — con số bảng lương xưa nay vẫn lấy từ đó. Hết giai đoạn
 * song song thì không còn dòng AppSheet mới nào nữa nên luật này tự hết tác
 * dụng, không phải gỡ.
 *
 * Đo lúc viết: 6.114 dòng ứng với đúng 6.114 cặp (người, ngày) — chưa trùng
 * dòng nào, vì chưa ai chấm trên web. Đây là hàng rào dựng trước.
 */
export function motDongMoiNgay<T extends { maNV: string | null; ngay: string | null; bamAppSheet?: string | null }>(
  ds: T[],
): T[] {
  const giu = new Map<string, T>();
  for (const d of ds) {
    const k = `${(d.maNV ?? "").toLowerCase()}|${d.ngay ?? ""}`;
    const da = giu.get(k);
    if (!da) giu.set(k, d);
    else if (!da.bamAppSheet && d.bamAppSheet) giu.set(k, d);
  }
  return [...giu.values()];
}

export type DongBangCong = {
  maNV: string;
  soLuot: number;
  soNgayCong: number;
  soGio: number;
  soLanTre: number;
  soLanNgoaiTiem: number;
  soLanKhongRoViTri: number;
  thieuGioRa: number;
  /** Số buổi về sớm (13/11/2026) — giờ vào linh hoạt thì là buổi chưa đủ giờ chuẩn. */
  soLanVeSom: number;
  /** Tổng số giờ còn thiếu so với chuẩn, cộng cả tháng. */
  tongThieuGio: number;
};

/**
 * Bảng công một tháng, gộp theo từng người.
 *
 * Gộp bằng JavaScript chứ không bằng SQL: một tháng chỉ vài trăm dòng, mà mấy
 * con số "ngoài tiệm" / "không rõ vị trí" phải tính khoảng cách từ chuỗi toạ
 * độ — SQL không làm được nếu không thêm cột, mà thêm cột thì bản chép từ
 * AppSheet lại khác bản gốc (xem chú thích ở model ChamCong).
 */
export async function bangCongThang(
  thang: string,
  caiDat: CaiDatCham,
): Promise<DongBangCong[]> {
  const ds = motDongMoiNgay(
    await getPrisma().chamCong.findMany({
      where: { ngay: { startsWith: thang }, matBenAppSheet: null },
      select: {
        maNV: true,
        ngay: true,
        bamAppSheet: true,
        soGio: true,
        soNgayCong: true,
        trangThai: true,
        trangThaiVao: true,
        viTri: true,
        gioVao: true,
        gioRa: true,
      },
    }),
  );

  /*
    GỘP THEO MÃ ĐÃ HẠ CHỮ THƯỜNG.

    Bên AppSheet cùng một người có thể mang hai cách viết mã: tháng 10/2026 có
    "npk1211" 18 lượt và "Npk1211" 13 lượt — cùng một người. Gộp theo chuỗi
    nguyên văn là tách họ làm hai dòng, mỗi dòng nửa số ngày công, và tới đợt 5
    là tính lương sai.

    Cả hệ thống đã tra mã nhân viên theo cách này rồi (`tenTheoMaNV` trong
    hopDongMayChu.ts cũng hạ chữ thường) — đây chỉ là theo cho đúng.

    Cách viết hiện ra bảng là cách viết XUẤT HIỆN NHIỀU NHẤT, để nhìn giống
    những gì người ta quen thấy bên AppSheet.
  */
  const theoNguoi = new Map<string, DongBangCong>();
  const demCachViet = new Map<string, Map<string, number>>();

  for (const d of ds) {
    const nguyenVan = d.maNV ?? "(không rõ)";
    const ma = nguyenVan.toLowerCase();

    const cv = demCachViet.get(ma) ?? new Map<string, number>();
    cv.set(nguyenVan, (cv.get(nguyenVan) ?? 0) + 1);
    demCachViet.set(ma, cv);

    let r = theoNguoi.get(ma);
    if (!r) {
      r = {
        maNV: nguyenVan,
        soLuot: 0,
        soNgayCong: 0,
        soGio: 0,
        soLanTre: 0,
        soLanNgoaiTiem: 0,
        soLanKhongRoViTri: 0,
        thieuGioRa: 0,
        soLanVeSom: 0,
        tongThieuGio: 0,
      };
      theoNguoi.set(ma, r);
    }
    r.soLuot++;
    r.soNgayCong += d.soNgayCong ?? 0;
    r.soGio += d.soGio ?? 0;
    /*
      Trễ hay đúng giờ: xếp lại từ GIỜ VÀO THẬT theo luật đang dùng (giờ vào
      linh hoạt, 29/12/2026) — cho CẢ dòng chép từ AppSheet. Đo tháng 12:
      280/378 dòng là AppSheet và bảng ưu tiên bản AppSheet, 21 dòng AppSheet
      ghi "Trễ giờ" dù vào trước 10h. Chỉ xếp lại dòng web thì luật mới gần
      như không tới được bảng. Không sửa dữ liệu: nhãn AppSheet vẫn nằm nguyên
      trong cột `trangThaiVao`, chỉ dùng khi dòng không có giờ vào.

      Ngày "Nghỉ làm" không phải trễ, cũng không phải về sớm — tháng 12 có 7
      dòng như vậy bên AppSheet mang 0 giờ, tính vào "về sớm" là sai.
    */
    const nghi = d.trangThai === "Nghỉ làm";
    const tre = d.gioVao
      ? xepGioVao(phutTheoGioStudio(d.gioVao), caiDat) === VAO_TRE
      : d.trangThaiVao === VAO_TRE;
    if (tre && !nghi) r.soLanTre++;
    if (d.gioVao && !d.gioRa) r.thieuGioRa++;
    /*
      Chỉ xét về sớm / thiếu giờ khi ĐÃ CÓ giờ ra. Buổi chưa bấm ra ca thì số
      giờ bằng 0, cộng vào "thiếu giờ" là biến một lần quên bấm thành 8 tiếng
      nợ công — cột "thiếu giờ ra" bên cạnh đã nói đúng chuyện đó rồi.
    */
    if (d.gioRa) {
      if (!nghi && xepGioRa(phutTheoGioStudio(d.gioRa), d.soGio, caiDat) === RA_SOM) r.soLanVeSom++;
      r.tongThieuGio += thieuGio(d.soGio, caiDat.gioChuan);
    }
    const noi = goiTenNoiCham(d.viTri, caiDat.coSo);
    if (noi.kieu === "ngoai-tiem") r.soLanNgoaiTiem++;
    if (noi.kieu === "khong-ro") r.soLanKhongRoViTri++;
  }

  return [...theoNguoi.entries()]
    .map(([ma, r]) => {
      const cachViet = [...(demCachViet.get(ma) ?? new Map())].sort((a, b) => b[1] - a[1])[0]?.[0];
      return {
        ...r,
        maNV: cachViet ?? r.maNV,
        soNgayCong: Math.round(r.soNgayCong * 100) / 100,
        soGio: Math.round(r.soGio * 100) / 100,
        tongThieuGio: Math.round(r.tongThieuGio * 10) / 10,
      };
    })
    .sort((a, b) => b.soNgayCong - a.soNgayCong);
}

/**
 * NGÀY ĐÃ VÀO CA MÀ CHƯA BẤM RA CA — anh yêu cầu 01/01/2027 ("3 người không
 * được tính công vì chưa bấm ra ca, hãy hiển thị cho họ xem và nêu lí do thật
 * rõ ràng").
 *
 * Công chỉ được tính lúc bấm ra ca (`raCa` ghi `soNgayCong`), nên những ngày
 * này là 0 công — bảng lương hiện "0" mà không nói vì sao. Hàm này trả đúng
 * danh sách ấy để các trang nói thẳng lý do.
 *
 * Chỉ dòng chấm trên web. Ngày nào bên AppSheet cũng có dòng thì bỏ: lương đã
 * lấy dòng AppSheet (`motDongMoiNgay`), công ngày ấy vẫn đủ, nhắc là báo giả.
 */
export async function docChuaRaCa(
  thangChuoi: string,
  maNV?: string,
): Promise<{ maNV: string; ngay: string; gioVao: Date }[]> {
  const prisma = getPrisma();
  const cuaAi = maNV ? { maNV: { equals: maNV, mode: "insensitive" as const } } : {};
  const [chua, coAS] = await Promise.all([
    prisma.chamCong.findMany({
      where: {
        matBenAppSheet: null,
        bamAppSheet: null,
        ngay: { startsWith: thangChuoi },
        gioVao: { not: null },
        gioRa: null,
        ...cuaAi,
      },
      select: { maNV: true, ngay: true, gioVao: true },
      orderBy: { ngay: "desc" },
    }),
    prisma.chamCong.findMany({
      where: { matBenAppSheet: null, bamAppSheet: { not: null }, ngay: { startsWith: thangChuoi }, ...cuaAi },
      select: { maNV: true, ngay: true },
    }),
  ]);
  const khoa = (m: string | null, n: string | null) => `${(m ?? "").toLowerCase()}|${n ?? ""}`;
  const daCo = new Set(coAS.map((c) => khoa(c.maNV, c.ngay)));
  return chua.flatMap((c) =>
    c.maNV && c.ngay && c.gioVao && !daCo.has(khoa(c.maNV, c.ngay))
      ? [{ maNV: c.maNV, ngay: c.ngay, gioVao: c.gioVao }]
      : [],
  );
}
