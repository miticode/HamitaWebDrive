/**
 * MÀU CỦA MÃ ALBUM (HC, AB, Baby…) — 18/12/2026, anh yêu cầu tô màu trang
 * Quản lý album ("ưu tiên trang này trước").
 *
 * Cùng tinh thần nguyên tắc 70: màu nói LOẠI. Ở trang album, loại chính là mã
 * đầu tên — mỗi mã một màu, dùng giống nhau ở viên mã trên thẻ, nút lọc mã và
 * danh sách album quá hạn bên trái. Nhìn màu viên là biết thẻ hình cổng hay
 * thẻ chụp bé, khỏi đọc chữ.
 *
 * Bộ mã SỬA ĐƯỢC từ giao diện (bảng `MaAlbum`), nên không thể chỉ là một
 * bảng lớp CSS cố định: mã biết trước lấy màu đã chọn, mã mới thêm sau rơi vào
 * bảng dự phòng theo băm tên — cùng một mã luôn ra cùng một màu.
 *
 * Trả về CẶP màu (sáng / tối) để đặt vào biến `--ma-sang` / `--ma-toi`; lớp
 * `.mau-ma` trong globals.css chọn đúng cái theo tông. Màu sáng đo ≥ 4,5:1
 * trên nền nhạt 12% của chính nó (xem `--ma-nhat`).
 */
import { MA_ALBUM, type MaAlbum } from "./maAlbum";

type Cap = readonly [sang: string, toi: string];

const BIET: Record<string, Cap> = {
  hc: ["#be123c", "#fda4af"], // hình cổng — đỏ hồng, màu ngày cưới
  ab: ["#92400e", "#fcd34d"], // album — nâu hổ phách
  dh: ["#6d28d9", "#c4b5fd"], // đính hôn — tím
  his: ["#1d4ed8", "#93c5fd"], // nhà trai — xanh dương
  her: ["#be185d", "#f9a8d4"], // nhà gái — hồng
  dn: ["#0f766e", "#5eead4"], // dạm ngõ — xanh ngọc
  ns: ["#4338ca", "#a5b4fc"], // nhà Su — chàm
  baby: ["#0369a1", "#7dd3fc"], // chụp bé — xanh trời
  nb: ["#0e7490", "#67e8f9"], // sơ sinh — xanh lơ
  np: ["#0e7490", "#67e8f9"],
  bau: ["#9a3412", "#fdba74"], // chụp bầu — cam đất
  gd: ["#047857", "#6ee7b7"], // gia đình — xanh lá
  tet: ["#b91c1c", "#fca5a5"], // Tết — đỏ
};

const DU_PHONG: readonly Cap[] = [
  ["#7c2d12", "#fdba74"],
  ["#365314", "#bef264"],
  ["#1e40af", "#93c5fd"],
  ["#86198f", "#f0abfc"],
  ["#475569", "#cbd5e1"],
];

function khoa(ma: string): string {
  return ma
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/gi, "d")
    .toLowerCase()
    .trim();
}

/** Cặp màu của một mã. */
export function sacMa(ma: string): Cap {
  const k = khoa(ma);
  if (BIET[k]) return BIET[k];
  let bam = 0;
  for (const c of k) bam = (bam * 31 + c.charCodeAt(0)) >>> 0;
  return DU_PHONG[bam % DU_PHONG.length];
}

/** Đặt thẳng vào `style` cùng lớp `mau-ma`. */
export function bienMa(ma: string): Record<string, string> {
  const [sang, toi] = sacMa(ma);
  return { "--ma-sang": sang, "--ma-toi": toi };
}

/**
 * Tách các mã ở đầu tên: "HC - ĐH - Minh Thư & Khắc Huy" → ["HC", "ĐH"] +
 * "Minh Thư & Khắc Huy". Không có mã → [] + tên nguyên.
 *
 * So khớp như `maAlbum.ts` (mã đứng đầu, theo sau là hết chuỗi hoặc khoảng
 * trắng / gạch nối), nhưng không đụng vào tệp đó — nó là nguồn duy nhất của
 * bộ mã (nguyên tắc 37), tệp này chỉ đọc.
 */
export function tachMa(
  ten: string,
  bo: readonly MaAlbum[] = MA_ALBUM,
): { ma: string[]; con: string } {
  const ma: string[] = [];
  let con = ten.trim();
  // Mã dài thử trước: "HER" không được khớp nhầm thành "HE…"
  const xep = [...bo].sort((a, b) => b.ma.length - a.ma.length);
  for (let vong = 0; vong < 4; vong++) {
    const thay = xep.find(({ ma: m }) => {
      if (!con.toLowerCase().startsWith(m.toLowerCase())) return false;
      const sau = con.slice(m.length);
      return sau === "" || /^[\s\-–—]/.test(sau);
    });
    if (!thay) break;
    // Viết theo mã CHUẨN trong bộ ("baby" gõ tay → "Baby"), cho khớp nút lọc.
    ma.push(thay.ma);
    con = con.slice(thay.ma.length).replace(/^[\s\-–—]+/, "").trim();
  }
  return { ma, con: con || ten.trim() };
}
