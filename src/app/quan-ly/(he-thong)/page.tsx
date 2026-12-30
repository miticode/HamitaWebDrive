import Link from "next/link";
import type { Prisma } from "@/generated/prisma/client";
import { getPrisma } from "@/lib/db";
import { homNayStudio, MUI_GIO, tien } from "@/lib/constants";
import { batBuocDangNhap, laQuanTri, xemHopDong, xemNhanVien, xemTienVaKhach } from "@/lib/phienNhanVien";
import { BUOC_CHO_KHACH } from "@/lib/hopDongChung";
import { DON_DANG_TAO } from "@/lib/donTuChung";
import { CHO_DUYET } from "@/lib/soQuyChung";
import { DA_CHOT } from "@/lib/khachTiemNangChung";
import { SU_CO_DA_XONG } from "@/lib/suCoChung";
import { docCaiDatCham, luotHomNay } from "@/lib/chamCong";
import { demChuaGhep } from "@/lib/ghepAlbum";
import { khoaCuaToi } from "@/lib/hopDongMayChu";
import { docMauTheoBuoi, mauTheoBuoi } from "@/lib/loaiBuoi";
import { LichHomNay } from "./LichHomNay";
import { NhacViec } from "./NhacViec";
import { NutThongBaoNV } from "./NutThongBaoNV";
import { ViecSapToi } from "./ViecSapToi";
import { congNgay, docNhacCuaToi } from "@/lib/nhacNhanVien";
import { docViecSauChot, tienTheoNgay } from "@/lib/luong";
import { sacCuaDuong, mucCuaDuong } from "./_ui/sac";
import { BieuTuong } from "./BieuTuong";

export const dynamic = "force-dynamic";

/*
  Bày tối đa bấy nhiêu buổi của hôm nay, phần dư nói bằng một dòng chữ.

  Con số này đo ra, không chọn bừa (`scripts/thu-lich-hom-nay.mts`, 01/12/2026):
  574 ngày có buổi, trung vị 2 buổi/ngày, 90% số ngày có 6 buổi trở xuống,
  99% có 10 trở xuống, ngày đông nhất 12 buổi (02/08/2026).

  Nghĩa là mức 6 bày TRỌN VẸN chín ngày trong mười, và chỉ cắt bớt đúng
  những ngày hiếm — mà đổ cả mười hai buổi vào đây thì hai khối số liệu bên
  phải bị đẩy khỏi màn hình, trong khi một trang Tổng quan phải xem hết
  được trong một màn mới đúng tên gọi.
*/
const SO_TOI_DA = 6;

const THU_NGAY = new Intl.DateTimeFormat("vi-VN", {
  timeZone: MUI_GIO,
  weekday: "long",
  day: "2-digit",
  month: "2-digit",
});

/**
 * TỔNG QUAN — viết lại 13/11/2026 (`KE-HOACH-UX.md` mục P0-2 và P0-3).
 *
 * Bản cũ có hai chỗ hỏng nặng:
 *
 * 1. Khối "Sắp có — thay dần AppSheet" còn liệt kê đợt 2, 3, 4 là việc tương
 *    lai, trong khi cả ba đã làm xong. Nhân viên mới mở trang đầu thấy "Chấm
 *    công sắp có" rồi đi chấm bên AppSheet — đúng cách lần chuyển 21/09 chết.
 *
 * 2. Trang không nói ai phải làm gì. 14/16 người trong tiệm mở lên chỉ thấy
 *    một lời chào và danh sách liên kết trùng y hệt thanh bên.
 *
 * Giờ trang trả lời đúng ba câu, theo thứ tự ai cần gấp nhất:
 *   - việc CỦA TÔI hôm nay (cả tiệm)
 *   - gì đang CHỜ TÔI DUYỆT (quản lý)
 *   - TIỆM đang thế nào (quản lý + sale)
 *
 * Mỗi thẻ là một liên kết đi thẳng tới danh sách ĐÃ LỌC SẴN, nên thấy số là
 * bấm được ngay, không phải tự đi tìm bộ lọc. Thẻ bằng 0 thì xám và không mời
 * bấm — số 0 là tin tốt, không phải việc.
 *
 * QUYỀN giữ nguyên: mỗi khối hiện theo đúng `laQuanTri` / `xemHopDong` /
 * `xemTienVaKhach` mà các trang đích đang dùng. Không hiện con số nào mà người
 * đó mở ra sẽ bị chặn.
 */
