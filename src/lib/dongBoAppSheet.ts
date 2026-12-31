import { createHash } from "node:crypto";
import { getPrisma } from "@/lib/db";
import { chu, docAppSheet, giaTri } from "@/lib/appsheet";
import { chuanSoDienThoai } from "@/lib/nhanVienChung";
import { loaiTuAppSheet } from "@/lib/dichVuChung";
import { tachTrangThai } from "@/lib/hopDongChung";
import { ghiMoc } from "@/lib/moc";
import { ghiNhatKy } from "@/lib/nhatKy";
import { ganBuoiChoViecChuaGan, sinhDauViecKhiDongBo, type SoSinhViec } from "@/lib/sinhDauViec";
import { homNayStudio } from "@/lib/constants";
import { congLaiTienHopDongLech, type TienCongLai } from "@/lib/suaHopDong";
import { chuyenNhanhCacHopDongXongChup } from "@/lib/trangThaiBuoi";

/**
 * Chép khách hàng, hợp đồng, chi tiết hợp đồng, phiếu thu từ AppSheet sang web.
 *
 * GIAI ĐOẠN SONG SONG (studio chốt 15/09/2026): nhân viên vẫn làm hợp đồng bên
 * AppSheet; web chỉ là bản chép để xem, tìm, xem công nợ. Từ 13/11/2026 CHỈ
 * chạy khi quản lý bấm "Đồng bộ ngay" — không còn lịch tự động.
 * Ngày chuyển hẳn sang web thì TẮT lịch chạy này — không thì đêm đó bản
 * AppSheet cũ đè lên những gì vừa sửa trên web.
 *
 * Cách chép: mỗi dòng tính một dấu vân tay (SHA-1 của dữ liệu đã chuẩn hoá).
 * Dòng mới thì thêm, dòng đổi vân tay thì ghi lại, không đổi thì bỏ qua — đêm
 * bình thường chỉ vài chục dòng đổi, không ghi lại cả 15.000 dòng.
 *
 * Dòng biến mất bên AppSheet KHÔNG bị xoá, chỉ đánh dấu `matBenAppSheet`. Lỡ
 * ai xoá nhầm bên đó thì web vẫn còn; xoá thật là việc của người, không phải
 * của một máy chạy lúc 2 giờ sáng. Chỉ dòng CHÉP TỪ AppSheet (có bamAppSheet)
 * mới bị đánh dấu — dòng tạo trên web sau này không bao giờ bị đụng.
 *
 * Mã dịch vụ mới bên AppSheet thì THÊM vào bảng Dịch vụ, không sửa mục đã có
 * (bảng đó sửa được trên web).
 *
 * ━━ ĐỒNG BỘ AN TOÀN — anh yêu cầu 16/12/2026 ━━
 *
 * Bản cũ: bên AppSheet sửa dòng nào là chép đè nguyên dòng đó lên web, bất kể
 * web đã sửa gì. Đo 16/12 nếu bấm thì 154 hợp đồng, 213 đầu việc, 37 dòng
 * lương bị đè; 15 hợp đồng vừa đổi bước trên web bị kéo về bước cũ (có nhà
 * lùi từ bước 10 về bước 2). Anh kể lần trước bấm là "mất hết phải làm lại".
 *
 * Giờ có BA CHẾ ĐỘ (`CheDo`):
 *  - "xem"      — chỉ đọc, đếm. Nút "Đồng bộ ngay" luôn chạy chế độ này trước
 *                 rồi mới hỏi anh.
 *  - "them"     — CHỈ THÊM dòng mới. Không sửa dòng nào, không đánh dấu mất.
 *  - "them-sua" — thêm, và cập nhật những dòng AppSheet sửa mà WEB CHƯA ĐỤNG.
 *
 * Ở CẢ HAI chế độ ghi, dòng web đã sửa KHÔNG BAO GIỜ bị đè. Biết web đã sửa
 * hay chưa mà không cần thêm cột: `bamAppSheet` là vân tay bản AppSheet lúc
 * chép. Tính vân tay của bản ĐANG NẰM TRÊN WEB theo đúng các cột ấy — trùng
 * thì web chưa đụng, lệch thì có người đã sửa (`banWeb`). Lệch vì lý do kỹ
 * thuật nào đó (kiểu dữ liệu khác) thì cũng rơi vào "giữ bản web" — sai về
 * phía an toàn.
 */

export type CheDo = "xem" | "them" | "them-sua";

export type SoDongBo = {
  /** Dòng mới bên AppSheet (xem trước: SẼ thêm). */
  them: number;
  /** Đã cập nhật — chỉ chế độ "them-sua". */
  sua: number;
  /** AppSheet đã sửa, web chưa đụng — cập nhật được nếu chọn "them-sua". */
  choSua: number;
  /** AppSheet đã sửa mà web CŨNG đã sửa — giữ bản web, không đè. */
  giuWeb: number;
  /** Dòng mới trùng một dòng làm tay trên web (chấm công cùng người cùng ngày) — bỏ. */
  trungWeb: number;
  /** Biến mất bên AppSheet — chỉ "them-sua" mới đánh dấu. */
  mat: number;
  boQua: number;
};
export type KetQuaDongBo = {
  che: CheDo;
  dichVuThem: number;
  bang: {
    khachHang: SoDongBo;
    hopDong: SoDongBo;
    chiTiet: SoDongBo;
    phieuThu: SoDongBo;
    lich: SoDongBo;
    congViec: SoDongBo;
    chi: SoDongBo;
    chamCong: SoDongBo;
    donTu: SoDongBo;
    danhGia: SoDongBo;
    kyLuong: SoDongBo;
    luongNV: SoDongBo;
    /* Bon bang nho con lai — dot 6 (13/11/2026). */
    tiemNang: SoDongBo;
    buoc: SoDongBo;
    taiLieu: SoDongBo;
    suCo: SoDongBo;
  };
  /** Đầu việc web tự sinh từ bảng giá, và số dòng tự dọn khi AppSheet có việc thật. */
  viecTuSinh: SoSinhViec;
  /** Hợp đồng được cộng lại tiền sau lượt ghi (xem `congLaiTienHopDongLech`). Xem trước: luôn rỗng. */
  tienCongLai: TienCongLai[];
  giay: number;
};


/* ── Chuyển ô AppSheet ─────────────────────────────────────────────────── */

/** Khoá: bỏ khoảng trắng thừa, để hai bảng ghi lệch một dấu cách vẫn ghép được. */
const ma = (v: unknown): string | null => chu(v)?.replace(/\s+/g, " ") ?? null;

/** Ngày không giờ → "YYYY-MM-DD". Ô ngày bên AppSheet đọc ra theo giờ UTC là đúng ngày đã gõ. */
function ngay(v: unknown): string | null {
  const g = giaTri(v);
  if (!(g instanceof Date) || isNaN(g.getTime())) return null;
  return `${g.getUTCFullYear()}-${String(g.getUTCMonth() + 1).padStart(2, "0")}-${String(g.getUTCDate()).padStart(2, "0")}`;
}

