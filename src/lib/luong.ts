import { getPrisma } from "@/lib/db";
import { docChuaRaCa, motDongMoiNgay } from "@/lib/chamCong";
import { kiemDanhGia, kiemLuongCung, type DanhGiaSach, type DuLieuDanhGia } from "@/lib/danhGiaChung";

/**
 * TÍNH LƯƠNG — thêm 13/11/2026 (`KE-HOACH-CRM.md` đợt 5).
 *
 * ── Công thức ─────────────────────────────────────────────────────────────
 * KHÔNG đoán. Đo ngược từ 341 dòng "Lương nhân viên" thật bên AppSheet:
 *
 *   Lương tháng = Lương cứng ÷ ngày công tháng × Số ngày làm việc  (lệch ≤ 10đ)
 *   Tổng lương  = Lương tháng + Lương SP + Thưởng − Phạt           341/341
 *   Thực lãnh   = Tổng lương − Tạm ứng                             341/341
 *   Còn lại     = Thực lãnh − Đã thanh toán                        341/341
 *
 * ── Từng con số lấy ở đâu ─────────────────────────────────────────────────
 * Cũng đo ngược, không đoán:
 *
 *   Số ngày làm việc ← tổng `soNgayCong` bảng ChamCong theo (maNV, tháng)  227/227
 *   Lương SP         ← tổng `thanhTien` bảng CongViec theo ngayHoanThanh   260/261
 *   Thưởng / Phạt    ← tổng bảng DanhGia theo (maNV, kỳ)                   231/231
 *
 * **Tạm ứng KHÔNG tự tính được.** Bên AppSheet 13/341 dòng có tạm ứng, mà
 * bảng "Yêu cầu" chỉ có 5 đơn xin ứng lương — hai con số không khớp, nên
 * không có đường nối nào đáng tin. Để quản lý tự điền.
 *
 * ── Quyền ─────────────────────────────────────────────────────────────────
 * Quản lý xem cả tiệm; người khác CHỈ xem của chính mình. Kiểm ở từng hàm
 * gọi, không tin việc trang đã giấu (nguyên tắc 3).
 */

/** "11/2026" — đúng dạng cột "Lương ID" bên AppSheet. */
export function maKy(nam: number, thang: number): string {
  return `${String(thang).padStart(2, "0")}/${nam}`;
}

/*
  VIỆC TÍCH XONG VÀO KỲ LƯƠNG ĐÃ CHỐT — anh chọn 30/12/2026 ("2": giữ cách
  tính, chỉ cảnh báo rõ).

  Lỗ: tiền công việc có mặt tính theo NGÀY BUỔI CHỤP (actionsViec.ts, anh chốt
  21/12). Khách chụp trước, lập hợp đồng sau — đo 2026: 55/1.110 hợp đồng có
  buổi chụp trước ngày lập, trễ trung vị 3 ngày, lâu nhất 33 — thì việc được
  tích "Đã làm" khi kỳ của ngày chụp có thể đã chốt. Tiền rơi vào kỳ đã chốt:
  phiếu đã chốt không có nó, kỳ sau cũng không cộng, và trước bản này web im
  lặng.

  Cách làm: lúc tích, nếu kỳ đã chốt thì ghi một dòng nhật ký
  `viec-vao-ky-da-chot` (kèm kỳ, người làm, tiền). Trang Lương của kỳ đó và
  Tổng quan của quản lý đọc lại các dòng ấy. Dòng nào ghi TRƯỚC lần chốt gần
  nhất của kỳ thì coi là đã xử lý — quản lý mở lại kỳ, tính lại, chốt lại là
  cảnh báo tự hết. Việc đã bị mở lại (không còn "Đã làm" trong tháng đó) cũng
  tự rơi khỏi danh sách.

  Không thêm cột: lần chốt của kỳ đọc từ nhật ký `chot-ky-luong`.

  CHỈ KỲ TÍNH TRÊN WEB (`bamAppSheet: null`). Anh chốt 30/12/2026: lương tháng
  12 vẫn trả theo AppSheet, từ 01/2027 mới tính trên web. Kỳ chép từ AppSheet
  mang cờ "đã chốt" chỉ để máy tính lương không ghi đè số tiệm đã trả — tiền
  của kỳ đó AppSheet lo, báo "chưa nằm trong phiếu lương" là báo sai.
*/

/** Kỳ lương "MM/YYYY" của một ngày "YYYY-MM-DD" nếu kỳ đó ĐÃ CHỐT, không thì null. */
export async function kyDaChotCuaNgay(ngay: string): Promise<string | null> {
  const m = /^(\d{4})-(\d{2})/.exec(ngay);
  if (!m) return null;
  const ky = maKy(Number(m[1]), Number(m[2]));
  const k = await getPrisma().kyLuong.findFirst({ where: { maAppSheet: ky }, select: { daChot: true, bamAppSheet: true } });
  return k?.daChot && !k.bamAppSheet ? ky : null;
}

