"use server";

import { revalidatePath } from "next/cache";
import { Prisma } from "@/generated/prisma/client";
import { getPrisma } from "@/lib/db";
import { layNguoiDung, laQuanTri, xemHopDong } from "@/lib/phienNhanVien";
import { ghiNhatKy } from "@/lib/nhatKy";
import { tinhLaiTien } from "@/lib/suaHopDong";

/**
 * VIỆC PHÁT SINH — anh yêu cầu 01/12/2026.
 *
 * Một tiệc cưới chạy thật luôn đẻ thêm việc ngoài gói: kéo dài giờ chụp, quay
 * thêm, makeup cho khách của nhà, tiền đi phà. Trước đây không có chỗ nào ghi
 * — đo 01/12 trên 98 tên đầu việc đang có: 0 tên nào mang nghĩa phát sinh.
 *
 * HAI TẦNG, đừng lẫn:
 *
 *   · `ViecPhatSinh` — DANH MỤC, quản lý tự thêm bớt. Chỉ là gợi ý giá.
 *   · `CongViec` có `laPhatSinh = true` — DÒNG THẬT của một buổi cụ thể.
 *
 * Thêm phát sinh vào buổi là CHÉP tên và hai mức giá sang dòng thật, không
 * trỏ về danh mục. Một tiệc đã chạy xong thì con số của nó là lịch sử, không
 * được tự nhiên đổi vì hôm nay tiệm lên giá.
 *
 * HAI SỐ TIỀN, anh chốt 01/12 ("cả hai: thu khách và trả người làm"):
 *   `thanhTien` — tiền TIỆM TRẢ NGƯỜI LÀM, chảy vào lương sản phẩm
 *   `thuKhach`  — tiền KHÁCH TRẢ TIỆM, cộng vào hợp đồng, đổi số còn nợ
 * Để 0 thì không tính khoản đó. Tiền đi phà thường chỉ có phần trả.
 *
 * Quyền kiểm Ở ĐÂY mỗi lượt gọi, không tin việc trang đã giấu nút — server
 * action là một đường mạng công khai (nguyên tắc 3).
 */

async function quanLy() {
  const nguoi = await layNguoiDung();
  return nguoi && laQuanTri(nguoi) ? nguoi : null;
}

/** Ai được thêm phát sinh vào hợp đồng: cùng nhóm với người lập hợp đồng. */
async function nguoiSuaHopDong() {
  const nguoi = await layNguoiDung();
  if (!nguoi || nguoi.doiMatKhau) return null;
  return xemHopDong(nguoi) ? nguoi : null;
}

function kiemTen(ten: string): { loi: string } | { ten: string } {
  const sach = ten.trim().replace(/[ \t]+/g, " ");
  if (!sach) return { loi: "Thiếu tên việc phát sinh." };
  if (sach.length > 80) return { loi: "Tên dài quá, tối đa 80 ký tự." };
  return { ten: sach };
}

/** Tiền phải là số nguyên không âm. Để trống = 0 = không tính khoản đó. */
function kiemTien(x: unknown, nhan: string): { loi: string } | { so: number } {
  const n = Math.round(Number(x ?? 0));
  if (!Number.isFinite(n) || n < 0) return { loi: nhan + " phải là số không âm." };
  if (n > 2_000_000_000) return { loi: nhan + " lớn bất thường, xem lại giúp em." };
  return { so: n };
}

/* ────────────────────────────────────────────────────────────────────────
   TẦNG 1 — DANH MỤC
   ──────────────────────────────────────────────────────────────────────── */

