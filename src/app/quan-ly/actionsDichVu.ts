"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { Prisma } from "@/generated/prisma/client";
import { getPrisma } from "@/lib/db";
import { layNguoiDung } from "@/lib/phienNhanVien";
import { ghiNhatKy } from "@/lib/nhatKy";
import { buoiTheoBang } from "@/lib/sinhDauViec";
import { apGiaMoi, viecLechGia, type ViecLechGia } from "@/lib/giaViec";
import { docTien } from "@/lib/studioNoiBo";
import { duocSuaDichVu, kiemDichVu, TEN_LOAI, type DichVuSach, type DuLieuDichVu, type LoaiDichVu } from "@/lib/dichVuChung";

/**
 * Thêm, sửa mục trong bảng dịch vụ & trang phục.
 *
 * Quyền kiểm lại ở máy chủ mỗi lần (loaiDuocSua trong dichVuChung.ts), không
 * tin việc trang đã giấu nút. Xoá chỉ cho mục CHƯA TỪNG vào hợp đồng nào —
 * xem `xoaDichVuAction` và chú thích model DichVu.
 */

const CHU: Record<Exclude<keyof DichVuSach, "maDV">, string> = {
  loai: "loại",
  ten: "tên",
  nhom: "nhóm",
  chiTiet: "chi tiết",
  donGia: "đơn giá",
  donVi: "đơn vị",
  dangDung: "đang dùng",
};

async function nguoiDangDung() {
  const nguoi = await layNguoiDung();
  // Người đang dùng mật khẩu tạm chưa được làm gì khác ngoài đổi mật khẩu.
  return nguoi && !nguoi.doiMatKhau ? nguoi : null;
}

export async function themDichVuAction(du: DuLieuDichVu): Promise<{ loi?: string; id?: string }> {
  const nguoi = await nguoiDangDung();
  if (!nguoi) return { loi: "Phiên đăng nhập đã hết, anh chị đăng nhập lại giúp em." };
  const kq = kiemDichVu(du);
  if ("loi" in kq) return kq;
  if (!duocSuaDichVu(nguoi, kq.loai)) {
    return { loi: `Tài khoản này chưa được thêm ${TEN_LOAI[kq.loai].toLowerCase()}.` };
  }

  const prisma = getPrisma();
  // Trùng mã khác hoa thường cũng chặn: "adq01" và "ADQ01" nhìn là một, hợp đồng sẽ chọn nhầm.
  const trung = await prisma.dichVu.findFirst({
    where: { maDV: { equals: kq.maDV, mode: "insensitive" } },
    select: { maDV: true, ten: true },
  });
  if (trung) return { loi: `Mã ${trung.maDV} đã có (${trung.ten}).` };

  try {
    const dv = await prisma.dichVu.create({ data: kq });
    await ghiNhatKy({
      nguoi,
      hanhDong: "them-dich-vu",
      doiTuong: "DichVu",
      doiTuongId: dv.id,
      chiTiet: { ten: `${dv.maDV} — ${dv.ten} — ${dv.donGia}đ` },
    });
    revalidatePath("/quan-ly/dich-vu");
    return { id: dv.id };
  } catch (loi) {
    // Hai người cùng thêm một mã trong cùng một giây.
    if (loi instanceof Prisma.PrismaClientKnownRequestError && loi.code === "P2002") {
      return { loi: `Mã ${kq.maDV} vừa có người thêm.` };
    }
    throw loi;
  }
}

