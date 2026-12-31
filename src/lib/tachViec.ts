import { getPrisma } from "@/lib/db";
import { laViecTheoTam } from "@/lib/tienTheoTam";

/**
 * Phần GHI của nút Tách — tách khỏi `tachViecAction` để thử được mà không cần
 * phiên đăng nhập. Quyền (chỉ quản lý) kiểm ở action, không ở đây.
 *
 * Việc gốc còn (số lượng − 1), việc mới số lượng 1: cùng tên, đơn giá, buổi,
 * hạn, dòng dịch vụ; chưa giao ai. Tổng tiền không đổi. Lý do và các phép
 * chặn: xem `tachViecAction` trong `actionsViec.ts`.
 */
export async function tachViec(id: string): Promise<
  | { loi: string }
  | { ok: true; moiId: string; viec: { hopDongId: string | null; loai: string | null; soLuong: number; donGia: number; tenKhach: string | null } }
> {
  const prisma = getPrisma();
  const v = await prisma.congViec.findUnique({
    where: { id },
    select: {
      hopDongId: true,
      chiTietId: true,
      lichChupId: true,
      loai: true,
      soLuong: true,
      donGia: true,
      thoiHan: true,
      trangThai: true,
      laPhatSinh: true,
      hopDong: { select: { tenKhach: true } },
    },
  });
  if (!v) return { loi: "Đầu việc này không còn." };
  if (v.laPhatSinh) return { loi: "Việc phát sinh không tách được." };
  if (v.trangThai === "Đã làm") return { loi: "Việc đã xong thì không tách — mở lại việc trước." };
  if (laViecTheoTam(v)) return { loi: "Việc tính theo tấm không tách được." };
  if (!Number.isInteger(v.soLuong) || v.soLuong < 2) return { loi: "Việc này chỉ có 1 phần, không còn gì để tách." };

  const moiId = await prisma.$transaction(async (tx) => {
    /* Có điều kiện: hai người cùng bấm Tách một lúc thì chỉ một lượt ăn. */
    const ghi = await tx.congViec.updateMany({
      where: { id, soLuong: v.soLuong, laPhatSinh: false, OR: [{ trangThai: null }, { trangThai: { not: "Đã làm" } }] },
      data: { soLuong: v.soLuong - 1, thanhTien: Math.round((v.soLuong - 1) * v.donGia) },
    });
    if (ghi.count === 0) return null;
    const moi = await tx.congViec.create({
      data: {
        hopDongId: v.hopDongId,
        chiTietId: v.chiTietId,
        lichChupId: v.lichChupId,
        loai: v.loai,
        soLuong: 1,
        donGia: v.donGia,
        thanhTien: v.donGia,
        thoiHan: v.thoiHan,
        trangThai: "Chưa giao việc",
        laPhatSinh: false,
      },
      select: { id: true },
    });
    return moi.id;
  });
  if (!moiId) return { loi: "Việc vừa được đổi ở máy khác — tải lại trang để xem." };
  return {
    ok: true,
    moiId,
    viec: { hopDongId: v.hopDongId, loai: v.loai, soLuong: v.soLuong, donGia: v.donGia, tenKhach: v.hopDong?.tenKhach ?? null },
  };
}