/**
 * Thời điểm. Giờ bên AppSheet là giờ Việt Nam nhưng đọc ra như giờ UTC (xem
 * scripts/nhap-thong-tin-noi-quy.mts) — lùi 7 tiếng mới ra đúng lúc thật.
 */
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

/* ── Chép một bảng ─────────────────────────────────────────────────────── */

type Nguon<T> = { ma: string; data: T };
type DongCu = { id: string; ma: string | null; bamAppSheet: string | null; matBenAppSheet: Date | null };
/** Ba thao tác Prisma dùng tới — mỗi bảng một kiểu nên nhận lỏng ở đây. */
type UyQuyen = {
  findMany(a: unknown): Promise<Record<string, unknown>[]>;
  createMany(a: unknown): Promise<unknown>;
  update(a: unknown): Promise<unknown>;
  updateMany(a: unknown): Promise<unknown>;
};

/**
 * Bản ĐANG NẰM TRÊN WEB của một dòng, rút đúng những cột bản AppSheet có và
 * cùng thứ tự — để `bam()` của nó so được với `bamAppSheet`. Cột bản AppSheet
 * để trống (`undefined`) thì bỏ, y như `JSON.stringify` bỏ khi tính vân tay.
 */
function banWeb(dong: Record<string, unknown>, data: object): Record<string, unknown> {
  const o: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(data)) if (v !== undefined) o[k] = dong[k] ?? null;
  return o;
}

/**
 * Luật "cùng nghĩa" cho một bảng: `anhCu` là bản web viết lại theo cách AppSheet
 * viết — khớp vân tay cũ thì web coi như CHƯA SỬA, ghi `ghi` (bản AppSheet đã
 * giữ lại phần nghĩa của web). Trả null là không áp, đi đường thường.
 */
type TuongDuong<T> = (banWeb: Record<string, unknown>, data: T) => { anhCu: Record<string, unknown>; ghi: T } | null;

async function chepBang<T extends object>(
  uy: UyQuyen,
  khoa: "maAppSheet" | "maHD",
  nguon: Nguon<T>[],
  cu: DongCu[],
  bay: Date,
  che: CheDo,
  boQua = 0,
  trungWeb?: (data: T) => boolean,
  tuongDuong?: TuongDuong<T>,
): Promise<SoDongBo & { moi: string[] }> {
  const cuTheoMa = new Map<string, DongCu>();
  for (const c of cu) if (c.ma) cuTheoMa.set(c.ma, c);

  const daThay = new Set<string>();
  const them: { ma: string; data: T; bam: string }[] = [];
  const doiBenAS: { c: DongCu; data: T; bam: string }[] = [];
  let trung = 0;
  for (const n of nguon) {
    if (daThay.has(n.ma)) {
      boQua++;
      continue;
    }
    daThay.add(n.ma);
    const b = bam(n.data);
    const c = cuTheoMa.get(n.ma);
    if (!c) {
      if (trungWeb?.(n.data)) trung++;
      else them.push({ ma: n.ma, data: n.data, bam: b });
    } else if (c.bamAppSheet !== b || c.matBenAppSheet) doiBenAS.push({ c, data: n.data, bam: b });
  }
  const mat = cu.filter((c) => c.ma && c.bamAppSheet && !c.matBenAppSheet && !daThay.has(c.ma)).map((c) => c.id);

  /*
    Dòng AppSheet đã đổi: đọc bản web của đúng những dòng đó để chia ba nhóm.
    Chỉ đọc nhóm này, không đọc cả bảng — thường vài chục tới vài trăm dòng.
  */
  const banTrenWeb = new Map<string, Record<string, unknown>>();
  for (let i = 0; i < doiBenAS.length; i += 1000) {
    const ids = doiBenAS.slice(i, i + 1000).map((x) => x.c.id);
    for (const d of await uy.findMany({ where: { id: { in: ids } } })) banTrenWeb.set(d.id as string, d);
  }
  /** Web đã y như bản AppSheet mới — chỉ cần ghi lại vân tay, nội dung không đổi. */
  const dauVet: { id: string; bam: string }[] = [];
  const choSua: { id: string; data: T; bam: string }[] = [];
  let giuWeb = 0;
  for (const x of doiBenAS) {
    const dong = banTrenWeb.get(x.c.id);
    const anhWeb = dong ? banWeb(dong, x.data) : null;
    const vanTayWeb = anhWeb ? bam(anhWeb) : null;
    /* Bản web chỉ khác bản AppSheet cũ ở chỗ "cùng nghĩa" (xem `TuongDuong`) thì coi như web chưa sửa. */
    const td = anhWeb && tuongDuong ? tuongDuong(anhWeb, x.data) : null;
    if (vanTayWeb === x.bam) dauVet.push({ id: x.c.id, bam: x.bam });
    else if (vanTayWeb && vanTayWeb === x.c.bamAppSheet) choSua.push({ id: x.c.id, data: x.data, bam: x.bam });
    else if (td && bam(td.anhCu) === x.c.bamAppSheet) choSua.push({ id: x.c.id, data: td.ghi, bam: x.bam });
    else giuWeb++;
  }

  if (che !== "xem") {
    for (let i = 0; i < them.length; i += 1000) {
      await uy.createMany({
        data: them.slice(i, i + 1000).map((x) => ({ ...x.data, [khoa]: x.ma, bamAppSheet: x.bam })),
        // Hai lượt bấm chồng nhau thì lượt sau tự bỏ dòng đã có.
        skipDuplicates: true,
      });
    }
    /* Nội dung không đổi gì — an toàn ở cả hai chế độ ghi. */
    for (let i = 0; i < dauVet.length; i += 10) {
      await Promise.all(
        dauVet.slice(i, i + 10).map((x) =>
          uy.update({ where: { id: x.id }, data: { bamAppSheet: x.bam, matBenAppSheet: null } }),
        ),
      );
    }
  }
  if (che === "them-sua") {
    for (let i = 0; i < choSua.length; i += 10) {
      await Promise.all(
        choSua.slice(i, i + 10).map((x) =>
          uy.update({ where: { id: x.id }, data: { ...x.data, bamAppSheet: x.bam, matBenAppSheet: null } }),
        ),
      );
    }
    for (let i = 0; i < mat.length; i += 1000) {
      await uy.updateMany({ where: { id: { in: mat.slice(i, i + 1000) } }, data: { matBenAppSheet: bay } });
    }
  }
  return {
    them: them.length,
    sua: che === "them-sua" ? choSua.length : 0,
    choSua: choSua.length,
    giuWeb,
    trungWeb: trung,
    mat: mat.length,
    boQua,
    moi: them.map((x) => x.ma),
  };
}

/* ── Chạy ──────────────────────────────────────────────────────────────── */