export async function suaDichVuAction(id: string, du: DuLieuDichVu): Promise<{ loi?: string }> {
  const nguoi = await nguoiDangDung();
  if (!nguoi) return { loi: "Phiên đăng nhập đã hết, anh chị đăng nhập lại giúp em." };

  const prisma = getPrisma();
  const cu = await prisma.dichVu.findUnique({ where: { id } });
  if (!cu) return { loi: "Không tìm thấy mục này." };

  // Mã không đổi được: luôn giữ mã cũ, bỏ qua ô mã gửi lên.
  const kq = kiemDichVu({ ...du, maDV: cu.maDV });
  if ("loi" in kq) return kq;
  // Phải được sửa CẢ loại cũ lẫn loại mới — phòng Váy không đổi được trang phục thành dịch vụ.
  if (!duocSuaDichVu(nguoi, cu.loai) || !duocSuaDichVu(nguoi, kq.loai)) {
    return { loi: "Tài khoản này chưa được sửa mục này." };
  }

  const doi: Record<string, { truoc: unknown; sau: unknown }> = {};
  for (const k of Object.keys(CHU) as (keyof typeof CHU)[]) {
    if (cu[k] !== kq[k]) doi[CHU[k]] = { truoc: cu[k], sau: kq[k] };
  }
  if (Object.keys(doi).length === 0) return {};

  await prisma.dichVu.update({ where: { id }, data: kq });
  await ghiNhatKy({
    nguoi,
    hanhDong: "sua-dich-vu",
    doiTuong: "DichVu",
    doiTuongId: id,
    chiTiet: { ten: `${cu.maDV} — ${cu.ten}`, doi },
  });
  revalidatePath("/quan-ly/dich-vu");
  revalidatePath(`/quan-ly/dich-vu/${id}`);
  return {};
}

/**
 * Đặt danh sách buổi chụp mặc định cho một dịch vụ — anh yêu cầu 18/11/2026.
 *
 * Nhận MẢNG id loại buổi theo đúng thứ tự người bấm. Lặp lại một id là có
 * thật: gói hai ngày có thể là hai buổi cùng loại "Ngày chụp".
 *
 * Xoá hết rồi ghi lại thay vì so từng dòng: danh sách này nhiều lắm bốn năm
 * dòng, so sánh cho khéo chỉ tốn code mà không nhanh hơn. Nằm trong một
 * transaction để không có lúc nào dịch vụ còn nửa danh sách.
 */
/**
 * XOÁ HẲN MỘT MỤC — anh yêu cầu 23/12/2026 ("chưa có tính năng xóa dịch vụ").
 *
 * Trước đó chốt "không xoá, chỉ ngưng dùng" vì hợp đồng trỏ tới dịch vụ. Lý
 * do ấy GIỮ NGUYÊN: mục nào đã có trong dù một dòng hợp đồng thì vẫn chặn,
 * chỉ cho ngưng dùng. Thứ xoá được là mục chưa ai dùng — mục tạo thử, gõ nhầm.
 * Đo 23/12: 445/1.022 mục chưa vào hợp đồng nào.
 *
 * BẪY ĐỒNG BỘ: 1.018 mục chép từ AppSheet, mà mỗi đêm `dongBoAppSheet` THÊM
 * mã nào AppSheet có mà web chưa có. Xoá suông thì sáng mai nó mọc lại (mất
 * bảng đầu việc). Nên dòng nhật ký "xoa-dich-vu" mang `maDV`, và đồng bộ đọc
 * nhật ký ấy để bỏ qua mã đã xoá — khỏi cần bảng mới.
 *
 * Chỉ quản lý: xoá là không lùi được, mạnh hơn quyền sửa của sale/phòng Váy.
 */
