import Link from "next/link";
import type { Prisma } from "@/generated/prisma/client";
import { getPrisma } from "@/lib/db";
import { MUI_GIO } from "@/lib/constants";
import { batBuocDangNhap, laQuanTri } from "@/lib/phienNhanVien";
import { ngayVN } from "@/lib/hopDongChung";
import { khoaCuaToi, khoaNguoi, tenNV, tenTheoMaNV } from "@/lib/hopDongMayChu";
import { boDau } from "@/lib/dichVuChung";
import { locHauKy } from "@/lib/nhomViec";
import { LOI_CLIP, demClipChoDung } from "@/lib/clipChoDung";
import { BUOC_HAU_KY, tenBuocHauKy } from "@/lib/hangChoHauKy";
import { BangDongBo } from "../hop-dong/BangDongBo";
import { NutViec } from "./NutViec";
import { Bang, Hang, O, type CotBang } from "../_ui/Bang";
import { ChipLoc, HangLoc, NganLoc, ThanhLoc } from "../_ui/ThanhLoc";
import { BieuTuongTrang } from "../_ui/BieuTuongTrang";
import { TenKhach } from "../_ui/TenKhach";
import { OTimTuDong } from "@/components/OTimTuDong";
import { TenViec } from "../_ui/TenViec";
import { phatSinhCanDuyet } from "@/lib/phatSinh";

export const dynamic = "force-dynamic";

/*
  THỜI HẠN ĐỨNG ĐẦU, không phải tên việc — giữ nguyên thứ tự cũ.

  Bảng này xếp theo hạn, nên mắt lướt dọc cột đầu để tìm việc gấp. Tên việc
  mới là `chinh`: trên điện thoại nó thành tiêu đề thẻ, vì "Photoshop" nhận
  ra nhanh hơn một ngày tháng.

  Ô "Người làm · trạng thái" là `rong`: nó chứa hai ô chọn, mà một dòng
  "NGƯỜI LÀM · TRẠNG THÁI   [ô chọn][ô chọn]" trên thẻ thì nhãn chiếm mất
  chỗ của chính hai ô ấy.
*/
const COT = {
  thoiHan: { ten: "Thời hạn" },
  viec: { ten: "Việc", chinh: true, lop: "min-w-40" },
  khach: { ten: "Khách", lop: "min-w-40" },
  nguoi: { ten: "Người làm · trạng thái", rong: true },
} satisfies Record<string, CotBang>;

type Props = {
  searchParams: Promise<{
    nguoi?: string;
    tt?: string;
    so?: string;
    q?: string;
    nhom?: string;
    /** "1" = mở bảng đầu việc. Thiếu thì trang dừng ở màn chọn. */
    viec?: string;
  }>;
};

const MOI_LUOT = 150;

/** Hôm nay theo giờ studio, dạng "YYYY-MM-DD" — mốc để biết việc nào trễ hạn. */
function homNay(): string {
  const p = Object.fromEntries(
    new Intl.DateTimeFormat("en-GB", { timeZone: MUI_GIO, year: "numeric", month: "2-digit", day: "2-digit" })
      .formatToParts(new Date())
      .map((x) => [x.type, x.value]),
  );
  return `${p.year}-${p.month}-${p.day}`;
}

/**
 * Đầu việc — trang "Tiến độ công việc" bên AppSheet, bản chép mỗi giờ (đợt 3).
 *
 * Mặc định chỉ hiện việc CHƯA XONG, xếp theo thời hạn gần nhất: 4.449/4.577
 * dòng đã làm xong rồi, mở ra mà thấy cả đống việc cũ thì không ai tìm được
 * việc của hôm nay. Việc quá hạn tô vàng.
 */
