import { boDau, tien } from "@/lib/constants";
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
  /* Dòng tấm vượt gói đã mang sẵn số tấm lúc sinh ra — không hỏi lại lần nữa. */
  if (v.loai === TEN_VIEC_VUOT_GOI) return false;
  return laViecHauKy(v.loai) && v.donGia > 0 && v.donGia <= DON_GIA_THEO_TAM_TOI_DA;
}

/**
 * Chữ tiền công của MỘT việc cho quản lý — thay cho con số trần.
 *
 *   · Theo tấm, chưa có số tấm → "3.000đ/tấm" (con số trần 3.000đ trông như
 *     cả việc chỉ đáng 3.000đ).
 *   · Theo tấm, đã có số tấm → "12 tấm × 2.000đ = 24.000đ".
 *   · Photoshop trọn bộ (ngày cưới…), khách đã thả tim → "150.000đ · khách
 *     chọn 100 tấm ≈ 1.500đ/tấm" (anh chốt giữ tổng, chỉ hiện thêm để đối chiếu).
 *   · Còn lại → "150.000đ".
 *
 * Sửa 25/12/2026 sau khi xem trang thật: bản đầu chia tổng cho GÓI ẢNH của cả
 * hợp đồng, nên "Photoshop Tân Hôn" và cả "Xưởng in" đều chia cho gói 33 tấm
 * của ALBUM. Gói in không phải số ảnh ngày cưới phải chỉnh, còn xưởng in thì
 * không tính theo tấm chỉnh. Nay chỉ Photoshop, và chia cho ảnh khách thả tim
 * ở đúng phần của việc (thư mục ngày cưới), không cho gói.
 */
export function chuTienCong(
  v: { loai: string | null; donGia: number; soLuong: number; trangThai: string | null },
  soAnhGoi: number | null | undefined,
  /** Loại gói của dòng dịch vụ sinh ra việc — album thì nói rõ phần vượt gói. */
  kieu: KieuGoi | null = null,
  /** Ảnh khách thả tim ở phần của việc này — cho việc Photoshop trọn bộ. */
  anhChon: number | null = null,
): string {
  const tong = Math.round(v.donGia * v.soLuong);
  if (v.loai === TEN_VIEC_VUOT_GOI) return `${v.soLuong} tấm × ${tien(v.donGia)}đ = ${tien(tong)}đ`;
  if (laViecAlbumTronGoi(v, kieu)) {
    return `${tien(tong)}đ trọn gói${soAnhGoi ? ` ${soAnhGoi} tấm` : ""} · vượt gói +${tien(DON_GIA_TAM_VUOT_GOI_AB)}đ/tấm`;
  }
  if (laViecTheoTam(v)) {
    if (v.trangThai === "Đã làm" || v.soLuong > 1) return `${v.soLuong} tấm × ${tien(v.donGia)}đ = ${tien(tong)}đ`;
    return `${tien(v.donGia)}đ/tấm`;
  }
  if (laPhotoshop(v.loai) && anhChon && anhChon > 0 && tong > 0) {
    return `${tien(tong)}đ · khách chọn ${anhChon} tấm ≈ ${tien(Math.round(tong / anhChon))}đ/tấm`;
  }
  /*
    Số lượng ≥ 2 (dòng dịch vụ cho hai người…) thì nói rõ là mấy phần — anh
    chọn 01/01/2027 cho nút Tách: nhìn "200.000đ" trần không ai biết đó là
    hai phần, mỗi phần giao được một thợ.
  */
  if (Number.isInteger(v.soLuong) && v.soLuong > 1) return `${v.soLuong} × ${tien(v.donGia)}đ = ${tien(tong)}đ`;
  /*
    Phần CHIA (số lượng 1/2, 1/3…) — nút Chia, anh chọn 02/01/2027. Nói rõ là
    một phần của việc bao nhiêu tiền, để không ai tưởng gói này stylist 40.000đ.
  */
  if (v.soLuong > 0 && v.soLuong < 1) {
    return `${tien(tong)}đ · 1/${Math.round(1 / v.soLuong)} của ${tien(v.donGia)}đ`;
  }
  return `${tien(tong)}đ`;
}

