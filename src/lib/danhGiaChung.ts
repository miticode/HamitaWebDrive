import { laNgayThat } from "@/lib/hopDongChung";

/**
 * THƯỞNG / PHẠT VÀ LƯƠNG CỨNG — phần kiểm dùng chung cho form và server action.
 * Thêm 21/12/2026 (anh: "làm phần ghi thưởng phạt và sửa lương cứng đi em").
 *
 * Trước đó web chỉ ĐỌC hai thứ này: thưởng/phạt chép từ AppSheet (458 khoản),
 * lương cứng mượn từ lịch sử lương AppSheet (27 người chưa khai). Tắt AppSheet
 * là bảng lương mất hẳn thưởng/phạt, còn người mới vào làm thì lương tháng ra 0.
 */

export const LOAI_DANH_GIA = ["Thưởng", "Phạt"] as const;
export type LoaiDanhGia = (typeof LOAI_DANH_GIA)[number];

/** Trần một khoản tiền — cùng trần với phiếu thu, khoản chi. */
const TRAN_TIEN = 999_999_999;

export type DuLieuDanhGia = {
  maNV: string;
  loai: string;
  ngay: string;
  dienGiai: string;
  mucTien: number;
  soLan: number;
  ghiChu: string;
};

export type DanhGiaSach = {
  maNV: string;
  loai: LoaiDanhGia;
  ngay: string;
  dienGiai: string;
  mucTien: number;
  soLan: number;
  /** = mức tiền × số lần, làm tròn về đồng — đúng cách bên AppSheet tính. */
  soTien: number;
  ghiChu: string;
};

export function kiemDanhGia(du: DuLieuDanhGia): { loi: string } | DanhGiaSach {
  const maNV = String(du.maNV ?? "").trim();
  if (!maNV) return { loi: "Chưa chọn nhân viên." };

  const loai = String(du.loai ?? "").trim();
  if (!(LOAI_DANH_GIA as readonly string[]).includes(loai)) return { loi: "Chọn thưởng hay phạt." };

  const ngay = String(du.ngay ?? "").trim();
  if (!laNgayThat(ngay)) return { loi: "Ngày chưa đúng." };

  const dienGiai = String(du.dienGiai ?? "").trim().replace(/\s+/g, " ");
  if (!dienGiai) return { loi: "Ghi lý do thưởng/phạt — sau này nhân viên hỏi còn có cái mà trả lời." };
  if (dienGiai.length > 200) return { loi: "Lý do dài quá, tối đa 200 ký tự." };

  const mucTien = Math.round(Number(du.mucTien));
  if (!Number.isFinite(mucTien) || mucTien <= 0 || mucTien > TRAN_TIEN) return { loi: "Mức tiền chưa đúng." };

  /* Số lần được lẻ (nửa lần) như bên AppSheet, nhưng phải dương. */
  const soLan = Number(du.soLan);
  if (!Number.isFinite(soLan) || soLan <= 0 || soLan > 100) return { loi: "Số lần chưa đúng." };

  const soTien = Math.round(mucTien * soLan);
  if (soTien > TRAN_TIEN) return { loi: "Tổng tiền lớn quá." };

  const ghiChu = String(du.ghiChu ?? "").trim();
  if (ghiChu.length > 300) return { loi: "Ghi chú dài quá." };

  return { maNV, loai: loai as LoaiDanhGia, ngay, dienGiai, mucTien, soLan, soTien, ghiChu };
}

/**
 * Lương cứng gõ vào: rỗng = xoá số đã khai (máy quay về lấy lương cứng kỳ gần
 * nhất trong lịch sử lương), còn lại phải là số nguyên 0…999.999.999.
 */
export function kiemLuongCung(v: number | null): { loi: string } | { luongCung: number | null } {
  if (v === null) return { luongCung: null };
  const so = Math.round(Number(v));
  if (!Number.isFinite(so) || so < 0 || so > TRAN_TIEN) return { loi: "Lương cứng chưa đúng." };
  return { luongCung: so };
}
