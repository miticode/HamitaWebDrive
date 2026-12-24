import Link from "next/link";
import { tien } from "@/lib/constants";
import type { NguoiSoat, ViecSoat } from "@/lib/soatLuong";
import { Bang, Hang, O, type CotBang } from "../../_ui/Bang";
import { Chip } from "../../_ui/Chip";

/* Phần hiển thị của trang Soát lương — tách riêng để dựng thử được với dữ liệu giả. */

const COT_TONG = {
  nhanVien: { ten: "Nhân viên", chinh: true },
  soViec: { ten: "Số việc", phai: true },
  tien: { ten: "Tiền sản phẩm", phai: true },
  canXem: { ten: "Cần xem", phai: true },
} satisfies Record<string, CotBang>;

const COT = {
  ngay: { ten: "Xong ngày", lop: "whitespace-nowrap" },
  khach: { ten: "Khách", chinh: true },
  viec: { ten: "Việc" },
  tien: { ten: "Tiền", phai: true },
  ai: { ten: "Giao · bấm xong" },
  dau: { ten: "Cần xem" },
} satisfies Record<string, CotBang>;

/** "2026-12-09" → "09/12". */
const ngayNgan = (s: string | null) => (s ? `${s.slice(8, 10)}/${s.slice(5, 7)}` : "—");

function doiKy(nam: number, thang: number, buoc: number) {
  const d = new Date(Date.UTC(nam, thang - 1 + buoc, 1));
  return { nam: d.getUTCFullYear(), thang: d.getUTCMonth() + 1 };
}

export function XemSoat({
  ds,
  nam,
  thang,
  chiCanXem,
}: {
  ds: NguoiSoat[];
  nam: number;
  thang: number;
  chiCanXem: boolean;
}) {
  const maKyChu = `${nam}-${String(thang).padStart(2, "0")}`;
  const lk = (k: { nam: number; thang: number }, loc = chiCanXem) =>
    `/quan-ly/luong/soat?ky=${k.nam}-${String(k.thang).padStart(2, "0")}${loc ? "&loc=can-xem" : ""}`;
  const tongTien = ds.reduce((s, n) => s + n.tong, 0);
  const tongViec = ds.reduce((s, n) => s + n.viec.length, 0);
  const tongCanXem = ds.reduce((s, n) => s + n.canXem, 0);
  const canXem = (v: ViecSoat) => v.dau.some((d) => d.kieu !== "trung-tinh");

  return (
    <div>
      <p className="eyebrow">
        <Link href={`/quan-ly/luong?ky=${maKyChu}`} className="underline-offset-2 hover:underline">
          Bảng lương
        </Link>
      </p>
      <h1 className="mt-2 font-display text-[1.75rem] font-medium">Soát lương</h1>
      <p className="mt-2 max-w-2xl text-sm text-fg-muted">
        Từng việc được tính tiền sản phẩm trong tháng, của từng người. Việc có dấu{" "}
        <b className="text-fg">cần xem</b> là chỗ nên mở ra kiểm trước khi chốt kỳ. Rê chuột lên dấu để xem lý do.
      </p>

      <div className="mt-5 flex flex-wrap items-center gap-3">
        <span className="inline-flex items-center gap-1">
          <Link href={lk(doiKy(nam, thang, -1))} className="btn px-3" aria-label="Tháng trước">‹</Link>
          <span className="min-w-32 text-center font-medium tabular-nums">
            Tháng {String(thang).padStart(2, "0")}/{nam}
          </span>
          <Link href={lk(doiKy(nam, thang, 1))} className="btn px-3" aria-label="Tháng sau">›</Link>
        </span>
        <Link href={lk({ nam, thang }, !chiCanXem)} className="btn" aria-pressed={chiCanXem}>
          {chiCanXem ? "Hiện mọi việc" : `Chỉ việc cần xem (${tongCanXem})`}
        </Link>
      </div>

      <div className="mt-5 grid gap-3 sm:grid-cols-3">
        {(
          [
            ["Tiền sản phẩm cả tháng", `${tien(tongTien)}đ`],
            ["Số việc đã xong", String(tongViec)],
            ["Việc cần xem", String(tongCanXem)],
          ] as const
        ).map(([ten, v]) => (
          <div key={ten} className="rounded-md border border-line bg-bg-raised p-4">
            <p className="text-xs text-fg-muted">{ten}</p>
            <p className="mt-1 font-display text-xl tabular-nums">{v}</p>
          </div>
        ))}
      </div>

      <Bang
        lop="mt-5"
        cot={Object.values(COT_TONG)}
        trong={`Tháng ${String(thang).padStart(2, "0")}/${nam} chưa có việc nào được bấm xong.`}
      >
        {ds.map((n) => (
          <Hang key={n.ma || "-"}>
            <O cot={COT_TONG.nhanVien}>
              <a href={`#nv-${n.ma || "khong"}`} className="font-medium underline-offset-2 hover:underline">
                {n.ten}
              </a>
            </O>
            <O cot={COT_TONG.soViec} lop="tabular-nums">{n.viec.length}</O>
            <O cot={COT_TONG.tien} lop="tabular-nums">{tien(n.tong)}đ</O>
            <O cot={COT_TONG.canXem}>
              {n.canXem ? <Chip kieu="canh-bao">{n.canXem}</Chip> : <span className="text-fg-muted">—</span>}
            </O>
          </Hang>
        ))}
      </Bang>

      {ds.map((n) => {
        const viec = chiCanXem ? n.viec.filter(canXem) : n.viec;
        if (viec.length === 0) return null;
        return (
          <section key={n.ma || "-"} id={`nv-${n.ma || "khong"}`} className="mt-8 scroll-mt-20">
            <h2 className="flex flex-wrap items-baseline gap-x-3 font-display text-lg font-medium">
              {n.ten}
              <span className="text-sm font-normal text-fg-muted tabular-nums">
                {n.viec.length} việc · {tien(n.tong)}đ
              </span>
            </h2>
            <Bang lop="mt-3" cot={Object.values(COT)}>
              {viec.map((v) => (
                <Hang key={v.id}>
                  <O cot={COT.ngay} lop="tabular-nums">{ngayNgan(v.ngayHoanThanh)}</O>
                  <O cot={COT.khach}>
                    {v.hopDongId ? (
                      <Link href={`/quan-ly/hop-dong/${v.hopDongId}`} className="underline-offset-2 hover:underline">
                        {v.tenKhach ?? "Hợp đồng"}
                      </Link>
                    ) : (
                      <span className="text-fg-muted">Không gắn hợp đồng</span>
                    )}
                  </O>
                  <O cot={COT.viec}>
                    {v.loai ?? "—"}
                    {v.ngayChup && <span className="text-fg-muted"> · chụp {ngayNgan(v.ngayChup)}</span>}
                  </O>
                  <O cot={COT.tien} lop="tabular-nums">{tien(v.thanhTien)}đ</O>
                  <O cot={COT.ai} lop="text-fg-muted">
                    {v.nguoiGiao ?? "—"} · {v.nguoiXong ?? "—"}
                  </O>
                  <O cot={COT.dau}>
                    <span className="flex flex-wrap gap-1">
                      {v.dau.map((d) => (
                        <Chip key={d.chu} kieu={d.kieu} tieuDe={d.giaiThich}>
                          {d.chu}
                        </Chip>
                      ))}
                    </span>
                  </O>
                </Hang>
              ))}
            </Bang>
          </section>
        );
      })}
    </div>
  );
}
