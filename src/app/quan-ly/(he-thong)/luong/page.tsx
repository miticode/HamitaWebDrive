import Link from "next/link";
import { getPrisma } from "@/lib/db";
import { MUI_GIO, homNayStudio, tien } from "@/lib/constants";
import { batBuocDangNhap, laQuanTri } from "@/lib/phienNhanVien";
import { khoaCuaToi, tenNV, tenTheoMaNV } from "@/lib/hopDongMayChu";
import { docDanhGiaKy, docLuongCung, docViecSauChot, maKy, tienTheoNgay, tinhThuKyLuong } from "@/lib/luong";
import { docChuaRaCa } from "@/lib/chamCong";
import { TienTungNgay } from "./TienTungNgay";
import { NutChotKy, NutTinhLuong, SuaTien } from "./NutLuong";
import { NutGhiThuongPhat, NutXoaThuongPhat, SuaLuongCung } from "./ThuongPhat";
import { Bang, Hang, O, type CotBang } from "../_ui/Bang";

export const dynamic = "force-dynamic";

/*
  Hai cột đầu và cuối chỉ quản lý thấy — người thường chỉ xem phiếu lương của
  chính mình nên không cần cột tên, và cũng không sửa tay được. Khai theo tên
  để bỏ cột không làm trượt nhãn.

  Bảng mười cột, gần như toàn số: đây là bảng khổ nhất trên điện thoại trước
  khi có thẻ.

  ĐỦ MỌI ĐẦU LƯƠNG — anh yêu cầu 01/01/2027 ("hiển thị tất cả các đầu lương
  ra như: giờ công, lương sp"). Thêm lương cứng, giờ công, đã trả: ba số có
  sẵn trong phiếu mà trước đây không hiện, muốn biết phải mở AppSheet.
*/
const COT = {
  nhanVien: { ten: "Nhân viên", chinh: true },
  luongCung: { ten: "Lương cứng", phai: true },
  ngayCong: { ten: "Ngày công", phai: true },
  gioCong: { ten: "Giờ công", phai: true },
  luongThang: { ten: "Lương tháng", phai: true },
  sanPham: { ten: "Lương SP", phai: true },
  thuong: { ten: "Thưởng", phai: true },
  phat: { ten: "Phạt", phai: true },
  tong: { ten: "Tổng", phai: true },
  tamUng: { ten: "Tạm ứng", phai: true },
  thucLanh: { ten: "Thực lãnh", phai: true },
  daTra: { ten: "Đã trả", phai: true },
  conLai: { ten: "Còn lại", phai: true },
  suaTay: { ten: "Sửa tay", phai: true, rong: true },
} satisfies Record<string, CotBang>;

/* Bảng thưởng/phạt của kỳ — chỉ quản lý (21/12/2026). */
const COT_TP = {
  ngay: { ten: "Ngày", lop: "whitespace-nowrap" },
  nhanVien: { ten: "Nhân viên", chinh: true },
  lyDo: { ten: "Lý do", lop: "min-w-48" },
  soTien: { ten: "Số tiền", phai: true },
  viec: { ten: "", phai: true, rong: true },
} satisfies Record<string, CotBang>;

/* Bảng lương cứng — chỉ quản lý (21/12/2026). */
const COT_LC = {
  nhanVien: { ten: "Nhân viên", chinh: true },
  dangDung: { ten: "Lương cứng đang dùng", phai: true },
  sua: { ten: "", phai: true, rong: true },
} satisfies Record<string, CotBang>;

/** "2026-12-09" → "09/12". */
const ngayNgan = (s: string | null) => (s ? `${s.slice(8, 10)}/${s.slice(5, 7)}` : "—");

type Props = { searchParams: Promise<{ ky?: string }> };

function kyNay(): { nam: number; thang: number } {
  const p = Object.fromEntries(
    new Intl.DateTimeFormat("en-GB", { timeZone: MUI_GIO, year: "numeric", month: "2-digit" })
      .formatToParts(new Date())
      .map((x) => [x.type, x.value]),
  );
  return { nam: Number(p.year), thang: Number(p.month) };
}

function doiKy(nam: number, thang: number, buoc: number) {
  const d = new Date(Date.UTC(nam, thang - 1 + buoc, 1));
  return { nam: d.getUTCFullYear(), thang: d.getUTCMonth() + 1 };
}

