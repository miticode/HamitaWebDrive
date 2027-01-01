import Link from "next/link";
import { redirect } from "next/navigation";
import { MUI_GIO, homNayStudio, tien } from "@/lib/constants";
import { batBuocDangNhap, laQuanTri } from "@/lib/phienNhanVien";
import { khoaCuaToi } from "@/lib/hopDongMayChu";
import { gioVN } from "@/lib/chamCongChung";
import { docChiTietLuong, type SoLuong } from "@/lib/chiTietLuong";
import { docChuaRaCa } from "@/lib/chamCong";
import { BaoChuaRaCa } from "../../TienTungNgay";
import { Bang, Hang, O, type CotBang } from "../../../_ui/Bang";

export const dynamic = "force-dynamic";

/*
  CHI TIẾT LƯƠNG MỘT NGƯỜI — anh yêu cầu 01/01/2027. Dữ liệu ở `chiTietLuong.ts`.

  QUYỀN: quản lý xem mọi người; người khác chỉ xem của CHÍNH MÌNH — chặn ở
  máy chủ bằng cách so mã trên đường dẫn với mã người đăng nhập, không chỉ
  giấu link (nguyên tắc 3). Lương là số nhạy cảm nhất của trang quản lý.

  Con số đầu trang lấy từ PHIẾU đã lưu nếu kỳ đã tính — đó là số sẽ trả.
  Các danh sách bên dưới luôn là dữ liệu hiện tại; lệch với phiếu thì nói rõ
  lệch bao nhiêu, chứ không im lặng hiện hai con số khác nhau.
*/

type Props = { params: Promise<{ ma: string }>; searchParams: Promise<{ ky?: string }> };

const COT_CC = {
  ngay: { ten: "Ngày", chinh: true, lop: "whitespace-nowrap" },
  vao: { ten: "Vào", phai: true },
  ra: { ten: "Ra", phai: true },
  gio: { ten: "Số giờ", phai: true },
  cong: { ten: "Công", phai: true },
  ghiChu: { ten: "Ghi chú", lop: "min-w-40" },
} satisfies Record<string, CotBang>;

const COT_VIEC = {
  ngay: { ten: "Ngày xong", lop: "whitespace-nowrap" },
  viec: { ten: "Việc", chinh: true },
  khach: { ten: "Khách", lop: "min-w-40" },
  tien: { ten: "Tiền", phai: true },
} satisfies Record<string, CotBang>;

const COT_TP = {
  ngay: { ten: "Ngày", lop: "whitespace-nowrap" },
  lyDo: { ten: "Lý do", chinh: true, lop: "min-w-48" },
  soTien: { ten: "Số tiền", phai: true },
} satisfies Record<string, CotBang>;

const THU = ["CN", "T2", "T3", "T4", "T5", "T6", "T7"];
/** "2027-01-05" → "T3 05/01". */
function ngayThu(s: string) {
  const d = new Date(`${s}T00:00:00Z`);
  return `${THU[d.getUTCDay()]} ${s.slice(8, 10)}/${s.slice(5, 7)}`;
}
const so = (n: number) => (Number.isInteger(n) ? String(n) : n.toLocaleString("vi-VN", { maximumFractionDigits: 2 }));

function doiKy(nam: number, thang: number, buoc: number) {
  const d = new Date(Date.UTC(nam, thang - 1 + buoc, 1));
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
}