export async function themLoaiPhatSinhAction(
  ten: string,
  giaThu: number,
  giaTra: number,
  donVi: string,
): Promise<{ loi?: string; ok?: true }> {
  const nguoi = await quanLy();
  if (!nguoi) return { loi: "Chỉ quản lý mới sửa được danh mục này." };

  const t = kiemTen(ten);
  if ("loi" in t) return t;
  const thu = kiemTien(giaThu, "Giá thu khách");
  if ("loi" in thu) return thu;
  const tra = kiemTien(giaTra, "Giá trả người làm");
  if ("loi" in tra) return tra;

  const prisma = getPrisma();
  /* Trùng tên khác hoa thường cũng chặn: "Thêm giờ" và "thêm giờ" nhìn là một. */
  const trung = await prisma.viecPhatSinh.findFirst({
    where: { ten: { equals: t.ten, mode: "insensitive" } },
    select: { ten: true },
  });
  if (trung) return { loi: "Đã có loại " + trung.ten + "." };

  try {
    const sau = await prisma.viecPhatSinh.aggregate({ _max: { thuTu: true } });
    const x = await prisma.viecPhatSinh.create({
      data: {
        ten: t.ten,
        giaThu: thu.so,
        giaTra: tra.so,
        donVi: donVi.trim() || null,
        thuTu: (sau._max.thuTu ?? 0) + 1,
      },
    });
    await ghiNhatKy({
      nguoi,
      hanhDong: "them-loai-phat-sinh",
      doiTuong: "ViecPhatSinh",
      doiTuongId: x.id,
      chiTiet: { ten: t.ten, so: { "giá thu": thu.so, "giá trả": tra.so } },
    });
  } catch (loi) {
    if (loi instanceof Prisma.PrismaClientKnownRequestError && loi.code === "P2002") {
      return { loi: "Loại " + t.ten + " vừa có người thêm." };
    }
    throw loi;
  }
  revalidatePath("/quan-ly/dich-vu");
  return { ok: true };
}

export async function suaLoaiPhatSinhAction(
  id: string,
  ten: string,
  giaThu: number,
  giaTra: number,
  donVi: string,
  dangDung: boolean,
): Promise<{ loi?: string; ok?: true }> {
  const nguoi = await quanLy();
  if (!nguoi) return { loi: "Chỉ quản lý mới sửa được danh mục này." };

  const t = kiemTen(ten);
  if ("loi" in t) return t;
  const thu = kiemTien(giaThu, "Giá thu khách");
  if ("loi" in thu) return thu;
  const tra = kiemTien(giaTra, "Giá trả người làm");
  if ("loi" in tra) return tra;

  const prisma = getPrisma();
  const cu = await prisma.viecPhatSinh.findUnique({ where: { id } });
  if (!cu) return { loi: "Loại này không còn." };

  const trung = await prisma.viecPhatSinh.findFirst({
    where: { ten: { equals: t.ten, mode: "insensitive" }, id: { not: id } },
    select: { ten: true },
  });
  if (trung) return { loi: "Đã có loại " + trung.ten + "." };

  await prisma.viecPhatSinh.update({
    where: { id },
    data: { ten: t.ten, giaThu: thu.so, giaTra: tra.so, donVi: donVi.trim() || null, dangDung },
  });
  await ghiNhatKy({
    nguoi,
    hanhDong: "sua-loai-phat-sinh",
    doiTuong: "ViecPhatSinh",
    doiTuongId: id,
    chiTiet: {
      doi: {
        ...(cu.ten !== t.ten ? { tên: { truoc: cu.ten, sau: t.ten } } : {}),
        ...(cu.giaThu !== thu.so ? { "giá thu": { truoc: cu.giaThu, sau: thu.so } } : {}),
        ...(cu.giaTra !== tra.so ? { "giá trả": { truoc: cu.giaTra, sau: tra.so } } : {}),
        ...(cu.dangDung !== dangDung ? { "đang dùng": { truoc: cu.dangDung, sau: dangDung } } : {}),
      },
    },
  });
  revalidatePath("/quan-ly/dich-vu");
  return { ok: true };
}

/**
 * Xoá một loại khỏi danh mục.
 *
 * KHÔNG đụng tới những dòng phát sinh đã ghi: chúng đã chép tên và giá sang
 * dòng riêng, nên xoá ở đây chỉ là bỏ khỏi ô chọn từ nay. Một tiệc tháng
 * trước không được mất khoản tiền của nó vì hôm nay tiệm dọn danh mục.
 */
export async function xoaLoaiPhatSinhAction(id: string): Promise<{ loi?: string; ok?: true }> {
  const nguoi = await quanLy();
  if (!nguoi) return { loi: "Chỉ quản lý mới sửa được danh mục này." };

  const prisma = getPrisma();
  const cu = await prisma.viecPhatSinh.findUnique({ where: { id }, select: { ten: true } });
  if (!cu) return { loi: "Loại này không còn." };

  await prisma.viecPhatSinh.delete({ where: { id } });
  await ghiNhatKy({
    nguoi,
    hanhDong: "xoa-loai-phat-sinh",
    doiTuong: "ViecPhatSinh",
    doiTuongId: id,
    chiTiet: { ten: cu.ten },
  });
  revalidatePath("/quan-ly/dich-vu");
  return { ok: true };
}

/* ────────────────────────────────────────────────────────────────────────
   TẦNG 2 — DÒNG PHÁT SINH THẬT CỦA MỘT BUỔI
   ──────────────────────────────────────────────────────────────────────── */

