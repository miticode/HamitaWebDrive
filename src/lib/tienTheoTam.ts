import { tien } from "@/lib/constants";
import { laViecHauKy } from "@/lib/viecLich";

/*
  VIỆC HẬU KỲ TÍNH THEO TẤM — anh chốt 25/12/2026.

  Bảng đầu việc của gói ghi Photoshop theo hai kiểu:
    · THEO TẤM — 1.500 / 2.000 / 3.000đ một tấm (29 gói: GAC, Hamita, NBTC…)
    · TRỌN BỘ — 100.000 / 150.000đ cho cả bộ.

  AppSheet có cột "Số lượng" để ghi số tấm khi xong, thành tiền = số tấm ×
  đơn giá (812/879 việc theo tấm bên đó có số tấm thật). Web không có ô ấy
  nên việc web sinh ra mang số lượng 1 — tick "Đã làm" là thợ nhận 3.000đ.

  Anh chốt:
    · Số tấm = số ảnh KHÁCH THẢ TIM trong album của hợp đồng, kể cả ảnh chọn
      thêm vượt gói — đó là số tấm thợ phải chỉnh thật.
    · Có album thì điền sẵn, người làm sửa được; chưa nối album thì phải gõ.
    · Việc trọn bộ GIỮ TỔNG, chỉ hiện thêm số ảnh của gói để đối chiếu.

  NHẬN RA "THEO TẤM" BẰNG ĐƠN GIÁ: đo 25/12 mọi đơn giá theo tấm nằm trong
  1.000–3.000đ, việc trọn bộ thấp nhất 100.000đ — mốc 10.000đ cách xa cả hai.
  Không thêm cột cờ vào bảng đầu việc: 29 gói đang đúng sẵn theo đơn giá, thêm
  cờ là thêm một chỗ phải nhớ tick mà quên thì lại ra 3.000đ.
*/
export const DON_GIA_THEO_TAM_TOI_DA = 10_000;

export function laViecTheoTam(v: { loai: string | null; donGia: number }): boolean {
  return laViecHauKy(v.loai) && v.donGia > 0 && v.donGia <= DON_GIA_THEO_TAM_TOI_DA;
}

/**
 * Chữ tiền công của MỘT việc cho quản lý — thay cho con số trần.
 *
 *   · Theo tấm, chưa có số tấm → "3.000đ/tấm" (con số trần 3.000đ trông như
 *     cả việc chỉ đáng 3.000đ).
 *   · Theo tấm, đã có số tấm → "12 tấm × 2.000đ = 24.000đ".
 *   · Hậu kỳ trọn bộ, album có gói → "150.000đ · gói 30 ảnh ≈ 5.000đ/tấm"
 *     (anh chốt giữ tổng, chỉ hiện thêm để đối chiếu).
 *   · Còn lại → "150.000đ".
 */
export function chuTienCong(
  v: { loai: string | null; donGia: number; soLuong: number; trangThai: string | null },
  soAnhGoi: number | null | undefined,
): string {
  const tong = Math.round(v.donGia * v.soLuong);
  if (laViecTheoTam(v)) {
    if (v.trangThai === "Đã làm" || v.soLuong > 1) return `${v.soLuong} tấm × ${tien(v.donGia)}đ = ${tien(tong)}đ`;
    return `${tien(v.donGia)}đ/tấm`;
  }
  if (laViecHauKy(v.loai) && soAnhGoi && soAnhGoi > 0 && tong > 0) {
    return `${tien(tong)}đ · gói ${soAnhGoi} ảnh ≈ ${tien(Math.round(tong / soAnhGoi))}đ/tấm`;
  }
  return `${tien(tong)}đ`;
}