export async function xoaDichVuAction(id: string): Promise<{ loi?: string }> {
  const nguoi = await nguoiDangDung();
  if (!nguoi) return { loi: "Phiên đăng nhập đã hết, anh chị đăng nhập lại giúp em." };
  if (nguoi.vaiTro !== "quan-tri") return { loi: "Chỉ quản lý xoá được dịch vụ." };

  const prisma = getPrisma();
  const dv = await prisma.dichVu.findUnique({
    where: { id },
    select: {
      maDV: true,
      ten: true,
      loai: true,
      donGia: true,
      _count: { select: { dongHopDong: true, chiPhi: true } },
    },
  });
  if (!dv) return { loi: "Mục này không còn." };
  if (dv._count.dongHopDong > 0) {
    return {
      loi: `Mục này đã có trong ${dv._count.dongHopDong} dòng hợp đồng nên không xoá được. Muốn ẩn đi thì bấm Sửa, bỏ dấu “Đang dùng”.`,
    };
  }

  try {
    await prisma.$transaction(async (tx) => {
      /* Bảng đầu việc khoá `Restrict` — phải xoá trước. Buổi chụp tự đi theo (Cascade). */
      await tx.giaHangMuc.deleteMany({ where: { dichVuId: id } });
      await tx.dichVu.delete({ where: { id } });
    });
  } catch (loi) {
    /* Ai đó vừa lập hợp đồng có mục này trong lúc bấm xoá: khoá ngoại chặn lại. */
    if (loi instanceof Prisma.PrismaClientKnownRequestError) {
      return { loi: "Mục này vừa được dùng trong hợp đồng, không xoá được nữa." };
    }
    throw loi;
  }

  await ghiNhatKy({
    nguoi,
    hanhDong: "xoa-dich-vu",
    doiTuong: "DichVu",
    doiTuongId: id,
    /* `maDV` ĐỌC LẠI ở dongBoAppSheet.ts — đừng đổi tên khoá này. */
    chiTiet: {
      maDV: dv.maDV,
      ten: `${dv.maDV} — ${dv.ten} — ${dv.donGia}đ`,
      bangViec: `${dv._count.chiPhi} việc`,
    },
  });
  revalidatePath("/quan-ly/dich-vu");
  revalidatePath("/quan-ly/hop-dong/moi");
  redirect(`/quan-ly/dich-vu?loai=${dv.loai}`);
}

export async function datBuoiDichVuAction(
  dichVuId: string,
  loaiBuoiIds: string[],
  /** Gói MỘT BUỔI — xem `DichVu.motBuoi` (anh chốt 23/12/2026). */
  motBuoi = false,
): Promise<{ loi?: string; ok?: true; doiBuoiViec?: number }> {
  const nguoi = await nguoiDangDung();
  if (!nguoi) return { loi: "Phiên đăng nhập đã hết, anh chị đăng nhập lại giúp em." };

  const prisma = getPrisma();
  const dv = await prisma.dichVu.findUnique({
    where: { id: dichVuId },
    select: { maDV: true, ten: true, loai: true, motBuoi: true, chiPhi: { select: { buoiThu: true } } },
  });
  if (!dv) return { loi: "Mục này không còn." };
  if (!duocSuaDichVu(nguoi, dv.loai)) {
    return { loi: `Tài khoản này chưa được sửa ${TEN_LOAI[dv.loai as LoaiDichVu]?.toLowerCase() ?? "mục này"}.` };
  }

  /* Chỉ nhận id có thật — trình duyệt gửi gì cũng phải kiểm (nguyên tắc 3). */
  const co = await prisma.loaiBuoi.findMany({
    where: { id: { in: [...new Set(loaiBuoiIds)] } },
    select: { id: true, ten: true },
  });
  const ten = new Map(co.map((x) => [x.id, x.ten]));
  const sach = loaiBuoiIds.filter((x) => ten.has(x));
  if (sach.length !== loaiBuoiIds.length) return { loi: "Có loại buổi không còn trong danh mục." };
  if (sach.length > 10) return { loi: "Nhiều buổi quá, tối đa 10." };
  const mot = motBuoi && sach.length > 0;
  /* Gói một buổi chỉ có "buổi 1" — việc đang gắn buổi 2 trở đi thì sẽ rơi mất. */
  if (mot && dv.chiPhi.some((c) => (c.buoiThu ?? 0) > 1)) {
    return { loi: "Bảng đầu việc đang có việc ở buổi 2 trở đi. Chuyển các việc đó về buổi 1 hoặc “Làm sau” rồi hẵng đổi sang gói một buổi." };
  }

  /* Buổi bảng CŨ chỉ cho từng việc chưa làm xong — đổi kiểu gói thì việc đi theo, như lúc lưu bảng. */
  const buoiTruoc = await buoiTheoBang(dichVuId);
  await prisma.$transaction(async (tx) => {
    await tx.dichVuBuoi.deleteMany({ where: { dichVuId } });
    for (const [i, id] of sach.entries()) {
      await tx.dichVuBuoi.create({ data: { dichVuId, loaiBuoiId: id, thuTu: i } });
    }
    if (mot !== dv.motBuoi) await tx.dichVu.update({ where: { id: dichVuId }, data: { motBuoi: mot } });
  });
  const buoiSau = await buoiTheoBang(dichVuId);
  const doiBuoi = [...buoiSau].filter(([id, s]) => {
    const t = buoiTruoc.get(id);
    return t && s.hienTai === t.lichChupId && s.lichChupId !== t.lichChupId;
  });
  if (doiBuoi.length) {
    await prisma.$transaction(
      doiBuoi.map(([id, s]) =>
        prisma.congViec.update({
          where: { id },
          data: { lichChupId: s.lichChupId, ...(s.thoiHan ? { thoiHan: s.thoiHan } : {}) },
        }),
      ),
    );
    revalidatePath("/quan-ly/lich");
    revalidatePath("/quan-ly/hop-dong");
  }

  await ghiNhatKy({
    nguoi,
    hanhDong: "sua-dich-vu",
    doiTuong: "DichVu",
    doiTuongId: dichVuId,
    chiTiet: {
      ten: `${dv.maDV} — ${dv.ten}`,
      doi: {
        buoiChup: sach.map((id) => ten.get(id)),
        ...(mot !== dv.motBuoi
          ? { kieuGoi: { truoc: dv.motBuoi ? "một buổi" : "gồm các buổi", sau: mot ? "một buổi" : "gồm các buổi" } }
          : {}),
        ...(doiBuoi.length ? { dauViecDoiBuoi: { truoc: "", sau: `${doiBuoi.length} việc chưa làm xong` } } : {}),
      },
    },
  });
  revalidatePath("/quan-ly/dich-vu");
  revalidatePath(`/quan-ly/dich-vu/${dichVuId}`);
  revalidatePath("/quan-ly/hop-dong/moi");
  return { ok: true, doiBuoiViec: doiBuoi.length };
}