export async function dongBoAppSheet(
  che: CheDo,
  nguoiTen = "Quản lý bấm đồng bộ",
): Promise<KetQuaDongBo> {
  const batDau = Date.now();
  const ghi = che !== "xem";

  /*
    BỎ LỐI TẮT "file AppSheet không đổi thì thôi" (16/12/2026). Lối tắt ấy so
    giờ sửa file với mốc lần chép trước — mà giờ một lượt "chỉ thêm" vẫn đặt
    mốc, nên lượt "thêm + cập nhật" sau đó sẽ tưởng không có gì để làm. Nút chỉ
    còn bấm tay nên tải file mỗi lần (đo 16/12: 7 giây) là chấp nhận được.
  */
  const bang = await docAppSheet();
  const prisma = getPrisma();
  const bay = new Date();
  const chep = <T extends object>(
    uy: UyQuyen,
    khoa: "maAppSheet" | "maHD",
    nguon: Nguon<T>[],
    cu: DongCu[],
    boQua = 0,
    trungWeb?: (data: T) => boolean,
    tuongDuong?: TuongDuong<T>,
  ) => chepBang(uy, khoa, nguon, cu, bay, che, boQua, trungWeb, tuongDuong);
  /**
   * Lúc XEM TRƯỚC, dòng mới chưa nằm trong database nên tra mã ra không có
   * id — dòng con của nó (chi tiết của hợp đồng mới…) sẽ bị đếm nhầm là
   * "không ghép được". Gán tạm một id giả cho đủ phép đếm; không bao giờ ghi.
   */
  const giaId = (m: Map<string | null, string>, moi: string[]) => {
    if (!ghi) for (const x of moi) m.set(x, `xem:${x}`);
  };

  /* 0. Mã dịch vụ mới — chỉ thêm. */
  const dvCo = new Set((await prisma.dichVu.findMany({ select: { maDV: true } })).map((d) => d.maDV));
  /*
    Mã quản lý ĐÃ XOÁ trên web (từ 23/12/2026, xem xoaDichVuAction) — coi như
    đã có để khỏi chép lại từ AppSheet. Không đọc thì xoá xong sáng mai nó mọc
    lại, trắng bảng đầu việc.
  */
  for (const n of await prisma.nhatKy.findMany({
    where: { hanhDong: "xoa-dich-vu" },
    select: { chiTiet: true },
  })) {
    const m = (n.chiTiet as { maDV?: unknown } | null)?.maDV;
    if (typeof m === "string" && m) dvCo.add(m);
  }
  const dvMoi = [];
  for (const d of bang("Dịch vụ")) {
    const maDV = ma(d["Mã DV"]);
    const loai = loaiTuAppSheet(chu(d["Loại"]));
    if (!maDV || !loai || dvCo.has(maDV)) continue;
    dvCo.add(maDV);
    dvMoi.push({
      maDV,
      loai,
      ten: chu(d["Tên DV"]) ?? maDV,
      nhom: chu(d["Loại DV"]),
      chiTiet: chu(d["Chi tiết"]),
      donGia: Math.max(0, tien(d["Đơn giá"])),
      donVi: chu(d["Đơn vị"]),
      hinhAppSheet: chu(d["Hình ảnh"]),
    });
  }
  if (ghi && dvMoi.length) await prisma.dichVu.createMany({ data: dvMoi, skipDuplicates: true });
  const dvTheoMa = new Map((await prisma.dichVu.findMany({ select: { id: true, maDV: true } })).map((d) => [d.maDV, d.id]));

  /* 1. Khách hàng. */
  const nguonKH = bang("Khách hàng").flatMap((d) => {
    const m = ma(d["Mã KH"]);
    if (!m) return [];
    const sdt = chu(d["Số điện thoại"]);
    return [{
      ma: m,
      data: {
        ten: chu(d["Tên Khách hàng"]) ?? m,
        soDienThoai: chuanSoDienThoai(sdt) || sdt,
        tinh: chu(d["Tỉnh"]),
        ghiChu: chu(d["Ghi chú"]),
        nguoiTaoMaNV: chu(d["Người tạo"]),
        taoLuc: luc(d["Ngày tạo"]),
      },
    }];
  });
  const kh = await chep(
    prisma.khachHang as unknown as UyQuyen,
    "maAppSheet",
    nguonKH,
    (await prisma.khachHang.findMany({ select: { id: true, maAppSheet: true, bamAppSheet: true, matBenAppSheet: true } }))
      .map((c) => ({ ...c, ma: c.maAppSheet })),
  );
  const khTheoMa = new Map(
    (await prisma.khachHang.findMany({ where: { maAppSheet: { not: null } }, select: { id: true, maAppSheet: true } }))
      .map((k) => [k.maAppSheet!, k.id]),
  ) as Map<string | null, string>;
  giaId(khTheoMa, kh.moi);

  /* 2. Hợp đồng. */
  const nguonHD = bang("Hợp đồng").flatMap((d) => {
    const m = ma(d["Mã HĐ"]);
    if (!m) return [];
    const tt = chu(d["Trạng thái"]);
    return [{
      ma: m,
      data: {
        khachHangId: khTheoMa.get(ma(d["Khách hàng"]) ?? "") ?? null,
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
      },
    }];
  });
  const hd = await chep(
    prisma.hopDong as unknown as UyQuyen,
    "maHD",
    nguonHD,
    (await prisma.hopDong.findMany({ select: { id: true, maHD: true, bamAppSheet: true, matBenAppSheet: true } }))
      .map((c) => ({ ...c, ma: c.maHD })),
  );
  const hdTheoMa = new Map((await prisma.hopDong.findMany({ select: { id: true, maHD: true } })).map((h) => [h.maHD, h.id])) as Map<string | null, string>;
  giaId(hdTheoMa, hd.moi);

  /* 3. Chi tiết hợp đồng — dòng không ghép được hợp đồng thì bỏ (bên AppSheet có 2 dòng trống mã HĐ). */
  let ctBoQua = 0;
  const nguonCT = bang("Hợp đồng CT").flatMap((d) => {
    const m = ma(d["Mã chi tiết HĐ"]);
    const hopDongId = hdTheoMa.get(ma(d["Mã HĐ"]) ?? "");
    if (!m) return [];
    if (!hopDongId) {
      ctBoQua++;
      return [];
    }
    const maDV = ma(d["Mã DV"]);
    return [{
      ma: m,
      data: {
        hopDongId,
        loai: loaiTuAppSheet(chu(d["Loại"])),
        ngayChup: ngay(d["Ngày chụp"]),
        maDV,
        dichVuId: (maDV && dvTheoMa.get(maDV)) || null,
        tenDV: chu(d["Tên dịch vụ"]),
        chiTiet: chu(d["Chi tiết"]),
        donGia: tien(d["Đơn giá"]),
        soLuong: soThuc(d["Số lượng"]),
        thanhTien: tien(d["Thành tiền"]),
        ghiChu: chu(d["Ghi chú"]),
        nguoiLapMaNV: chu(d["Người lập"]),
        taoLuc: luc(d["Thời gian tạo"]),
      },
    }];
  });
  const ct = await chep(
    prisma.chiTietHopDong as unknown as UyQuyen,
    "maAppSheet",
    nguonCT,
    (await prisma.chiTietHopDong.findMany({ select: { id: true, maAppSheet: true, bamAppSheet: true, matBenAppSheet: true } }))
      .map((c) => ({ ...c, ma: c.maAppSheet })),
    ctBoQua,
  );

  /* 4. Phiếu thu. */
  const nguonThu = bang("Thu").flatMap((d) => {
    const m = ma(d["Id"]);
    if (!m) return [];
    return [{
      ma: m,
      data: {
        hopDongId: hdTheoMa.get(ma(d["Hợp đồng"]) ?? "") ?? null,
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
      },
    }];
  });
  const thu = await chep(
    prisma.phieuThu as unknown as UyQuyen,
    "maAppSheet",
    nguonThu,
    (await prisma.phieuThu.findMany({ select: { id: true, maAppSheet: true, bamAppSheet: true, matBenAppSheet: true } }))
      .map((c) => ({ ...c, ma: c.maAppSheet })),
  );

  /* 5. Lịch chụp. */
  const nguonLich = bang("Lịch").flatMap((d) => {
    const m = ma(d["Id"]);
    if (!m) return [];
    return [{
      ma: m,
      data: {
        hopDongId: hdTheoMa.get(ma(d["Hợp đồng"]) ?? "") ?? null,
        ngay: ngay(d["Ngày"]),
        loai: chu(d["Loại"]),
        ghiChu: chu(d["Ghi chú"]),
        trangThai: chu(d["Trạng thái"]),
        hienThi: chu(d["Hiển thị"]),
        nguoiTaoMaNV: chu(d["Người tạo"]),
        taoLuc: luc(d["Ngày tạo"]),
      },
    }];
  });
  const lich = await chep(
    prisma.lichChup as unknown as UyQuyen,
    "maAppSheet",
    nguonLich,
    (await prisma.lichChup.findMany({ select: { id: true, maAppSheet: true, bamAppSheet: true, matBenAppSheet: true } }))
      .map((c) => ({ ...c, ma: c.maAppSheet })),
  );

  /* 6. Đầu việc — ghép về dòng chi tiết hợp đồng đã chép ở bước 3. */
  const ctTheoMa = new Map(
    (await prisma.chiTietHopDong.findMany({ select: { id: true, maAppSheet: true } })).map((c) => [c.maAppSheet, c.id]),
  ) as Map<string | null, string>;
  giaId(ctTheoMa, ct.moi);
  /*
    Tên việc khi cột "Loại" bên AppSheet bỏ trống — anh báo 23/12/2026 (Hữu Đức
    - Ngọc Hằng: 8 việc hiện "—"). 88/5.860 dòng trống cột này nhưng vẫn trỏ
    "Loại DV CT" về bảng "Dịch vụ CT" — AppSheet hiện tên qua tham chiếu đó.
    Chỉ mượn TÊN; số lượng và tiền giữ đúng như AppSheet ghi, không đoán.
  */
  const tenTheoDVCT = new Map(
    bang("Dịch vụ CT").flatMap((d) => {
      const m = ma(d["ID"]);
      const t = chu(d["Loại"]);
      return m && t ? [[m, t] as const] : [];
    }),
  );
  const nguonViec = bang("Tiến độ công việc").flatMap((d) => {
    const m = ma(d["ID"]);
    if (!m) return [];
    return [{
      ma: m,
      data: {
        hopDongId: hdTheoMa.get(ma(d["Mã HĐ"]) ?? "") ?? null,
        chiTietId: ctTheoMa.get(ma(d["Hợp đồng CT"]) ?? "") ?? null,
        loai: chu(d["Loại"]) ?? tenTheoDVCT.get(ma(d["Loại DV CT"]) ?? "") ?? null,
        soLuong: soThuc(d["Số lượng"]),
        donGia: tien(d["Đơn giá"]),
        thanhTien: tien(d["Thành tiền"]),
        nguoiPhuTrachMaNV: chu(d["Người phụ trách"]),
        thoiHan: ngay(d["Thời hạn"]),
        ngayXuLy: ngay(d["Ngày xử lý"]),
        ngayHoanThanh: ngay(d["Ngày hoàn thành"]),
        trangThai: chu(d["Trạng thái"]),
        tienDo: chu(d["Tiến độ"]),
        ghiChu: chu(d["Ghi chú"]),
        taoLuc: luc(d["Thời gian tạo"]),
      },
    }];
  });
  const congViec = await chep(
    prisma.congViec as unknown as UyQuyen,
    "maAppSheet",
    nguonViec,
    (await prisma.congViec.findMany({ select: { id: true, maAppSheet: true, bamAppSheet: true, matBenAppSheet: true } }))
      .map((c) => ({ ...c, ma: c.maAppSheet })),
    0,
    undefined,
    /*
      "CHƯA GIAO VIỆC" VÀ "ĐANG LÀM" KHI CHƯA CÓ NGƯỜI LÀ CÙNG MỘT NGHĨA — thêm
      24/12/2026. Ngày 21/12 web đổi 239 việc "Đang làm" chưa có người thành
      "Chưa giao việc" (lệnh anh Tùng, sao lưu ở data/sao-luu/). Đổi trạng thái
      thì vân tay web lệch bản AppSheet cũ, nên khi nhân viên vào AppSheet giao
      người, bấm "Đã làm", lượt đồng bộ tưởng web đã sửa và GIỮ BẢN WEB: đo 24/12
      có 26 việc xong tháng 12 kẹt lại, 4.818.000đ lương sản phẩm không vào bảng
      lương web. Ở đây coi bản web như bản "Đang làm" để so với vân tay cũ — CHỈ
      khi chưa có người, nên web đã giao người thì vẫn là web đã sửa, giữ nguyên.
      Không đổi nội dung dòng nào bên AppSheet chưa đụng tới.

      Ghi bản AppSheet nhưng GIỮ NGHĨA của web ở hai chỗ:
      - AppSheet vẫn "Đang làm" chưa người thì ghi "Chưa giao việc" — không lật
        ngược quyết định 21/12 (đo 24/12: 7 dòng sẽ bị lật nếu không có dòng này).
      - AppSheet bỏ trống "Mã HĐ" mà "Hợp đồng CT" vẫn trỏ đúng dòng cũ thì giữ
        hợp đồng của web — chép nguyên thì việc rơi khỏi hợp đồng (a242308d,
        Đình Sang - Thuỳ Dương). Dòng chi tiết cũng đổi thì không áp, giữ bản web.
    */
    (w, d) => {
      if (w.trangThai !== "Chưa giao việc" || w.nguoiPhuTrachMaNV) return null;
      let ghi = d;
      if (w.hopDongId && !d.hopDongId) {
        if (!d.chiTietId || d.chiTietId !== w.chiTietId) return null;
        ghi = { ...ghi, hopDongId: w.hopDongId as string };
      }
      if (ghi.trangThai === "Đang làm" && !ghi.nguoiPhuTrachMaNV) ghi = { ...ghi, trangThai: "Chưa giao việc" };
      return { anhCu: { ...w, trangThai: "Đang làm" }, ghi };
    },
  );

  /*
    7. So chi (them 13/11/2026).

    KHONG ghep voi hop dong: cot "Hợp đồng" ben AppSheet co 0/1397 dong co gia
    tri — xem chu thich o model ChiTieu. Ten cot ben do dat nguoc nen phai doi
    lai: "Loại chi" la HINH THUC TRA, "Tên Loại chi" moi la KHOAN CHI.
  */
  const nguonChi = bang("Chi").flatMap((d) => {
    const m = ma(d["u"]);
    if (!m) return [];
    return [{
      ma: m,
      data: {
        hinhThuc: chu(d["Loại chi"]),
        taiKhoan: chu(d["Tài khoản"]),
        khoanChi: chu(d["Tên Loại chi"]),
        dienGiai: chu(d["Thông tin"]),
        ngayChi: ngay(d["Ngày"]),
        soTien: tien(d["Số tiền chi"]),
        trangThai: chu(d["Trạng thái"]),
        ghiChu: chu(d["Ghi chú"]),
        nguoiNhan: chu(d["Người nhận"]),
        nguoiTaoMaNV: chu(d["Người tạo"]),
        nguoiDuyetMaNV: chu(d["Người duyệt"]),
        luongAppSheet: ma(d["Lương nhân viên"]),
        anhAppSheet: chu(d["Hình ảnh đính kèm"]),
        taoLuc: luc(d["Ngày tạo"]),
      },
    }];
  });
  const chi = await chep(
    prisma.chiTieu as unknown as UyQuyen,
    "maAppSheet",
    nguonChi,
    (await prisma.chiTieu.findMany({ select: { id: true, maAppSheet: true, bamAppSheet: true, matBenAppSheet: true } }))
      .map((c) => ({ ...c, ma: c.maAppSheet })),
  );

  /*
    8. Cham cong (them 13/11/2026).

    `maNV` chep thang vao cot chuoi, KHONG tra nguoc bang NhanVien: trong 6.114
    dong co 46 ma nhan vien ma bang NhanVien chi con 27 — 28 ma da nghi viec,
    chiem 3.131 dong (51%). Ghep bang khoa ngoai la mat nua lich su.

    Cot "Phòng ban" cung chep y nguyen chu khong tra nguoc: bang cong thang 3
    phai ghi dung phong ban cua nguoi do HOI THANG 3, khong phai phong ban hom
    nay.
  */
  const nguonCham = bang("Chấm công").flatMap((d) => {
    const m = ma(d["ID Chấm công"]);
    if (!m) return [];
    return [{
      ma: m,
      data: {
        maNV: ma(d["Mã NV"]),
        phongBan: chu(d["Phòng ban"]),
        ngay: ngay(d["Ngày"]),
        gioVao: luc(d["Giờ vào"]),
        gioRa: luc(d["Giờ ra"]),
        soGio: soThuc(d["Số giờ"]),
        soNgayCong: soThuc(d["Số ngày công"]),
        trangThai: chu(d["Trạng thái"]),
        trangThaiVao: chu(d["Trạng thái vào làm"]),
        viTri: chu(d["Vị trí"]),
        ghiChu: chu(d["Ghi chú"]),
        anhAppSheet: chu(d["Hình ảnh"]),
        luongAppSheet: ma(d["ID lương"]),
      },
    }];
  });
  /*
    Chấm công làm TRÊN WEB (không mã AppSheet) — thêm 16/12/2026. Người nào
    ngày nào đã chấm trên web thì lượt chấm bên AppSheet cùng người cùng ngày
    KHÔNG chép sang nữa: chép là ngày đó tính công hai lần, lương sai.
  */
  /*
    CHỈ tính lượt web ĐÃ CHẤM RA (sửa 24/12/2026). Trước đó chỉ cần chấm vào
    trên web là lượt AppSheet cả ngày bị bỏ — mà lượt chưa ra thì web tính 0
    công: đo 24/12, tháng 12 có 19 ngày như vậy (pttm81 mất 1 công = 133.333đ;
    ntmk2104 18 ngày). Lượt chưa ra thì vẫn chép bản AppSheet; trùng ngày thì
    `motDongMoiNgay` chọn một dòng.
  */
  const chamTrenWeb = new Set(
    (await prisma.chamCong.findMany({ where: { maAppSheet: null, gioRa: { not: null } }, select: { maNV: true, ngay: true } }))
      .map((c) => `${c.maNV}|${c.ngay}`),
  );
  const chamCong = await chep(
    prisma.chamCong as unknown as UyQuyen,
    "maAppSheet",
    nguonCham,
    (await prisma.chamCong.findMany({ select: { id: true, maAppSheet: true, bamAppSheet: true, matBenAppSheet: true } }))
      .map((c) => ({ ...c, ma: c.maAppSheet })),
    0,
    (d) => !!d.maNV && chamTrenWeb.has(`${d.maNV}|${d.ngay}`),
  );

  /* 9–12. Bon bang NHAN SU (them 13/11/2026 — dot 5). */

  /** "2024" -> 2024, go sai thi null chu khong doan. */
  const soNguyen = (v: unknown): number | null => {
    const x = Number(chu(v));
    return Number.isInteger(x) ? x : null;
  };

  const nguonDon = bang("Yêu cầu").flatMap((d) => {
    const m = ma(d["id"]);
    if (!m) return [];
    return [{
      ma: m,
      data: {
        maNV: ma(d["Người gửi đơn"]),
        loaiDon: chu(d["Loại đơn"]),
        loaiNghi: chu(d["Loại nghỉ"]),
        ngayYeuCau: ngay(d["Ngày yêu cầu"]),
        lyDo: chu(d["Lý do"]),
        soTien: tien(d["Số tiền"]) || null,
        trangThai: chu(d["Trạng thái"]),
        nguoiDuyetMaNV: ma(d["Người phê duyệt"]),
        ngayDuyet: ngay(d["Ngày phê duyệt"]),
        ghiChu: chu(d["Ghi chú"]),
        anhAppSheet: chu(d["Hình ảnh"]),
        taoLuc: luc(d["Ngày tạo"]),
      },
    }];
  });
  const donTu = await chep(
    prisma.donTu as unknown as UyQuyen, "maAppSheet", nguonDon,
    (await prisma.donTu.findMany({ select: { id: true, maAppSheet: true, bamAppSheet: true, matBenAppSheet: true } }))
      .map((c) => ({ ...c, ma: c.maAppSheet })),
  );

  const nguonDG = bang("Đánh giá").flatMap((d) => {
    const m = ma(d["id"]);
    if (!m) return [];
    return [{
      ma: m,
      data: {
        maNV: ma(d["Mã NV"]),
        ngay: ngay(d["Ngày"]),
        loai: chu(d["Loại"]),
        dienGiai: chu(d["Diễn giải"]),
        mucTien: tien(d["Mức"]) || null,
        soLan: soThuc(d["Số lần"]),
        soTien: tien(d["Số tiền"]),
        ghiChu: chu(d["Ghi chú"]),
        kyLuong: chu(d["Lương_id"]),
        taoLuc: luc(d["Ngày tạo"]),
      },
    }];
  });
  const danhGia = await chep(
    prisma.danhGia as unknown as UyQuyen, "maAppSheet", nguonDG,
    (await prisma.danhGia.findMany({ select: { id: true, maAppSheet: true, bamAppSheet: true, matBenAppSheet: true } }))
      .map((c) => ({ ...c, ma: c.maAppSheet })),
  );

  /*
    Ky luong chep tu AppSheet mac dinh la DA CHOT: day la nhung thang da tra
    luong xong roi, khong phai thang dang lam do. De `daChot: false` thi may
    tinh luong se tinh lai va ghi de con so that tiem da tra — khong bao gio
    duoc phep.
  */
  const nguonKy = bang("Lương").flatMap((d) => {
    const m = ma(d["ID"]);
    if (!m) return [];
    return [{
      ma: m,
      data: {
        nam: soNguyen(d["Năm"]),
        thang: soNguyen(d["Tháng"]),
        soNV: soNguyen(d["Số NV"]),
        luongCung: tien(d["Lương cứng"]),
        luongSP: tien(d["Lương SP"]),
        thuong: tien(d["Thưởng"]),
        phat: tien(d["Phạt"]),
        tamUng: tien(d["Tạm ứng"]),
        tongLuong: tien(d["Tổng lương"]),
        nguoiLapMaNV: ma(d["Người lập"]),
        ngayLap: ngay(d["Ngày lập"]),
        daChot: true,
      },
    }];
  });
  const kyLuong = await chep(
    prisma.kyLuong as unknown as UyQuyen, "maAppSheet", nguonKy,
    (await prisma.kyLuong.findMany({ select: { id: true, maAppSheet: true, bamAppSheet: true, matBenAppSheet: true } }))
      .map((c) => ({ ...c, ma: c.maAppSheet })),
  );

  const nguonLNV = bang("Lương nhân viên").flatMap((d) => {
    /* Khoa la cot "lable" — AppSheet khong xuat cot id that ra ban Excel. */
    const m = ma(d["lable"]);
    if (!m) return [];
    return [{
      ma: m,
      data: {
        kyLuong: chu(d["Lương ID"]),
        nam: soNguyen(d["Năm"]),
        thang: soNguyen(d["Tháng"]),
        maNV: ma(d["Mã NV"]),
        phongBan: chu(d["Phòng ban"]),
        luongCung: tien(d["Lương cứng"]),
        soNgayLam: soThuc(d["Số ngày làm việc"]),
        soGioLam: soThuc(d["Số giờ làm việc"]),
        luongThang: tien(d["Lương tháng"]),
        luongSP: tien(d["Lương SP"]),
        thuong: tien(d["Thưởng"]),
        phat: tien(d["Phạt"]),
        tongLuong: tien(d["Tổng lương"]),
        tamUng: tien(d["Tạm ứng"]),
        thucLanh: tien(d["Thực lãnh"]),
        daThanhToan: tien(d["Đã thanh toán"]),
        conLai: tien(d["Còn lại"]),
        ghiChu: chu(d["Ghi chú"]),
      },
    }];
  });
  const luongNV = await chep(
    prisma.luongNhanVien as unknown as UyQuyen, "maAppSheet", nguonLNV,
    (await prisma.luongNhanVien.findMany({ select: { id: true, maAppSheet: true, bamAppSheet: true, matBenAppSheet: true } }))
      .map((c) => ({ ...c, ma: c.maAppSheet })),
  );

  /* 13–16. Bon bang nho con lai (them 13/11/2026 — dot 6). */

  /* 13. Khach tiem nang — bang "CRM". Khoa la cot "CRM", mot timestamp. */
  const nguonTN = bang("CRM").flatMap((d) => {
    const g = giaTri(d["CRM"]);
    const m = g instanceof Date && !isNaN(g.getTime()) ? g.toISOString() : ma(d["CRM"]);
    const ten = chu(d["Người liên hệ"]);
    if (!m || !ten) return [];
    const sdt = chu(d["Phone"]);
    return [{
      ma: m,
      data: {
        ngay: ngay(d["Ngày"]),
        tenNguoi: ten,
        soDienThoai: sdt ? chuanSoDienThoai(sdt) || sdt : null,
        nguon: chu(d["Nguồn"]),
        nhuCau: chu(d["Nhu cầu"]),
        diaChi: chu(d["Địa chỉ"]),
        phuTrachMaNV: chu(d["Người phụ trách"]),
        /* Cot nay 35/35 dong co that; `?? ...` chi la luoi do neu AppSheet them dong rong. */
        khaNang: chu(d["Khả năng"]) ?? "Tiềm năng",
        tinhTrang: chu(d["Tình trạng"]),
        ghiChu: chu(d["Ghi chú"]),
        loaiCskh: chu(d["Loại cskh"]),
        lichSuCskh: chu(d["Lịch sử cskh"]),
        ngayLienHeLai: ngay(d["Ngày cần liên hệ lại"]),
        nguoiTaoMaNV: chu(d["Người tạo"]),
        taoLuc: luc(d["Ngày tạo"]),
      },
    }];
  });
  const tiemNang = await chep(
    prisma.khachTiemNang as unknown as UyQuyen, "maAppSheet", nguonTN,
    (await prisma.khachTiemNang.findMany({ select: { id: true, maAppSheet: true, bamAppSheet: true, matBenAppSheet: true } }))
      .map((c) => ({ ...c, ma: c.maAppSheet })),
  );

  /*
    14. Muoi tam buoc hop dong — bang "Trạng thái".

    KHONG dung `chepBang`: bang nay khong co dau van tay, va cung khong duoc
    phep danh dau "mat ben AppSheet" roi an di. Mot buoc bi an la 2.541 hop
    dong mat ten trang thai. Chi THEM buoc moi va SUA mo ta; buoc bien mat ben
    AppSheet thi de yen tren web.
  */
  const buocCo = new Map(
    (await prisma.buocHopDong.findMany({ select: { id: true, ten: true, truoc: true, sau: true, trachNhiem: true, moTa: true, thuTu: true } }))
      .map((b) => [b.ten, b]),
  );
  let buocThem = 0;
  let buocSua = 0;
  let buocBoQua = 0;
  for (const d of bang("Trạng thái")) {
    const ten = ma(d["Trạng thái"]);
    if (!ten) continue;
    const so = Number(/^\s*(\d+)/.exec(ten)?.[1]);
    const data = {
      /* Buoc khong mo dau bang so thi xep cuoi, khong tron vao giua. */
      thuTu: Number.isFinite(so) ? so : 999,
      truoc: ma(d["Trạng thái trước"]),
      sau: ma(d["Trạng thái sau"]),
      trachNhiem: chu(d["Trách nhiệm"]),
      moTa: chu(d["Mô tả"]),
    };
    const cu = buocCo.get(ten);
    if (!cu) {
      if (ghi) await prisma.buocHopDong.create({ data: { ten, ...data } });
      buocThem++;
    } else if (
      cu.thuTu !== data.thuTu || cu.truoc !== data.truoc || cu.sau !== data.sau ||
      cu.trachNhiem !== data.trachNhiem || cu.moTa !== data.moTa
    ) {
      /*
        KHÔNG SỬA nữa (16/12/2026): web đổi tên, thứ tự, người chịu trách nhiệm
        của bước được (`actionsDanhMuc.ts`), mà bảng này không có vân tay để
        biết bên nào sửa. Lệch thì giữ bản web.
      */
      buocSua++;
    } else buocBoQua++;
  }
  const buoc: SoDongBo = { them: buocThem, sua: 0, choSua: 0, giuWeb: buocSua, trungWeb: 0, mat: 0, boQua: buocBoQua };

  /* 15. Tai lieu — khoa la cot "id" ben AppSheet. */
  const nguonTL = bang("Tài liệu").flatMap((d) => {
    const m = ma(d["id"]);
    const ten = chu(d["Tên Tài Liệu"]);
    if (!m || !ten) return [];
    const lan = Number(giaTri(d["Lần Ban Hành"]));
    return [{
      ma: m,
      data: {
        maTaiLieu: ma(d["Mã Tài Liệu"]),
        phongBan: chu(d["Phòng Ban"]),
        loai: chu(d["Loại Tài Liệu"]),
        ten,
        lanBanHanh: Number.isFinite(lan) && lan > 0 ? Math.round(lan) : 1,
        ngayBanHanh: ngay(d["Ngày Ban Hành"]),
        anhAppSheet: chu(d["Hình Ảnh"]),
        link: chu(d["Link"]),
        phanPhoi: chu(d["Phân Phối"]),
        ghiChu: chu(d["Ghi chú"]),
        tinhTrang: chu(d["Tình Trạng"]),
        ngayCapNhat: ngay(d["Ngày Cập Nhật"]),
        nguoiCapNhatMaNV: chu(d["Người Cập Nhật"]),
      },
    }];
  });
  const taiLieu = await chep(
    prisma.taiLieu as unknown as UyQuyen, "maAppSheet", nguonTL,
    (await prisma.taiLieu.findMany({ select: { id: true, maAppSheet: true, bamAppSheet: true, matBenAppSheet: true } }))
      .map((c) => ({ ...c, ma: c.maAppSheet })),
  );

  /*
    16. So su co — bang "Log".

    Khoa la cot "STT"; 1/22 dong khong co STT nen bi bo, dem vao `boQua`. Ba
    cot thoi gian ben AppSheet rong het, nen `taoLuc` cua dong chep la luc CHEP
    chu khong phai luc su co xay ra — dung tin no voi dong mang `bamAppSheet`.
  */
  let suCoBoQua = 0;
  const nguonSC = bang("Log").flatMap((d) => {
    const m = ma(d["STT"]);
    if (!m) {
      suCoBoQua++;
      return [];
    }
    return [{
      ma: m,
      data: {
        vanDe: chu(d["Vấn đề"]),
        thongTin: chu(d["Thông tin"]),
        trangThai: chu(d["Trạng thái"]),
        xuLy: chu(d["Xử lý"]),
      },
    }];
  });
  const suCo = await chep(
    prisma.suCo as unknown as UyQuyen, "maAppSheet", nguonSC,
    (await prisma.suCo.findMany({ select: { id: true, maAppSheet: true, bamAppSheet: true, matBenAppSheet: true } }))
      .map((c) => ({ ...c, ma: c.maAppSheet })),
    suCoBoQua,
  );

  /*
    SINH ĐẦU VIỆC NGAY SAU KHI CHÉP XONG — anh chốt 24/11/2026.

    Đặt ở đây chứ không sớm hơn: nó cần cả hợp đồng, cả dòng chi tiết, cả lịch
    của lần chép này đã nằm trong database rồi mới tính đúng buổi được.
  */
  /*
    Xem trước: hợp đồng nào SẼ có đầu việc AppSheet sau lượt này — để phép
    đếm dọn/sinh khớp với lúc ghi thật (xem `sinhDauViecKhiDongBo`).
  */
  const viecMoi = new Set(congViec.moi);
  const ctSeCoViec = [
    ...new Set(
      nguonViec
        .filter((n) => viecMoi.has(n.ma) && n.data.chiTietId && !n.data.chiTietId.startsWith("xem:"))
        .map((n) => n.data.chiTietId as string),
    ),
  ];
  const viecTuSinh = await sinhDauViecKhiDongBo(ghi ? undefined : { ctSeCoViec });

  /*
    ĐẦU VIỆC WEB CỦA HỢP ĐỒNG ĐÃ MẤT BÊN APPSHEET — thêm 25/12/2026 (rà soát
    hợp đồng). Việc web tự sinh không có `maAppSheet` nên bước "mất" ở `chep`
    không bao giờ chạm tới nó: hợp đồng lập trùng rồi xoá bản cũ bên AppSheet
    (Dung Truong STT_26.1200-58, Minh Dung STT_26.0700-50) vẫn để lại 15 việc
    "Chưa giao việc" quá hạn trên trang Đầu việc — việc ma của một nhà đã có
    hợp đồng mới.

    Đánh cùng dấu `matBenAppSheet` (mọi danh sách đã giấu dấu này), CHỈ việc
    chưa ai nhận và chưa "Đã làm": việc có người giữ là công thật, dính lương,
    để người ta thấy mà xử. Hợp đồng hay dòng sống lại bên AppSheet thì gỡ dấu.
    Việc web không bao giờ mang dấu này vì lẽ khác (đo 25/12: 0 dòng), nên gỡ
    theo điều kiện ngược lại là an toàn.
  */
  let viecHdMat = 0;
  if (che === "them-sua") {
    viecHdMat = await prisma.$executeRaw`
      UPDATE "CongViec" c SET "matBenAppSheet" = ${bay}
      WHERE c."maAppSheet" IS NULL AND c."matBenAppSheet" IS NULL
        AND COALESCE(c."trangThai", '') <> 'Đã làm' AND c."nguoiPhuTrachMaNV" IS NULL
        AND (EXISTS (SELECT 1 FROM "HopDong" h WHERE h.id = c."hopDongId" AND h."matBenAppSheet" IS NOT NULL)
          OR EXISTS (SELECT 1 FROM "ChiTietHopDong" d WHERE d.id = c."chiTietId" AND d."matBenAppSheet" IS NOT NULL))`;
    await prisma.$executeRaw`
      UPDATE "CongViec" c SET "matBenAppSheet" = NULL
      WHERE c."maAppSheet" IS NULL AND c."matBenAppSheet" IS NOT NULL
        AND NOT EXISTS (SELECT 1 FROM "HopDong" h WHERE h.id = c."hopDongId" AND h."matBenAppSheet" IS NOT NULL)
        AND NOT EXISTS (SELECT 1 FROM "ChiTietHopDong" d WHERE d.id = c."chiTietId" AND d."matBenAppSheet" IS NOT NULL)`;
  }

  /*
    CỘNG LẠI TIỀN hợp đồng lệch — 21/12/2026. Phải đứng SAU mọi bước chép:
    dòng dịch vụ, phiếu thu mới của một hợp đồng "giữ bản web" vừa vào ở trên,
    mà dòng hợp đồng thì không đổi, nên tổng và số còn nợ đứng yên ở số cũ.
  */
  const tienCongLai = ghi ? await congLaiTienHopDongLech() : [];

  /*
    BƯỚC 9 CHÉP TỪ APPSHEET MÀ NGÀY CƯỚI CÒN PHÍA TRƯỚC — 29/12/2026. Bên
    AppSheet đặt "9. Hoàn thành" khi xong buổi chụp trước (hình cổng,
    prewedding); chép nguyên sang thì hợp đồng đứng ở 9 dù buổi tiệc còn đang
    làm, và thẻ album mất hết nút theo quy trình (anh báo, album Ngọc Trinh -
    Huỳnh Đẩu). Chỉ chuyển nhà CÒN buổi tiệc chưa xong — xem `buocChuyenNhanh`.
    Mỗi nhà đổi có một dòng nhật ký riêng "doi-buoc-sang-tiec".

    Lượt sau AppSheet vẫn ghi 9 cũng không đè lại được: dòng ấy AppSheet không
    đổi gì thì không bị chép, còn có đổi thì rơi vào nhóm "giữ bản web".
  */
  const sangTiec = ghi ? await chuyenNhanhCacHopDongXongChup({ id: null, ten: nguoiTen }) : 0;

  /*
    Lịch bên AppSheet đổi (tên buổi, ngày) thì việc web sinh trước đó còn nằm
    ngoài buổi được gắn lại — chỉ buổi từ hôm nay trở đi, không lật lại buổi
    đã qua. Xem `ganBuoiChoViecChuaGan` (anh báo 31/12/2026, Sông Tứ - Ngọc Diệu).
  */
  if (ghi) await ganBuoiChoViecChuaGan(null, homNayStudio());

  const kq: KetQuaDongBo = {
    che,
    dichVuThem: dvMoi.length,
    viecTuSinh,
    tienCongLai,
    /* `moi` (danh sách mã dòng mới) chỉ dùng trong hàm này — không gửi ra trình duyệt. */
    bang: Object.fromEntries(
      Object.entries({ khachHang: kh, hopDong: hd, chiTiet: ct, phieuThu: thu, lich, congViec, chi, chamCong, donTu, danhGia, kyLuong, luongNV, tiemNang, buoc, taiLieu, suCo })
        .map(([k, x]) => [k, { them: x.them, sua: x.sua, choSua: x.choSua, giuWeb: x.giuWeb, trungWeb: x.trungWeb, mat: x.mat, boQua: x.boQua }]),
    ) as KetQuaDongBo["bang"],
    giay: Math.round((Date.now() - batDau) / 1000),
  };

  if (!ghi) return kq;
  await ghiMoc("dongBoAppSheet", new Date());

  // Nhật ký chỉ ghi khi CÓ đổi — đêm nào cũng một dòng "không đổi gì" thì nhật ký ngập.
  const so: Record<string, number> = {};
  if (kq.dichVuThem) so["dịch vụ mới"] = kq.dichVuThem;
  if (viecTuSinh.them) so["đầu việc web tự sinh"] = viecTuSinh.them;
  if (viecTuSinh.don) so["đầu việc web tự dọn"] = viecTuSinh.don;
  if (viecTuSinh.trung.length) so["đầu việc web trùng người, bỏ"] = viecTuSinh.trung.length;
  if (viecTuSinh.gop.length) so["đầu việc web gộp vào AppSheet"] = viecTuSinh.gop.length;
  if (tienCongLai.length) so["hợp đồng cộng lại tiền"] = tienCongLai.length;
  if (sangTiec) so["hợp đồng sang nhánh tiệc"] = sangTiec;
  if (viecHdMat) so["đầu việc web của HĐ đã mất, ẩn"] = viecHdMat;
  const CHU = {
    khachHang: "khách",
    hopDong: "hợp đồng",
    chiTiet: "dòng chi tiết",
    phieuThu: "phiếu thu",
    lich: "lịch",
    congViec: "đầu việc",
    chi: "khoản chi",
    chamCong: "lượt chấm công",
    donTu: "đơn từ",
    danhGia: "đánh giá",
    kyLuong: "kỳ lương",
    luongNV: "dòng lương",
    tiemNang: "khách tiềm năng",
    buoc: "bước hợp đồng",
    taiLieu: "tài liệu",
    suCo: "sự cố",
  } as const;
  for (const [k, s] of Object.entries(kq.bang) as [keyof typeof CHU, SoDongBo][]) {
    if (s.them) so[`${CHU[k]} thêm`] = s.them;
    if (s.sua) so[`${CHU[k]} sửa`] = s.sua;
    if (s.mat && che === "them-sua") so[`${CHU[k]} mất bên AppSheet`] = s.mat;
    if (s.giuWeb) so[`${CHU[k]} giữ bản web`] = s.giuWeb;
    if (s.trungWeb) so[`${CHU[k]} trùng web, bỏ`] = s.trungWeb;
  }
  if (Object.keys(so).length) {
    await ghiNhatKy({
      nguoi: { id: null, ten: nguoiTen },
      hanhDong: "dong-bo-appsheet",
      doiTuong: "HopDong",
      // Số trước/sau của từng hợp đồng cộng lại tiền — để tra ngược được.
      chiTiet: {
        so,
        che,
        ...(tienCongLai.length ? { tienCongLai } : {}),
        /* Từng việc trùng đã bỏ — để tra ngược ai mất dòng nào (24/12/2026). */
        ...(viecTuSinh.trung.length ? { viecTrungDaBo: viecTuSinh.trung } : {}),
        ...(viecTuSinh.gop.length ? { viecDaGop: viecTuSinh.gop } : {}),
      },
    });
  }
  return kq;
}
