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

/** Ô một đầu việc cần có để xếp nó vào buổi — xem `xepViecVaoBuoi`. */
export type ViecDeXep = {
  hopDongId: string | null;
  lichChupId: string | null;
  loai: string | null;
  thoiHan: string | null;
  maAppSheet: string | null;
  chiTiet: {
    dichVu: { _count: { buoi: number }; buoi: { loaiBuoi: { ten: string } }[] } | null;
  } | null;
};

/**
 * XẾP ĐẦU VIỆC VÀO BUỔI — tách khỏi trang Lịch ngày 24/12/2026.
 *
 * Trước đó luật này chỉ sống trong `lich/page.tsx`, còn phần tự nâng trạng
 * thái buổi (`trangThaiBuoi.ts`) chỉ đếm việc gắn thẳng `lichChupId`. Việc chép
 * từ AppSheet không có cột ấy, nên anh báo 24/12: buổi Hồng thơ - Đức thịnh,
 * cả bốn thợ đã bấm "Đã làm" trên lịch mà buổi vẫn "Chưa làm" — trang Lịch xếp
 * được việc vào buổi, phần nâng trạng thái thì không thấy việc nào.
 *
 * Nay cả hai cùng gọi hàm này: lịch hiện việc gì ở buổi nào thì trạng thái
 * buổi cũng đếm đúng những việc ấy. Lý do của từng nhánh vẫn nằm ở chú thích
 * "HAI ĐƯỜNG GẮN VIỆC VÀO BUỔI" trong `lich/page.tsx`.
 *
 * `lichCuaHD` phải có MỌI buổi của từng hợp đồng (kể cả ngoài tháng đang xem),
 * vì phép xếp theo hạn và theo tên cần biết hết. Trả về hàm tra: đưa một buổi,
 * nhận các việc hiện ở buổi đó.
 */
export function xepViecVaoBuoi<V extends ViecDeXep, R>(
  viec: V[],
  lichCuaHD: Map<string, { id: string; ngay: string | null; loai: string | null }[]>,
  gon: (v: V) => R,
): (l: { id: string; hopDongId: string | null; ngay: string | null }) => R[] {
  /** Hợp đồng đã khai buổi cho việc — đường 1. */
  const hdCoBuoi = new Set(viec.filter((v) => v.lichChupId && v.hopDongId).map((v) => v.hopDongId as string));
  const ngayCuaHD = new Map<string, Set<string>>();
  for (const [hd, ds] of lichCuaHD) ngayCuaHD.set(hd, new Set(ds.map((l) => l.ngay).filter((x): x is string => !!x)));

  /** Đường 1: việc gắn thẳng vào một dòng lịch (hoặc cùng tên buổi với gói). */
  const theoBuoi = new Map<string, R[]>();
  /** Đường 2, hạn trùng ngày một buổi: khoá "hợp đồng|ngày". */
  const theoNgay = new Map<string, R[]>();
  /** Đường 2 còn lại: việc chỉ biết hợp đồng, hiện ở mọi buổi của hợp đồng đó. */
  const theoHopDong = new Map<string, R[]>();
  const them = (m: Map<string, R[]>, k: string, v: V) => m.set(k, [...(m.get(k) ?? []), gon(v)]);

  for (const v of viec) {
    if (!v.hopDongId) continue;
    if (v.lichChupId) {
      them(theoBuoi, v.lichChupId, v);
      continue;
    }
    if (laViecHauKy(v.loai)) continue;
    const tuAppSheet = !!v.maAppSheet;
    const goiChuaKhaiBuoi = v.chiTiet?.dichVu?._count.buoi === 0;
    /* Hợp đồng đã khai buổi: việc web không buổi là hậu kỳ, cố ý để ngoài lịch. */
    const anTheoLuatCu = hdCoBuoi.has(v.hopDongId) && !tuAppSheet;
    if (anTheoLuatCu && !goiChuaKhaiBuoi) continue;
    const cungTen = buoiCungTenGoi(
      (v.chiTiet?.dichVu?.buoi ?? []).map((b) => b.loaiBuoi.ten),
      v.thoiHan,
      lichCuaHD.get(v.hopDongId) ?? [],
    );
    if (cungTen.length) {
      for (const l of cungTen) them(theoBuoi, l.id, v);
      continue;
    }
    if (v.thoiHan && ngayCuaHD.get(v.hopDongId)?.has(v.thoiHan)) {
      them(theoNgay, `${v.hopDongId}|${v.thoiHan}`, v);
      continue;
    }
    if (anTheoLuatCu) continue;
    them(theoHopDong, v.hopDongId, v);
  }

  return (l) => [
    ...(theoBuoi.get(l.id) ?? []),
    ...(l.hopDongId && l.ngay ? (theoNgay.get(`${l.hopDongId}|${l.ngay}`) ?? []) : []),
    ...(l.hopDongId ? (theoHopDong.get(l.hopDongId) ?? []) : []),
  ];
}