export default async function TongQuanPage() {
  const nguoi = await batBuocDangNhap();
  const quanTri = laQuanTri(nguoi);
  const coTien = xemTienVaKhach(nguoi);
  const coHopDong = xemHopDong(nguoi);
  const homNay = homNayStudio();
  /*
    NGÀY MAI cũng phải thấy được — thử hành trình 14/11 mới lộ.

    Thẻ "Lịch chụp hôm nay" chỉ đếm hôm nay, nên Photo mở web buổi tối thì
    không biết sáng mai có buổi nào. Mà lịch chụp thì chốt từ trước hàng tháng:
    thứ người ta cần biết lúc cuối ngày chính là NGÀY MAI.
  */
  const ngayMai = new Date(new Date(`${homNay}T00:00:00+07:00`).getTime() + 86_400_000)
    .toLocaleDateString("sv-SE", { timeZone: MUI_GIO });
  const prisma = getPrisma();

  /*
    Việc quá hạn CỦA CHÍNH NGƯỜI ĐANG XEM — đúng nghĩa "của anh chị".

    Hai lần sửa, hai lần cùng một bài học: đừng gọi việc của người khác là
    việc của tôi.

    · Bản đầu đếm cả tiệm → ra 169, hạn cũ nhất 23/03/2025. Đó là tồn kho hai
      mươi tháng chép từ AppSheet, không phải việc hôm nay.
    · Bản thứ hai cộng thêm "việc chưa giao cho ai" để khớp với trang Đầu
      việc. Đo bằng tài khoản HỌC VIÊN chưa có mã nhân viên thì thẻ ghi
      "137 — của anh chị", trong khi bạn ấy chưa được giao việc nào: 137 đó
      là việc chung của cả tiệm.

    Giờ thẻ chỉ đếm việc GHI TÊN MÌNH. Bấm vào trang Đầu việc có thể thấy
    nhiều hơn (người thường luôn thấy thêm việc chưa giao) — thấy thêm thì
    không ai hiểu nhầm, còn gọi nhầm việc người khác là việc mình thì có.

    Việc chưa giao vẫn đáng biết, nhưng là một câu khác, nằm riêng bên dưới.
  */
  const khoaToi = khoaCuaToi(nguoi);
  const viecCuaToi: Prisma.CongViecWhereInput = khoaToi
    ? { nguoiPhuTrachMaNV: { equals: khoaToi, mode: "insensitive" } }
    : { id: "khong-bao-gio-khop" };

  /** Việc chưa giao cho ai — ai rảnh thì nhận. Quản lý không cần dòng này. */
  const viecChuaGiao: Prisma.CongViecWhereInput = {
    OR: [{ nguoiPhuTrachMaNV: null }, { nguoiPhuTrachMaNV: "" }],
  };

  const caiDat = await docCaiDatCham();
  const [
    cham,
    viecQuaHan,
    viecChuaAiNhan,
    dsHomNay,
    lichNgayMai,
    suCoTreo,
    donCho,
    thuCho,
    chiCho,
    chuaCoMatKhau,
    no,
    choKhach,
    albumChuaGhep,
    denHen,
    mauBuoi,
    sauChot,
  ] = await Promise.all([
    nguoi.maNV ? luotHomNay(nguoi.maNV, caiDat) : Promise.resolve(null),
    prisma.congViec.count({
      where: { matBenAppSheet: null, ...viecCuaToi, trangThai: { not: "Đã làm" }, thoiHan: { lt: homNay } },
    }),
    quanTri
      ? Promise.resolve(0)
      : prisma.congViec.count({
          where: { matBenAppSheet: null, ...viecChuaGiao, trangThai: { not: "Đã làm" } },
        }),
    /*
      LẤY CẢ BUỔI chứ không chỉ đếm — trang giờ bày từng buổi (LichHomNay.tsx).
      Một `findMany` rồi cắt ở phía web, KHÔNG phải findMany + count: đo 01/12
      có 1.454 buổi trải hai năm, trung bình 2 buổi/ngày, nên lấy trọn một ngày
      rẻ hơn chạy thêm một truy vấn đếm (nguyên tắc 53).
    */
    prisma.lichChup.findMany({
      where: { matBenAppSheet: null, ngay: homNay },
      select: {
        id: true,
        gio: true,
        loai: true,
        tuThem: true,
        mau: true,
        hopDongId: true,
        hopDong: { select: { tenKhach: true } },
      },
      /* Buổi chưa khai giờ xuống cuối — buổi có giờ mới là thứ xếp cả ngày theo. */
      orderBy: [{ gio: { sort: "asc", nulls: "last" } }],
    }),
    prisma.lichChup.count({ where: { matBenAppSheet: null, ngay: ngayMai } }),
    /*
      CHỈ sự cố ghi trên web (`bamAppSheet: null`). 19 dòng treo chép từ
      AppSheet không mang thời điểm nào — bên đó ba cột thời gian rỗng hết —
      nên không ai biết chúng còn thật hay đã xong từ năm ngoái. Đếm chúng vào
      đây là bắt cả tiệm nhìn một con số 19 không ai xử lý được.
    */
    // Sổ sự cố chỉ dành cho quản lý (21/12/2026) — nhân viên không thấy dòng nhắc.
    quanTri
      ? prisma.suCo.count({
          where: {
            matBenAppSheet: null,
            bamAppSheet: null,
            OR: [{ trangThai: null }, { trangThai: { not: SU_CO_DA_XONG } }],
          },
        })
      : Promise.resolve(0),
    quanTri
      ? prisma.donTu.count({ where: { matBenAppSheet: null, trangThai: DON_DANG_TAO } })
      : Promise.resolve(0),
    quanTri
      ? prisma.phieuThu.count({ where: { matBenAppSheet: null, trangThai: CHO_DUYET } })
      : Promise.resolve(0),
    quanTri
      ? prisma.chiTieu.count({ where: { matBenAppSheet: null, trangThai: CHO_DUYET } })
      : Promise.resolve(0),
    quanTri
      ? prisma.nhanVien.count({ where: { dangLam: true, matKhau: null } })
      : Promise.resolve(0),
    coTien
      ? prisma.hopDong.aggregate({
          where: { matBenAppSheet: null, conLai: { gt: 0 } },
          _sum: { conLai: true },
          _count: { _all: true },
        })
      : Promise.resolve(null),
    coHopDong
      ? prisma.hopDong.count({ where: { matBenAppSheet: null, buoc: { in: BUOC_CHO_KHACH } } })
      : Promise.resolve(0),
    /*
      Album chưa gắn hợp đồng (14/11/2026). Chỉ quản lý + sale thấy: gắn album
      là việc nối tiền và tiến độ của một nhà khách, cùng nhóm với hợp đồng.
    */
    coHopDong ? demChuaGhep() : Promise.resolve(0),
    coHopDong
      ? prisma.khachTiemNang.count({
          where: {
            matBenAppSheet: null,
            khaNang: { not: DA_CHOT },
            ngayLienHeLai: { lte: homNay },
          },
        })
      : Promise.resolve(0),
    /* Bảng màu loại buổi cho timeline. `cache()` bọc sẵn và chỉ lấy dòng đã
       gán màu, nên rẻ — nhưng phải dùng CHUNG bảng này với trang Lịch, không
       đặt bảng màu thứ hai, kẻo một buổi cưới hai trang hai màu. */
    docMauTheoBuoi(),
    /* Việc tích xong vào kỳ lương đã chốt (30/12/2026) — chỉ quản lý cần biết. */
    quanTri ? docViecSauChot() : Promise.resolve([]),
  ]);

  /* Chấm công: ba trạng thái, mỗi trạng thái một câu khác nhau. */
  const chuaVao = !!nguoi.maNV && !cham?.gioVao;
  const chuaRa = !!cham?.gioVao && !cham.gioRa;

  /*
    PHẦN RIÊNG CỦA NGƯỜI ĐANG XEM — anh yêu cầu 24/12/2026 ("phát triển thêm
    nhiều tính năng nữa cho nhân viên chẳng hạn như nhắc nhở").

    Lượt hỏi THỨ HAI, chạy sau lượt trên: lời nhắc cần biết hôm nay đã ra ca
    chưa, dấu "có việc của anh chị" cần danh sách buổi hôm nay. Bốn câu trong
    lượt này vẫn chạy song song với nhau.
  */
  const bayNgayToi = congNgay(homNay, 7);
  const [namNay, thangNay] = homNay.split("-").map(Number);
  const viecSapToiWhere: Prisma.CongViecWhereInput = {
    matBenAppSheet: null,
    ...viecCuaToi,
    trangThai: { not: "Đã làm" },
    thoiHan: { gte: homNay, lte: bayNgayToi },
  };
  const [nhac, dsViecSapToi, soViecSapToi, viecBuoiHomNay, tienThang] = await Promise.all([
    /* Giờ được về của CHÍNH người này — giờ vào linh hoạt thì mỗi người một giờ (29/12/2026). */
    docNhacCuaToi({ khoa: khoaToi, homNay, gioKetThuc: cham?.gioVe ?? caiDat.gioKetThuc, chuaRaHomNay: chuaRa }),
    prisma.congViec.findMany({
      where: viecSapToiWhere,
      select: { id: true, loai: true, thoiHan: true, trangThai: true, hopDong: { select: { tenKhach: true } } },
      orderBy: [{ thoiHan: "asc" }, { taoLuc: "asc" }],
      take: SO_TOI_DA,
    }),
    prisma.congViec.count({ where: viecSapToiWhere }),
    /*
      Buổi nào hôm nay có việc của mình: việc gắn thẳng vào buổi, hoặc việc
      AppSheet (không gắn buổi) cùng hợp đồng và hạn đúng hôm nay — cùng luật
      ghép việc về buổi mà trang Lịch dùng khi hạn trùng ngày.
    */
    khoaToi && dsHomNay.length
      ? prisma.congViec.findMany({
          where: {
            matBenAppSheet: null,
            ...viecCuaToi,
            OR: [
              { lichChupId: { in: dsHomNay.map((b) => b.id) } },
              {
                lichChupId: null,
                thoiHan: homNay,
                hopDongId: { in: dsHomNay.flatMap((b) => (b.hopDongId ? [b.hopDongId] : [])) },
              },
            ],
          },
          select: { lichChupId: true, hopDongId: true },
        })
      : Promise.resolve([] as { lichChupId: string | null; hopDongId: string | null }[]),
    /*
      Tiền tạm tính tháng này — CÙNG hàm, CÙNG công thức với ô "Cộng tháng
      này" ở trang Lương (`TienTungNgay`), để hai chỗ không bao giờ ra hai số.
    */
    nguoi.maNV ? tienTheoNgay(nguoi.maNV, namNay, thangNay) : Promise.resolve(null),
  ]);
  const buoiCuaToi = new Set(viecBuoiHomNay.flatMap((v) => (v.lichChupId ? [v.lichChupId] : [])));
  const hopDongCuaToiHomNay = new Set(
    viecBuoiHomNay.flatMap((v) => (!v.lichChupId && v.hopDongId ? [v.hopDongId] : [])),
  );
  const tongThang =
    tienThang && tienThang.tong.tienCong !== null
      ? tienThang.tong.tienCong + tienThang.tong.tienViec + tienThang.tong.thuong - tienThang.tong.phat
      : null;

  /* Có khối nào cho cột phải không — không thì timeline chiếm trọn hàng,
     chứ không để một nửa màn hình trống bên cạnh. */
  const coCotPhai = quanTri || coHopDong;

  return (
    <div className="max-w-6xl">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <div>
          <p className="eyebrow">Tổng quan</p>
          <h1 className="mt-2 font-display text-[1.75rem] font-medium">
            Chào {nguoi.id ? nguoi.ten : "anh"}
          </h1>
        </div>
        <p className="text-sm text-fg-muted tabular-nums">{THU_NGAY.format(new Date())}</p>
      </div>

      {/* ── Việc của chính người đang xem ───────────────────────────── */}
      <section className="mt-8">
        <h2 className="eyebrow">Hôm nay</h2>
        <div className={`mt-3 grid grid-cols-2 gap-3 ${tienThang ? "sm:grid-cols-3" : ""}`}>
          <The
            href="/quan-ly/cham-cong"
            nhan="Chấm công"
            /* Chữ "Chưa vào ca" không vừa nửa màn hình 375px — cho chiếm cả hàng. */
            rong
            /*
              Thẻ này KHÔNG đếm — nó nói một câu. Con số duy nhất đáng hiện ở
              đây là "đã đủ giờ chưa", mà thứ đó là chữ chứ không phải số.
            */
            chu={!nguoi.maNV ? "—" : chuaVao ? "Chưa vào ca" : chuaRa ? "Chưa ra ca" : "Xong"}
            muc={!nguoi.maNV ? "yen" : chuaVao ? "gap" : chuaRa ? "nhe" : "xong"}
            phu={!nguoi.maNV ? "tài khoản không gắn nhân viên" : chuaVao ? "bấm để vào ca" : undefined}
          />
          <The
            href={`/quan-ly/cong-viec?tt=qua-han${khoaToi ? `&nguoi=${encodeURIComponent(khoaToi)}` : ""}`}
            nhan="Việc quá hạn"
            chu={String(viecQuaHan)}
            muc={viecQuaHan > 0 ? "gap" : "yen"}
            phu="của anh chị"
          />
          {/*
            TIỀN THÁNG NÀY — anh yêu cầu 24/12/2026. Chỉ người có mã nhân viên
            (tiền công ghép theo mã). Lương cứng chưa khai thì không bịa ra một
            tổng: hiện tiền việc và nói rõ còn thiếu gì, giống trang Lương.
          */}
          {tienThang && (
            <The
              href="/quan-ly/luong"
              nhan="Tạm tính tháng này"
              chu={`${tien(tongThang ?? tienThang.tong.tienViec)}đ`}
              nho
              muc="thuong"
              phu={
                tongThang === null
                  ? "tiền việc — chưa khai lương cứng"
                  : `${tienThang.tong.ngayCong} công · ${tien(tienThang.tong.tienViec)}đ tiền việc`
              }
            />
          )}
        </div>
        {/*
          Việc chưa ai nhận: câu RIÊNG, không trộn vào thẻ "của anh chị".
          Đáng giá nhất với người mới — mở web lên là thấy có việc để nhận.
        */}
        {viecChuaAiNhan > 0 && (
          <p className="mt-3 text-sm text-fg-muted">
            {/*
              `?viec=1` mở thẳng BẢNG đầu việc. Thiếu nó thì trang Đầu việc
              dừng ở màn chọn hai thẻ hậu kỳ (anh chốt 26/11) — anh báo
              24/12/2026: bấm "596 đầu việc" mà không thấy việc nào để nhận.
            */}
            <Link href="/quan-ly/cong-viec?viec=1" className="text-accent underline underline-offset-2">
              {viecChuaAiNhan} đầu việc
            </Link>{" "}
            chưa giao cho ai — ai rảnh thì nhận.
          </p>
        )}
        {/*
          Album chưa gắn hợp đồng — đo 14/11: 169 album, gắn 3. Mối nối này là
          nền của mọi thứ về tiến độ sản xuất, nên nhắc ở chỗ người ta nhìn.
        */}
        {albumChuaGhep > 0 && (
          <p className="mt-3 text-sm text-fg-muted">
            <Link href="/admin/ghep-hop-dong" className="text-accent underline underline-offset-2">
              {albumChuaGhep} album
            </Link>{" "}
            chưa gắn hợp đồng — gắn rồi thì trang hợp đồng mới thấy khách chọn ảnh tới đâu.
          </p>
        )}
        {suCoTreo > 0 && (
          <p className="mt-3 text-sm text-fg-muted">
            <Link href="/quan-ly/su-co" className="text-accent underline underline-offset-2">
              {suCoTreo} sự cố
            </Link>{" "}
            đang treo chưa xử lý xong.
          </p>
        )}
      </section>

      <NhacViec nhac={nhac} />
      {/* Mời bật thông báo đẩy — tự ẩn khi máy đã bật hoặc bấm "Để sau". */}
      {nguoi.id && <NutThongBaoNV kieu="gon" />}

      {/*
        HAI CỘT TỪ 1024px — trái là lịch hôm nay, phải là các con số.

        Vì sao lịch đứng bên trái: nó là thứ CẢ TIỆM dùng, còn hai khối bên
        phải chỉ quản lý và sale mở được. Đặt thứ ít người thấy nhất ở cột
        mắt chạm trước là bày sai thứ tự quan trọng.
      */}
      {/*
        Người không có cột phải (nhân viên thường): lịch hôm nay và việc của
        mình đứng CẠNH NHAU — hai câu "hôm nay tiệm đi đâu" và "tuần này tôi
        làm gì". Người có cột phải: việc của mình xếp dưới lịch, cùng cột trái.
      */}
      <div className={`mt-10 grid items-start gap-5 ${coCotPhai || khoaToi ? "lg:grid-cols-2" : ""}`}>
        <div className={`grid content-start gap-5 ${coCotPhai ? "" : "lg:contents"}`}>
        <LichHomNay
          buoi={dsHomNay.slice(0, SO_TOI_DA).map((b) => ({
            id: b.id,
            gio: b.gio,
            loai: b.loai,
            mau: b.tuThem ? b.mau : mauTheoBuoi(mauBuoi, b.loai),
            tuThem: b.tuThem,
            tenKhach: b.hopDong?.tenKhach ?? null,
            hopDongId: b.hopDongId,
            cuaToi: buoiCuaToi.has(b.id) || (!!b.hopDongId && hopDongCuaToiHomNay.has(b.hopDongId)),
          }))}
          tong={dsHomNay.length}
          ngayMai={lichNgayMai}
        />
        {khoaToi && (
          <ViecSapToi
            viec={dsViecSapToi.map((v) => ({
              id: v.id,
              loai: v.loai,
              thoiHan: v.thoiHan!,
              tenKhach: v.hopDong?.tenKhach ?? null,
              trangThai: v.trangThai,
            }))}
            tong={soViecSapToi}
            homNay={homNay}
            ngayMai={ngayMai}
            hrefTatCa={`/quan-ly/cong-viec?tt=sap-toi&nguoi=${encodeURIComponent(khoaToi)}`}
          />
        )}
        </div>

        <div className="grid content-start gap-8">
        {/* ── Việc chờ quản lý quyết ──────────────────────────────────── */}
        {/*
            KHÔNG bọc khối này trong `.card`.

            Đã thử và đo 01/12: lồng thẻ số vào trong một thẻ lớn thì ở CHẾ ĐỘ
            TỐI nền thẻ con (--bg-raised #24211d) trùng khít nền thẻ cha, chỉ
            còn đường viền --line (#2c2824) để phân biệt — tức gần như không
            phân biệt được. Bản sáng không lộ vì trắng #fff nổi rõ trên #f6f3ee.

            Để phẳng thì thẻ số nổi thẳng trên nền trang, đúng như trước đây,
            và vẫn gom thành khối nhờ nhãn `eyebrow` phía trên.
        */}
        {quanTri && (
          <section>
            <h2 className="eyebrow">Chờ anh duyệt</h2>
            <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-3">
              <The href="/quan-ly/don-tu" nhan="Đơn từ" chu={String(donCho)} muc={donCho > 0 ? "nhe" : "yen"} />
              <The
                href="/quan-ly/phieu-thu?tt=cho-duyet"
                nhan="Phiếu thu"
                chu={String(thuCho)}
                muc={thuCho > 0 ? "nhe" : "yen"}
              />
              <The
                href="/quan-ly/so-quy?tt=cho-duyet"
                nhan="Khoản chi"
                chu={String(chiCho)}
                muc={chiCho > 0 ? "nhe" : "yen"}
              />
            </div>
            {sauChot.length > 0 && (
              /* Câu nối thẳng tới kỳ đầu tiên đang thiếu — thường chỉ có một kỳ. */
              <p className="mt-3 text-sm font-medium text-amber-800">
                <Link
                  href={`/quan-ly/luong?ky=${sauChot[0].ky.slice(3)}-${sauChot[0].ky.slice(0, 2)}#viec-sau-chot`}
                  className="underline underline-offset-2"
                >
                  {sauChot.length} việc tích xong vào kỳ lương đã chốt
                </Link>{" "}
                ({[...new Set(sauChot.map((v) => v.ky))].join(", ")}) —{" "}
                {tien(sauChot.reduce((s, v) => s + v.tien, 0))}đ chưa nằm trong phiếu lương.
              </p>
            )}
            {chuaCoMatKhau > 0 && (
              <p className="mt-3 text-sm text-fg-muted">
                <Link href="/quan-ly/nhan-vien" className="text-accent underline underline-offset-2">
                  {chuaCoMatKhau} người
                </Link>{" "}
                đang làm mà chưa được cấp mật khẩu — chưa đăng nhập được.
              </p>
            )}
          </section>
        )}

        {/* ── Tình hình tiệm ──────────────────────────────────────────── */}
        {coHopDong && (
          <section>
            <h2 className="eyebrow">Tiệm đang thế nào</h2>
            <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-3">
              {coTien && no && (
                <The
                  href="/quan-ly/hop-dong?no=1"
                  nhan="Còn phải thu"
                  chu={`${tien(no._sum.conLai ?? 0)}đ`}
                  nho
                  /* "743.185.910đ" không vừa nửa màn hình 375px. */
                  rong
                  muc={no._count._all > 0 ? "nhe" : "yen"}
                  phu={`${no._count._all} hợp đồng`}
                />
              )}
              <The
                href="/quan-ly/hop-dong?tt=cho-khach"
                nhan="Chờ khách chọn ảnh"
                chu={String(choKhach)}
                muc={choKhach > 0 ? "thuong" : "yen"}
                phu="hợp đồng"
              />
              <The
                href="/quan-ly/khach-tiem-nang"
                nhan="Khách hẹn gọi lại"
                chu={String(denHen)}
                muc={denHen > 0 ? "gap" : "yen"}
                phu="đã đến hẹn"
              />
            </div>
          </section>
        )}
        </div>
      </div>

      {/*
        LỐI TẮT — CHỈ CÒN TRÊN ĐIỆN THOẠI (`lg:hidden`).

        Trên máy tính thanh bên luôn hiện đủ mọi mục ngay bên trái, nên hàng
        thuốc này là danh sách thứ hai y hệt nằm cách nó 200px. Dưới 1024px
        thì khác: ở đó thanh bên là một hàng cuộn NGANG, mục cuối nằm ngoài
        màn hình, nên bày phẳng ra vẫn có ích.
      */}
      <section className="mt-10 lg:hidden">
        <h2 className="eyebrow">Đi tới</h2>
        <div className="mt-3 flex flex-wrap gap-2">
          {[
            ...(coHopDong ? [["Hợp đồng", "/quan-ly/hop-dong"]] : []),
            ["Lịch chụp", "/quan-ly/lich"],
            ["Đầu việc", "/quan-ly/cong-viec"],
            ...(coHopDong ? [["Khách tiềm năng", "/quan-ly/khach-tiem-nang"]] : []),
            ...(coTien
              ? [
                  ["Khách hàng", "/quan-ly/khach-hang"],
                  ["Phiếu thu", "/quan-ly/phieu-thu"],
                  ["Sổ quỹ", "/quan-ly/so-quy"],
                ]
              : []),
            ["Đơn từ", "/quan-ly/don-tu"],
            ["Lương", "/quan-ly/luong"],
            ...(xemNhanVien(nguoi) ? [["Nhân viên", "/quan-ly/nhan-vien"]] : []),
            ["Nội quy", "/quan-ly/noi-quy"],
            ...(quanTri
              ? [
                  /* Quản lý dịch vụ chỉ quản lý — xem dich-vu/page.tsx (20/11/2026). */
                  ["Quản lý dịch vụ", "/quan-ly/dich-vu"],
                  ["Thông tin studio", "/quan-ly/thong-tin"],
                  ["Quản lý album ảnh", "/admin"],
                ]
              : []),
          ].map(([ten, href]) => (
            <Link
              key={href}
              href={href}
              className="rounded-full border border-line px-3 py-1.5 text-sm text-fg-muted transition hover:border-line-strong hover:text-fg"
            >
              {ten}
            </Link>
          ))}
        </div>
      </section>
    </div>
  );
}