export async function themPhatSinhAction(
  hopDongId: string,
  lichChupId: string | null,
  loaiId: string,
  soLuong: number,
  /**
   * Đầu việc đã đẻ ra phát sinh này — anh yêu cầu 01/12/2026.
   *
   * Có thì phát sinh thuộc về đúng việc ấy, và LẤY LUÔN người đang làm nó:
   * thợ chụp kéo dài giờ thì chính thợ ấy nhận tiền, không ai phải chọn lại.
   * null = phát sinh của cả buổi (tiền phà, tiền xe), không của riêng ai.
   */
  viecGocId?: string | null,
): Promise<{ loi?: string; ok?: true }> {
  const nguoi = await nguoiSuaHopDong();
  if (!nguoi) return { loi: "Anh chị không có quyền thêm việc phát sinh." };

  const sl = Number(soLuong);
  if (!Number.isFinite(sl) || sl <= 0) return { loi: "Số lượng phải lớn hơn 0." };
  if (sl > 1000) return { loi: "Số lượng lớn bất thường, xem lại giúp em." };

  const prisma = getPrisma();
  const [hd, loai, buoi] = await Promise.all([
    prisma.hopDong.findUnique({ where: { id: hopDongId }, select: { id: true, tenKhach: true } }),
    prisma.viecPhatSinh.findUnique({ where: { id: loaiId } }),
    lichChupId
      ? prisma.lichChup.findUnique({
          where: { id: lichChupId },
          select: { id: true, hopDongId: true, ngay: true, loai: true },
        })
      : Promise.resolve(null),
  ]);

  /*
    Việc gốc phải thuộc ĐÚNG hợp đồng đang mở — cùng lẽ với phép kiểm buổi
    ngay dưới. Không kiểm thì gửi một id việc của nhà khác là tiền chạy nhầm
    sang hợp đồng ấy.
  */
  const viecGoc = viecGocId
    ? await prisma.congViec.findUnique({
        where: { id: viecGocId },
        select: { id: true, hopDongId: true, lichChupId: true, nguoiPhuTrachMaNV: true, laPhatSinh: true, loai: true },
      })
    : null;
  if (viecGocId && (!viecGoc || viecGoc.hopDongId !== hopDongId)) {
    return { loi: "Đầu việc này không thuộc hợp đồng đang mở." };
  }
  /* Không cho phát sinh đẻ ra phát sinh: một tầng là đủ để đọc, hai tầng thì
     không ai nhìn ra tiền của ai nữa. */
  if (viecGoc?.laPhatSinh) return { loi: "Không thêm phát sinh vào một việc phát sinh." };
  if (!hd) return { loi: "Hợp đồng này không còn." };
  if (!loai) return { loi: "Loại việc phát sinh này không còn." };
  /* Buổi phải thuộc ĐÚNG hợp đồng đang mở — không thì tiền rơi sang nhà khác. */
  if (lichChupId && (!buoi || buoi.hopDongId !== hopDongId)) {
    return { loi: "Buổi này không thuộc hợp đồng đang mở." };
  }

  const thanhTien = Math.round(loai.giaTra * sl);
  const thuKhach = Math.round(loai.giaThu * sl);

  await prisma.$transaction(async (tx) => {
    await tx.congViec.create({
      data: {
        hopDongId,
        /* Theo buổi của việc gốc nếu có — hai thứ không được nói khác nhau. */
        lichChupId: viecGoc?.lichChupId ?? lichChupId ?? null,
        viecGocId: viecGoc?.id ?? null,
        /* Người làm việc gốc nhận luôn phần phát sinh của nó. */
        nguoiPhuTrachMaNV: viecGoc?.nguoiPhuTrachMaNV ?? null,
        /* Không gắn dòng dịch vụ nào: phát sinh vốn là thứ ngoài gói. */
        chiTietId: null,
        laPhatSinh: true,
        loai: loai.ten,
        soLuong: sl,
        donGia: loai.giaTra,
        thanhTien,
        thuKhach,
        /* Hạn theo ngày của buổi — phát sinh của tiệc nào thì xong trong ngày ấy. */
        thoiHan: buoi?.ngay ?? null,
        trangThai: "Chưa làm",
      },
    });
    /* Có thu khách thì số còn nợ của hợp đồng phải đổi theo ngay. */
    if (thuKhach > 0) await tinhLaiTien(tx, hopDongId);
  });

  await ghiNhatKy({
    nguoi,
    hanhDong: "them-phat-sinh",
    doiTuong: "HopDong",
    doiTuongId: hopDongId,
    chiTiet: {
      ten: hd.tenKhach ?? "",
      viec: loai.ten,
      so: { "số lượng": sl, "trả người làm": thanhTien, "thu khách": thuKhach },
      ...(viecGoc?.loai ? { "của việc": viecGoc.loai } : {}),
      ...(buoi?.loai ? { thuMuc: buoi.loai } : {}),
    },
  });
  revalidatePath("/quan-ly/hop-dong/" + hopDongId);
  revalidatePath("/quan-ly/cong-viec");
  return { ok: true };
}