export default async function ChiTietLuongPage({ params, searchParams }: Props) {
  const nguoi = await batBuocDangNhap();
  const quanTri = laQuanTri(nguoi);
  const ma = decodeURIComponent((await params).ma).trim();
  const sp = await searchParams;

  const toi = (khoaCuaToi(nguoi) ?? "").toLowerCase();
  if (!ma || (!quanTri && ma.toLowerCase() !== toi)) redirect("/quan-ly/luong");

  const m = /^(\d{4})-(\d{2})$/.exec(sp.ky ?? "");
  const homNay = homNayStudio();
  const { nam, thang } = m
    ? { nam: Number(m[1]), thang: Number(m[2]) }
    : { nam: Number(homNay.slice(0, 4)), thang: Number(homNay.slice(5, 7)) };
  const kyChu = `${String(thang).padStart(2, "0")}/${nam}`;
  const kyUrl = `${nam}-${String(thang).padStart(2, "0")}`;

  const [ct, chuaRaCa] = await Promise.all([
    docChiTietLuong(ma, nam, thang),
    docChuaRaCa(`${nam}-${String(thang).padStart(2, "0")}`, ma),
  ]);
  const chuaRa = new Set(chuaRaCa.map((c) => c.ngay));
  const so_ = ct.phieu ?? ct.hienTai;
  const lech = ct.phieu ? ct.hienTai.tongLuong - ct.phieu.tongLuong : 0;
  const lk = (k: string) => `/quan-ly/luong/nhan-vien/${encodeURIComponent(ma)}?ky=${k}`;

  return (
    <div>
      <Link href={`/quan-ly/luong?ky=${kyUrl}`} className="text-sm text-fg-muted hover:text-fg">
        ← Bảng lương
      </Link>
      <p className="eyebrow mt-4">Chi tiết lương</p>
      <h1 className="mt-2 font-display text-[1.75rem] font-medium">{ct.ten ?? ct.maNV}</h1>
      <p className="mt-1 text-sm text-fg-muted">
        {[ct.phongBan, `mã ${ct.maNV}`].filter(Boolean).join(" · ")}
      </p>

      <div className="mt-5 flex flex-wrap items-center gap-3">
        <span className="inline-flex items-center gap-1">
          <Link href={lk(doiKy(nam, thang, -1))} className="btn px-3" aria-label="Kỳ trước">‹</Link>
          <span className="min-w-32 text-center font-medium tabular-nums">Tháng {kyChu}</span>
          <Link href={lk(doiKy(nam, thang, 1))} className="btn px-3" aria-label="Kỳ sau">›</Link>
        </span>
        {ct.daChot && ct.phieu ? (
          <span className="rounded-full border border-emerald-600/40 bg-emerald-50 px-3 py-1 text-xs text-emerald-800">
            Đã chốt
          </span>
        ) : ct.phieu ? (
          <span className="rounded-full border border-line px-3 py-1 text-xs text-fg-muted">Theo bảng lương đã tính</span>
        ) : (
          <span className="rounded-full border border-amber-300 bg-amber-50 px-3 py-1 text-xs text-amber-900">
            Tạm tính — kỳ chưa tính lương
          </span>
        )}
      </div>

      {lech !== 0 && (
        <p className="mt-4 rounded-md border border-amber-300 bg-amber-50 px-3 py-2 text-sm text-amber-900">
          Dữ liệu đã đổi sau lần tính lương: theo các dòng bên dưới thì tổng lương là{" "}
          <b className="tabular-nums">{tien(ct.hienTai.tongLuong)}đ</b>, {lech > 0 ? "hơn" : "kém"} phiếu{" "}
          <b className="tabular-nums">{tien(Math.abs(lech))}đ</b>.{" "}
          {ct.daChot
            ? "Kỳ đã chốt nên phiếu giữ nguyên số đã chốt; các danh sách bên dưới là dữ liệu hiện tại (việc tích xong sau khi chốt, việc sửa sau đó…)."
            : quanTri
              ? "Bấm “Tính lại kỳ này” ở trang Bảng lương để phiếu dùng số mới."
              : "Quản lý sẽ tính lại trước khi chốt lương."}
        </p>
      )}

      {/* Chưa bấm ra ca = chưa tính công — nói ngay trên đầu, trước phiếu (01/01/2027). */}
      {chuaRaCa.length > 0 && <BaoChuaRaCa ds={chuaRaCa} homNay={homNay} />}

      <PhieuLuong so={so_} ct={ct} />

      <section className="mt-10">
        <h2 className="font-display text-xl font-medium">
          Chấm công
          <span className="ml-2 text-sm font-normal text-fg-muted tabular-nums">
            {so(ct.hienTai.soNgayLam)} công · {so(ct.hienTai.soGioLam)} giờ
          </span>
        </h2>
        <Bang lop="mt-3" cot={Object.values(COT_CC)} trong={`Chưa có ngày chấm công nào trong tháng ${kyChu}.`}>
          {ct.chamCong.map((c) => (
            <Hang key={c.id} lop="align-top">
              <O cot={COT_CC.ngay} lop="tabular-nums">{ngayThu(c.ngay)}</O>
              <O cot={COT_CC.vao} lop="tabular-nums">{gioVN(c.gioVao, MUI_GIO)}</O>
              <O cot={COT_CC.ra} lop={`tabular-nums ${c.gioRa ? "" : "font-medium text-red-700"}`}>
                {c.gioRa ? gioVN(c.gioRa, MUI_GIO) : "chưa bấm ra ca"}
              </O>
              <O cot={COT_CC.gio} lop="tabular-nums">{c.soGio ? so(Math.round(c.soGio * 100) / 100) : "—"}</O>
              <O cot={COT_CC.cong} lop="tabular-nums font-medium">
                {chuaRa.has(c.ngay) ? <span className="text-red-700">0 · chưa tính</span> : so(c.soNgayCong)}
              </O>
              <O cot={COT_CC.ghiChu} lop="text-fg-muted">
                {[c.trangThai, c.ghiChu].filter(Boolean).join(" · ") || "—"}
              </O>
            </Hang>
          ))}
        </Bang>
      </section>

      <section className="mt-10">
        <h2 className="font-display text-xl font-medium">
          Việc đã xong
          <span className="ml-2 text-sm font-normal text-fg-muted tabular-nums">
            {ct.viec.length} việc · {tien(ct.hienTai.luongSP)}đ
          </span>
        </h2>
        <Bang lop="mt-3" cot={Object.values(COT_VIEC)} trong={`Chưa có việc nào xong trong tháng ${kyChu}.`}>
          {ct.viec.map((v) => (
            <Hang key={v.id} lop="align-top">
              <O cot={COT_VIEC.ngay} lop="tabular-nums text-fg-muted">{ngayThu(v.ngay)}</O>
              <O cot={COT_VIEC.viec}>
                {v.loai ?? "—"}
                {v.laPhatSinh && <span className="ml-1.5 text-xs text-fg-faint">phát sinh</span>}
              </O>
              <O cot={COT_VIEC.khach}>
                {v.tenKhach ? (
                  quanTri && v.hopDongId ? (
                    <Link href={`/quan-ly/hop-dong/${v.hopDongId}`} className="underline-offset-2 hover:underline">
                      {v.tenKhach}
                    </Link>
                  ) : (
                    v.tenKhach
                  )
                ) : (
                  <span className="text-fg-faint">—</span>
                )}
              </O>
              <O cot={COT_VIEC.tien} lop="tabular-nums">
                {v.soLuong !== 1 && v.soLuong > 0 && (
                  <span className="mr-1.5 text-xs text-fg-faint">
                    {so(v.soLuong)} × {tien(v.donGia)}
                  </span>
                )}
                {tien(v.thanhTien)}đ
              </O>
            </Hang>
          ))}
        </Bang>
      </section>

      <section className="mt-10">
        <h2 className="font-display text-xl font-medium">
          Thưởng / phạt
          {ct.thuongPhat.length > 0 && (
            <span className="ml-2 text-sm font-normal text-fg-muted tabular-nums">
              thưởng {tien(ct.hienTai.thuong)}đ · phạt {tien(ct.hienTai.phat)}đ
            </span>
          )}
        </h2>
        <Bang lop="mt-3" cot={Object.values(COT_TP)} trong="Kỳ này không có khoản thưởng/phạt nào.">
          {ct.thuongPhat.map((d) => (
            <Hang key={d.id} lop="align-top">
              <O cot={COT_TP.ngay} lop="tabular-nums text-fg-muted">{d.ngay ? ngayThu(d.ngay) : "—"}</O>
              <O cot={COT_TP.lyDo}>
                {d.dienGiai ?? (d.phat ? "Phạt" : "Thưởng")}
                {(d.soLan ?? 1) !== 1 && d.mucTien != null && (
                  <span className="block text-xs text-fg-faint tabular-nums">
                    {tien(d.mucTien)}đ × {so(d.soLan ?? 1)} lần
                  </span>
                )}
                {d.ghiChu && <span className="block text-xs text-fg-faint">{d.ghiChu}</span>}
              </O>
              <O cot={COT_TP.soTien} lop={`tabular-nums font-medium ${d.phat ? "text-amber-800" : "text-emerald-700"}`}>
                {d.phat ? "−" : "+"}
                {tien(d.soTien)}đ
              </O>
            </Hang>
          ))}
        </Bang>
      </section>
    </div>
  );
}

