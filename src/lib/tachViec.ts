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

/** Chia được tối đa mấy phần — gói studio nhiều nhất 4 cảnh; hơn nữa là gõ nhầm. */
export const CHIA_TOI_DA = 4;

/**
 * Phần GHI của nút Chia — anh chọn 02/01/2027 ("chia đều theo số cảnh").
 *
 * Việc MỘT phần (stylist 80.000đ của cả gói 2 cảnh) mà hai người làm — Ngân
 * stylist cảnh 1, Mi tự stylist cảnh 2 — thì Tách không giúp được (chỉ có 1
 * phần). Chia thành `soPhan` phần bằng nhau: việc gốc giữ người làm và trạng
 * thái, còn 1/soPhan; các phần mới cùng tên, đơn giá, buổi, hạn, dòng dịch vụ,
 * CHƯA GIAO AI. Tổng tiền không đổi (lệch tối đa vài đồng khi đơn giá không
 * chia hết, do làm tròn từng phần).
 *
 * Lưu bằng SỐ LƯỢNG lẻ (0,5 · 0,333…), KHÔNG hạ đơn giá: đơn giá vẫn là giá
 * gói, nên "áp giá mới" của bảng dịch vụ (`apGiaMoi`) không coi hai nửa là lệch
 * giá mà kéo mỗi nửa về nguyên giá; đổi giá gói thì mỗi nửa tự ra nửa giá mới.
 *
 * Chặn giống Tách, thêm: số lượng phải ĐÚNG 1 (≥ 2 thì dùng Tách; phần đã chia
 * thì không chia tiếp — nhầm thì giao chung một người là ra tiền như cũ).
 */
export async function chiaViec(id: string, soPhan: number): Promise<
  | { loi: string }
  | { ok: true; viec: { hopDongId: string | null; loai: string | null; donGia: number; tenKhach: string | null } }
> {
  if (!Number.isInteger(soPhan) || soPhan < 2 || soPhan > CHIA_TOI_DA) {
    return { loi: `Chia từ 2 đến ${CHIA_TOI_DA} phần.` };
  }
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
  if (v.laPhatSinh) return { loi: "Việc phát sinh không chia được." };
  if (v.trangThai === "Đã làm") return { loi: "Việc đã xong thì không chia — mở lại việc trước." };
  if (laViecTheoTam(v)) return { loi: "Việc tính theo tấm không chia được." };
  if (v.soLuong !== 1) {
    return { loi: v.soLuong > 1 ? "Việc này nhiều phần — dùng nút Tách." : "Việc này đã là một phần chia rồi." };
  }

  const phan = 1 / soPhan;
  const tienPhan = Math.round(v.donGia * phan);
  const xong = await prisma.$transaction(async (tx) => {
    /* Có điều kiện: hai người cùng bấm một lúc thì chỉ một lượt ăn. */
    const ghi = await tx.congViec.updateMany({
      where: { id, soLuong: 1, laPhatSinh: false, OR: [{ trangThai: null }, { trangThai: { not: "Đã làm" } }] },
      data: { soLuong: phan, thanhTien: tienPhan },
    });
    if (ghi.count === 0) return false;
    await tx.congViec.createMany({
      data: Array.from({ length: soPhan - 1 }, () => ({
        hopDongId: v.hopDongId,
        chiTietId: v.chiTietId,
        lichChupId: v.lichChupId,
        loai: v.loai,
        soLuong: phan,
        donGia: v.donGia,
        thanhTien: tienPhan,
        thoiHan: v.thoiHan,
        trangThai: "Chưa giao việc",
        laPhatSinh: false,
      })),
    });
    return true;
  });
  if (!xong) return { loi: "Việc vừa được đổi ở máy khác — tải lại trang để xem." };
  return { ok: true, viec: { hopDongId: v.hopDongId, loai: v.loai, donGia: v.donGia, tenKhach: v.hopDong?.tenKhach ?? null } };
}
