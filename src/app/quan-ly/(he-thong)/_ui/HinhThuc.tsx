/**
 * Viên "hình thức" ở Phiếu thu / Sổ quỹ — 18/12/2026 (nguyên tắc 70).
 *
 * Tiền mặt và chuyển khoản KHÁC HÌNH (tờ tiền / thẻ ngân hàng), không khác
 * sắc: cả hai đều là "tiền", nên biểu tượng mang sắc tiền của trang. Đổi sắc
 * theo hình thức thì lại thành một bảng màu thứ hai phải học.
 *
 * So khớp không phân biệt hoa thường: Sổ quỹ ghi "Chuyển Khoản" (theo
 * AppSheet), Phiếu thu ghi "Chuyển khoản".
 */
export function HinhThuc({ chu }: { chu: string | null }) {
  if (!chu) return <span className="text-fg-faint">—</span>;
  const ck = chu.toLowerCase().includes("chuyển");
  const tm = chu.toLowerCase().includes("tiền mặt");
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full border border-line-strong bg-bg-soft px-2 py-0.5 text-xs text-fg">
      {(ck || tm) && (
        <svg
          viewBox="0 0 24 24"
          aria-hidden
          className="size-3.5 shrink-0 text-[var(--sac,var(--fg-muted))]"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          {ck ? (
            <>
              <rect x="2" y="5" width="20" height="14" rx="2" />
              <path d="M2 10h20" />
            </>
          ) : (
            <>
              <rect x="2" y="6" width="20" height="12" rx="2" />
              <circle cx="12" cy="12" r="2.5" />
            </>
          )}
        </svg>
      )}
      {chu}
    </span>
  );
}