export type ViecSauChot = {
  viecId: string;
  ky: string;
  maNV: string | null;
  viec: string;
  ngay: string;
  tien: number;
  luc: Date;
};

/**
 * Việc tích xong vào kỳ đã chốt mà CHƯA được tính lại. Không truyền kỳ thì
 * lấy mọi kỳ (cho Tổng quan). Một việc tích nhiều lần chỉ tính lần mới nhất.
 */
export async function docViecSauChot(
  ky?: string,
  /* Nhận client từ ngoài để kịch bản thử chạy trong một giao dịch rồi huỷ — nhật ký không được xoá tay. */
  prisma: Pick<ReturnType<typeof getPrisma>, "nhatKy" | "kyLuong" | "congViec"> = getPrisma(),
): Promise<ViecSauChot[]> {
  const nk = await prisma.nhatKy.findMany({
    where: { hanhDong: "viec-vao-ky-da-chot", ...(ky ? { chiTiet: { path: ["ky"], equals: ky } } : {}) },
    select: { luc: true, doiTuongId: true, chiTiet: true },
    orderBy: { luc: "desc" },
    take: 500,
  });
  if (!nk.length) return [];

  /* "12/2026" và "1/2027" (dòng chốt ghi tháng không đệm số 0) → "01/2027". */
  const chuan = (s: unknown) => {
    const m = /^(\d{1,2})\/(\d{4})$/.exec(String(s ?? ""));
    return m ? maKy(Number(m[2]), Number(m[1])) : "";
  };
  const chotGanNhat = new Map<string, Date>();
  for (const c of await prisma.nhatKy.findMany({
    where: { hanhDong: "chot-ky-luong" },
    select: { luc: true, chiTiet: true },
    orderBy: { luc: "desc" },
  })) {
    const k = chuan((c.chiTiet as { ky?: unknown } | null)?.ky);
    if (k && !chotGanNhat.has(k)) chotGanNhat.set(k, c.luc);
  }

  const daThay = new Set<string>();
  const ung: ViecSauChot[] = [];
  for (const d of nk) {
    const ct = (d.chiTiet ?? {}) as Record<string, unknown>;
    const k = String(ct.ky ?? "");
    if (!d.doiTuongId || daThay.has(d.doiTuongId)) continue;
    daThay.add(d.doiTuongId);
    const chot = chotGanNhat.get(k);
    if (chot && chot >= d.luc) continue;
    ung.push({
      viecId: d.doiTuongId,
      ky: k,
      maNV: ct.maNV ? String(ct.maNV) : null,
      viec: String(ct.viec ?? "Việc"),
      ngay: String(ct.ngay ?? ""),
      tien: Number(ct.tien) || 0,
      luc: d.luc,
    });
  }
  if (!ung.length) return [];

  /* Kỳ đã mở lại thì không còn là "đã chốt" — tính lương lúc này là tự có. */
  const kyCon = new Set(
    (await prisma.kyLuong.findMany({ where: { maAppSheet: { in: [...new Set(ung.map((u) => u.ky))] }, daChot: true, bamAppSheet: null }, select: { maAppSheet: true } }))
      .map((x) => x.maAppSheet!),
  );
  /* Việc đã bị mở lại, hay ngày hoàn thành đã đổi sang tháng khác, thì bỏ. */
  const conXong = new Map(
    (await prisma.congViec.findMany({
      where: { id: { in: ung.map((u) => u.viecId) }, trangThai: "Đã làm" },
      select: { id: true, ngayHoanThanh: true },
    })).map((v) => [v.id, v.ngayHoanThanh ?? ""]),
  );
  return ung.filter((u) => kyCon.has(u.ky) && (conXong.get(u.viecId) ?? "").slice(0, 7) === u.ngay.slice(0, 7));
}

/** "2026-11" — dạng dùng để lọc cột ngày kiểu chuỗi. */
function thangISO(nam: number, thang: number): string {
  return `${nam}-${String(thang).padStart(2, "0")}`;
}

export type DongLuongTinh = {
  maNV: string;
  phongBan: string | null;
  luongCung: number;
  soNgayLam: number;
  soGioLam: number;
  luongThang: number;
  luongSP: number;
  thuong: number;
  phat: number;
  tongLuong: number;
  tamUng: number;
  thucLanh: number;
  /** Chưa biết lương cứng của người này — con số tính ra không dùng được. */
  thieuLuongCung: boolean;
};

