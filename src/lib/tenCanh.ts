import { tenKhongMa } from "./maAlbum";

/**
 * TÊN KHÁCH ĐỌC của một thẻ trên trang giới thiệu — MỘT nguồn cho cả trang
 * khách (`docThuMucCongKhai`, `docAnhThuMuc`) lẫn chữ mờ trong ô "Tên cảnh" ở
 * `/admin/gioi-thieu`. Trước 22/12/2026 hai bên tự tính riêng và đã lệch:
 * trang quản lý hiện "NS - Bảo Ngọc" (còn mã) trong khi khách đọc thứ khác.
 *
 * Thứ tự ưu tiên giữ như nguyên tắc 25: tên studio gõ → TÊN THƯ MỤC DRIVE →
 * tên album đã bỏ mã. Thêm đúng một điều: tên thư mục là TÊN KỸ THUẬT thì bỏ
 * qua, lùi xuống tên album.
 *
 * Vì sao cần: đo trên web thật 22/12/2026, 16/35 thẻ chưa có tên studio gõ, và
 * 11 thẻ trong số đó khách đang đọc "pts", "file gốc", "hoàn thiện", "File
 * hoàn thiện 2", "All View HamitaGarden" — trang Baby - Thôi nôi có hai thẻ
 * cùng tên "pts". Cả 11 thẻ đều thuộc một album có tên khách tử tế ("Baby -
 * Phương Như" → "Phương Như").
 */
export function tenKhachDoc(d: { tenHien: string | null; tenMuc: string; tenAlbum: string | null }): string {
  const hien = d.tenHien?.trim();
  if (hien) return hien;
  // "Váy ngắn_After party" → "Váy ngắn After party": gạch dưới là thói quen đặt tên tệp, không phải chữ cho khách.
  const thuMuc = d.tenMuc.replace(/_+/g, " ").replace(/\s+/g, " ").trim();
  /*
    Tên album luôn dạng "MÃ - Tên khách". `tenKhongMa` chỉ bỏ mã có trong bộ
    MA_ALBUM; album gõ mã lạ ("NB - Vy Nguyễn", bộ mã chỉ có NP) thì còn
    nguyên. Bỏ thêm MỘT cụm chữ ngắn (≤ 6 ký tự, không dấu cách) đứng trước
    " - " — tên khách thật không bao giờ mở đầu kiểu đó.
  */
  const album = d.tenAlbum ? tenKhongMa(d.tenAlbum).replace(/^[\p{L}\d]{1,6}\s+-\s+(?=\S)/u, "") : "";
  if (thuMuc && !laTenKyThuat(thuMuc)) return thuMuc;
  return album || thuMuc;
}

/**
 * Tên thư mục chỉ có nghĩa với người làm hậu kỳ: "pts", "pts 2", "file gốc",
 * "hoàn thiện", "File hoàn thiện nhà gái", "All View HamitaGarden", "Ảnh lẻ".
 *
 * So trên chữ đã bỏ dấu, bỏ số và dấu nối — "PTS_2", "File Gốc (1)" đều khớp.
 * Cố ý KHÔNG bắt "Váy Luxury", "Lâu Đài", "Áo dài dâu-rể": đó là tên cảnh thật.
 */
export function laTenKyThuat(ten: string): boolean {
  const chu = ten
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(/[^a-z]+/g, " ")
    .trim();
  if (!chu) return true; // chỉ có số, kiểu "1", "2026"
  if (/\b(pts|psd|raw|jpg|jpeg|png)\b/.test(chu)) return true;
  if (/\b(file goc|file hoan thien|all view|anh le)\b/.test(chu)) return true;
  // Chữ đơn chỉ tính khi ĐỨNG MỘT MÌNH: "gốc" là thư mục gốc, "Gốc cây cổ thụ" là một cảnh.
  return /^(goc|hoan thien|edit|edited|final|chinh sua|da chinh|xuat|export|file)$/.test(chu);
}
