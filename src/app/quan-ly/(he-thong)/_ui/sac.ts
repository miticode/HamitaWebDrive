/*
  SẮC MÀU THEO LOẠI THÔNG TIN — anh yêu cầu 18/12/2026: "ở những trang có
  nhiều chữ hoặc nhiều thông tin, chức năng thì hãy làm cho có nhiều màu sắc
  để dễ nhìn hơn".

  MỖI LOẠI MỘT MÀU, và màu đó đi theo loại ở MỌI chỗ: biểu tượng thanh bên,
  tiêu đề khối, đầu bảng, nhãn nhỏ. Nhìn màu là biết đang đọc về tiền hay về
  lịch, không phải đọc chữ — đó mới là "dễ nhìn". Tô màu tuỳ hứng (mỗi khối
  một màu cho vui) thì nhiều màu mà không nói lên gì.

  KHÁC với `Chip` (5 kiểu trạng thái: yên / cảnh báo / nguy…): chip nói
  "chuyện này ổn hay không", sắc nói "chuyện này thuộc loại gì". Đừng lấy sắc
  để báo trạng thái — xanh lá ở đây là "tiền", không phải "tốt".

  Giá trị màu nằm trong globals.css (`[data-sac="…"]`), có bản tông tối.
*/
export type Sac =
  | "hop-dong"
  | "khach"
  | "tien"
  | "dich-vu"
  | "lich"
  | "viec"
  | "album"
  | "nhan-su"
  | "su-co"
  | "he-thong";

/** Mục thanh bên → sắc. Trang con (`/quan-ly/hop-dong/abc`) theo mục cha. */
const THEO_DUONG: [string, Sac][] = [
  ["/quan-ly/cham-cong", "nhan-su"],
  ["/quan-ly/lich", "lich"],
  ["/quan-ly/cong-viec", "viec"],
  ["/quan-ly/don-tu", "nhan-su"],
  ["/quan-ly/luong", "tien"],
  ["/quan-ly/hop-dong", "hop-dong"],
  ["/quan-ly/khach-tiem-nang", "khach"],
  ["/quan-ly/khach-hang", "khach"],
  ["/quan-ly/phieu-thu", "tien"],
  ["/quan-ly/so-quy", "tien"],
  ["/quan-ly/nhan-vien", "nhan-su"],
  ["/quan-ly/noi-quy", "he-thong"],
  ["/quan-ly/dich-vu", "dich-vu"],
  ["/quan-ly/thong-tin", "he-thong"],
  ["/quan-ly/su-co", "su-co"],
  ["/quan-ly/nhat-ky", "he-thong"],
  ["/quan-ly/toi", "nhan-su"],
  ["/admin", "album"],
];

export function sacCuaDuong(duong: string): Sac {
  return THEO_DUONG.find(([dau]) => thuoc(duong, dau))?.[1] ?? "hop-dong"; // Tổng quan và chỗ chưa khai: màu đồng của studio
}

/** Mục thanh bên chứa đường dẫn này — để mượn đúng biểu tượng của mục đó. */
export function mucCuaDuong(duong: string): string {
  return THEO_DUONG.find(([dau]) => thuoc(duong, dau))?.[0] ?? "/quan-ly";
}

function thuoc(duong: string, dau: string) {
  const goc = duong.split("?")[0];
  return goc === dau || goc.startsWith(dau + "/");
}