export default async function CongViecPage({ searchParams }: Props) {
  const nguoi = await batBuocDangNhap();
  const quanTri = laQuanTri(nguoi);
  const sp = await searchParams;
  /*
    Người thường chỉ được lọc về CHÍNH MÌNH — anh báo 24/12/2026 (soát tài
    khoản nhân viên): thẻ "Việc quá hạn 1 — của anh chị" ở Tổng quan dẫn tới
    `?tt=qua-han&nguoi=<mã mình>`, nhưng trang bỏ qua `nguoi` với người thường
    nên mở ra 235 dòng, việc của mình chìm giữa việc chưa giao. Lọc về mình chỉ
    THU HẸP thứ họ vốn được thấy, nên không mở thêm gì (nguyên tắc 55 vẫn giữ
    nhờ `theoNguoi` bên dưới). Mã người khác thì vẫn bỏ qua như cũ.
  */
  const khoaCuaMinh = khoaCuaToi(nguoi);
  const loc = quanTri
    ? (sp.nguoi ?? "")
    : khoaCuaMinh && sp.nguoi?.toLowerCase() === khoaCuaMinh.toLowerCase()
      ? khoaCuaMinh
      : "";

  /*
    Ai thấy việc của ai (anh chốt 21/09/2026).

    Quản lý thấy hết. Người khác chỉ thấy việc GHI TÊN MÌNH, cộng những việc
    CHƯA GIAO cho ai — anh muốn ai rảnh thì nhận. Không phải chuyện giấu diếm
    mà là chuyện đúng việc: mở ra thấy 186 đầu việc của cả tiệm thì không ai
    tìm ra phần của mình.

    Lọc ngay trong câu lệnh database, không lọc ở giao diện: lọc ở giao diện
    thì dữ liệu vẫn rời khỏi máy chủ, ai mở phần xem mã nguồn trang cũng đọc
    được (cùng bài học với nguyên tắc 3).

    Người chưa có mã nhân viên bên AppSheet (`maNV` trống) thì chỉ còn thấy
    việc chưa giao — không ghép được dòng nào với họ.
  */
  const prismaChon = getPrisma();
  /* Mã nhân viên, hoặc tên đăng nhập với học viên chưa có mã — xem `khoaNguoi`. */
  const khoaToi = khoaCuaMinh;
  const chuaGiao: Prisma.CongViecWhereInput[] = [
    { nguoiPhuTrachMaNV: null },
    { nguoiPhuTrachMaNV: "" },
  ];
  const theoNguoi: Prisma.CongViecWhereInput = quanTri
    ? {}
    : { OR: [...(khoaToi ? [{ nguoiPhuTrachMaNV: khoaToi }] : []), ...chuaGiao] };
  /*
    MÀN CHỌN ĐỨNG TRƯỚC BẢNG — anh yêu cầu 26/11/2026: "khi ấn vào phần đầu
    việc, hãy bỏ hiển thị tất cả, chỉ để lại phần số 5 và số 14, khi ấn vào
    mục đó thì mới hiển thị phần hợp đồng và thanh search".

    Vì sao đáng đổi: bảng đầu việc mở ra là 560 dòng, phần lớn quá hạn từ
    2025 và chưa giao cho ai — mở trang ra gặp ngay đống đó thì việc cần làm
    hôm nay chìm mất. Màn chọn hỏi trước một câu: anh chị đang muốn làm gì.

    MÀN CHỌN KHÔNG CÓ LỐI SANG BẢNG — anh chốt 26/11 sau khi xem bản đầu:
    "gỡ luôn dòng xem toàn bộ đầu việc đi em". Bản đầu để một dòng nhỏ ở dưới
    dẫn sang bảng; anh không muốn.

    Bảng vẫn còn và vẫn chạy, chỉ không ai bấm tới từ đây nữa: mọi địa chỉ cũ
    có kèm bộ lọc (`?tt=qua-han`, `?q=…`, `?viec=1`) vẫn mở thẳng ra nó, nên
    link ai đã lưu hay gửi nhau không chết.

    Việc TICK ĐẦU VIỆC không mất theo: cùng một `NutViec` còn nằm ở lưới Lịch
    chụp (`lich/LuoiLich.tsx`) và ở khối việc trong chi tiết hợp đồng
    (`hop-dong/[id]/KhoiViec.tsx`) — đã kiểm trước khi gỡ.
  */
  const moBang =
    sp.viec === "1" || !!(sp.tt || sp.q || sp.nguoi || sp.nhom || sp.so);

  if (!moBang) {
    const [demChoHauKy, soClip] = await Promise.all([
      prismaChon.hopDong.groupBy({
        by: ["buoc"],
        where: { matBenAppSheet: null, buoc: { in: [...BUOC_HAU_KY] } },
        _count: { _all: true },
      }),
      /*
        Thẻ thứ ba "Clip chờ dựng" — anh báo 02/01/2027: clip dựng được ngay
        khi quay xong, không theo bước hợp đồng. Cùng hàm đếm với chip của
        lối `?buoc=clip` trên hàng chờ — xem `src/lib/clipChoDung.ts`.
      */
      demClipChoDung(homNay()),
    ]);

    return (
      <div>
        <h1 className="flex items-center gap-3.5 font-display text-[1.75rem] font-medium">
          <BieuTuongTrang />
          Đầu việc
        </h1>
        <BangDongBo quanTri={quanTri} />

        <p className="mt-6 eyebrow">Hợp đồng chờ chỉnh ảnh</p>
        {/*
          HAI THẺ TO, không phải hai chip: đây là thứ duy nhất trên màn này,
          mà một chip cao hai mươi tư pixel giữa màn trắng thì trông như còn
          sót lại chứ không như thứ mời người ta bấm vào.
        */}
        <div className="mt-2 grid gap-3 sm:max-w-2xl sm:grid-cols-2 lg:max-w-4xl lg:grid-cols-3">
          {BUOC_HAU_KY.map((b) => {
            const so = demChoHauKy.find((d) => d.buoc === b)?._count._all ?? 0;
            return (
              <Link
                key={b}
                href={`/quan-ly/cong-viec/hau-ky?buoc=${b}`}
                className="card group flex items-center justify-between gap-3 border-[var(--sac-vien)] bg-[var(--sac-nhat)] p-4 transition hover:border-[var(--sac)] hover:shadow-[var(--shadow-lift)]"
              >
                <span>
                  <span className="block text-xs font-semibold text-[var(--sac)] tabular-nums">Bước {b}</span>
                  <span className="mt-0.5 block font-display text-xl font-medium">
                    {tenBuocHauKy(b)}
                  </span>
                  <span className="mt-1 block text-sm text-fg-muted tabular-nums">
                    {so} hợp đồng
                  </span>
                </span>
                <span
                  className="text-xl text-[var(--sac)] transition group-hover:translate-x-0.5"
                  aria-hidden
                >
                  →
                </span>
              </Link>
            );
          })}
          <Link
            href={`/quan-ly/cong-viec/hau-ky?buoc=${LOI_CLIP}`}
            className="card group flex items-center justify-between gap-3 border-[var(--sac-vien)] bg-[var(--sac-nhat)] p-4 transition hover:border-[var(--sac)] hover:shadow-[var(--shadow-lift)]"
          >
            <span>
              <span className="block text-xs font-semibold text-[var(--sac)]">Quay xong là dựng</span>
              <span className="mt-0.5 block font-display text-xl font-medium">Clip chờ dựng</span>
              <span className="mt-1 block text-sm text-fg-muted tabular-nums">{soClip} hợp đồng</span>
            </span>
            <span className="text-xl text-[var(--sac)] transition group-hover:translate-x-0.5" aria-hidden>
              →
            </span>
          </Link>
        </div>

      </div>
    );
  }

  const tt = ["qua-han", "hom-nay", "sap-toi", "da-lam", "tat-ca"].includes(sp.tt ?? "")
    ? sp.tt!
    : "chua-xong";
  const so = Math.max(MOI_LUOT, Math.floor(Number(sp.so)) || MOI_LUOT);
  const nay = homNay();
  /* Ô tìm theo tên hợp đồng, và chip nhóm việc — anh yêu cầu 26/11/2026. */
  const q = (sp.q ?? "").trim();
  const nhom = sp.nhom === "hau-ky" ? "hau-ky" : "";
  /*
    Lọc nhóm việc ở DATABASE chứ không ở máy chủ web, khác hẳn ô tìm bên dưới.
    Hai lẽ: danh sách từ khoá là chữ CỐ ĐỊNH của web (có dấu chuẩn) nên
    `contains` khớp được, và nhờ thế mọi con số trên chip trạng thái cũng tính
    trong cùng phạm vi — bật "Hậu kỳ" thì "Quá hạn 263" phải là quá hạn của
    riêng hậu kỳ, không thì hai chỗ nói hai đằng.
  */
  const theoNhom: Prisma.CongViecWhereInput = nhom === "hau-ky" ? locHauKy() : {};

  /*
    "Sắp tới" — việc có hạn trong bảy ngày tới, thêm 14/11/2026.

    Vì sao cần: trang hiện tối đa 150 việc mỗi lượt, mà việc chưa xong cả tiệm
    là 246 và 181 trong số đó mang hạn CŨ hơn hôm nay. Việc vừa sinh cho buổi
    chụp ngày mai nằm ở vị trí thứ 182 — người mở trang không thấy nó, bị đống
    tồn kho từ 2025 che mất.

    Không tăng giới hạn 150 và không đổi thứ tự mặc định: tăng chỉ đẩy vấn đề
    xuống sau, còn đổi thứ tự là giấu mất việc quá hạn thật. Thêm một lối lọc
    thì người cần việc sắp tới bấm một cái là thấy.
  */
  const bayNgayNua = new Date(new Date(`${nay}T00:00:00+07:00`).getTime() + 7 * 86_400_000)
    .toLocaleDateString("sv-SE", { timeZone: MUI_GIO });

  const theoTrangThai: Prisma.CongViecWhereInput =
    /*
      "Hôm nay" — anh duyệt 20/11/2026 (KE-HOACH-GIAO-DIEN §4.6).

      "Bảy ngày tới" đã có, nhưng nó trộn việc hôm nay với việc thứ bảy tuần
      sau. Người mở trang buổi sáng cần đúng một câu: hôm nay phải xong gì.
      So bằng chuỗi "YYYY-MM-DD" theo GIỜ STUDIO (nguyên tắc 35), không dùng
      `new Date()` của máy — lệch bảy tiếng là lệch hẳn một ngày với mọi việc
      hạn buổi sáng.
    */
    tt === "hom-nay"
      ? { trangThai: { not: "Đã làm" }, thoiHan: nay }
      : tt === "sap-toi"
      ? { trangThai: { not: "Đã làm" }, thoiHan: { gte: nay, lte: bayNgayNua } }
      : tt === "da-lam"
      ? { trangThai: "Đã làm" }
      : tt === "tat-ca"
        ? {}
        : tt === "qua-han"
          ? { trangThai: { not: "Đã làm" }, thoiHan: { lt: nay } }
          : { trangThai: { not: "Đã làm" } };
  /*
    GHÉP BẰNG `AND`, KHÔNG SPREAD — `theoNguoi` và `theoNhom` đều là mảnh
    `{ OR: [...] }`, mà spread hai `OR` vào cùng một đối tượng thì cái sau đè
    cái trước. Ở đây cái bị đè chính là phép giấu việc của người khác (nguyên
    tắc 55), nên lỗi ấy không hiện ra như lỗi — nó hiện ra như "nhân viên
    thường bỗng thấy việc cả tiệm".
  */
  /*
    Số trên các chip lọc đếm theo CÙNG người đang lọc — anh soát tài khoản
    nhân viên 30/12/2026: bảng hiện 3 việc của Minh Trí mà chip ghi "Quá hạn
    194", vì số đếm cả việc chưa giao. Đang lọc về một người thì chip nói về
    người đó.
  */
  const locNguoi: Prisma.CongViecWhereInput = loc ? { nguoiPhuTrachMaNV: loc } : {};
  const where: Prisma.CongViecWhereInput = {
    matBenAppSheet: null,
    ...theoTrangThai,
    ...(loc ? { nguoiPhuTrachMaNV: loc } : {}),
    AND: [theoNguoi, theoNhom],
  };

  const prisma = getPrisma();
  const [ds, demNguoi, soQuaHan, soHomNay, soSapToi, soHauKy, bangTen, dsNhanVien] =
    await Promise.all([
    prisma.congViec.findMany({
      where,
      select: {
        id: true,
        loai: true,
        thoiHan: true,
        ngayHoanThanh: true,
        trangThai: true,
        tienDo: true,
        ghiChu: true,
        nguoiPhuTrachMaNV: true,
        laPhatSinh: true,
        hopDong: { select: { id: true, tenKhach: true } },
      },
      orderBy: [{ thoiHan: { sort: "asc", nulls: "last" } }, { taoLuc: "asc" }],
    }),
    quanTri
      ? prisma.congViec.groupBy({
          by: ["nguoiPhuTrachMaNV"],
          where: { matBenAppSheet: null, trangThai: { not: "Đã làm" } },
          _count: { _all: true },
        })
      : Promise.resolve([] as { nguoiPhuTrachMaNV: string | null; _count: { _all: number } }[]),
    prisma.congViec.count({
      where: {
        matBenAppSheet: null, trangThai: { not: "Đã làm" }, thoiHan: { lt: nay },
        ...locNguoi,
        AND: [theoNguoi, theoNhom],
      },
    }),
    prisma.congViec.count({
      where: {
        matBenAppSheet: null, trangThai: { not: "Đã làm" }, thoiHan: nay,
        ...locNguoi,
        AND: [theoNguoi, theoNhom],
      },
    }),
    prisma.congViec.count({
      where: {
        matBenAppSheet: null, trangThai: { not: "Đã làm" },
        thoiHan: { gte: nay, lte: bayNgayNua },
        ...locNguoi,
        AND: [theoNguoi, theoNhom],
      },
    }),
    /*
      Số trên chip "Hậu kỳ" đếm theo ĐÚNG bộ lọc trạng thái đang chọn, nhưng
      KHÔNG kèm `theoNhom` — nó phải trả lời "bật cái này thì còn bao nhiêu",
      mà kèm vào thì nó chỉ nói lại chính mình.
    */
    prisma.congViec.count({
      where: { matBenAppSheet: null, ...theoTrangThai, ...locNguoi, AND: [theoNguoi, locHauKy()] },
    }),
    tenTheoMaNV(),
    /*
      Danh sách người để giao việc: chỉ người CÒN LÀM và có mã nhân viên —
      đầu việc ghép người bằng mã bên AppSheet, người chưa có mã thì ghép
      không ra (đã ghi trong nguyên tắc 52).
    */
    /*
      Danh sách người để giao việc: mọi người CÒN LÀM, kể cả người chưa có mã
      nhân viên.

      Bản cũ lọc `maNV: { not: null }` vì đầu việc ghép người bằng mã bên
      AppSheet. Từ 14/11/2026 anh chốt sếp vẫn giao được việc cho học viên, mà
      học viên thì chưa có mã — nên khoá ghép là mã NẾU CÓ, không thì tên đăng
      nhập (`khoaNguoi`).
    */
    prisma.nhanVien.findMany({
      where: { dangLam: true },
      orderBy: { ten: "asc" },
      select: { maNV: true, tenDangNhap: true, ten: true },
    }),
  ]);
  /*
    Cắt ở MÁY CHỦ — nguyên tắc 55, và cùng lý do với trang Lịch: `NutViec` lọc
    danh sách trong trình duyệt, nên trước 20/11/2026 tên và mã của cả 15 nhân
    viên vẫn đi xuống máy người thường trong nguồn trang.
  */
  const nhanVien = dsNhanVien
    .filter((n) => quanTri || khoaNguoi(n) === khoaToi)
    .map((n) => ({ maNV: khoaNguoi(n), ten: n.ten }));
  /*
    Ô TÌM lọc ở máy chủ web, không ở database — cùng lẽ với trang Hợp đồng:
    người gõ "huynh tien" không dấu, mà Postgres `contains` thì không bỏ dấu
    hộ. `boDau` làm việc đó ở đây.

    Tìm theo tên khách của HỢP ĐỒNG, đúng cột anh nhìn vào. Việc chưa gắn hợp
    đồng thì không khớp gì cả — đó là sự thật, không phải sót.
  */
  const tim = boDau(q);
  const ketQua = q ? ds.filter((v) => boDau(v.hopDong?.tenKhach ?? "").includes(tim)) : ds;
  const hien = ketQua.slice(0, so);

  const link = (thay: Record<string, string>) => {
    /*
      `viec=1` đi theo MỌI đường trong bảng: bỏ nó ra thì bấm "Chưa xong" —
      vốn xoá luôn tham số `tt` vì nó là mặc định — sẽ rơi về màn chọn, tức
      một cú bấm lọc lại hoá ra cú bấm thoát.
    */
    const p = new URLSearchParams({ nguoi: loc, tt, q, nhom, viec: "1", ...thay });
    for (const [k, v] of [...p.entries()]) if (!v || (k === "tt" && v === "chua-xong")) p.delete(k);
    return `/quan-ly/cong-viec?${p}`;
  };

  return (
    <div>
      <p className="eyebrow">
        <Link href="/quan-ly/cong-viec" className="hover:text-accent">
          ← Đầu việc
        </Link>
      </p>
      <h1 className="mt-2 flex items-center gap-3.5 font-display text-[1.75rem] font-medium">
        <BieuTuongTrang />
        Toàn bộ đầu việc{" "}
        <span className="rounded-full bg-[var(--sac-nhat)] px-2.5 py-0.5 text-base font-semibold text-[var(--sac)] tabular-nums">
          {ketQua.length}
        </span>
      </h1>
      <BangDongBo quanTri={quanTri} />
      {!quanTri && (
        <p className="mt-3 text-sm text-fg-muted">
          {loc ? (
            <>
              Đang hiện riêng việc ghi tên anh chị.{" "}
              {/* Lối ra khỏi bộ lọc — người thường không có chip "Mọi người". */}
              <Link href={link({ nguoi: "" })} className="text-accent underline underline-offset-2">
                Xem cả việc chưa giao
              </Link>
            </>
          ) : (
            "Đang hiện việc ghi tên anh chị và những việc chưa giao cho ai."
          )}
        </p>
      )}

      {/*
        Ô tìm là FORM GET, không phải ô lọc trong trình duyệt — anh yêu cầu
        26/11/2026. Trang chỉ tải 150 việc mỗi lượt trong khi việc chưa xong
        có hàng trăm, nên lọc tại chỗ sẽ chỉ tìm trong phần đang nhìn thấy và
        im lặng bỏ sót phần còn lại.

        Các ô ẩn giữ nguyên bộ lọc đang bật: gõ tên khách không được âm thầm
        kéo người ta về "mọi người, chưa xong".
      */}
      <ThanhLoc lop="mt-5">
        <form action="/quan-ly/cong-viec" className="flex flex-wrap items-center gap-2">
          <input type="hidden" name="viec" value="1" />
          {tt !== "chua-xong" && <input type="hidden" name="tt" value={tt} />}
          {loc && <input type="hidden" name="nguoi" value={loc} />}
          {nhom && <input type="hidden" name="nhom" value={nhom} />}
          <OTimTuDong
            id="tim-dau-viec"
            name="q"
            defaultValue={q}
            placeholder="Tìm theo tên hợp đồng…"
            className="min-w-0 flex-1 sm:w-64 sm:flex-none"
          />
          {q && (
            <Link href={link({ q: "" })} className="text-xs text-fg-muted underline underline-offset-2 hover:text-accent">
              Bỏ tìm
            </Link>
          )}
        </form>

        <HangLoc>
          <ChipLoc href={link({ tt: "chua-xong" })} bat={tt === "chua-xong"}>Chưa xong</ChipLoc>
          <ChipLoc href={link({ tt: "qua-han" })} bat={tt === "qua-han"} so={soQuaHan} kieu="nguy">
            Quá hạn
          </ChipLoc>
          {/* Hôm nay đứng giữa "quá hạn" và "bảy ngày tới" — đúng trục thời gian. */}
          <ChipLoc href={link({ tt: "hom-nay" })} bat={tt === "hom-nay"} so={soHomNay} kieu="canh-bao">
            Hôm nay
          </ChipLoc>
          <ChipLoc href={link({ tt: "sap-toi" })} bat={tt === "sap-toi"} so={soSapToi}>
            Bảy ngày tới
          </ChipLoc>
          <ChipLoc href={link({ tt: "da-lam" })} bat={tt === "da-lam"}>Đã làm</ChipLoc>
          <ChipLoc href={link({ tt: "tat-ca" })} bat={tt === "tat-ca"}>Tất cả</ChipLoc>

          {/*
            TRỤC KHÁC HẲN mấy chip bên trái, nên có vạch ngăn: bên trái lọc theo
            THỜI HẠN, cái này lọc theo LOẠI VIỆC. Hai thứ chồng lên nhau được —
            "hậu kỳ quá hạn" là câu hỏi có thật của phòng Media.

            Bấm lại là tắt: một chip đứng một mình mà không có đường ra thì bật
            xong phải tự sửa địa chỉ trang mới bỏ được.
          */}
          <NganLoc />
          <ChipLoc href={link({ nhom: nhom === "hau-ky" ? "" : "hau-ky" })} bat={nhom === "hau-ky"} so={soHauKy}>
            {/*
              "VIỆC hậu kỳ", không phải "Hậu kỳ" trần — ngay phía trên có khối
              "Hợp đồng chờ chỉnh" cũng mang chữ hậu kỳ mà đếm thứ khác hẳn:
              180 đầu việc so với 20 hợp đồng. Hai con số chênh nhau chín lần
              dưới cùng một chữ thì người đọc phải dừng lại đoán.
            */}
              Việc hậu kỳ
          </ChipLoc>

          {quanTri && <NganLoc />}
          {quanTri && (
            <ChipLoc href={link({ nguoi: "" })} bat={!loc}>
              Mọi người
            </ChipLoc>
          )}
          {/* "Việc của tôi" chỉ hiện với quản lý — người khác vốn đã chỉ thấy việc mình. */}
          {quanTri && khoaToi && (
            <ChipLoc href={link({ nguoi: khoaToi })} bat={loc.toLowerCase() === khoaToi.toLowerCase()}>
              Việc của tôi
            </ChipLoc>
          )}
          {demNguoi
            .filter((d) => d.nguoiPhuTrachMaNV)
            .sort((a, b) => b._count._all - a._count._all)
            .slice(0, 10)
            .map((d) => (
              <ChipLoc
                key={d.nguoiPhuTrachMaNV}
                href={link({ nguoi: d.nguoiPhuTrachMaNV! })}
                bat={loc === d.nguoiPhuTrachMaNV}
                so={d._count._all}
              >
                {tenNV(bangTen, d.nguoiPhuTrachMaNV)}
              </ChipLoc>
            ))}
        </HangLoc>
      </ThanhLoc>

      <Bang
        lop="mt-5"
        cot={Object.values(COT)}
        trong={
          <>
            Không có đầu việc nào khớp bộ lọc.{" "}
            {(loc || nhom || q || tt !== "chua-xong") && (
              <Link href="/quan-ly/cong-viec" className="text-accent underline underline-offset-2">
                Về việc chưa xong
              </Link>
            )}
          </>
        }
      >
        {hien.map((v) => {
          const treHan = v.thoiHan !== null && v.thoiHan < nay && v.trangThai !== "Đã làm";
          return (
            <Hang key={v.id} lop="align-top transition hover:bg-bg-soft">
              <O
                cot={COT.thoiHan}
                /* Quá hạn ĐỎ (nghĩa "nguy" của Chip — quá hạn, hỏng, nợ), không
                   vàng: vàng cạnh sắc cam của trang Đầu việc nhìn gần như một. */
                lop={`whitespace-nowrap tabular-nums ${treHan ? "font-semibold text-red-700" : "text-fg-muted"}`}
              >
                {ngayVN(v.thoiHan) || "—"}
                {/*
                  "quá hạn" để `inline md:block`: trong bảng nó xuống dòng
                  dưới ngày, còn trên thẻ thì nằm ngay sau — hai chữ không
                  đáng một dòng riêng.
                */}
                {treHan && <span className="ml-1.5 text-[11px] md:ml-0 md:block">quá hạn</span>}
              </O>
              <O cot={COT.viec}>
                <TenViec ten={v.loai ?? "—"} coNguoi={!!v.nguoiPhuTrachMaNV} />
                {v.ghiChu && <span className="block text-xs text-fg-muted">{v.ghiChu}</span>}
              </O>
              <O cot={COT.khach}>
                {v.hopDong ? (
                  <TenKhach ten={v.hopDong.tenKhach}>
                    <Link href={`/quan-ly/hop-dong/${v.hopDong.id}`} className="font-medium hover:text-accent">
                      {v.hopDong.tenKhach}
                    </Link>
                  </TenKhach>
                ) : (
                  <span className="text-fg-faint">—</span>
                )}
              </O>
              <O cot={COT.nguoi}>
                <NutViec
                  id={v.id}
                  nguoiPhuTrachMaNV={v.nguoiPhuTrachMaNV}
                  tenNguoiLam={
                    v.nguoiPhuTrachMaNV
                      ? (bangTen.get(v.nguoiPhuTrachMaNV.toLowerCase()) ?? null)
                      : null
                  }
                  trangThai={v.trangThai}
                  nhanVien={nhanVien}
                  quanTri={quanTri}
                  maToi={nguoi.maNV}
                  canDuyet={phatSinhCanDuyet(v)}
                />
                {v.trangThai === "Đã làm" && v.ngayHoanThanh && (
                  <span className="mt-1 block text-xs text-fg-faint">
                    xong {ngayVN(v.ngayHoanThanh)}
                    {v.tienDo ? ` · ${v.tienDo}` : ""}
                  </span>
                )}
              </O>
            </Hang>
          );
        })}
      </Bang>

      {ketQua.length > hien.length && (
        <p className="mt-3 text-sm text-fg-muted">
          Đang hiện <span className="tabular-nums">{hien.length}/{ketQua.length}</span>.{" "}
          <Link href={link({ so: String(so + MOI_LUOT) })} className="text-accent underline underline-offset-2">Xem thêm</Link>
        </p>
      )}
    </div>
  );
}
