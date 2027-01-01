import { TEN_VIEC_VUOT_GOI } from "@/lib/tienTheoTam";
/*
  CÁCH TÍNH CỦA MỘT LOẠI VIỆC PHÁT SINH — anh yêu cầu 01/01/2027.

  Trước đây mọi loại đều "giá × số lượng", người bấm tự nhẩm số lượng. Hai
  loại anh muốn thêm có NGƯỠNG MIỄN, nhẩm tay là chỗ dễ sai:

    · ĐI SỚM — có mặt trước 6h30 thì 30.000đ/giờ. 5h30 → 1 giờ, 4h30 → 2 giờ.
      Giờ lẻ tính lẻ theo phút (anh chọn 01/01/2027): 6h00 → 15.000đ,
      5h10 → 40.000đ.
    · ĐI XA — 10 km đầu không tính, từ km thứ 11 là 2.000đ/km.
      22 km → (22 − 10) × 2.000 = 24.000đ.

  Nên thợ gõ THỨ HỌ BIẾT (giờ có mặt, số km cả quãng), web tự quy ra số lượng.
  Mốc (6h30, 10 km) và đơn giá nằm ở danh mục để quản lý sửa được, không
  chôn trong mã.

  Tệp này KHÔNG đụng database: ô nhập trên trình duyệt dùng nó để hiện trước
  số tiền, và máy chủ dùng lại ĐÚNG hàm này để tính thật — không tin con số
  trình duyệt gửi lên (nguyên tắc 3).
*/

export type CachTinh = "so-luong" | "gio-som" | "km";

export const CACH_TINH: { ma: CachTinh; ten: string; donVi: string | null }[] = [
  { ma: "so-luong", ten: "Giá × số lượng", donVi: null },
  { ma: "gio-som", ten: "Đi sớm trước giờ mốc", donVi: "giờ" },
  { ma: "km", ten: "Đi xa quá số km miễn", donVi: "km" },
];

export function laCachTinh(x: unknown): x is CachTinh {
  return x === "so-luong" || x === "gio-som" || x === "km";
}

/** Mốc mặc định khi quản lý vừa chọn cách tính: 6h30 = 390 phút, 10 km. */
export function mocMacDinh(c: CachTinh): number | null {
  return c === "gio-som" ? 390 : c === "km" ? 10 : null;
}

/** 390 → "6:30". */
export function gioTuPhut(p: number): string {
  return `${Math.floor(p / 60)}:${String(p % 60).padStart(2, "0")}`;
}

/** "6:30", "06:30", "6h30", "6.30", "6,30", "6h" → 390. Sai dạng → null. */
export function phutTuGio(s: string): number | null {
  const m = s.trim().toLowerCase().match(/^(\d{1,2})\s*[:h.,]\s*(\d{0,2})$|^(\d{1,2})$/);
  if (!m) return null;
  const gio = Number(m[1] ?? m[3]);
  const phut = m[2] ? Number(m[2]) : 0;
  if (gio > 23 || phut > 59) return null;
  return gio * 60 + phut;
}

/** 80 → "1 giờ 20 phút", 60 → "1 giờ", 30 → "30 phút". */
function khoangPhut(p: number): string {
  const g = Math.floor(p / 60);
  const ph = p % 60;
  return [g ? `${g} giờ` : "", ph ? `${ph} phút` : ""].filter(Boolean).join(" ");
}

const soVN = (n: number) => n.toLocaleString("vi-VN", { maximumFractionDigits: 2 });

/**
 * Thứ người bấm gõ → số lượng tính tiền, kèm một câu giải thích để chép vào
 * ghi chú (đối chiếu sau này cần "có mặt 5:10", không phải "1,33 giờ").
 *
 * `nhap`: số lượng (so-luong) · phút trong ngày lúc có mặt (gio-som) · tổng
 * số km cả quãng (km).
 */
export function quySoLuong(
  loai: { cachTinh: string; moc: number | null },
  nhap: number,
): { loi: string } | { soLuong: number; moTa: string | null } {
  if (!Number.isFinite(nhap) || nhap < 0) return { loi: "Số nhập vào không hợp lệ." };

  if (loai.cachTinh === "gio-som") {
    const moc = loai.moc ?? 390;
    const coMat = Math.round(nhap);
    if (coMat >= 24 * 60) return { loi: "Giờ có mặt không hợp lệ." };
    const som = moc - coMat;
    if (som <= 0) {
      return { loi: `Có mặt từ ${gioTuPhut(moc)} trở đi thì không tính đi sớm.` };
    }
    return {
      /* Để nguyên phân số, KHÔNG làm tròn: 80/60 làm tròn còn 1,33 thì
         1,33 × 30.000 = 39.900đ, lệch 100đ so với đúng 40.000đ. */
      soLuong: som / 60,
      moTa: `Có mặt ${gioTuPhut(coMat)}, sớm ${khoangPhut(som)} so với ${gioTuPhut(moc)}`,
    };
  }

  if (loai.cachTinh === "km") {
    const mien = loai.moc ?? 10;
    if (nhap > 5000) return { loi: "Số km lớn bất thường, xem lại giúp em." };
    const tinh = Math.round((nhap - mien) * 100) / 100;
    if (tinh <= 0) return { loi: `Trong ${soVN(mien)} km đầu không tính tiền đi xa.` };
    return {
      soLuong: tinh,
      moTa: `Đi ${soVN(nhap)} km, trừ ${soVN(mien)} km đầu → tính ${soVN(tinh)} km`,
    };
  }

  if (nhap <= 0) return { loi: "Số lượng phải lớn hơn 0." };
  return { soLuong: nhap, moTa: null };
}

/**
 * Dòng này có phải phát sinh CẦN QUẢN LÝ DUYỆT không — anh chốt 02/01/2027:
 * "cần quản lý duyệt thì mới tính lương".
 *
 * Phát sinh do người ghi tay (đi sớm, đi xa, kéo dài giờ…) là tiền người làm
 * tự khai, nên phải có người khác xác nhận. Trạng thái "Đã làm" của nó nghĩa
 * là ĐÃ DUYỆT; chỉ quản lý đổi được (`duyetPhatSinhAction`).
 *
 * Trừ dòng "tấm vượt gói": web tự sinh theo số ảnh khách chọn lúc việc album
 * xong, không ai khai tay, nên không cần duyệt.
 */
export function phatSinhCanDuyet(v: { laPhatSinh: boolean; loai: string | null }): boolean {
  return v.laPhatSinh && v.loai !== TEN_VIEC_VUOT_GOI;
}