/**
 * Tính thử một kỳ lương từ dữ liệu đang có. KHÔNG ghi gì vào database.
 *
 * Gom theo mã nhân viên ĐÃ HẠ CHỮ THƯỜNG, cùng lý do với bảng công: bên
 * AppSheet một người có thể mang hai cách viết mã ("npk1211" và "Npk1211"),
 * gộp theo chuỗi nguyên văn là trả lương một người thành hai.
 */
export async function tinhThuKyLuong(nam: number, thang: number): Promise<DongLuongTinh[]> {
  const prisma = getPrisma();
  const ky = maKy(nam, thang);
  const thangChuoi = thangISO(nam, thang);

  const [tt, cham, viec, danhGia, nhanVien, luongCu] = await Promise.all([
    prisma.thongTinStudio.findFirst({ select: { ngayCongThang: true } }),
    /*
      Lọc trùng ở bước dưới, không ở đây: một người một ngày chỉ được tính một
      lần, nếu không thì ai chấm cả hai nơi trong lúc chạy song song sẽ được
      trả lương gấp đôi ngày đó. Xem `motDongMoiNgay`.
    */
    prisma.chamCong.findMany({
      where: { ngay: { startsWith: thangChuoi }, matBenAppSheet: null },
      select: { maNV: true, ngay: true, bamAppSheet: true, phongBan: true, soNgayCong: true, soGio: true },
    }),
    prisma.congViec.findMany({
      where: { ngayHoanThanh: { startsWith: thangChuoi }, matBenAppSheet: null },
      select: { nguoiPhuTrachMaNV: true, thanhTien: true },
    }),
    prisma.danhGia.findMany({
      where: { kyLuong: ky, matBenAppSheet: null },
      select: { maNV: true, loai: true, soTien: true },
    }),
    prisma.nhanVien.findMany({ select: { maNV: true, luongCung: true, phongBan: true } }),
    /* Lương cứng của kỳ gần nhất — dùng khi bảng NhanVien chưa khai. */
    prisma.luongNhanVien.findMany({
      where: { matBenAppSheet: null },
      select: { maNV: true, luongCung: true, nam: true, thang: true, phongBan: true },
      orderBy: [{ nam: "desc" }, { thang: "desc" }],
    }),
  ]);

  const ngayCongThang = tt?.ngayCongThang ?? 30;

  const khoa = (s: string | null | undefined) => (s ?? "").trim().toLowerCase();

  const luongCungTheoMa = new Map<string, number>();
  const phongBanTheoMa = new Map<string, string | null>();
  /* Kỳ gần nhất đứng trước trong danh sách, nên chỉ nhận lần đầu gặp. */
  for (const l of luongCu) {
    const k = khoa(l.maNV);
    if (!k) continue;
    if (!luongCungTheoMa.has(k) && l.luongCung > 0) luongCungTheoMa.set(k, l.luongCung);
    if (!phongBanTheoMa.has(k)) phongBanTheoMa.set(k, l.phongBan);
  }
  /* Bảng NhanVien ĐÈ LÊN giá trị cũ: đó là con số quản lý chủ động khai. */
  for (const nv of nhanVien) {
    const k = khoa(nv.maNV);
    if (!k) continue;
    if (nv.luongCung != null) luongCungTheoMa.set(k, nv.luongCung);
    if (nv.phongBan) phongBanTheoMa.set(k, nv.phongBan);
  }

  type Gom = { ngay: number; gio: number; sp: number; thuong: number; phat: number; phongBan: string | null };
  const gom = new Map<string, Gom>();
  const lay = (k: string): Gom => {
    let g = gom.get(k);
    if (!g) {
      g = { ngay: 0, gio: 0, sp: 0, thuong: 0, phat: 0, phongBan: phongBanTheoMa.get(k) ?? null };
      gom.set(k, g);
    }
    return g;
  };

  for (const c of motDongMoiNgay(cham)) {
    const k = khoa(c.maNV);
    if (!k) continue;
    const g = lay(k);
    g.ngay += c.soNgayCong ?? 0;
    g.gio += c.soGio ?? 0;
    if (!g.phongBan && c.phongBan) g.phongBan = c.phongBan;
  }
  for (const v of viec) {
    const k = khoa(v.nguoiPhuTrachMaNV);
    if (!k) continue;
    lay(k).sp += v.thanhTien ?? 0;
  }
  for (const d of danhGia) {
    const k = khoa(d.maNV);
    if (!k) continue;
    const g = lay(k);
    if (d.loai === "Phạt") g.phat += d.soTien;
    else g.thuong += d.soTien;
  }

  const ra: DongLuongTinh[] = [];
  for (const [k, g] of gom) {
    const luongCung = luongCungTheoMa.get(k) ?? 0;
    const soNgayLam = Math.round(g.ngay * 100) / 100;
    const luongThang = Math.round((luongCung / ngayCongThang) * soNgayLam);
    const tongLuong = luongThang + g.sp + g.thuong - g.phat;
    ra.push({
      maNV: k,
      phongBan: g.phongBan,
      luongCung,
      soNgayLam,
      soGioLam: Math.round(g.gio * 100) / 100,
      luongThang,
      luongSP: g.sp,
      thuong: g.thuong,
      phat: g.phat,
      tongLuong,
      /* Tạm ứng không tự tính được — xem chú thích đầu tệp. */
      tamUng: 0,
      thucLanh: tongLuong,
      thieuLuongCung: luongCung <= 0,
    });
  }

  return ra.sort((a, b) => b.tongLuong - a.tongLuong);
}

