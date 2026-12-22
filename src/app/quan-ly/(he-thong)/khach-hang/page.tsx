import Link from "next/link";
import { getPrisma } from "@/lib/db";
import { tien } from "@/lib/constants";
import { batBuocDangNhap, batBuocQuyen, lapHopDong, laQuanTri, xemTienVaKhach } from "@/lib/phienNhanVien";
import { boDau } from "@/lib/dichVuChung";
import { ngayVN } from "@/lib/hopDongChung";
import { BangDongBo } from "../hop-dong/BangDongBo";
import { NutThemKhach } from "./FormKhach";
import { Bang, Hang, O, type CotBang } from "../_ui/Bang";
import { BieuTuongTrang } from "../_ui/BieuTuongTrang";
import { ChipLoc } from "../_ui/ThanhLoc";
import { TenKhach } from "../_ui/TenKhach";
import { OTimTuDong } from "@/components/OTimTuDong";

export const dynamic = "force-dynamic";

const COT = {
  ten: { ten: "Tên", chinh: true },
  dienThoai: { ten: "Điện thoại" },
  tinh: { ten: "Tỉnh" },
  soHD: { ten: "Hợp đồng", phai: true },
  ganNhat: { ten: "Gần nhất" },
  tong: { ten: "Tổng các HĐ", phai: true },
  no: { ten: "Còn nợ", phai: true },
} satisfies Record<string, CotBang>;

type Props = { searchParams: Promise<{ q?: string; loc?: string; so?: string }> };

const MOI_LUOT = 100;

/**
 * Danh sách khách — bản chép từ AppSheet. Xếp theo hợp đồng gần nhất: khách
 * vừa đặt tuần này là người sale hay cần tra nhất.
 */
