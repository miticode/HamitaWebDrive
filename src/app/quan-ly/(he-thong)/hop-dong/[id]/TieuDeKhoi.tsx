import { BieuTuong } from "../../BieuTuong";

/**
 * Tiêu đề một khối trên trang hợp đồng — anh yêu cầu 18/11/2026.
 *
 * Trước đó dùng `eyebrow`: chữ 11px, viết hoa, màu xám nhạt. Nhã, nhưng
 * trang này có năm khối nối nhau và người ta cuộn để TÌM khối — tiêu đề mờ
 * ngang với chữ phụ thì mắt không bắt được ranh giới.
 *
 * Số đếm tách ra thành chip riêng: "Phiếu thu (1)" trong ngoặc đọc như chú
 * thích, còn một con số đứng riêng thì nhìn là thấy ngay có mấy cái.
 *
 * CÓ MÀU từ 18/12/2026 (nguyên tắc 70): ô biểu tượng và chip số lấy sắc của
 * `<section data-sac="…">` bọc ngoài — khối Phiếu thu xanh lá, Lịch chụp
 * chàm… Biểu tượng mượn đúng hình của mục thanh bên cùng loại (`bieuTuong` là
 * đường dẫn mục đó), để mắt nối được "khối này" với "trang kia".
 */
export function TieuDeKhoi({ ten, so, bieuTuong }: { ten: string; so: number; bieuTuong?: string }) {
  return (
    <div className="flex items-center gap-2.5">
      {bieuTuong && (
        <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-[var(--sac-nhat,var(--bg-soft))] text-[var(--sac,var(--fg-muted))]">
          <BieuTuong href={bieuTuong} />
        </span>
      )}
      <h2 className="font-display text-lg font-semibold whitespace-nowrap">{ten}</h2>
      <span className="rounded-full bg-[var(--sac-nhat,var(--bg-soft))] px-2 py-0.5 text-xs font-semibold text-[var(--sac,var(--fg-muted))] tabular-nums">
        {so}
      </span>
      <span className="h-px flex-1 bg-line" aria-hidden />
    </div>
  );
}
