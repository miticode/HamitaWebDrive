import { databaseIsConfigured, getPrisma } from "@/lib/db";
import { ghiNhatKy } from "@/lib/nhatKy";

/**
 * KHÁCH ĐỔI LỰA CHỌN SAU KHI ĐÃ BÁO XONG — ghi lại, để khung Thông báo nói ra.
 *
 * Anh yêu cầu 25/12/2026: "check thật kĩ các hành động ở bên phía khách để
 * bắt đủ các thông báo… vì nó ảnh hưởng tới hợp đồng". Rà từng hành động thì
 * ba việc sau KHÔNG để lại dấu vết nào, nên studio không thể được báo:
 *
 *   - Bỏ tim: dòng Selection bị xoá hẳn.
 *   - Sửa lời dặn: ghi đè lên lời cũ, không có giờ sửa.
 *   - Bấm "chọn thêm" để mở lại thư mục: dòng MucXong bị xoá — thông báo
 *     "khách đã chọn xong" lặng lẽ biến mất, trong khi studio có thể đã làm
 *     đơn giao in, đã gửi Media chỉnh theo danh sách cũ.
 *
 * Ghi vào NHẬT KÝ (người làm "Khách") chứ không thêm bảng: nhật ký vốn là sổ
 * "ai làm gì lúc nào", và ba việc này hiếm — chỉ ghi khi thư mục ĐANG ở trạng
 * thái đã báo xong. Lúc khách còn đang chọn thì bấm qua bấm lại bao nhiêu
 * cũng không ghi gì.
 */

export const NGUOI_KHACH_DOI = { id: null, ten: "Khách" } as const;

export type HanhDongKhachDoi = "khach-mo-lai-muc" | "khach-bo-tim" | "khach-sua-dan";

/** Thư mục này đang ở trạng thái "đã báo xong" (không tính "cần chỉnh lại")? */
export async function mucDangXong(galleryId: string, tenMuc: string): Promise<boolean> {
  if (!databaseIsConfigured()) return false;
  const r = await getPrisma().mucXong.findFirst({
    where: { galleryId, tenMuc, loai: "xong" },
    select: { id: true },
  });
  return r !== null;
}

export async function ghiKhachDoi(
  galleryId: string,
  hanhDong: HanhDongKhachDoi,
  chiTiet: { thuMuc: string; tep?: string; truoc?: string | null; sau?: string | null },
): Promise<void> {
  await ghiNhatKy({ nguoi: NGUOI_KHACH_DOI, hanhDong, doiTuong: "album", doiTuongId: galleryId, chiTiet });
}

export type DongKhachDoi = {
  id: string;
  galleryId: string;
  hanhDong: HanhDongKhachDoi;
  luc: Date;
  thuMuc: string;
  tep: string | null;
};

/** Đọc các dòng trên từ `tu` trở đi — cho khung Thông báo. */
export async function docKhachDoi(tu: Date): Promise<DongKhachDoi[]> {
  const ds = await getPrisma().nhatKy.findMany({
    where: {
      hanhDong: { in: ["khach-mo-lai-muc", "khach-bo-tim", "khach-sua-dan"] },
      luc: { gte: tu },
      doiTuongId: { not: null },
    },
    select: { id: true, doiTuongId: true, hanhDong: true, luc: true, chiTiet: true },
  });
  return ds.map((d) => {
    const ct = (d.chiTiet ?? {}) as { thuMuc?: unknown; tep?: unknown };
    return {
      id: d.id,
      galleryId: d.doiTuongId!,
      hanhDong: d.hanhDong as HanhDongKhachDoi,
      luc: d.luc,
      thuMuc: typeof ct.thuMuc === "string" ? ct.thuMuc : "",
      tep: typeof ct.tep === "string" ? ct.tep : null,
    };
  });
}
