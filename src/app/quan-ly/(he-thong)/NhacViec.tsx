import Link from "next/link";
import type { MucNhac } from "@/lib/nhacNhanVien";

/*
  KHỐI "NHẮC ANH CHỊ" — anh yêu cầu 24/12/2026. Dữ liệu và lý do chọn từng
  lời nhắc: `src/lib/nhacNhanVien.ts`.

  Không có lời nhắc nào thì KHÔNG VẼ GÌ — không có câu "Không có gì cần nhắc".
  Một khối trống mỗi sáng dạy người ta lướt qua chỗ này, đúng lúc nó cần được
  đọc nhất.

  Màu theo MỨC (nguyên tắc 70: nền nói "ổn không"), dùng đúng bộ màu của Chip:
  vàng = mất tiền / sắp lỡ, xanh lá = tin vui, trung tính = báo cho biết.
*/
const VACH: Record<MucNhac["muc"], string> = {
  gap: "bg-amber-400",
  tot: "bg-emerald-500",
  tin: "bg-line-strong",
};

export function NhacViec({ nhac }: { nhac: MucNhac[] }) {
  if (!nhac.length) return null;
  return (
    <section className="mt-6">
      <h2 className="eyebrow">Nhắc anh chị</h2>
      <ul className="card mt-3 divide-y divide-line">
        {nhac.map((n, i) => (
          <li key={i}>
            <Link
              href={n.href}
              className="flex items-start gap-3 px-4 py-3 transition hover:bg-bg-soft"
            >
              <span className={`mt-1 h-2 w-2 shrink-0 rounded-full ${VACH[n.muc]}`} aria-hidden />
              <span className="min-w-0 flex-1">
                <span className={`block text-sm ${n.muc === "gap" ? "font-medium text-amber-900" : ""}`}>
                  {n.chu}
                </span>
                {n.phu && <span className="mt-0.5 block text-xs text-fg-muted">{n.phu}</span>}
              </span>
              <span className="mt-0.5 text-fg-faint" aria-hidden>
                →
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
