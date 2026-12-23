import { boDau } from "@/lib/constants";

/*
  VIỆC NÀO HIỆN LÊN LỊCH CHỤP — anh chốt 19/11/2026.

  Anh nói rõ: "chỉ hiện những việc hôm đó làm, còn hậu kì thì không hiện".
  Quản lý mở một ngày trên lịch là để chia người cho buổi chụp hôm đó —
  Photoshop với Dựng phim làm sau cả tuần, hiện ra chỉ làm rối.

  LIỆT KÊ PHÍA HẬU KỲ, không liệt kê phía hiện trường. Hai lý do:

    - Bảng giá hạng mục chỉ có 20 tên, trong đó hậu kỳ vỏn vẹn 5 (đo
      19/11/2026). Liệt kê 5 cái thì đủ được; liệt kê phía kia là 15 cái và
      còn đẻ thêm mỗi khi studio thêm hạng mục mới.
    - Sót một tên thì hậu quả hai bên khác hẳn nhau. Sót phía hậu kỳ: một
      dòng thừa trên lịch, liếc qua là bỏ. Sót phía hiện trường: một người
      KHÔNG ĐƯỢC CHIA VIỆC cho buổi chụp, tới hôm đó mới phát hiện thiếu
      người. Nên chọn cách thà hiện thừa.

  Đo 19/11 trên dữ liệu thật — 20 hạng mục trong bảng giá và 78 tên loại việc
  cũ chép từ AppSheet:

    HẬU KỲ   Photoshop 54 · photoshop 1 (5) · Xưởng in 20 · Dựng phim TT 12
             · Dựng phim PS 4 · EDIT CLIP 41 · edit 25 · Edit 4

    HIỆN TRƯỜNG   PHOTO 56 · stylist 31 · Hair 28 · Makeup 28 · Photo 1 (14)
                  · Photo 2 (11) · Camera 9 · makeup 1/2 · Camera 1/2
                  · hoa cầm tay 1/2 · Mâm Quả · và mọi tên bắt đầu bằng
                  "chụp"/"quay" của dữ liệu cũ
*/

/**
 * Dấu hiệu việc LÀM SAU ngày chụp.
 *
 * `\b` quanh "edit" là có ý: thiếu nó thì một tên như "credit" cũng khớp.
 * "photoshop", "dựng phim", "xưởng in" thì không cần, vì không cụm nào khác
 * chứa chúng mà mang nghĩa khác.
 */
const DAU_HIEU_HAU_KY = /(photoshop|dung phim|xuong in|\bedit\b|retouch|in anh|in album)/;

/**
 * Việc này làm SAU ngày chụp phải không? — true thì không hiện lên lịch.
 *
 * Nhận cả tên viết hoa, viết thường và có dấu: `boDau` hạ hết về một dạng.
 * Tên rỗng coi như việc hiện trường, vì không có căn cứ nào để loại nó đi.
 */
export function laViecHauKy(ten: string | null | undefined): boolean {
  const s = boDau(ten ?? "");
  return s !== "" && DAU_HIEU_HAU_KY.test(s);
}

/** Ngược lại — việc cần có mặt hôm chụp, tức việc hiện trên lịch. */
export function laViecTaiBuoi(ten: string | null | undefined): boolean {
  return !laViecHauKy(ten);
}

/** Tên loại buổi để so: bỏ hoa thường, khoảng trắng thừa, dạng dựng sẵn của dấu. */
export function chuanTenBuoi(s: string | null | undefined): string {
  return (s ?? "").normalize("NFC").trim().replace(/\s+/g, " ").toLowerCase();
}

/**
 * VIỆC CHƯA GẮN BUỔI THUỘC BUỔI NÀO, THEO TÊN BUỔI GÓI ĐÃ KHAI — anh báo 23/12/2026.
 *
 * Việc chép từ AppSheet không có `lichChupId`. Nhưng gói của nó (dòng dịch vụ)
 * có thể đã khai buổi — gói ảnh cổng khai "Chụp hình cổng" — và hợp đồng có
 * dòng lịch cùng tên ấy. Tên buổi là căn cứ đứng TRƯỚC hạn của việc, vì
 * AppSheet đặt hạn theo ngày trên dòng dịch vụ chứ không theo ngày buổi.
 *
 * Trả về các dòng lịch cùng tên. Nhiều dòng (gói hai ngày) thì chỉ lấy dòng
 * trùng hạn nếu có; không dòng nào trùng thì trả cả mấy dòng, để nơi gọi tự
 * quyết: lịch hiện ở cả mấy buổi, trang hợp đồng chỉ nhận khi còn đúng một.
 *
 * Dùng chung cho Lịch chụp và trang chi tiết hợp đồng — hai nơi phải xếp việc
 * vào cùng một buổi, viết hai bản là sớm muộn lệch nhau.
 */
export function buoiCungTenGoi<L extends { id: string; ngay: string | null; loai: string | null }>(
  tenBuoiGoi: (string | null | undefined)[],
  thoiHan: string | null | undefined,
  lich: L[],
): L[] {
  const ten = new Set(tenBuoiGoi.map(chuanTenBuoi).filter(Boolean));
  if (ten.size === 0) return [];
  const cungTen = lich.filter((l) => ten.has(chuanTenBuoi(l.loai)));
  const trungHan = cungTen.filter((l) => l.ngay && l.ngay === thoiHan);
  return trungHan.length ? trungHan : cungTen;
}