/** Sửa số lượng và hai mức tiền của một dòng phát sinh đã ghi. */
export async function suaPhatSinhAction(
  id: string,
  soLuong: number,
  donGia: number,
  thuKhach: number,
): Promise<{ loi?: string; ok?: true }> {
  const nguoi = await nguoiSuaHopDong();
  if (!nguoi) return { loi: "Anh chị không có quyền sửa việc phát sinh." };

  const sl = Number(soLuong);
  if (!Number.isFinite(sl) || sl <= 0) return { loi: "Số lượng phải lớn hơn 0." };
  const dg = kiemTien(donGia, "Đơn giá trả người làm");
  if ("loi" in dg) return dg;
  const tk = kiemTien(thuKhach, "Tiền thu khách");
  if ("loi" in tk) return tk;

  const prisma = getPrisma();
  const cu = await prisma.congViec.findUnique({
    where: { id },
    select: {
      id: true,
      hopDongId: true,
      laPhatSinh: true,
      loai: true,
      soLuong: true,
      donGia: true,
      thuKhach: true,
    },
  });
  if (!cu) return { loi: "Dòng này không còn." };
  /* Chỉ sửa dòng phát sinh: việc sinh từ gói thuộc bảng giá, không sửa ở đây. */
  if (!cu.laPhatSinh) return { loi: "Dòng này không phải việc phát sinh." };

  const thanhTien = Math.round(dg.so * sl);
  await prisma.$transaction(async (tx) => {
    await tx.congViec.update({
      where: { id },
      data: { soLuong: sl, donGia: dg.so, thanhTien, thuKhach: tk.so },
    });
    if (cu.hopDongId) await tinhLaiTien(tx, cu.hopDongId);
  });

  await ghiNhatKy({
    nguoi,
    hanhDong: "sua-phat-sinh",
    doiTuong: "HopDong",
    doiTuongId: cu.hopDongId ?? undefined,
    chiTiet: {
      viec: cu.loai ?? "",
      doi: {
        ...(cu.soLuong !== sl ? { "số lượng": { truoc: cu.soLuong, sau: sl } } : {}),
        ...(cu.donGia !== dg.so ? { "đơn giá": { truoc: cu.donGia, sau: dg.so } } : {}),
        ...(cu.thuKhach !== tk.so ? { "thu khách": { truoc: cu.thuKhach, sau: tk.so } } : {}),
      },
    },
  });
  if (cu.hopDongId) revalidatePath("/quan-ly/hop-dong/" + cu.hopDongId);
  return { ok: true };
}

export async function xoaPhatSinhAction(id: string): Promise<{ loi?: string; ok?: true }> {
  const nguoi = await nguoiSuaHopDong();
  if (!nguoi) return { loi: "Anh chị không có quyền xoá việc phát sinh." };

  const prisma = getPrisma();
  const cu = await prisma.congViec.findUnique({
    where: { id },
    select: { id: true, hopDongId: true, laPhatSinh: true, loai: true, thanhTien: true, thuKhach: true },
  });
  if (!cu) return { loi: "Dòng này không còn." };
  if (!cu.laPhatSinh) return { loi: "Dòng này không phải việc phát sinh." };

  await prisma.$transaction(async (tx) => {
    await tx.congViec.delete({ where: { id } });
    if (cu.hopDongId) await tinhLaiTien(tx, cu.hopDongId);
  });

  await ghiNhatKy({
    nguoi,
    hanhDong: "xoa-phat-sinh",
    doiTuong: "HopDong",
    doiTuongId: cu.hopDongId ?? undefined,
    chiTiet: { viec: cu.loai ?? "", so: { "trả người làm": cu.thanhTien, "thu khách": cu.thuKhach } },
  });
  if (cu.hopDongId) revalidatePath("/quan-ly/hop-dong/" + cu.hopDongId);
  revalidatePath("/quan-ly/cong-viec");
  return { ok: true };
}
