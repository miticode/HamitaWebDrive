import { getPrisma } from "@/lib/db";
import { locClip } from "@/lib/nhomViec";

/*
  CLIP CHỜ DỰNG — anh báo 02/01/2027: hợp đồng Tấn Phát & Hồng Huyền đứng ở
  bước 13 (chờ khách chọn ảnh gốc), Lê Quốc Khánh đã dựng xong clip mà không
  chỗ nào hiện việc "edit" để tick. Hàng chờ hậu kỳ chỉ mở hai bước 5 và 14 —
  đúng cho Photoshop (phải chờ khách chọn), sai cho clip: clip dựng được ngay
  khi quay xong, không chờ ai chọn gì.

  Nên clip có lối riêng trên hàng chờ (`?buoc=clip`) và thẻ riêng ở màn Đầu
  việc, lọc theo NGÀY QUAY của từng việc chứ không theo bước hợp đồng.
  Đo 02/01/2027: 32 việc clip chưa xong, 18 việc có buổi đã qua mà chỉ 1 việc
  hiện cho Media (nhà đang ở bước 5).
*/

/** Giá trị `?buoc=` của lối clip trên trang hàng chờ hậu kỳ. */
export const LOI_CLIP = "clip";

/** Điều kiện Prisma: việc clip CHƯA XONG (kể cả trạng thái trống). */
export function whereClipChuaXong() {
  return {
    matBenAppSheet: null,
    AND: [locClip(), { OR: [{ trangThai: null }, { trangThai: { not: "Đã làm" } }] }],
  };
}

/**
 * Việc clip ĐÃ TỚI LƯỢT DỰNG — ngày quay của CHÍNH VIỆC ĐÓ đã qua (giờ studio,
 * nguyên tắc 35; `nay` là "YYYY-MM-DD" theo giờ studio).
 *
 * Ngày quay lấy từ dòng dịch vụ sinh ra việc (`ChiTietHopDong.ngayChup`),
 * không có thì hạn của việc (web đặt hạn = ngày quay lúc sinh việc).
 *
 * Vì sao không xét lịch của cả hợp đồng: đo 02/01/2027, ba nhà (Trúc Hà,
 * Khánh Huy, Yến Nhi) tiệc tháng 1/2027 mà lịch mới có buổi chụp ngoại cảnh
 * tháng 11–12 — "mọi buổi đã qua" thì ba nhà ấy lọt vào như đã quay xong,
 * trong khi dòng "Quay truyền thống" của họ ghi rõ ngày 23–26/01/2027.
 *
 * Việc không có ngày nào (hiếm) thì mới lùi về lịch: mọi buổi đều đã qua.
 */
export function clipDenLuot(
  v: { thoiHan: string | null; chiTiet: { ngayChup: string | null } | null },
  ngayBuoi: readonly (string | null)[],
  nay: string,
): boolean {
  const ngay = v.chiTiet?.ngayChup?.trim() || v.thoiHan?.trim() || null;
  if (ngay) return ngay <= nay;
  const co = ngayBuoi.filter((n): n is string => !!n);
  return co.length > 0 && co.every((n) => n <= nay);
}

/** Số hợp đồng có ít nhất một việc clip chưa xong đã tới lượt dựng — cho chip và thẻ. */
export async function demClipChoDung(nay: string): Promise<number> {
  const ds = await getPrisma().hopDong.findMany({
    where: { matBenAppSheet: null, congViec: { some: whereClipChuaXong() } },
    select: {
      lich: { select: { ngay: true } },
      congViec: {
        where: whereClipChuaXong(),
        select: { thoiHan: true, chiTiet: { select: { ngayChup: true } } },
      },
    },
  });
  return ds.filter((h) => {
    const ngayBuoi = h.lich.map((l) => l.ngay);
    return h.congViec.some((v) => clipDenLuot(v, ngayBuoi, nay));
  }).length;
}