export default async function KhachHangPage({ searchParams }: Props) {
  const nguoi = await batBuocDangNhap();
  // Tiền và số điện thoại của hàng trăm nhà khách: chỉ quản lý (anh chốt 21/09/2026).
  batBuocQuyen(xemTienVaKhach(nguoi));
  const sp = await searchParams;
  const q = (sp.q ?? "").trim();
  const loc = sp.loc === "no" || sp.loc === "chua-hd" ? sp.loc : "";
  const so = Math.max(MOI_LUOT, Math.floor(Number(sp.so)) || MOI_LUOT);

  const tatCa = await getPrisma().khachHang.findMany({
    where: { matBenAppSheet: null },
    select: {
      id: true,
      ten: true,
      soDienThoai: true,
      tinh: true,
      taoLuc: true,
      hopDong: { where: { matBenAppSheet: null }, select: { tongTien: true, conLai: true, ngayDat: true } },
    },
  });

  const dong = tatCa
    .map((k) => {
      const ganNhat = k.hopDong.reduce<string | null>((m, h) => (h.ngayDat && (!m || h.ngayDat > m) ? h.ngayDat : m), null);
      return {
        ...k,
        soHD: k.hopDong.length,
        tong: k.hopDong.reduce((s, h) => s + h.tongTien, 0),
        no: k.hopDong.reduce((s, h) => s + Math.max(0, h.conLai), 0),
        ganNhat,
        // Khách chưa có hợp đồng xếp theo ngày tạo, cùng thang "YYYY-MM-DD".
        khoaXep: ganNhat ?? k.taoLuc.toISOString().slice(0, 10),
      };
    })
    .sort((a, b) => b.khoaXep.localeCompare(a.khoaXep));

  const tim = boDau(q);
  const soQ = q.replace(/\D/g, "");
  const ds = dong.filter(
    (k) =>
      (loc !== "no" || k.no > 0) &&
      (loc !== "chua-hd" || k.soHD === 0) &&
      (!q || boDau(k.ten).includes(tim) || (soQ.length >= 3 && (k.soDienThoai ?? "").includes(soQ))),
  );
  const hien = ds.slice(0, so);

  const link = (thay: Record<string, string>) => {
    const p = new URLSearchParams({ q, loc, ...thay });
    for (const [k, v] of [...p.entries()]) if (!v) p.delete(k);
    return `/quan-ly/khach-hang?${p}`;
  };
  return (
    <div>
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="flex items-center gap-3.5 font-display text-[1.75rem] font-medium">
            <BieuTuongTrang />
            Khách hàng{" "}
            <span className="rounded-full bg-[var(--sac-nhat)] px-2.5 py-0.5 text-base font-semibold text-[var(--sac)] tabular-nums">{ds.length}</span>
          </h1>
        </div>
        {lapHopDong(nguoi) && <NutThemKhach />}
      </div>
      <BangDongBo quanTri={laQuanTri(nguoi)} />

      <div className="mt-5 flex flex-wrap items-center gap-2">
        {/*
          Tìm ngay khi gõ (anh yêu cầu 22/12/2026) — thay cho nút Tìm của đợt
          soát UX P1-1. Cái gốc P1-1 muốn chữa vẫn được chữa: trước đó gõ xong
          không có gì xảy ra, người quen điện thoại ngồi chờ; nay ngừng gõ là
          danh sách tự lọc, khỏi cần nút.
        */}
        <form action="/quan-ly/khach-hang" className="flex w-full gap-2 sm:w-auto">
          {loc && <input type="hidden" name="loc" value={loc} />}
          <OTimTuDong
            id="tim-khach"
            name="q"
            defaultValue={q}
            placeholder="Tìm tên hoặc số điện thoại…"
            className="min-w-0 flex-1 sm:w-56 sm:flex-none"
          />
          {q && (
            <Link href={link({ q: "" })} className="btn" aria-label="Bỏ tìm">
              Bỏ
            </Link>
          )}
        </form>
        {/* ChipLoc dùng chung: chip bật mang sắc trang, viền chip tắt ≥ 3:1. */}
        <ChipLoc href={link({ loc: "" })} bat={!loc}>Tất cả</ChipLoc>
        <ChipLoc href={link({ loc: "no" })} bat={loc === "no"}>Còn nợ</ChipLoc>
        <ChipLoc href={link({ loc: "chua-hd" })} bat={loc === "chua-hd"}>Chưa có hợp đồng</ChipLoc>
      </div>

      <Bang
        lop="mt-5"
        cot={Object.values(COT)}
        trong={
          q || loc ? (
            <>
              Không có khách nào khớp.{" "}
              <Link href="/quan-ly/khach-hang" className="text-accent underline underline-offset-2">
                Bỏ lọc
              </Link>
            </>
          ) : (
            "Chưa có khách nào. Bấm “Thêm khách” để ghi nhà đầu tiên."
          )
        }
      >
        {hien.map((k) => (
          <Hang key={k.id} lop="transition hover:bg-bg-soft">
            <O cot={COT.ten}>
              <TenKhach ten={k.ten}>
                <Link href={`/quan-ly/khach-hang/${k.id}`} className="font-medium hover:text-accent">
                  {k.ten}
                </Link>
              </TenKhach>
            </O>
            <O cot={COT.dienThoai} lop="whitespace-nowrap tabular-nums">
              {k.soDienThoai ? (
                <a href={`tel:${k.soDienThoai}`} className="font-medium text-[var(--sac)] hover:underline">
                  {k.soDienThoai}
                </a>
              ) : (
                "—"
              )}
            </O>
            <O cot={COT.tinh} lop="whitespace-nowrap text-fg-muted">
              {k.tinh ?? "—"}
            </O>
            {/* Số hợp đồng: viên màu đồng (sắc "hợp đồng"); 0 thì để mờ —
                đó là khách chưa chốt, đã có nút lọc riêng. */}
            <O cot={COT.soHD} lop="tabular-nums">
              {k.soHD ? (
                <span
                  data-sac="hop-dong"
                  className="inline-flex min-w-6 justify-center rounded-full bg-[var(--sac-nhat)] px-2 py-0.5 text-xs font-semibold text-[var(--sac)]"
                >
                  {k.soHD}
                </span>
              ) : (
                <span className="text-fg-faint">0</span>
              )}
            </O>
            <O cot={COT.ganNhat} lop="whitespace-nowrap text-fg-muted tabular-nums">
              {ngayVN(k.ganNhat) || "—"}
            </O>
            <O cot={COT.tong} lop="whitespace-nowrap tabular-nums">
              {k.soHD ? (
                <span data-sac="tien" className="font-medium text-[var(--sac)]">{tien(k.tong)}đ</span>
              ) : (
                <span className="text-fg-faint">—</span>
              )}
            </O>
            <O
              cot={COT.no}
              lop={`whitespace-nowrap tabular-nums ${k.no > 0 ? "font-medium text-amber-800" : "text-fg-faint"}`}
            >
              {k.no > 0 ? `${tien(k.no)}đ` : "—"}
            </O>
          </Hang>
        ))}
      </Bang>

      {ds.length > hien.length && (
        <p className="mt-3 text-sm text-fg-muted">
          Đang hiện <span className="tabular-nums">{hien.length}/{ds.length}</span>.{" "}
          <Link href={link({ so: String(so + MOI_LUOT) })} className="text-accent underline underline-offset-2">Xem thêm</Link>
        </p>
      )}
    </div>
  );
}