/**
 * Ghi kết quả tính vào bảng lương.
 *
 * TỪ CHỐI nếu kỳ đã chốt. Những kỳ chép từ AppSheet đều mang `daChot: true` —
 * đó là lương tiệm đã trả xong, tính lại rồi ghi đè lên con số thật là hỏng
 * sổ sách, không sửa lại được.
 *
 * Giữ nguyên `tamUng` và `daThanhToan` của dòng đã có: hai con số đó do người
 * nhập, máy không tính ra được, nên tính lại không được phép xoá chúng.
 */
export async function luuKyLuong(
  nam: number,
  thang: number,
  nguoiLapMaNV: string | null,
): Promise<{ loi: string } | { ok: true; soDong: number }> {
  const prisma = getPrisma();
  const ky = maKy(nam, thang);

  const daCo = await prisma.kyLuong.findFirst({ where: { maAppSheet: ky } });
  if (daCo?.daChot) {
    return { loi: `Kỳ ${ky} đã chốt rồi, không tính lại được. Mở lại kỳ trước nếu thật sự cần sửa.` };
  }

  const dong = await tinhThuKyLuong(nam, thang);
  if (!dong.length) return { loi: `Kỳ ${ky} chưa có dữ liệu chấm công nào để tính.` };

  const cu = await prisma.luongNhanVien.findMany({
    where: { kyLuong: ky },
    select: { id: true, maNV: true, tamUng: true, daThanhToan: true, ghiChu: true },
  });
  const cuTheoMa = new Map(cu.map((c) => [(c.maNV ?? "").toLowerCase(), c]));

  await prisma.$transaction(async (tx) => {
    for (const d of dong) {
      const giu = cuTheoMa.get(d.maNV);
      const tamUng = giu?.tamUng ?? 0;
      const daThanhToan = giu?.daThanhToan ?? 0;
      const thucLanh = d.tongLuong - tamUng;
      const data = {
        kyLuong: ky,
        nam,
        thang,
        maNV: d.maNV,
        phongBan: d.phongBan,
        luongCung: d.luongCung,
        soNgayLam: d.soNgayLam,
        soGioLam: d.soGioLam,
        luongThang: d.luongThang,
        luongSP: d.luongSP,
        thuong: d.thuong,
        phat: d.phat,
        tongLuong: d.tongLuong,
        tamUng,
        thucLanh,
        daThanhToan,
        conLai: thucLanh - daThanhToan,
      };
      if (giu) await tx.luongNhanVien.update({ where: { id: giu.id }, data });
      else await tx.luongNhanVien.create({ data: { ...data, maAppSheet: null } });
    }

    const tong = (f: (d: DongLuongTinh) => number) => dong.reduce((s, d) => s + f(d), 0);
    const kyData = {
      nam,
      thang,
      soNV: dong.length,
      luongCung: tong((d) => d.luongThang),
      luongSP: tong((d) => d.luongSP),
      thuong: tong((d) => d.thuong),
      phat: tong((d) => d.phat),
      tamUng: 0,
      tongLuong: tong((d) => d.tongLuong),
      nguoiLapMaNV,
    };
    if (daCo) await tx.kyLuong.update({ where: { id: daCo.id }, data: kyData });
    else await tx.kyLuong.create({ data: { ...kyData, maAppSheet: ky, daChot: false } });
  });

  return { ok: true, soDong: dong.length };
}

/** Chốt kỳ — từ đó không tính lại được nữa. */
export async function chotKyLuong(nam: number, thang: number): Promise<{ loi: string } | { ok: true }> {
  const ky = maKy(nam, thang);
  const prisma = getPrisma();
  const k = await prisma.kyLuong.findFirst({ where: { maAppSheet: ky } });
  if (!k) return { loi: `Chưa tính kỳ ${ky} nên chưa chốt được.` };
  if (k.daChot) return { loi: `Kỳ ${ky} đã chốt rồi.` };
  await prisma.kyLuong.update({ where: { id: k.id }, data: { daChot: true } });
  return { ok: true };
}

