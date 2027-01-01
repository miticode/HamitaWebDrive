import Link from "next/link";
import { tien } from "@/lib/constants";
import { DuyetPhatSinhNhanh } from "./DuyetPhatSinhNhanh";

/*
  VIỆC CỦA QUẢN LÝ HÔM NAY — anh yêu cầu 02/01/2027: "khi quản lý vào đây sẽ
  thấy được việc của quản lý phải làm trong ngày".

  Trước đây các việc này rải ở ba chỗ: ba thẻ "Chờ anh duyệt" ở cột phải, vài
  câu nhắc lẻ dưới khối "Hôm nay" (sự cố, kỳ lương đã chốt, người chưa có mật
  khẩu), còn phát sinh chờ duyệt, quên bấm ra ca, việc chưa giao người ở buổi
  sắp tới thì không có ở đâu cả — phải tự mở từng trang mới biết.

  Nay gom về MỘT danh sách, mỗi dòng một câu mệnh lệnh ("Duyệt 2 việc phát
  sinh") kèm đường tới đúng chỗ làm. Dòng nào bằng 0 thì không hiện: danh
  sách trống nghĩa là hôm nay xong việc, và nói thẳng như vậy.
*/

export type PhatSinhCho = {
  id: string;
  loai: string | null;
  thanhTien: number;
  tenNguoi: string | null;
  tenKhach: string | null;
  hopDongId: string | null;
  ngay: string | null;
};

export type DongViecQL = {
  href: string;
  so: number;
  chu: string;
  phu?: string;
  /** Kể tên từng nhà ngay dưới dòng (tối đa vài nhà) — mỗi tên một đường tới hợp đồng. */
  con?: { href: string; chu: string }[];
};

export function ViecQuanLy({
  phatSinh,
  soPhatSinh,
  dong,
}: {
  phatSinh: PhatSinhCho[];
  soPhatSinh: number;
  dong: DongViecQL[];
}) {
  const coGi = soPhatSinh > 0 || dong.length > 0;
  return (
    <section className="mt-8">
      <h2 className="eyebrow">
        Việc của anh hôm nay
        {coGi && (
          <span className="ml-2 tabular-nums opacity-70">{dong.length + (soPhatSinh > 0 ? 1 : 0)} việc</span>
        )}
      </h2>
      {!coGi ? (
        <p className="mt-3 rounded-md border border-emerald-300 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
          Không có việc gì đang chờ anh.
        </p>
      ) : (
        <div className="mt-3 divide-y divide-line overflow-hidden rounded-md border border-amber-300 bg-bg-raised">
          {soPhatSinh > 0 && (
            <div className="px-4 py-3">
              <p className="flex items-baseline gap-3">
                <span className="min-w-8 font-display text-xl tabular-nums text-amber-900">{soPhatSinh}</span>
                <span className="text-sm font-medium">
                  Duyệt việc phát sinh{" "}
                  <span className="font-normal text-fg-muted">— duyệt xong mới tính vào lương người làm</span>
                </span>
              </p>
              <ul className="mt-2 grid gap-1.5 sm:pl-11">
                {phatSinh.map((p) => (
                  <li key={p.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
                    <span className="font-medium">{p.loai ?? "Phát sinh"}</span>
                    <span className="tabular-nums text-fg-muted">{tien(p.thanhTien)}đ</span>
                    <span className="text-fg-muted">{p.tenNguoi ?? "chưa có người"}</span>
                    {p.hopDongId ? (
                      <Link
                        href={`/quan-ly/hop-dong/${p.hopDongId}`}
                        className="text-fg-faint underline underline-offset-2 hover:text-fg"
                      >
                        {p.tenKhach ?? "hợp đồng"}
                        {p.ngay ? ` · ${p.ngay.slice(8, 10)}/${p.ngay.slice(5, 7)}` : ""}
                      </Link>
                    ) : null}
                    <span className="ml-auto">
                      <DuyetPhatSinhNhanh id={p.id} />
                    </span>
                  </li>
                ))}
              </ul>
              {soPhatSinh > phatSinh.length && (
                <p className="mt-1.5 text-xs text-fg-faint sm:pl-11">
                  Còn {soPhatSinh - phatSinh.length} việc nữa — duyệt xong mấy việc trên thì hiện tiếp.
                </p>
              )}
            </div>
          )}
          {dong.map((d) =>
            d.con?.length ? (
              <div key={d.href + d.chu} className="px-4 py-3">
                <Link href={d.href} className="flex items-baseline gap-3 hover:text-accent">
                  <span className="min-w-8 font-display text-xl tabular-nums text-amber-900">{d.so}</span>
                  <span className="text-sm">
                    <span className="font-medium">{d.chu}</span>
                    {d.phu && <span className="text-fg-muted"> — {d.phu}</span>}
                  </span>
                  <span aria-hidden className="ml-auto text-fg-faint">›</span>
                </Link>
                <ul className="mt-1.5 flex flex-wrap gap-x-4 gap-y-1 text-sm sm:pl-11">
                  {d.con.map((c) => (
                    <li key={c.href + c.chu}>
                      <Link href={c.href} className="text-fg-muted underline underline-offset-2 hover:text-fg">
                        {c.chu}
                      </Link>
                    </li>
                  ))}
                  {d.so > d.con.length && <li className="text-fg-faint">+{d.so - d.con.length} nhà nữa</li>}
                </ul>
              </div>
            ) : (
            <Link
              key={d.href + d.chu}
              href={d.href}
              className="flex items-baseline gap-3 px-4 py-3 transition hover:bg-bg-soft"
            >
              <span className="min-w-8 font-display text-xl tabular-nums text-amber-900">{d.so}</span>
              <span className="text-sm">
                <span className="font-medium">{d.chu}</span>
                {d.phu && <span className="text-fg-muted"> — {d.phu}</span>}
              </span>
              <span aria-hidden className="ml-auto text-fg-faint">›</span>
            </Link>
            ),
          )}
        </div>
      )}
    </section>
  );
}
