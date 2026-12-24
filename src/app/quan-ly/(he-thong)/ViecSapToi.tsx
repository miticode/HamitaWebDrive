import Link from "next/link";

/*
  VIỆC CỦA ANH CHỊ — BẢY NGÀY TỚI. Anh yêu cầu 24/12/2026.

  Vì sao cần: thẻ "Việc quá hạn" chỉ nói chuyện đã trễ. Việc sắp tới — buổi
  chụp thứ Bảy này, album hạn thứ Hai — phải tự sang Đầu việc, bật "Bảy ngày
  tới" rồi tìm tên mình giữa việc chưa giao. Đo 24/12: 9/15 người có 1–3 việc
  hạn trong bảy ngày, đủ ít để bày thẳng ra đây, không cần bấm đi đâu.

  Cùng dáng với "Lịch hôm nay" bên cạnh (cột ngày rộng cố định, chữ số bảng)
  để hai khối đọc như một cặp: bên kia là cả tiệm hôm nay, bên này là riêng
  mình cả tuần.
*/
export type ViecToi = {
  id: string;
  loai: string | null;
  thoiHan: string;
  tenKhach: string | null;
  trangThai: string | null;
};

/* Viết tay, không dùng `Intl` "vi-VN": Node trả ngày dạng "08-12" (đo 24/12/2026). */
const THU = ["CN", "T2", "T3", "T4", "T5", "T6", "T7"];

function nhanNgay(iso: string, homNay: string, ngayMai: string): string {
  if (iso === homNay) return "Hôm nay";
  if (iso === ngayMai) return "Mai";
  const [, m, d] = iso.split("-");
  return `${THU[new Date(`${iso}T00:00:00Z`).getUTCDay()]} ${d}/${m}`;
}

export function ViecSapToi({
  viec,
  tong,
  homNay,
  ngayMai,
  hrefTatCa,
}: {
  viec: ViecToi[];
  /** Tổng số việc trong bảy ngày — có thể lớn hơn `viec.length` vì đã cắt. */
  tong: number;
  homNay: string;
  ngayMai: string;
  /** Bảng Đầu việc đã lọc sẵn "bảy ngày tới" + chính mình. */
  hrefTatCa: string;
}) {
  return (
    <section className="card flex flex-col p-4 sm:p-5">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <h2 className="eyebrow">Việc của anh chị · 7 ngày tới</h2>
        {tong > 0 && (
          <Link
            href={hrefTatCa}
            className="text-xs text-fg-muted underline underline-offset-2 transition hover:text-accent"
          >
            Mở bảng
          </Link>
        )}
      </div>

      {tong === 0 ? (
        <p className="mt-4 text-sm text-fg-muted">Bảy ngày tới anh chị chưa có việc nào ghi tên.</p>
      ) : (
        <>
          <ol className="mt-3 -mx-1">
            {viec.map((v) => {
              const gap = v.thoiHan === homNay;
              return (
                <li key={v.id}>
                  <Link
                    href={hrefTatCa}
                    className="flex items-start gap-3 rounded-md px-1 py-2 transition hover:bg-bg-soft"
                  >
                    <span
                      className={`w-16 shrink-0 pt-px text-xs tabular-nums ${
                        gap ? "font-semibold text-amber-800" : "text-fg-muted"
                      }`}
                    >
                      {nhanNgay(v.thoiHan, homNay, ngayMai)}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-medium">{v.loai?.trim() || "Việc"}</span>
                      <span className="block truncate text-xs text-fg-faint">
                        {v.tenKhach?.trim() || "Chưa gắn hợp đồng"}
                        {v.trangThai ? ` · ${v.trangThai}` : ""}
                      </span>
                    </span>
                  </Link>
                </li>
              );
            })}
          </ol>
          {tong > viec.length && (
            <p className="mt-3 border-t border-line pt-3 text-xs text-fg-faint">
              Còn {tong - viec.length} việc nữa —{" "}
              <Link href={hrefTatCa} className="text-accent underline underline-offset-2">
                mở bảng
              </Link>
              .
            </p>
          )}
        </>
      )}
    </section>
  );
}