/** Mở lại một kỳ đã chốt — việc hiếm, nên để riêng một hàm cho dễ lần ra. */
export async function moLaiKyLuong(nam: number, thang: number): Promise<{ loi: string } | { ok: true }> {
  const ky = maKy(nam, thang);
  const prisma = getPrisma();
  const k = await prisma.kyLuong.findFirst({ where: { maAppSheet: ky } });
  if (!k?.daChot) return { loi: `Kỳ ${ky} đang mở sẵn.` };
  await prisma.kyLuong.update({ where: { id: k.id }, data: { daChot: false } });
  return { ok: true };
}

/** Sửa hai con số máy không tính được: tạm ứng và đã thanh toán. */
export async function suaTienTay(
  id: string,
  tamUng: number,
  daThanhToan: number,
): Promise<{ loi: string } | { ok: true }> {
  if (!Number.isFinite(tamUng) || tamUng < 0 || tamUng > 999_999_999) return { loi: "Tạm ứng chưa đúng." };
  if (!Number.isFinite(daThanhToan) || daThanhToan < 0 || daThanhToan > 999_999_999) {
    return { loi: "Số đã thanh toán chưa đúng." };
  }

  const prisma = getPrisma();
  const d = await prisma.luongNhanVien.findUnique({
    where: { id },
    select: { tongLuong: true, kyLuong: true },
  });
  if (!d) return { loi: "Dòng lương này không còn." };

  const k = await prisma.kyLuong.findFirst({ where: { maAppSheet: d.kyLuong ?? "" }, select: { daChot: true } });
  if (k?.daChot) return { loi: "Kỳ này đã chốt, phải mở lại kỳ mới sửa được." };

  const thucLanh = d.tongLuong - Math.round(tamUng);
  await prisma.luongNhanVien.update({
    where: { id },
    data: {
      tamUng: Math.round(tamUng),
      thucLanh,
      daThanhToan: Math.round(daThanhToan),
      conLai: thucLanh - Math.round(daThanhToan),
    },
  });
  return { ok: true };
}

/* ────────────────────────────────────────────────────────────────────────
   TIỀN CỦA MỘT NGƯỜI, CHIA THEO TỪNG NGÀY — anh yêu cầu 01/12/2026
   ("cá nhân từng người sẽ theo dõi được tiền của mình qua từng ngày").
   ──────────────────────────────────────────────────────────────────────── */

/** Một ngày trong tháng có phát sinh tiền. Ngày trống không nằm trong danh sách. */
export type DongNgay = {
  /** "YYYY-MM-DD". */
  ngay: string;
  /** Phần ngày công chấm được, 0–1 mỗi ngày. */
  soNgayCong: number;
  /**
   * Tiền công của ngày ấy, hoặc **null khi chưa biết lương cứng**.
   *
   * Phân biệt null với 0 là cả vấn đề: đo 01/12 thì 15/15 người đang làm để
   * trống `luongCung` trong bảng Nhân viên, 13 người tra được từ lịch sử
   * lương, còn 2 người không có ở đâu cả. Hiện "0đ" cho hai người ấy là nói
   * với họ rằng hôm nay họ không được đồng nào, trong khi sự thật là tiệm
   * chưa khai lương cứng cho họ.
   */
  tienCong: number | null;
  soViec: number;
  tienViec: number;
  thuong: number;
  phat: number;
};

export type TienTheoNgay = {
  dong: DongNgay[];
  /** null = chưa khai ở bảng Nhân viên lẫn lịch sử lương. */
  luongCung: number | null;
  ngayCongThang: number;
  tong: { ngayCong: number; tienCong: number | null; tienViec: number; thuong: number; phat: number };
  /** Ngày đã vào ca mà CHƯA BẤM RA CA — chưa được tính công (01/01/2027). */
  chuaRaCa: { ngay: string; gioVao: Date }[];
};

/**
 * Gom tiền của MỘT người trong MỘT tháng về từng ngày.
 *
 * Ba nguồn, cả ba đều mang sẵn ngày nên chia được — đo 01/12/2026:
 *
 *   tiền công  ← ChamCong.ngay + soNgayCong   × (lương cứng ÷ ngày công tháng)
 *   tiền việc  ← CongViec.ngayHoanThanh + thanhTien
 *   thưởng/phạt ← DanhGia theo KỲ, xếp vào ngày ghi (444/444 dòng có ngày) —
 *                 khoản ghi ngày tháng khác vẫn hiện, ở đúng ngày ghi.
 *
 * CÙNG MỘT CÔNG THỨC với bảng lương tháng (`tinhLuongThang` ở trên), chỉ khác
 * chỗ không cộng dồn — nếu hai nơi tính hai kiểu thì nhân viên cộng tay cả
 * tháng ra một số, phiếu lương ra số khác, và không ai biết bên nào đúng.
 *
 * Lọc trùng chấm công bằng `motDongMoiNgay` y như bảng lương: trong lúc chạy
 * song song, ai chấm cả AppSheet lẫn web trong một ngày sẽ có hai dòng.
 *
 * KHÔNG kiểm quyền ở đây — nơi gọi phải tự chặn (nguyên tắc 3). Hàm này chỉ
 * biết tính.
 */