/*
  PHOTOSHOP ALBUM (AB) TRỌN GÓI, TẤM VƯỢT GÓI TÍNH THÊM — anh chốt 25/12/2026:
  "các gói chụp ab thì tính theo giá 100.000 1 lần pts ab trừ khi nào phát
  sinh thêm số tấm có trong gói ab thì tính thêm tiền trên từng tấm phát sinh,
  còn các gói như hình cổng thì tính theo đơn giá tấm".

  ĐƠN GIÁ TẤM VƯỢT GÓI 3.000đ — đo trên lịch sử AppSheet chứ không đoán. Mọi
  việc Photoshop AB bên đó có ghi số file đều khớp "100.000đ + (số file − 33)
  × 3.000đ" (gói album cũ 33 tấm): 35 file → 106.000, 48 → 145.000, 55 →
  166.000. Cả những việc ghi kiểu "N tấm × 3.000đ" (83 → 249.000, 86 →
  258.000) cũng chỉ lệch 1.000đ với phép tính ấy, vì 33 × 3.000 = 99.000.

  Phần vượt gói là MỘT DÒNG VIỆC RIÊNG gắn vào việc Photoshop album (phát
  sinh của việc ấy), không nhồi vào đơn giá của việc gốc: cả web đang tính
  tiền công bằng số lượng × đơn giá ở nhiều chỗ, và việc gốc phải giữ nguyên
  100.000đ của bảng giá để mở lại rồi bấm xong lần nữa vẫn tính đúng.
*/
export const DON_GIA_TAM_VUOT_GOI_AB = 3_000;
export const TEN_VIEC_VUOT_GOI = "Photoshop tấm vượt gói";

/** Loại gói của dịch vụ — quyết định đếm ảnh ở thư mục nào. */
export type KieuGoi = "AB" | "HC";

/*
  Nhận ra gói album / hình cổng theo DỊCH VỤ của dòng hợp đồng. Đo 25/12: cột
  `maAlbum` của 96 dịch vụ chưa ai điền, nên đọc thêm mã và tên — ABHG,
  ABstudio, "AB VŨ GARDEN", "Gói abum phòng studio" (gõ thiếu chữ l); hình
  cổng là GAC…, GCHINA…, "Gói ảnh cổng và thuê đồ".
*/
export function kieuGoiDichVu(dv: { maDV: string; ten: string; maAlbum?: string | null } | null | undefined): KieuGoi | null {
  if (!dv) return null;
  if (dv.maAlbum === "AB" || dv.maAlbum === "HC") return dv.maAlbum;
  const ten = boDau(dv.ten);
  if (/^ab/i.test(dv.maDV) || /\ba(l)?bum\b/.test(ten)) return "AB";
  /* Không dùng chữ "cong" trơn: "cộng" bỏ dấu cũng ra "cong" ("Váy trắng cúp ngực cộng choàng tay"). */
  if (/^(gac|gchina)/i.test(dv.maDV) || /\b(anh|hinh|chup) cong\b/.test(ten)) return "HC";
  return null;
}

/*
  Thư mục ảnh thuộc phần nào — đọc theo TÊN THƯ MỤC CON như `laMucChupTruoc`
  (anh nói rõ 05/11: không theo tên album). Đo 25/12 trên các thư mục khách
  đã thả tim: "file gốc AB", "file gốc album", "file gốc HC", "file gốc hình
  cổng"… Thư mục ngày cưới (nhà trai, nhà gái, đính hôn…) là phần của việc
  Photoshop trọn bộ ngày cưới, không phải của album hay hình cổng.
*/
export type KieuMuc = KieuGoi | "NGAY";
export function kieuMucAnh(tenMuc: string): KieuMuc | null {
  const t = boDau(tenMuc);
  if (/\b(album|ab)\d*\b/.test(t)) return "AB";
  if (/(hinh cong|anh cong|\bcong\b|\bhc\d*\b)/.test(t)) return "HC";
  if (/(nha trai|nha gai|dinh hon|\bdh\b|tan hon|vu quy|le toi|dam ngo|\bhis\b|\bher\b)/.test(t)) return "NGAY";
  return null;
}

/** Việc Photoshop album trọn gói — bấm xong thì hỏi số tấm để tính phần vượt gói. */
export function laViecAlbumTronGoi(v: { loai: string | null; donGia: number }, kieu: KieuGoi | null): boolean {
  return kieu === "AB" && laViecHauKy(v.loai) && v.donGia > DON_GIA_THEO_TAM_TOI_DA && v.loai !== TEN_VIEC_VUOT_GOI;
}

/** Việc chỉnh ảnh — khác Xưởng in, Dựng phim: chỉ việc này mới nói được "bao nhiêu đồng một tấm". */
export function laPhotoshop(loai: string | null): boolean {
  return /photoshop|retouch/.test(boDau(loai ?? ""));
}
