/**
 * TÓM TẮT CỘT "CHI TIẾT" CỦA NHẬT KÝ — tách khỏi trang 01/12/2026.
 *
 * Nằm riêng vì đây là phép tính thuần trên dữ liệu, giống `chamCongChung.ts`:
 * để trong `page.tsx` thì không có cách nào chạy thử trên 1.332 dòng thật mà
 * không dựng cả một trang cần đăng nhập. Kiểm bằng `scripts/thu-nhat-ky.mts`.
 */
import { MUI_GIO } from "@/lib/constants";

const NGAY_GIO = new Intl.DateTimeFormat("vi-VN", {
  timeZone: MUI_GIO,
  day: "2-digit",
  month: "2-digit",
  year: "numeric",
});

/**
 * Hiện một giá trị cho người đọc: rỗng thì gạch ngang, đúng/sai thì có/không.
 *
 * Mảng và ngày đều có thật trong dữ liệu (`album` và `thuMucDrive` đôi khi là
 * mảng, `hanMoi` là chuỗi ISO) — để nguyên thì ra "[object Object]" và một
 * chuỗi ISO không ai đọc.
 */
function giaTri(v: unknown): string {
  if (v === null || v === undefined || v === "") return "—";
  if (typeof v === "boolean") return v ? "có" : "không";
  if (Array.isArray(v)) return v.length ? v.map(giaTri).join(", ") : "—";
  if (v === "quan-tri") return "quản lý";
  if (v === "nhan-vien") return "nhân viên";
  if (typeof v === "string" && LA_NGAY_ISO.test(v)) {
    const d = new Date(v);
    if (!Number.isNaN(d.getTime())) return NGAY_GIO.format(d);
  }
  if (typeof v === "object") return JSON.stringify(v);
  return String(v);
}

/**
 * Tên tiếng người cho từng khoá trong `chiTiet`.
 *
 * Trước 01/12/2026 cột này chỉ đọc đúng ba khoá — `ten`, `doi`, `so` — và
 * BỎ IM LẶNG mọi khoá khác. Đo hôm ấy trên 1.332 dòng thật: `daGui` bị bỏ 278
 * lần, `soAnhTrongGoi` 148, `tenMoi` 30… Dữ liệu vẫn nằm đủ trong database,
 * chỉ là không ai nhìn thấy.
 */
const NHAN_KHOA: Record<string, string> = {
  album: "album",
  bangTay: "làm bằng tay",
  buoiChup: "buổi chụp",
  choTai: "cho khách tải",
  daGui: "số máy nhận",
  giaoCho: "giao cho",
  hanMoi: "hạn mới",
  loi: "lỗi",
  maAlbum: "mã album",
  maHD: "mã hợp đồng",
  nguoiLap: "người lập",
  o: "kho ảnh",
  soAnhTrongGoi: "số ảnh trong gói",
  soBuoi: "số buổi",
  tenMoi: "tên mới",
  thuMuc: "thư mục",
  trangThai: "trạng thái",
  viec: "việc",
  soTam: "số tấm",
  anhKhachChon: "khách chọn",
  goiAlbum: "gói album",
  /* Khách đổi lựa chọn sau khi đã báo xong (khachDoiSauXong.ts, 25/12/2026). */
  tep: "ảnh",
  kieuGoi: "kiểu gói",
  truoc: "lời dặn cũ",
  sau: "lời dặn mới",
};

/**
 * Khoá cố ý KHÔNG hiện: `ten`/`doi`/`so` đã có chỗ riêng bên dưới, còn
 * `thuMucDrive` là mã thư mục Google kiểu "1R3FKYE6INNgriJy5EdCBQA3udc9Fs6Ez"
 * — đúng với máy, nhưng với người đọc nhật ký thì chỉ là một dãy ký tự chiếm chỗ.
 */
const KHOA_AN = new Set(["ten", "doi", "so", "thuMucDrive"]);

/** Chuỗi ngày ISO mà database trả về, để đổi sang ngày đọc được. */
const LA_NGAY_ISO = /^d{4}-d{2}-d{2}Td{2}:d{2}/;

/**
 * Một dòng tóm tắt cho cột "Chi tiết" — đủ để biết đổi gì mà không phải mở ra.
 *
 * `doi` TỚI ĐÂY Ở HAI DẠNG KHÁC HẲN NHAU, và đó là lý do cột này từng hỏng:
 *
 *   · object — `{ "trạng thái": { truoc, sau } }`, nghĩa "cột nào đổi từ gì
 *     sang gì". Dùng ở hợp đồng, lịch, danh mục…
 *   · CHUỖI — `"ảnh bìa"`, nghĩa "đã đổi mục nào". Dùng ở mọi thao tác album
 *     (`src/app/admin/actions.ts`).
 *
 * Bản cũ chỉ biết dạng object nên gặp chuỗi là chạy `Object.entries("ảnh bìa")`
 * — JavaScript tách chuỗi thành TỪNG KÝ TỰ, mỗi ký tự lại không có `truoc`/
 * `sau`, nên in ra "0: — → — · 1: — → — · …". Dãy gạch ấy chính là số ký tự
 * của chuỗi, không hơn. Đo 01/12/2026: **406 trong 1.332 dòng** hiện như vậy,
 * tức gần một phần ba cuốn nhật ký.
 *
 * Không sửa ngược dữ liệu cũ, mà đọc được cả hai dạng — 406 dòng đã nằm trong
 * database rồi, và dạng chuỗi vẫn đang được ghi mỗi ngày.
 */
export function tomTat(chiTiet: unknown): string {
  if (!chiTiet || typeof chiTiet !== "object") return "";
  const c = chiTiet as Record<string, unknown>;
  const phan: string[] = [];

  if (typeof c.ten === "string" && c.ten) phan.push(c.ten);

  if (typeof c.doi === "string" && c.doi) {
    phan.push(`đổi ${c.doi}`);
  } else if (c.doi && typeof c.doi === "object") {
    for (const [cot, v] of Object.entries(c.doi as Record<string, unknown>)) {
      /* Vài chỗ ghi thẳng giá trị mới thay vì cặp trước/sau — in nguyên nó. */
      if (v && typeof v === "object" && ("truoc" in v || "sau" in v)) {
        const { truoc, sau } = v as { truoc?: unknown; sau?: unknown };
        phan.push(`${cot}: ${giaTri(truoc)} → ${giaTri(sau)}`);
      } else {
        phan.push(`${cot}: ${giaTri(v)}`);
      }
    }
  }

  if (c.so && typeof c.so === "object") {
    phan.push(
      Object.entries(c.so as Record<string, unknown>)
        .map(([k, v]) => `${k} ${giaTri(v)}`)
        .join(", "),
    );
  }

  /* Mọi khoá còn lại — thứ bản cũ bỏ im lặng. */
  for (const [k, v] of Object.entries(c)) {
    if (KHOA_AN.has(k) || v === null || v === undefined || v === "") continue;
    phan.push(`${NHAN_KHOA[k] ?? k}: ${giaTri(v)}`);
  }

  return phan.join(" · ");
}