export async function tienTheoNgay(maNV: string, nam: number, thang: number): Promise<TienTheoNgay> {
  const prisma = getPrisma();
  const thangChuoi = thangISO(nam, thang);
  const khoa = maNV.trim().toLowerCase();

  const [tt, cham, viec, danhGia, nv, luongCu, chuaRaCa] = await Promise.all([
    prisma.thongTinStudio.findFirst({ select: { ngayCongThang: true } }),
    prisma.chamCong.findMany({
      where: { maNV: { equals: maNV, mode: "insensitive" }, ngay: { startsWith: thangChuoi }, matBenAppSheet: null },
      select: { maNV: true, ngay: true, bamAppSheet: true, soNgayCong: true },
    }),
    prisma.congViec.findMany({
      where: {
        nguoiPhuTrachMaNV: { equals: maNV, mode: "insensitive" },
        ngayHoanThanh: { startsWith: thangChuoi },
        matBenAppSheet: null,
      },
      select: { ngayHoanThanh: true, thanhTien: true },
    }),
    prisma.danhGia.findMany({
      /*
        Thưởng/phạt lọc theo KỲ LƯƠNG, không theo ngày ghi (sửa 21/12/2026) —
        đúng như phiếu lương `tinhThuKyLuong`. Đo 21/12: 48/458 khoản ghi ngày
        một tháng mà tính vào kỳ tháng khác (thưởng ghi 09/12 cho kỳ 11/2026).
        Lọc theo ngày thì khối "từng ngày" của tháng 12 cộng cả thưởng tháng
        11: nhân viên cộng tay ra một số, phiếu lương ra số khác.
      */
      where: { maNV: { equals: maNV, mode: "insensitive" }, kyLuong: maKy(nam, thang), matBenAppSheet: null },
      select: { ngay: true, loai: true, soTien: true },
    }),
    prisma.nhanVien.findFirst({
      where: { maNV: { equals: maNV, mode: "insensitive" } },
      select: { luongCung: true },
    }),
    /* Kỳ gần nhất đứng trước — dùng khi bảng Nhân viên chưa khai. */
    prisma.luongNhanVien.findFirst({
      where: { maNV: { equals: maNV, mode: "insensitive" }, luongCung: { gt: 0 }, matBenAppSheet: null },
      select: { luongCung: true },
      orderBy: [{ nam: "desc" }, { thang: "desc" }],
    }),
    docChuaRaCa(thangChuoi, maNV),
  ]);

  const ngayCongThang = tt?.ngayCongThang ?? 30;
  /* Bảng Nhân viên đè lên lịch sử: đó là con số quản lý chủ động khai. */
  const luongCung = nv?.luongCung ?? luongCu?.luongCung ?? null;
  const tienMotNgayCong = luongCung === null ? null : luongCung / ngayCongThang;

  const bang = new Map<string, DongNgay>();
  const lay = (ngay: string): DongNgay => {
    let d = bang.get(ngay);
    if (!d) {
      d = { ngay, soNgayCong: 0, tienCong: tienMotNgayCong === null ? null : 0, soViec: 0, tienViec: 0, thuong: 0, phat: 0 };
      bang.set(ngay, d);
    }
    return d;
  };

  for (const c of motDongMoiNgay(cham)) {
    if (!c.ngay || (c.maNV ?? "").trim().toLowerCase() !== khoa) continue;
    const d = lay(c.ngay);
    d.soNgayCong += c.soNgayCong ?? 0;
    if (tienMotNgayCong !== null) d.tienCong = Math.round(d.soNgayCong * tienMotNgayCong);
  }
  for (const v of viec) {
    if (!v.ngayHoanThanh) continue;
    const d = lay(v.ngayHoanThanh);
    d.soViec += 1;
    d.tienViec += v.thanhTien ?? 0;
  }
  for (const g of danhGia) {
    if (!g.ngay) continue;
    const d = lay(g.ngay);
    if (g.loai === "Phạt") d.phat += g.soTien;
    else d.thuong += g.soTien;
  }

  /* Ngày mới nhất lên đầu: người ta mở ra để xem HÔM NAY được bao nhiêu. */
  const dong = [...bang.values()].sort((a, b) => b.ngay.localeCompare(a.ngay));

  const congNgay = dong.reduce((s, d) => s + d.soNgayCong, 0);
  return {
    dong,
    chuaRaCa: chuaRaCa.map((c) => ({ ngay: c.ngay, gioVao: c.gioVao })),
    luongCung,
    ngayCongThang,
    tong: {
      ngayCong: Math.round(congNgay * 100) / 100,
      /*
        Tổng tiền công tính LẠI từ tổng ngày công, không cộng các số đã làm
        tròn từng ngày — cộng số tròn thì lệch dần, mà con số này phải khớp
        với phiếu lương cuối tháng.
      */
      tienCong: tienMotNgayCong === null ? null : Math.round(congNgay * tienMotNgayCong),
      tienViec: dong.reduce((s, d) => s + d.tienViec, 0),
      thuong: dong.reduce((s, d) => s + d.thuong, 0),
      phat: dong.reduce((s, d) => s + d.phat, 0),
    },
  };
}