/**
 * Một thẻ số. Bốn mức màu, và mức quyết định cả chuyện thẻ có mời bấm không.
 *
 * `yen` (số 0) cố ý nhạt: số không là tin tốt, đừng để nó đòi chú ý ngang với
 * ba việc đang quá hạn.
 */
function The({
  href,
  nhan,
  chu,
  phu,
  muc,
  nho,
  rong,
}: {
  href: string;
  nhan: string;
  chu: string;
  phu?: string;
  muc: "gap" | "nhe" | "thuong" | "xong" | "yen";
  /** Số dài (tiền) thì chữ nhỏ lại cho khỏi tràn. */
  nho?: boolean;
  /** Chiếm cả hàng trên điện thoại (lưới hai cột). */
  rong?: boolean;
}) {
  const vien =
    muc === "gap"
      ? "border-amber-300 bg-amber-50"
      : muc === "nhe"
        ? "border-accent/40 bg-accent-soft/40"
        : "border-line bg-bg-raised";
  const mauSo =
    muc === "gap"
      ? "text-amber-900"
      : muc === "xong"
        ? "text-emerald-700"
        : muc === "yen"
          ? "text-fg-faint"
          : "";
  return (
    <Link
      href={href}
      data-sac={sacCuaDuong(href)}
      className={`@container rounded-md border p-4 transition hover:border-[var(--sac)] ${vien} ${rong ? "col-span-2 sm:col-span-1" : ""}`}
    >
      {/*
        Nhãn mang biểu tượng + sắc của trang mà ô này dẫn tới (nguyên tắc 70):
        ô "Phiếu thu chờ duyệt" xanh lá như mục Phiếu thu ở thanh bên. Màu NỀN
        của ô vẫn nói trạng thái (vàng = gấp) — hai thứ không lẫn vào nhau.
      */}
      <p className="flex items-center gap-1.5 text-xs font-medium text-[var(--sac)]">
        <BieuTuong href={mucCuaDuong(href)} />
        {nhan}
      </p>
      <p
        className={`mt-1 font-display tabular-nums ${
          nho || chu.length > 6
            ? /* Số tiền 12 ký tự ("944.205.910đ") rộng 128px ở cỡ xl, mà ô ở lưới
                 3 cột màn 1280px chỉ còn 117px — tràn sang ô bên. Hỏi theo bề
                 rộng CỦA Ô (container query) chứ không theo màn hình, vì bề rộng
                 ô đổi theo bố cục chứ không theo cỡ màn. */
              chu.length > 9
              ? "text-base @[9rem]:text-xl"
              : "text-xl"
            : "text-3xl"
        } ${mauSo}`}
      >
        {chu}
      </p>
      {phu && <p className="mt-0.5 text-xs text-fg-faint">{phu}</p>}
    </Link>
  );
}