/* ── Bảng giá hạng mục = ĐẦU VIỆC TỰ SINH (anh yêu cầu 20/11/2026) ───────── */

/**
 * Một dòng bảng giá, đúng như người dùng gõ.
 *
 * `id` rỗng nghĩa là dòng mới. Dòng cũ giữ nguyên id để KHÔNG MẤT
 * `maAppSheet` — script nhập (`scripts/nhap-dich-vu.mts`) tra theo cột đó,
 * xoá sạch rồi ghi lại là lần nhập sau sinh ra 313 dòng trùng.
 */
export type DongGiaNhap = {
  id: string;
  hangMuc: string;
  /** Chữ người gõ: "300.000", "300000", "300,000đ" — `docTien` lo phần còn lại. */
  donGia: string;
  /** Buổi thứ mấy của gói, hoặc "" = không gắn buổi (việc hậu kỳ). */
  buoiThu: string;
};

/**
 * Đặt lại cả bảng giá hạng mục của một dịch vụ — anh chốt 20/11/2026.
 *
 * Vì sao cần sửa được trên web: 313 dòng bảng giá chép từ AppSheet dùng tên
 * đánh số ("Photo 1", "Photo 2", "makeup 1", "hoa cầm tay 2") mà chính anh
 * cũng không còn nhớ số đó là buổi thứ mấy hay người thứ mấy. Không làm rõ
 * được bằng cách đoán, nên phải cho sửa thẳng ở đây.
 *
 * CHỈ QUẢN TRỊ: bảng này là tiền công thợ (xem chú thích model GiaHangMuc).
 * `duocSuaDichVu` cho cả sale sửa dịch vụ, nhưng sale không được xem lương,
 * nên ở đây siết thêm một tầng.
 */