/* ────────────────────────────────────────────────────────────────────────
   GHI THƯỞNG / PHẠT VÀ SỬA LƯƠNG CỨNG — anh yêu cầu 21/12/2026.

   Trước đó web chỉ đọc hai thứ này từ AppSheet. KHÔNG tự tính lại bảng lương
   sau khi ghi: kỳ đang mở có thể là kỳ đã trả tiền (11/2026 đang mở mà đã trả
   110 triệu), tự tính lại là đổi số của một kỳ đã trả mà không ai bấm. Trang
   nhắc quản lý bấm "Tính lại kỳ này" — cùng nếp với nút sẵn có.
   ──────────────────────────────────────────────────────────────────────── */

/** Kỳ đã có bảng lương chưa, đã chốt chưa — để chặn và để nhắc tính lại. */
async function trangThaiKy(ky: string): Promise<{ daCo: boolean; daChot: boolean }> {
  const k = await getPrisma().kyLuong.findFirst({ where: { maAppSheet: ky }, select: { daChot: true } });
  return { daCo: !!k, daChot: !!k?.daChot };
}

/**
 * Ghi một khoản thưởng/phạt vào kỳ `nam`/`thang`.
 *
 * Kỳ ĐÃ CHỐT thì từ chối: bảng lương kỳ đó không tính lại được nữa, ghi vào
 * là một khoản nằm trong sổ mà không bao giờ vào lương — đúng thứ sinh ra
 * chuyện "em được thưởng sao không thấy".
 */
export async function themDanhGia(
  nam: number,
  thang: number,
  du: DuLieuDanhGia,
): Promise<
  | { loi: string }
  | { ok: true; id: string; canTinhLai: boolean; maNV: string; tin: Pick<DanhGiaSach, "loai" | "ngay" | "dienGiai" | "soTien"> }
> {
  const kq = kiemDanhGia(du);
  if ("loi" in kq) return kq;

  const ky = maKy(nam, thang);
  const tt = await trangThaiKy(ky);
  if (tt.daChot) return { loi: `Kỳ ${ky} đã chốt — mở lại kỳ rồi mới ghi thêm được.` };

  const prisma = getPrisma();
  /* Mã phải là của một người CÓ THẬT, viết đúng như trong bảng Nhân viên. */
  const nv = await prisma.nhanVien.findFirst({
    where: { maNV: { equals: kq.maNV, mode: "insensitive" } },
    select: { maNV: true },
  });
  if (!nv?.maNV) return { loi: "Không tìm thấy nhân viên này." };

  const d = await prisma.danhGia.create({
    data: {
      maNV: nv.maNV,
      ngay: kq.ngay,
      loai: kq.loai,
      dienGiai: kq.dienGiai,
      mucTien: kq.mucTien,
      soLan: kq.soLan,
      soTien: kq.soTien,
      ghiChu: kq.ghiChu || null,
      kyLuong: ky,
    },
    select: { id: true },
  });
  return {
    ok: true,
    id: d.id,
    canTinhLai: tt.daCo,
    maNV: nv.maNV,
    tin: { loai: kq.loai, ngay: kq.ngay, dienGiai: kq.dienGiai, soTien: kq.soTien },
  };
}

/**
 * Xoá một khoản ghi nhầm. CHỈ khoản ghi trên web (khoản chép từ AppSheet xoá ở
 * đây thì lần đồng bộ sau nó quay lại), và CHỈ khi kỳ chưa chốt.
 */
