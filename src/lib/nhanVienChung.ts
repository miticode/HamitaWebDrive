/**
 * Quy tắc dùng chung cho dữ liệu nhân viên — cả trang quản lý lẫn script nhập
 * dữ liệu từ AppSheet đều đi qua đây, để hai nơi không mỗi nơi chuẩn hoá một
 * kiểu rồi ghép không khớp.
 *
 * Không nhập Prisma ở đây: file này chạy được ở mọi nơi, kể cả máy khách.
 */

import { boDau } from "./constants";

/**
 * Độ dài tối thiểu của mật khẩu nhân viên tự đặt.
 *
 * Nằm ở đây chứ không ở matKhau.ts: ô đổi mật khẩu chạy trên máy nhân viên cũng
 * cần con số này để nhắc, mà matKhau.ts dùng node:crypto — nhập nó vào phía
 * khách là vỡ bản dựng.
 */
export const DO_DAI_TOI_THIEU = 8;

/**
 * MỘT NGƯỜI NHIỀU PHÒNG BAN (anh yêu cầu 30/12/2026: "vừa làm phòng váy vừa
 * làm makeup").
 *
 * Vẫn là cột chữ `phongBan` cũ, các phòng cách nhau bằng dấu phẩy
 * ("Phòng Váy, Makeup"), chứ không đổi sang mảng: bảng công và bảng lương
 * CHỤP phòng ban theo từng ngày (bảng tháng 3 phải ghi đúng phòng hồi tháng 3),
 * chỗ đó chỉ cần một dòng chữ để hiện, đổi kiểu là phải chuyển cả hai bảng.
 *
 * Bù lại, chỗ nào RA QUYẾT ĐỊNH theo phòng ban (xoá album = phòng Media) phải
 * đi qua `coPhong()` — so `boDau(phongBan) === "media"` cả chuỗi như trước là
 * người "Media, Makeup" mất quyền mà không ai hay.
 */
export function tachPhong(s: string | null | undefined): string[] {
  const ra: string[] = [];
  for (const p of String(s ?? "").split(/[,;]/)) {
    const gon = p.trim().replace(/\s+/g, " ");
    if (gon && !ra.some((x) => boDau(x) === boDau(gon))) ra.push(gon);
  }
  return ra;
}

/** Danh sách phòng → chữ lưu vào cột. Rỗng thì chuỗi rỗng. */
export function ghepPhong(ds: readonly string[]): string {
  return tachPhong(ds.join(",")).join(", ");
}

/** Người có thuộc phòng này không — so không dấu, không phân biệt hoa thường. */
export function coPhong(phongBan: string | null | undefined, phong: string): boolean {
  const can = boDau(phong).trim();
  return tachPhong(phongBan).some((p) => boDau(p) === can);
}

/**
 * "+84 912 345 678", "0912.345.678", "84912345678" → "0912345678".
 * Rỗng hoặc không giống số điện thoại thì trả về chuỗi rỗng.
 */
export function chuanSoDienThoai(s: string | null | undefined): string {
  let so = String(s ?? "").replace(/\D/g, "");
  if (so.startsWith("84") && so.length === 11) so = "0" + so.slice(2);
  return /^0\d{9}$/.test(so) ? so : "";
}

/** Tên đăng nhập viết thường, bỏ khoảng trắng hai đầu. */
export function chuanTenDangNhap(s: string | null | undefined): string {
  return String(s ?? "").trim().toLowerCase();
}

/**
 * Tên đăng nhập hợp lệ: 3–40 ký tự, chỉ chữ thường không dấu, số, dấu chấm,
 * gạch dưới, gạch ngang. Trả về câu báo lỗi hoặc null.
 *
 * "admin" để dành cho sếp đăng nhập bằng mật khẩu quản lý album — cho nhân
 * viên đặt trùng thì không biết ai đang gõ.
 */
export function kiemTenDangNhap(ten: string): string | null {
  if (ten === "admin") return "Tên “admin” để dành cho quản lý, chọn tên khác giúp em.";
  if (!/^[a-z0-9._-]{3,40}$/.test(ten)) {
    return "Tên đăng nhập 3–40 ký tự, chỉ gồm chữ không dấu, số, dấu chấm hoặc gạch.";
  }
  return null;
}

/**
 * Ba vai trò trong phần quản lý studio, và việc từng vai trò được làm.
 *
 * Studio chốt 15/09/2026:
 * - Sửa hợp đồng: QUẢN LÝ và SALE.
 * - Duyệt phiếu thu, phiếu chi: CHỈ QUẢN LÝ.
 * - Xem lương: quản lý xem của mọi người, sale và nhân viên chỉ xem của mình.
 *
 * Bên AppSheet cũ chỉ ghi Admin/User cho từng người; vai trò Sale mặc định
 * gán cho phòng Tư Vấn, quản lý đổi lại được ở mục Nhân viên.
 */
/**
 * LOẠI nhân viên — ô DUY NHẤT nói người này làm với tiệm theo kiểu gì.
 *
 * Gộp ô "Chức vụ" vào đây 30/12/2026 (anh hỏi "loại và chức vụ khác gì nhau",
 * rồi bảo gộp). Hai ô chép nguyên từ AppSheet và chồng nghĩa nhau: chức vụ
 * chỉ có "NHÂN VIÊN" (trùng Loại) và "Studio" (3 người), không chỗ nào trong
 * code đọc nó. Thứ duy nhất có nghĩa trong ô chức vụ là "Học viên" (anh thêm
 * 14/11 để phân biệt người mới chưa có mã, thay vì đoán qua việc thiếu mã) —
 * nay là một loại.
 *
 * Cột `chucVu` trong database GIỮ NGUYÊN, không xoá: web chỉ thôi hiện và
 * thôi ghi vào nó, nên chữ "Studio" cũ còn đó nếu sau này cần lại.
 *
 * Loại không quyết định quyền hay lương — quyền là Vai trò, chấm công là Mã
 * nhân viên. Trên danh sách nó chỉ thành nhãn nhỏ cạnh tên.
 */
export const LOAI_NV = ["Nhân viên", "Cộng tác viên", "Học viên"] as const;

/** Nhãn ngắn cạnh tên ở danh sách. Nhân viên chính thức thì không gắn gì. */
export const NHAN_LOAI_NV: Record<string, string> = { "Cộng tác viên": "CTV", "Học viên": "Học viên" };

export const VAI_TRO = ["quan-tri", "sale", "nhan-vien"] as const;
export type VaiTro = (typeof VAI_TRO)[number];

export const TEN_VAI_TRO: Record<VaiTro, string> = {
  "quan-tri": "Quản lý",
  sale: "Sale",
  "nhan-vien": "Nhân viên",
};

/**
 * Tên khu `/quan-ly` theo người xem — anh yêu cầu 24/12/2026: tài khoản nhân
 * viên (và sale) không phải người quản lý, nên không gọi là "Quản lý studio".
 * Dùng ở hai chỗ phải nói cùng một chữ: link đầu trang album và tiêu đề thanh
 * bên — bấm link nào thì sang trang mang đúng tên ấy.
 */
export function tenKhuQuanLy(quanLy: boolean): string {
  return quanLy ? "Quản lý studio" : "Trang nhân viên";
}

export function laVaiTro(s: string): s is VaiTro {
  return (VAI_TRO as readonly string[]).includes(s);
}