export async function datBangGiaAction(
  dichVuId: string,
  dong: DongGiaNhap[],
): Promise<{
  loi?: string;
  ok?: true;
  doiTenViec?: number;
  doiBuoiViec?: number;
  /** Việc chưa làm còn theo giá cũ — hỏi anh có áp giá mới không, xem `giaViec.ts`. */
  lechGia?: ViecLechGia[];
}> {
  const nguoi = await nguoiDangDung();
  if (!nguoi) return { loi: "Phiên đăng nhập đã hết, anh chị đăng nhập lại giúp em." };
  if (nguoi.vaiTro !== "quan-tri") return { loi: "Chỉ quản lý sửa được bảng giá hạng mục." };

  const prisma = getPrisma();
  const dv = await prisma.dichVu.findUnique({
    where: { id: dichVuId },
    select: { maDV: true, ten: true, motBuoi: true, _count: { select: { buoi: true } } },
  });
  if (!dv) return { loi: "Mục này không còn." };

  if (dong.length > 40) return { loi: "Nhiều hạng mục quá, tối đa 40 dòng." };

  /* Gói một buổi chỉ có "buổi 1", dù khai bao nhiêu loại — xem `DichVu.motBuoi`. */
  const soBuoi = dv.motBuoi ? Math.min(1, dv._count.buoi) : dv._count.buoi;
  const sach: { id: string | null; hangMuc: string; donGia: number; buoiThu: number | null }[] = [];
  for (const [i, d] of dong.entries()) {
    const ten = d.hangMuc.trim();
    if (!ten) return { loi: `Dòng ${i + 1} chưa có tên hạng mục.` };
    if (ten.length > 60) return { loi: `Tên hạng mục dòng ${i + 1} dài quá (tối đa 60 chữ).` };

    const gia = docTien(d.donGia);
    if (gia === null || gia < 0) return { loi: `Tiền công dòng ${i + 1} chưa đúng.` };
    if (gia > 50_000_000) return { loi: `Tiền công dòng ${i + 1} lớn bất thường, anh chị xem lại.` };

    let buoi: number | null = null;
    if (d.buoiThu.trim() !== "") {
      buoi = Number(d.buoiThu);
      if (!Number.isInteger(buoi) || buoi < 1) return { loi: `Buổi của dòng ${i + 1} chưa đúng.` };
      /*
        Chặn buổi vượt quá số buổi gói đã khai. Gắn "buổi 2" cho gói mới khai
        một buổi thì việc đó sinh ra sẽ không buổi nào nhận — im lặng rơi mất,
        đúng kiểu lỗi không ai phát hiện cho tới lúc thiếu người ở hiện trường.
      */
      if (buoi > soBuoi) {
        return {
          loi:
            soBuoi === 0
              ? "Gói này chưa khai buổi chụp nào. Gắn buổi cho gói ở bảng Dịch vụ trước đã."
              : `Gói này có ${soBuoi} buổi, không gắn hạng mục vào buổi ${buoi} được.`,
        };
      }
    }
    sach.push({ id: d.id || null, hangMuc: ten, donGia: gia, buoiThu: buoi });
  }

  const cu = await prisma.giaHangMuc.findMany({
    where: { dichVuId },
    select: { id: true, hangMuc: true },
  });
  const idCu = new Set(cu.map((c) => c.id));
  const idGiu = new Set(sach.map((s) => s.id).filter((x): x is string => !!x));
  /* Id lạ (dòng của dịch vụ khác, hoặc vừa bị ai xoá) thì coi như dòng mới. */
  for (const s of sach) if (s.id && !idCu.has(s.id)) s.id = null;
  const boDi = [...idCu].filter((x) => !idGiu.has(x));

  /*
    ĐỔI TÊN HẠNG MỤC THÌ ĐỔI LUÔN ĐẦU VIỆC CHƯA LÀM XONG — anh chốt 23/12/2026.

    Đầu việc là BẢN CHÉP tên lúc lập hợp đồng (`sinhDauViec.ts`), nên trước đây
    anh sửa "PHOTO" thành "PHOTO CHỊU LẠY" ở gói GCCL mà lịch vẫn hiện "PHOTO"
    ở ba hợp đồng đã lập. Giờ đổi theo, nhưng có giới hạn:

    · chỉ việc CHƯA "Đã làm": việc đã làm đã vào bảng lương, đổi tên là đổi
      lịch sử người ta đã nhận tiền;
    · chỉ TÊN, không đụng tiền công — giá đã chốt với thợ cho hợp đồng ấy;
    · bỏ qua việc phát sinh (không sinh từ bảng này);
    · tên cũ phải là DUY NHẤT trong bảng cũ. Hai dòng cùng tên "PHOTO" (buổi
      1, buổi 2) mà chỉ đổi một dòng thì không biết việc nào sinh từ dòng nào
      — đoán sai là đổi nhầm việc của thợ khác, nên thà không đổi.

    Gom id việc TRƯỚC rồi mới ghi, để đổi chéo (A→B, B→A) không dẫm lên nhau.
  */
  const demTenCu = new Map<string, number>();
  for (const c of cu) {
    const t = (c.hangMuc ?? "").trim();
    demTenCu.set(t, (demTenCu.get(t) ?? 0) + 1);
  }
  const tenCuTheoId = new Map(cu.map((c) => [c.id, (c.hangMuc ?? "").trim()]));
  const doiTen: { ids: string[]; ten: string }[] = [];
  for (const s of sach) {
    if (!s.id) continue;
    const tenCu = tenCuTheoId.get(s.id) ?? "";
    if (!tenCu || tenCu === s.hangMuc || demTenCu.get(tenCu) !== 1) continue;
    const viec = await prisma.congViec.findMany({
      where: {
        chiTiet: { dichVuId },
        laPhatSinh: false,
        loai: tenCu,
        OR: [{ trangThai: null }, { trangThai: { not: "Đã làm" } }],
      },
      select: { id: true },
    });
    if (viec.length) doiTen.push({ ids: viec.map((v) => v.id), ten: s.hangMuc });
  }
  const soViecDoiTen = doiTen.reduce((n, d) => n + d.ids.length, 0);

  /* Buổi bảng CŨ chỉ cho từng việc chưa làm xong — xem `buoiTheoBang`. */
  const buoiTruoc = await buoiTheoBang(dichVuId);

  await prisma.$transaction(async (tx) => {
    for (const d of doiTen) {
      await tx.congViec.updateMany({ where: { id: { in: d.ids } }, data: { loai: d.ten } });
    }
    if (boDi.length) await tx.giaHangMuc.deleteMany({ where: { id: { in: boDi } } });
    for (const s of sach) {
      if (s.id) {
        await tx.giaHangMuc.update({
          where: { id: s.id },
          data: { hangMuc: s.hangMuc, donGia: s.donGia, buoiThu: s.buoiThu },
        });
      } else {
        await tx.giaHangMuc.create({
          data: { dichVuId, hangMuc: s.hangMuc, donGia: s.donGia, buoiThu: s.buoiThu },
        });
      }
    }
  });

  /*
    BUỔI ĐI THEO BẢNG — anh báo 23/12/2026 (Văn Thương & Thúy Vy). Chỉ dời việc
    đang nằm đúng chỗ bảng cũ chỉ mà bảng mới chỉ chỗ khác; việc người lập đã
    tự dời thì để yên. Hạn đi theo buổi mới, như lúc sinh việc.
  */
  const buoiSau = await buoiTheoBang(dichVuId);
  const doiBuoi = [...buoiSau].filter(([id, s]) => {
    const t = buoiTruoc.get(id);
    return t && s.hienTai === t.lichChupId && s.lichChupId !== t.lichChupId;
  });
  if (doiBuoi.length) {
    await prisma.$transaction(
      doiBuoi.map(([id, s]) =>
        prisma.congViec.update({
          where: { id },
          data: { lichChupId: s.lichChupId, ...(s.thoiHan ? { thoiHan: s.thoiHan } : {}) },
        }),
      ),
    );
  }

  await ghiNhatKy({
    nguoi,
    hanhDong: "sua-dich-vu",
    doiTuong: "DichVu",
    doiTuongId: dichVuId,
    chiTiet: {
      ten: `${dv.maDV} — ${dv.ten}`,
      doi: {
        bangGia: {
          truoc: `${cu.length} hạng mục`,
          sau: `${sach.length} hạng mục`,
        },
        ...(soViecDoiTen
          ? { dauViecDoiTen: { truoc: "", sau: `${soViecDoiTen} việc chưa làm xong` } }
          : {}),
        ...(doiBuoi.length
          ? { dauViecDoiBuoi: { truoc: "", sau: `${doiBuoi.length} việc chưa làm xong` } }
          : {}),
      },
    },
  });
  revalidatePath(`/quan-ly/dich-vu/${dichVuId}`);
  revalidatePath("/quan-ly/hop-dong/moi");
  if (doiBuoi.length) {
    revalidatePath("/quan-ly/lich");
    revalidatePath("/quan-ly/hop-dong");
  }
  return {
    ok: true,
    doiTenViec: soViecDoiTen,
    doiBuoiViec: doiBuoi.length,
    lechGia: await viecLechGia(dichVuId),
  };
}