/*
  PHIẾU LƯƠNG dạng cộng trừ từng dòng, như tờ phiếu giấy: người ta dò từ trên
  xuống và thấy ngay con số cuối từ đâu mà ra. Lương tháng ghi kèm phép tính
  (lương cứng ÷ ngày công chuẩn × ngày công) vì đó là câu hay bị hỏi nhất.
*/
function PhieuLuong({
  so: s,
  ct,
}: {
  so: SoLuong;
  ct: { ngayCongThang: number; luongCung: { nguon: string; ky: string | null }; viec: unknown[]; thuongPhat: { phat: boolean }[] };
}) {
  const nguonLC =
    ct.luongCung.nguon === "da-khai"
      ? "đã khai"
      : ct.luongCung.nguon === "lich-su"
        ? `theo kỳ ${ct.luongCung.ky ?? "gần nhất"}`
        : "chưa khai";
  const dong: { nhan: string; phu?: string; tien: number; dau?: "+" | "−" | "="; dam?: boolean; canh?: boolean }[] = [
    {
      nhan: "Lương tháng (theo công)",
      phu: `${tien(s.luongCung)}đ ÷ ${ct.ngayCongThang} × ${so(s.soNgayLam)} công`,
      tien: s.luongThang,
    },
    { nhan: "Lương sản phẩm", phu: `${ct.viec.length} việc đã xong`, tien: s.luongSP, dau: "+" },
    { nhan: "Thưởng", phu: `${ct.thuongPhat.filter((d) => !d.phat).length} khoản`, tien: s.thuong, dau: "+" },
    { nhan: "Phạt", phu: `${ct.thuongPhat.filter((d) => d.phat).length} khoản`, tien: s.phat, dau: "−" },
    { nhan: "Tổng lương", tien: s.tongLuong, dau: "=", dam: true },
    { nhan: "Tạm ứng", tien: s.tamUng, dau: "−" },
    { nhan: "Thực lãnh", tien: s.thucLanh, dau: "=", dam: true },
    { nhan: "Đã trả", tien: s.daThanhToan, dau: "−" },
    { nhan: "Còn lại phải trả", tien: s.conLai, dau: "=", dam: true, canh: s.conLai > 0 },
  ];
  return (
    <div className="mt-6 grid gap-4 lg:grid-cols-[1fr_1.4fr]">
      <div className="grid content-start gap-3 sm:grid-cols-3 lg:grid-cols-1">
        {[
          ["Lương cứng", `${tien(s.luongCung)}đ`, s.luongCung > 0 ? nguonLC : "chưa khai — lương tháng ra 0"],
          ["Ngày công", so(s.soNgayLam), `trên ${ct.ngayCongThang} ngày chuẩn`],
          ["Giờ công", so(s.soGioLam), "tổng giờ chấm trong tháng"],
        ].map(([ten, v, phu]) => (
          <div key={ten} className="rounded-md border border-line bg-bg-raised p-4">
            <p className="text-xs text-fg-muted">{ten}</p>
            <p className="mt-1 font-display text-xl tabular-nums">{v}</p>
            <p className={`mt-0.5 text-xs ${s.luongCung <= 0 && ten === "Lương cứng" ? "text-amber-800" : "text-fg-faint"}`}>{phu}</p>
          </div>
        ))}
      </div>
      <div className="overflow-hidden rounded-md border border-line bg-bg-raised">
        {dong.map((d) => (
          <div
            key={d.nhan}
            className={`flex items-baseline justify-between gap-4 px-4 py-2.5 ${d.dau === "=" ? "border-t border-line bg-bg-soft" : ""}`}
          >
            <span className="min-w-0">
              <span className={d.dam ? "font-medium" : ""}>
                <span className="mr-2 inline-block w-3 text-fg-faint">{d.dau ?? ""}</span>
                {d.nhan}
              </span>
              {d.phu && <span className="ml-5 block text-xs text-fg-faint tabular-nums sm:ml-2 sm:inline">{d.phu}</span>}
            </span>
            <span
              className={`shrink-0 tabular-nums ${d.dam ? "font-display text-lg" : ""} ${d.canh ? "text-amber-800" : ""} ${d.tien === 0 && !d.dam ? "text-fg-faint" : ""}`}
            >
              {tien(d.tien)}đ
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}