export async function xoaDanhGia(
  id: string,
): Promise<{ loi: string } | { ok: true; canTinhLai: boolean; maNV: string | null; soTien: number; ky: string | null }> {
  const prisma = getPrisma();
  const d = await prisma.danhGia.findUnique({
    where: { id },
    select: { bamAppSheet: true, kyLuong: true, maNV: true, soTien: true },
  });
  if (!d) return { loi: "Khoản này không còn." };
  if (d.bamAppSheet) return { loi: "Khoản này chép từ AppSheet — xoá ở đây thì lần đồng bộ sau nó quay lại." };

  const tt = await trangThaiKy(d.kyLuong ?? "");
  if (tt.daChot) return { loi: `Kỳ ${d.kyLuong} đã chốt — mở lại kỳ rồi mới xoá được.` };

  await prisma.danhGia.delete({ where: { id } });
  return { ok: true, canTinhLai: tt.daCo, maNV: d.maNV, soTien: d.soTien, ky: d.kyLuong };
}

/** Một dòng thưởng/phạt để hiện trên trang lương. */
export type DongDanhGia = {
  id: string;
  maNV: string | null;
  ngay: string | null;
  loai: string | null;
  dienGiai: string | null;
  mucTien: number | null;
  soLan: number | null;
  soTien: number;
  ghiChu: string | null;
  /** Ghi trên web thì xoá được; chép từ AppSheet thì không. */
  tuWeb: boolean;
};

/** Mọi khoản thưởng/phạt của một kỳ — cùng phép lọc với `tinhThuKyLuong`. */
export async function docDanhGiaKy(nam: number, thang: number): Promise<DongDanhGia[]> {
  const ds = await getPrisma().danhGia.findMany({
    where: { kyLuong: maKy(nam, thang), matBenAppSheet: null },
    orderBy: [{ ngay: "desc" }, { taoLuc: "desc" }],
    select: {
      id: true, maNV: true, ngay: true, loai: true, dienGiai: true,
      mucTien: true, soLan: true, soTien: true, ghiChu: true, bamAppSheet: true,
    },
  });
  return ds.map(({ bamAppSheet, ...d }) => ({ ...d, tuWeb: !bamAppSheet }));
}

/** Một người đang làm, kèm lương cứng đang được dùng để tính lương. */
export type DongLuongCung = {
  id: string;
  maNV: string;
  ten: string;
  phongBan: string | null;
  /** Số quản lý đã khai ở bảng Nhân viên. null = chưa khai. */
  daKhai: number | null;
  /** Lương cứng kỳ gần nhất trong lịch sử lương — máy dùng khi chưa khai. */
  lichSu: { soTien: number; ky: string | null } | null;
};

/**
 * Lương cứng của mọi người ĐANG LÀM và CÓ MÃ nhân viên (không mã thì không
 * chấm công, không có lương). Cùng thứ tự ưu tiên với `tinhThuKyLuong`: số đã
 * khai đè lên lịch sử.
 */
export async function docLuongCung(): Promise<DongLuongCung[]> {
  const prisma = getPrisma();
  const [nv, ls] = await Promise.all([
    prisma.nhanVien.findMany({
      where: { dangLam: true, maNV: { not: null } },
      select: { id: true, maNV: true, ten: true, phongBan: true, luongCung: true },
      orderBy: [{ phongBan: "asc" }, { ten: "asc" }],
    }),
    prisma.luongNhanVien.findMany({
      where: { matBenAppSheet: null, luongCung: { gt: 0 } },
      select: { maNV: true, luongCung: true, kyLuong: true },
      orderBy: [{ nam: "desc" }, { thang: "desc" }],
    }),
  ]);
  const ganNhat = new Map<string, { soTien: number; ky: string | null }>();
  for (const l of ls) {
    const k = (l.maNV ?? "").trim().toLowerCase();
    if (k && !ganNhat.has(k)) ganNhat.set(k, { soTien: l.luongCung, ky: l.kyLuong });
  }
  return nv.map((n) => ({
    id: n.id,
    maNV: n.maNV!,
    ten: n.ten,
    phongBan: n.phongBan,
    daKhai: n.luongCung,
    lichSu: ganNhat.get(n.maNV!.trim().toLowerCase()) ?? null,
  }));
}

/** Sửa lương cứng một người. null = xoá số đã khai, quay về lấy theo lịch sử. */
export async function suaLuongCung(
  nhanVienId: string,
  v: number | null,
): Promise<{ loi: string } | { ok: true; truoc: number | null; sau: number | null; ten: string }> {
  const kq = kiemLuongCung(v);
  if ("loi" in kq) return kq;

  const prisma = getPrisma();
  const n = await prisma.nhanVien.findUnique({ where: { id: nhanVienId }, select: { luongCung: true, ten: true } });
  if (!n) return { loi: "Không tìm thấy nhân viên này." };

  await prisma.nhanVien.update({ where: { id: nhanVienId }, data: { luongCung: kq.luongCung } });
  return { ok: true, truoc: n.luongCung, sau: kq.luongCung, ten: n.ten };
}