/**
 * Áp giá bảng mới cho những việc chưa làm anh đã tích — anh chốt 01/01/2027
 * ("hỏi mỗi lần sửa"). Chỉ quản trị, như chính bảng giá. Giá lấy từ bảng lúc
 * bấm; client chỉ gửi id — xem `giaViec.ts`.
 */
export async function apGiaMoiAction(
  dichVuId: string,
  ids: string[],
): Promise<{ loi?: string; ok?: true; soViec?: number }> {
  const nguoi = await nguoiDangDung();
  if (!nguoi) return { loi: "Phiên đăng nhập đã hết, anh chị đăng nhập lại giúp em." };
  if (nguoi.vaiTro !== "quan-tri") return { loi: "Chỉ quản lý sửa được tiền công." };
  if (!Array.isArray(ids) || ids.length === 0) return { loi: "Chưa tích việc nào." };
  if (ids.length > 500) return { loi: "Nhiều việc quá, tối đa 500 một lần." };

  const prisma = getPrisma();
  const dv = await prisma.dichVu.findUnique({ where: { id: dichVuId }, select: { maDV: true, ten: true } });
  if (!dv) return { loi: "Mục này không còn." };

  const doi = await apGiaMoi(dichVuId, ids);
  if (doi.length === 0) {
    return { loi: "Không còn việc nào để đổi — có thể việc vừa được tích “Đã làm” hoặc bảng giá vừa đổi. Tải lại trang giúp em." };
  }

  await ghiNhatKy({
    nguoi,
    hanhDong: "sua-dich-vu",
    doiTuong: "DichVu",
    doiTuongId: dichVuId,
    chiTiet: {
      ten: `${dv.maDV} — ${dv.ten}`,
      ghiChu: `Áp giá mới cho ${doi.length} đầu việc chưa làm`,
      viec: doi.map((v) => ({
        id: v.id,
        khach: v.tenKhach,
        viec: v.loai,
        truoc: v.giaCu,
        sau: v.giaMoi,
      })),
    },
  });

  for (const hd of new Set(doi.map((v) => v.hopDongId).filter((x): x is string => !!x))) {
    revalidatePath(`/quan-ly/hop-dong/${hd}`);
  }
  revalidatePath(`/quan-ly/dich-vu/${dichVuId}`);
  revalidatePath("/quan-ly/lich");
  revalidatePath("/quan-ly/cong-viec");
  return { ok: true, soViec: doi.length };
}