/**
 * LƯƠNG — thêm 13/11/2026 (`KE-HOACH-CRM.md` đợt 5).
 *
 * QUYỀN: quản lý xem cả tiệm; người khác CHỈ xem phiếu lương của chính mình.
 * Chặn bằng câu truy vấn chứ không bằng việc giấu bảng — nguyên tắc 3.
 *
 * Công thức và nguồn từng con số nằm ở `src/lib/luong.ts`, đo ngược từ 341
 * dòng thật bên AppSheet chứ không đoán.
 */
export default async function LuongPage({ searchParams }: Props) {
  const nguoi = await batBuocDangNhap();
  const quanTri = laQuanTri(nguoi);
  const sp = await searchParams;

  const m = /^(\d{4})-(\d{2})$/.exec(sp.ky ?? "");
  const { nam, thang } = m ? { nam: Number(m[1]), thang: Number(m[2]) } : kyNay();
  const ky = maKy(nam, thang);

  /*
    TIỀN CỦA CHÍNH NGƯỜI ĐANG XEM, CHIA THEO TỪNG NGÀY.

    Bản đầu (24/11/2026) chỉ là một phép đếm gộp: tổng tiền đầu việc đã xong
    trong tháng, đúng một con số. Anh yêu cầu 01/12/2026 cho theo dõi được
    "tiền của mình qua từng ngày", nên nay gọi `tienTheoNgay` — gom cả ba
    nguồn (công, việc, thưởng/phạt) về từng ngày, cùng công thức với bảng
    lương tháng để hai nơi không bao giờ ra hai số.

    Ghi chú cũ vẫn đúng và vẫn là lý do khối này tồn tại:

    Phiếu lương bên dưới chỉ có khi quản lý đã bấm tính kỳ; trước lúc đó người
    làm xong cả tháng vẫn không biết mình được bao nhiêu. Khối này đọc thẳng
    từ đầu việc đã đánh dấu xong nên có ngay sau mỗi lần tick.

    Cùng phép lọc với `tinhThuKyLuong` (ngày hoàn thành trong tháng, gom theo
    người phụ trách), nên hai con số khớp nhau — khác chăng là phiếu đã chốt
    giữ con số của lúc chốt, còn khối này luôn là hiện tại.

    Chỉ hỏi ĐÚNG MÌNH người đang đăng nhập: một phép đếm gọn, không kéo bảng
    việc cả tiệm về rồi lọc ở đây (nguyên tắc 53, và nguyên tắc 3).
  */
  const khoaToi = khoaCuaToi(nguoi);

  const prisma = getPrisma();
  const [kyLuong, dong, bangTen, tienNgay, danhGia, luongCung, sauChot, chuaRaCa] = await Promise.all([
    prisma.kyLuong.findFirst({ where: { maAppSheet: ky } }),
    prisma.luongNhanVien.findMany({
      where: {
        kyLuong: ky,
        matBenAppSheet: null,
        /* Người thường chỉ thấy dòng của chính mình. */
        /* Xem chú thích cùng lỗi ở `don-tu/page.tsx`: byte NUL làm Postgres nổ. */
        ...(quanTri
          ? {}
          : nguoi.maNV
            ? { maNV: { equals: nguoi.maNV, mode: "insensitive" as const } }
            : { id: "khong-bao-gio-khop" }),
      },
      orderBy: { tongLuong: "desc" },
    }),
    tenTheoMaNV(),
    khoaToi ? tienTheoNgay(khoaToi, nam, thang) : null,
    /* Thưởng/phạt và lương cứng: số nhạy cảm, chỉ đọc khi là quản lý. */
    quanTri ? docDanhGiaKy(nam, thang) : [],
    quanTri ? docLuongCung() : [],
    /* Việc tích xong SAU khi kỳ này chốt — anh chọn 30/12/2026, xem `docViecSauChot`. */
    quanTri ? docViecSauChot(ky) : [],
    /* Ai có ngày vào ca mà chưa bấm ra ca — để ô Ngày công nói vì sao thiếu (01/01/2027). */
    quanTri ? docChuaRaCa(`${nam}-${String(thang).padStart(2, "0")}`) : [],
  ]);
  const chuaRaTheoNV = new Map<string, string[]>();
  for (const c of chuaRaCa) {
    const k = c.maNV.toLowerCase();
    chuaRaTheoNV.set(k, [...(chuaRaTheoNV.get(k) ?? []), c.ngay]);
  }

  const daChot = !!kyLuong?.daChot;

  /*
    KỲ CHƯA TÍNH THÌ HIỆN SỐ TẠM TÍNH — 01/01/2027. Trước đó bảng trống trơn
    tới lúc quản lý bấm "Tính kỳ này", nên giữa tháng không ai xem được ai
    đang bao nhiêu. Tính thử bằng đúng `tinhThuKyLuong` (không ghi gì), gắn
    nhãn "tạm tính" rõ ràng; bấm nút vẫn là bước lưu phiếu như cũ.
  */
  const tamTinh = quanTri && !kyLuong ? await tinhThuKyLuong(nam, thang) : [];
  const hang = dong.length
    ? dong.map((d) => ({ ...d, tamTinh: false }))
    : tamTinh.map((d) => ({
        ...d,
        id: null as string | null,
        daThanhToan: 0,
        conLai: d.thucLanh,
        tamTinh: true,
      }));
  const lkNV = (ma: string | null) =>
    `/quan-ly/luong/nhan-vien/${encodeURIComponent(ma ?? "")}?ky=${nam}-${String(thang).padStart(2, "0")}`;
  const truoc = doiKy(nam, thang, -1);
  const sau = doiKy(nam, thang, 1);
  const lk = (k: { nam: number; thang: number }) =>
    `/quan-ly/luong?ky=${k.nam}-${String(k.thang).padStart(2, "0")}`;

  const tong = (f: (d: (typeof hang)[number]) => number) => hang.reduce((s, d) => s + f(d), 0);

  return (
    <div>
      <p className="eyebrow">Nhân sự</p>
      <h1 className="mt-2 font-display text-[1.75rem] font-medium">
        {quanTri ? "Bảng lương" : "Phiếu lương của tôi"}
      </h1>

      <div className="mt-5 flex flex-wrap items-center gap-3">
        <span className="inline-flex items-center gap-1">
          <Link href={lk(truoc)} className="btn px-3" aria-label="Kỳ trước">‹</Link>
          <span className="min-w-32 text-center font-medium tabular-nums">Tháng {String(thang).padStart(2, "0")}/{nam}</span>
          <Link href={lk(sau)} className="btn px-3" aria-label="Kỳ sau">›</Link>
        </span>
        {daChot && (
          <span className="rounded-full border border-emerald-600/40 bg-emerald-50 px-3 py-1 text-xs text-emerald-800">
            Đã chốt
          </span>
        )}
        {quanTri && (
          <>
            <NutTinhLuong nam={nam} thang={thang} daCo={!!kyLuong} />
            {!!kyLuong && <NutChotKy nam={nam} thang={thang} daChot={daChot} />}
            {/* Xem lại từng việc trước khi chốt — anh yêu cầu 24/12/2026, xem `soatLuong.ts`. */}
            <Link href={`/quan-ly/luong/soat?ky=${nam}-${String(thang).padStart(2, "0")}`} className="btn">
              Soát việc trong tháng
            </Link>
          </>
        )}
      </div>

      {/*
        Cảnh báo đứng TRƯỚC mọi con số: phiếu đã chốt bên dưới thiếu đúng số
        tiền này, đọc phiếu trước rồi mới thấy cảnh báo là trả lương sai rồi.
      */}
      {sauChot.length > 0 && (
        <div id="viec-sau-chot" className="mt-5 scroll-mt-20 rounded-md border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900">
          <p className="font-medium">
            {sauChot.length} việc tích xong sau khi kỳ này chốt —{" "}
            <span className="tabular-nums">{tien(sauChot.reduce((s, v) => s + v.tien, 0))}đ</span> chưa nằm
            trong phiếu lương.
          </p>
          <ul className="mt-2 grid gap-1">
            {sauChot.map((v) => (
              <li key={v.viecId} className="flex flex-wrap gap-x-2 tabular-nums">
                <span className="font-medium">{tenNV(bangTen, v.maNV) ?? "Chưa rõ người"}</span>
                <span>· {v.viec}</span>
                <span>· chụp {v.ngay.slice(8, 10)}/{v.ngay.slice(5, 7)}</span>
                <span>· {tien(v.tien)}đ</span>
              </li>
            ))}
          </ul>
          <p className="mt-2 text-xs">
            Muốn trả trong kỳ này: bấm <b>Mở lại kỳ</b> → <b>Tính lại kỳ này</b> → <b>Chốt kỳ</b>. Chốt lại
            xong thì cảnh báo này tự hết.
          </p>
        </div>
      )}

      {tienNgay && <TienTungNgay du={tienNgay} thang={thang} nam={nam} />}

      {/* Người thường: phiếu của mình chỉ có một dòng — lối sang chi tiết đặt ngay đây. */}
      {!quanTri && khoaToi && (
        <p className="mt-4">
          <Link href={lkNV(khoaToi)} className="btn">Xem chi tiết lương của tôi</Link>
        </p>
      )}

      {tamTinh.length > 0 && (
        <p className="mt-5 rounded-md border border-amber-300 bg-amber-50 px-3 py-2 text-sm text-amber-900">
          Kỳ {ky} chưa tính lương — bảng dưới là <b>số tạm tính</b> theo chấm công, đầu việc và thưởng/phạt
          hiện có, chưa lưu thành phiếu. Bấm &ldquo;Tính kỳ này&rdquo; để lưu và nhập tạm ứng.
        </p>
      )}

      {quanTri && hang.length > 0 && (
        <div className="mt-5 grid gap-3 sm:grid-cols-4">
          {[
            ["Lương tháng", tong((d) => d.luongThang)],
            ["Lương sản phẩm", tong((d) => d.luongSP)],
            ["Thưởng − phạt", tong((d) => d.thuong - d.phat)],
            ["Tổng phải trả", tong((d) => d.thucLanh)],
          ].map(([ten, v], i) => (
            <div
              key={ten as string}
              className={`rounded-md p-4 ${i === 3 ? "border-2 border-accent/40 bg-accent-soft/40" : "border border-line bg-bg-raised"}`}
            >
              <p className="text-xs text-fg-muted">{ten as string}</p>
              <p className="mt-1 font-display text-xl tabular-nums">{tien(v as number)}đ</p>
            </div>
          ))}
        </div>
      )}

      <Bang
        lop="mt-5"
        cot={[
          ...(quanTri ? [COT.nhanVien] : []),
          COT.luongCung,
          COT.ngayCong,
          COT.gioCong,
          COT.luongThang,
          COT.sanPham,
          COT.thuong,
          COT.phat,
          COT.tong,
          COT.tamUng,
          COT.thucLanh,
          COT.daTra,
          COT.conLai,
          ...(quanTri ? [COT.suaTay] : []),
        ]}
        trong={
          quanTri
            ? `Kỳ ${ky} chưa có bảng lương. Bấm “Tính kỳ này” để web tính từ chấm công, đầu việc và đánh giá.`
            : `Chưa có phiếu lương tháng ${String(thang).padStart(2, "0")}/${nam} của anh/chị.`
        }
      >
        {hang.map((d) => (
          <Hang key={d.id ?? d.maNV} lop="align-top transition hover:bg-bg-soft">
            {quanTri && (
              <O cot={COT.nhanVien} lop="whitespace-nowrap">
                {/* Bấm tên mở chi tiết lương — anh yêu cầu 01/01/2027. */}
                <Link href={lkNV(d.maNV)} className="font-medium underline-offset-2 hover:underline">
                  {tenNV(bangTen, d.maNV) ?? "—"}
                </Link>
                {d.phongBan && <span className="block text-xs text-fg-faint">{d.phongBan}</span>}
                {/* Thiếu lương cứng thì con số tính ra vô nghĩa — nói ngay tại dòng. */}
                {d.luongCung <= 0 && (
                  <span className="block text-xs text-amber-800">chưa khai lương cứng</span>
                )}
              </O>
            )}
            <O cot={COT.luongCung} lop="tabular-nums text-fg-muted">
              {d.luongCung > 0 ? tien(d.luongCung) : "—"}
            </O>
            <O cot={COT.ngayCong} lop="tabular-nums text-fg-muted">
              {d.soNgayLam}
              {(() => {
                const ds = chuaRaTheoNV.get((d.maNV ?? "").toLowerCase());
                if (!ds?.length) return null;
                /* "chưa ra ca 01/01" — ngày ấy 0 công vì CHƯA BẤM RA CA, không phải nghỉ. */
                const ke = ds.slice(0, 3).map((n) => n.slice(8, 10) + "/" + n.slice(5, 7)).join(", ");
                return (
                  <span className="block whitespace-nowrap text-xs font-medium text-red-700">
                    chưa ra ca {ke}
                    {ds.length > 3 ? ` +${ds.length - 3}` : ""}
                  </span>
                );
              })()}
            </O>
            <O cot={COT.gioCong} lop="tabular-nums text-fg-muted">
              {d.soGioLam ? Math.round(d.soGioLam * 10) / 10 : "—"}
            </O>
            <O cot={COT.luongThang} lop="tabular-nums">
              {tien(d.luongThang)}
            </O>
            <O cot={COT.sanPham} lop="tabular-nums">
              {d.luongSP ? tien(d.luongSP) : "—"}
            </O>
            <O cot={COT.thuong} lop="tabular-nums text-emerald-700">
              {d.thuong ? tien(d.thuong) : "—"}
            </O>
            <O cot={COT.phat} lop="tabular-nums text-amber-800">
              {d.phat ? tien(d.phat) : "—"}
            </O>
            <O cot={COT.tong} lop="font-medium tabular-nums">
              {tien(d.tongLuong)}
            </O>
            <O cot={COT.tamUng} lop="tabular-nums text-fg-muted">
              {d.tamUng ? tien(d.tamUng) : "—"}
            </O>
            <O cot={COT.thucLanh} lop="font-medium tabular-nums">
              {tien(d.thucLanh)}
            </O>
            <O cot={COT.daTra} lop="tabular-nums text-fg-muted">
              {d.daThanhToan ? tien(d.daThanhToan) : "—"}
            </O>
            <O cot={COT.conLai} lop={`tabular-nums ${d.conLai > 0 ? "text-amber-800" : "text-fg-faint"}`}>
              {d.conLai ? tien(d.conLai) : "—"}
            </O>
            {quanTri && (
              <O cot={COT.suaTay}>
                {d.id ? (
                  <SuaTien id={d.id} tamUng={d.tamUng} daThanhToan={d.daThanhToan} khoa={daChot} />
                ) : (
                  <span className="whitespace-nowrap text-xs text-fg-faint">tạm tính</span>
                )}
              </O>
            )}
          </Hang>
        ))}
      </Bang>

      {quanTri && (
        <p className="mt-2 text-xs leading-relaxed text-fg-faint">
          Web tính <span className="text-fg-muted">ngày công</span> từ bảng Chấm công,{" "}
          <span className="text-fg-muted">lương sản phẩm</span> từ Tiến độ công việc đã hoàn thành,{" "}
          <span className="text-fg-muted">thưởng/phạt</span> từ bảng Đánh giá. Hai cột{" "}
          <span className="text-fg-muted">tạm ứng</span> và{" "}
          <span className="text-fg-muted">đã thanh toán</span> máy không tính được — phải nhập tay, và
          tính lại kỳ cũng không xoá chúng.
          <br />
          Người chưa khai lương cứng thì lương tháng ra 0 — khai ở bảng{" "}
          <a href="#luong-cung" className="underline underline-offset-2">Lương cứng</a> bên dưới rồi bấm
          &ldquo;Tính lại kỳ này&rdquo;.
        </p>
      )}

      {/*
        THƯỞNG / PHẠT CỦA KỲ — anh yêu cầu 21/12/2026. Trước đó web chỉ đọc
        bảng này từ AppSheet; tắt AppSheet là bảng lương mất hẳn thưởng/phạt.
      */}
      {quanTri && (
        <section className="mt-10">
          <div className="flex flex-wrap items-baseline justify-between gap-3">
            <h2 className="font-display text-xl font-medium">
              Thưởng / phạt tháng {String(thang).padStart(2, "0")}/{nam}
              {danhGia.length > 0 && (
                <span className="ml-2 text-sm font-normal text-fg-muted tabular-nums">
                  thưởng {tien(danhGia.filter((d) => d.loai !== "Phạt").reduce((s, d) => s + d.soTien, 0))}đ · phạt{" "}
                  {tien(danhGia.filter((d) => d.loai === "Phạt").reduce((s, d) => s + d.soTien, 0))}đ
                </span>
              )}
            </h2>
            {daChot ? (
              <span className="text-xs text-fg-muted">Kỳ đã chốt — mở lại kỳ mới ghi thêm được.</span>
            ) : (
              <NutGhiThuongPhat
                nam={nam}
                thang={thang}
                homNay={homNayStudio()}
                nhanVien={luongCung.map((n) => ({ maNV: n.maNV, ten: n.ten }))}
              />
            )}
          </div>
          <Bang lop="mt-3" cot={Object.values(COT_TP)} trong="Kỳ này chưa có khoản thưởng/phạt nào.">
            {danhGia.map((d) => {
              const phat = d.loai === "Phạt";
              return (
                <Hang key={d.id} lop="align-top">
                  <O cot={COT_TP.ngay} lop="tabular-nums text-fg-muted">{ngayNgan(d.ngay)}</O>
                  <O cot={COT_TP.nhanVien} lop="whitespace-nowrap">
                    {tenNV(bangTen, d.maNV) ?? d.maNV ?? "—"}
                  </O>
                  <O cot={COT_TP.lyDo}>
                    {d.dienGiai ?? "—"}
                    {(d.soLan ?? 1) !== 1 && d.mucTien != null && (
                      <span className="block text-xs text-fg-faint tabular-nums">
                        {tien(d.mucTien)}đ × {d.soLan} lần
                      </span>
                    )}
                    {d.ghiChu && <span className="block text-xs text-fg-faint">{d.ghiChu}</span>}
                    {!d.tuWeb && <span className="block text-xs text-fg-faint">chép từ AppSheet</span>}
                  </O>
                  <O cot={COT_TP.soTien} lop={`tabular-nums font-medium ${phat ? "text-amber-800" : "text-emerald-700"}`}>
                    {phat ? "−" : "+"}
                    {tien(d.soTien)}đ
                  </O>
                  <O cot={COT_TP.viec}>
                    {d.tuWeb && !daChot && (
                      <NutXoaThuongPhat
                        id={d.id}
                        moTa={`${phat ? "phạt" : "thưởng"} ${tien(d.soTien)}đ của ${tenNV(bangTen, d.maNV) ?? d.maNV}`}
                      />
                    )}
                  </O>
                </Hang>
              );
            })}
          </Bang>
        </section>
      )}

      {/*
        LƯƠNG CỨNG — anh yêu cầu 21/12/2026. Đặt ở trang này chứ không ở trang
        Nhân viên: trang đó sale cũng xem được, còn lương chỉ quản lý.
      */}
      {quanTri && (
        <section id="luong-cung" className="mt-10 scroll-mt-20">
          <h2 className="font-display text-xl font-medium">Lương cứng</h2>
          <p className="mt-1 text-xs leading-relaxed text-fg-muted">
            Lương một tháng đủ công. Người chưa khai thì web lấy lương cứng của kỳ lương gần nhất. Sửa xong
            bấm &ldquo;Tính lại kỳ này&rdquo; để bảng lương kỳ đang mở dùng số mới — kỳ đã chốt giữ nguyên.
          </p>
          <Bang lop="mt-3" cot={Object.values(COT_LC)} trong="Chưa có nhân viên đang làm nào có mã nhân viên.">
            {luongCung.map((n) => (
              <Hang key={n.id} lop="align-top">
                <O cot={COT_LC.nhanVien} lop="whitespace-nowrap">
                  {n.ten}
                  {n.phongBan && <span className="block text-xs text-fg-faint">{n.phongBan}</span>}
                </O>
                <O cot={COT_LC.dangDung} lop="tabular-nums">
                  {n.daKhai !== null ? (
                    <>
                      <span className="font-medium">{tien(n.daKhai)}đ</span>
                      <span className="block text-xs text-fg-faint">đã khai</span>
                    </>
                  ) : n.lichSu ? (
                    <>
                      {tien(n.lichSu.soTien)}đ
                      <span className="block text-xs text-fg-faint">theo kỳ {n.lichSu.ky ?? "gần nhất"}</span>
                    </>
                  ) : (
                    <span className="text-amber-800">chưa có — lương tháng ra 0</span>
                  )}
                </O>
                <O cot={COT_LC.sua}>
                  <SuaLuongCung id={n.id} daKhai={n.daKhai} ten={n.ten} />
                </O>
              </Hang>
            ))}
          </Bang>
        </section>
      )}
    </div>
  );
}
