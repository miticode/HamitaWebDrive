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

/** [chữ tông sáng, chữ tông tối, nền viên tông sáng (tuỳ chọn)]. Không có nền
    thì nền tự pha 12% từ màu chữ — riêng vàng phải có nền riêng, vì vàng đọc
    được trên nền sáng chỉ có vàng ĐẬM, pha ra lại thành màu be. */
type Cap = readonly [sang: string, toi: string, nenSang?: string, chamSang?: string];

/*
  Màu theo NHÓM — anh chốt 18/12/2026: "HC, AB màu vàng · Her, His, ĐH, DN
  (liên quan đến cưới) màu xanh lá · Bé, Gia đình màu hồng · Tết, NS màu xanh
  dương". Cùng nhóm thì cùng màu; chữ trên viên vẫn phân biệt từng mã.
  Bầu anh xếp vào nhóm hồng cùng ngày.
*/
const VANG: Cap = ["#92400e", "#fcd34d", "#fef3c7", "#f59e0b"];
const XANH_LA: Cap = ["#047857", "#6ee7b7"];
const HONG: Cap = ["#be185d", "#f9a8d4"];
const XANH_DUONG: Cap = ["#1d4ed8", "#93c5fd"];

const BIET: Record<string, Cap> = {
  hc: VANG, // hình cổng
  ab: VANG, // album
  his: XANH_LA, // nhà trai
  her: XANH_LA, // nhà gái
  dh: XANH_LA, // đính hôn
  dn: XANH_LA, // dạm ngõ
  baby: HONG, // chụp bé
  nb: HONG, // sơ sinh — cũng là bé
  np: HONG,
  gd: HONG, // gia đình
  tet: XANH_DUONG,
  ns: XANH_DUONG, // nhà Su
  bau: HONG, // chụp bầu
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
  return bienTuCap(sacMa(ma));
}

/**
 * MÀU NHÓM DỊCH VỤ (Cưới, Baby, Thuê lẻ…) — anh chốt 22/12/2026:
 * "HC, AB (prewedding) vàng · Cưới xanh lá · Baby, gia đình hồng · Tết xanh
 * dương · IN ẢNH, Teen, Thuê lẻ, Mâm quả màu tím".
 *
 * Dùng LẠI đúng bốn cặp màu của mã album: cùng một loại việc thì cùng màu ở
 * trang album lẫn lúc chọn dịch vụ trong hợp đồng.
 *
 * Trả `null` = TÍM, tức sắc dịch vụ của trang (nguyên tắc 70) — người gọi tự
 * dùng `--sac`. Nhóm lạ thêm sau này cũng rơi về tím, không bị gán bừa.
 *
 * So theo TỪNG TỪ chứ không theo chuỗi con: "ab" nằm trong "baby", so chuỗi
 * con thì Baby thành vàng. "Chụp gđ" (gia đình) → hồng; "Mâm quả" là đồ cưới
 * nhưng anh xếp tím, nên luật cưới chỉ bắt đúng chữ "cưới".
 */
export function bienNhomDichVu(nhom: string): Record<string, string> | null {
  const k = khoa(nhom);
  const tu = new Set(k.split(/[\s/,&-]+/).filter(Boolean));
  if (tu.has("hc") || tu.has("ab") || tu.has("prewedding") || k.includes("pre wedding")) return bienTuCap(VANG);
  if (tu.has("cuoi")) return bienTuCap(XANH_LA);
  if (tu.has("baby") || tu.has("gd") || tu.has("bau") || k.includes("gia dinh")) return bienTuCap(HONG);
  if (tu.has("tet")) return bienTuCap(XANH_DUONG);
  return null;
}

function bienTuCap([sang, toi, nenSang, chamSang]: Cap): Record<string, string> {
  const bien: Record<string, string> = { "--ma-sang": sang, "--ma-toi": toi };
  if (nenSang) bien["--ma-nen-sang"] = nenSang;
  // Chấm tròn là hình, không phải chữ — được dùng vàng tươi.
  if (chamSang) bien["--ma-cham-sang"] = chamSang;
  return bien;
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
