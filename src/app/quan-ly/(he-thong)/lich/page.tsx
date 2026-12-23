import Link from "next/link";
import type { Prisma } from "@/generated/prisma/client";
import { getPrisma } from "@/lib/db";
import { MUI_GIO } from "@/lib/constants";
import { batBuocDangNhap, laQuanTri, xemHopDong } from "@/lib/phienNhanVien";
import { BUOC_XONG, ngayVN } from "@/lib/hopDongChung";
import { buoiCungTenGoi, laViecHauKy } from "@/lib/viecLich";
import { khoaCuaToi, khoaNguoi } from "@/lib/hopDongMayChu";
import { LOP_NHOM, nhomCuaBuoi, type BuoiLich, type ViecBuoi } from "@/lib/lichChung";
import { docMauTheoBuoi, mauTheoBuoi } from "@/lib/loaiBuoi";
import { tenTheoMaNV } from "@/lib/hopDongMayChu";
import { BangDongBo } from "../hop-dong/BangDongBo";
import { ChipLoc, HangLoc, NganLoc, ThanhLoc } from "../_ui/ThanhLoc";
import { LuoiLich } from "./LuoiLich";
import { Bang, Hang, O, type CotBang } from "../_ui/Bang";
import { NutThemViecLich } from "./NutViecLich";
import { BieuTuongTrang } from "../_ui/BieuTuongTrang";
import { TenKhach } from "../_ui/TenKhach";

export const dynamic = "force-dynamic";

/*
  Cột của BẢNG DANH SÁCH (kiểu xem thứ hai của trang Lịch; kiểu lưới nằm ở
  LuoiLich). Khách là `chinh`: trên điện thoại tên nhà làm tiêu đề thẻ, còn
  ngày giờ xuống thành hai dòng nhãn — ngược lại thì mỗi thẻ mở đầu bằng một
  con số, không nhận ra đang đọc nhà nào.
*/
const COT = {
  ngay: { ten: "Ngày" },
  gio: { ten: "Giờ" },
  loai: { ten: "Loại" },
  khach: { ten: "Khách", chinh: true, lop: "min-w-40" },
  trangThai: { ten: "Trạng thái" },
} satisfies Record<string, CotBang>;

type Props = { searchParams: Promise<{ thang?: string; loai?: string; xem?: string }> };

/** Tháng hiện tại theo giờ studio, dạng "YYYY-MM". */
function thangNay(): string {
  const p = Object.fromEntries(
    new Intl.DateTimeFormat("en-GB", { timeZone: MUI_GIO, year: "numeric", month: "2-digit" })
      .formatToParts(new Date())
      .map((x) => [x.type, x.value]),
  );
  return `${p.year}-${p.month}`;
}

/** Hôm nay theo giờ studio, dạng "YYYY-MM-DD" — để tô đậm ô hôm nay. */
function homNay(): string {
  const p = Object.fromEntries(
    new Intl.DateTimeFormat("en-GB", { timeZone: MUI_GIO, year: "numeric", month: "2-digit", day: "2-digit" })
      .formatToParts(new Date())
      .map((x) => [x.type, x.value]),
  );
  return `${p.year}-${p.month}-${p.day}`;
}

function doiThang(t: string, buoc: number): string {
  const [y, m] = t.split("-").map(Number);
  const d = new Date(Date.UTC(y, m - 1 + buoc, 1));
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
}

/**
 * Lịch chụp — trang "Lịch" bên AppSheet, chép về khi quản lý bấm Đồng bộ.
 *
 * Xem theo THÁNG: studio đặt lịch cưới trước hàng tháng, nên tuần này không
 * nói được gì; mở ra là thấy cả tháng dày hay thưa.
 *
 * Lưới chạy trên MỌI CỠ MÀN HÌNH từ 15/11/2026 (anh bảo làm giống Lark).
 * Trước đó điện thoại chỉ có danh sách, vì lưới 7 cột nhét vào 375px thì mỗi
 * ô còn 40px. Lý do đó vẫn đúng — nhưng Lark giải bằng cách khác: ô nhỏ chỉ
 * để NHÌN ngày nào dày, bấm vào thì danh sách buổi hôm đó hiện ra đọc được.
 * Xem `LuoiLich.tsx`.
 */
export default async function LichPage({ searchParams }: Props) {
  const nguoi = await batBuocDangNhap();
  /*
    Lịch thì CẢ TIỆM xem được (anh chốt 21/09/2026), nhưng tên khách chỉ là
    LIÊN KẾT sang hợp đồng với người được xem hợp đồng. Để link cho người khác
    thì bấm vào bị đá về Tổng quan — trông như web hỏng.
  */
  const moHopDong = xemHopDong(nguoi);
  const sp = await searchParams;
  const thang = /^\d{4}-\d{2}$/.test(sp.thang ?? "") ? sp.thang! : thangNay();
  const loai = sp.loai ?? "";
  /*
    MỘT kiểu xem tại một lúc — đợt soát UX, mục P1-3.

    Trước đây máy tính vẽ lưới cả tháng rồi vẽ tiếp bảng cùng từng ấy buổi:
    hai lần một dữ liệu, phải cuộn qua cả hai. Giờ mặc định là lưới trên mọi
    cỡ màn hình; chọn "Danh sách" thì ra bảng, dùng khi cần soát cả tháng
    theo hàng hoặc tìm một buổi mà không nhớ ngày.
  */
  const xem = sp.xem === "ds" ? "ds" : "luoi";

  /*
    LƯỚI LẤP KÍN BẰNG NGÀY THÁNG BÊN CẠNH — anh yêu cầu 23/12/2026: "hiện tiếp
    ngày của tháng sau lên luôn chứ không chừa trống". Nên đọc buổi theo ĐÚNG
    KHOẢNG LƯỚI VẼ (từ thứ Hai của tuần đầu tới Chủ nhật của tuần cuối), không
    chỉ trong tháng. Tiêu đề và bảng Danh sách vẫn chỉ tính trong tháng — xem
    `dsThang` bên dưới. Cùng một lượt hỏi, chỉ rộng thêm tối đa 12 ngày.
  */
  const [namLuoi, thangLuoi] = thang.split("-").map(Number);
  const isoNgay = (d: Date) => d.toISOString().slice(0, 10);
  const mungMot = new Date(Date.UTC(namLuoi, thangLuoi - 1, 1));
  const cuoiThang = new Date(Date.UTC(namLuoi, thangLuoi, 0));
  const luoiTu = isoNgay(new Date(mungMot.getTime() - ((mungMot.getUTCDay() + 6) % 7) * 86_400_000));
  const luoiDen = isoNgay(new Date(cuoiThang.getTime() + ((7 - cuoiThang.getUTCDay()) % 7) * 86_400_000));
  const where: Prisma.LichChupWhereInput = {
    matBenAppSheet: null,
    ngay: { gte: luoiTu, lte: luoiDen },
    ...(loai ? { loai } : {}),
  };
  const prisma = getPrisma();
  /* Mã nhân viên, hoặc tên đăng nhập với học viên chưa có mã — xem `khoaNguoi`. */
  const khoaToi = khoaCuaToi(nguoi);
  const quanTri = laQuanTri(nguoi);

  const [ds, demLoai, choNgay, dsNhanVien, mauBuoi, bangTen, loaiPhatSinh] = await Promise.all([
    prisma.lichChup.findMany({
      where,
      select: {
        id: true,
        ngay: true,
        gio: true,
        loai: true,
        tuThem: true,
        mau: true,
        hienThi: true,
        trangThai: true,
        ghiChu: true,
        hopDong: { select: { id: true, tenKhach: true, khachHang: { select: { soDienThoai: true } } } },
      },
      orderBy: [{ ngay: "asc" }, { taoLuc: "asc" }],
    }),
    prisma.lichChup.groupBy({
      by: ["loai"],
      where: { matBenAppSheet: null, ngay: { startsWith: thang } },
      _count: { _all: true },
    }),
    /*
      BUỔI CHƯA CÓ NGÀY — anh chốt 19/11/2026.

      KHÔNG lọc theo tháng, vì một buổi chưa có ngày không thuộc tháng nào:
      nó là VIỆC ĐANG TREO, phải thấy dù đang xem tháng nào (nguyên tắc 29 —
      xếp theo việc cần làm). Lọc theo loại thì vẫn theo, để chip "Mọi loại"
      không nói dối.

      Cũ nhất lên đầu: hợp đồng ký từ tháng 6 mà chưa chốt ngày thì gấp hơn
      cái ký tuần trước.

      BỎ HỢP ĐỒNG ĐÃ XONG (bước 9 và 18). Đo 19/11 ngay sau khi làm khu này:
      8 buổi đang không có ngày, và CẢ 8 đều thuộc hợp đồng đã hoàn thành từ
      2024–2026 — dòng lịch rác chép về từ AppSheet. Không lọc thì khu này
      hiện 8 việc giả vĩnh viễn, mà việc giả làm người ta thôi tin cả khu.

      `buoc = null` thì GIỮ: hợp đồng chưa gõ bước không có nghĩa là đã xong.
      Viết thành OR chứ không `notIn`, vì trong SQL `null NOT IN (9,18)` ra
      null nên dòng đó bị loại oan.
    */
    prisma.lichChup.findMany({
      where: {
        matBenAppSheet: null,
        ngay: null,
        hopDong: { OR: [{ buoc: null }, { buoc: { notIn: [...BUOC_XONG] } }] },
        ...(loai ? { loai } : {}),
      },
      select: {
        id: true,
        loai: true,
        lyDoTrong: true,
        ghiChu: true,
        hopDong: {
          select: {
            id: true,
            tenKhach: true,
            ngayDat: true,
            loaiDV: true,
            khachHang: { select: { soDienThoai: true } },
          },
        },
      },
      orderBy: [{ taoLuc: "asc" }],
    }),
    /*
      Nhân viên còn làm — để ô chọn người trên từng đầu việc có cái mà bày.

      Khoá ghép là mã NẾU CÓ, không thì tên đăng nhập (`khoaNguoi`): học viên
      chưa có mã vẫn nhận được việc, anh chốt 14/11/2026.
    */
    prisma.nhanVien.findMany({
      where: { dangLam: true },
      orderBy: { ten: "asc" },
      select: { maNV: true, tenDangNhap: true, ten: true },
    }),
    /*
      Màu studio gán cho từng loại buổi (anh chốt 20/11/2026) — một truy vấn
      cho cả trang, dùng chung cho lưới, bảng danh sách và khu "Chờ xếp ngày".
    */
    docMauTheoBuoi(),
    /*
      Bảng tra mã người → tên, để đầu việc đã giao hiện TÊN chứ không phải mã
      (anh yêu cầu 20/11/2026). `cache` của React nên cả trang chỉ hỏi một lần.
    */
    tenTheoMaNV(),
    /*
      Danh mục việc phát sinh cho nút trên từng đầu việc — anh yêu cầu
      01/12/2026. Chỉ loại đang dùng: loại đã ngưng vẫn đọc được ở dòng cũ
      (chúng chép sẵn tên rồi), nhưng không được mời thêm mới nữa.
    */
    prisma.viecPhatSinh.findMany({
      where: { dangDung: true },
      select: { id: true, ten: true, giaThu: true, giaTra: true, donVi: true },
      orderBy: [{ thuTu: "asc" }, { ten: "asc" }],
    }),
  ]);

  /** Màu của một buổi, gộp sẵn để ba chỗ vẽ không ai phải tự tra bảng. */
  const nhomMau = (l: { loai: string | null; tuThem?: boolean; mau?: string | null }) =>
    nhomCuaBuoi({ loai: l.loai, mau: l.tuThem ? l.mau : mauTheoBuoi(mauBuoi, l.loai), tuThem: l.tuThem });

  /*
    ĐẦU VIỆC CỦA CÁC BUỔI TRONG THÁNG — anh yêu cầu 19/11/2026.

    "Trên lịch hãy hiển thị đầu việc lên hết để quản lý có thể chia việc trên
    lịch chụp cho dễ luôn."

    Đọc theo HỢP ĐỒNG của những buổi đang hiện, không đọc cả bảng: 5.299 đầu
    việc mà một tháng chỉ dính tới vài chục hợp đồng (nguyên tắc 53).

    HAI ĐƯỜNG GẮN VIỆC VÀO BUỔI, tuỳ hợp đồng lập ở đâu:

    1. Hợp đồng lập trên web TỪ 20/11/2026 có `CongViec.lichChupId` — người
       lập đã chỉ rõ việc nào làm buổi nào (bảng giá hạng mục khai sẵn, sửa
       được trong form). Tin thẳng cột đó: việc không gắn buổi là việc hậu kỳ
       họ cố ý để ngoài, không hiện lên lịch.

    2. 5.310 dòng chép từ AppSheet KHÔNG CÓ cột ấy. Với chúng vẫn phải đoán
       theo tên như từ 19/11: bỏ việc hậu kỳ bằng `laViecHauKy`, phần còn lại
       hiện ở mọi buổi của hợp đồng. Hợp đồng hai ngày thì cả hai ngày cùng
       hiện một danh sách — đó là giới hạn của dữ liệu cũ, không chữa được.

    Ranh giới giữa hai đường là CẢ HỢP ĐỒNG, không phải từng dòng việc: hợp
    đồng nào có dù chỉ một việc gắn buổi thì nó thuộc đường 1 trọn vẹn. Trộn
    hai đường trong cùng một hợp đồng thì việc thêm tay (không gắn buổi, tên
    không khớp `laViecHauKy`) sẽ mọc lên ở MỌI buổi — đúng cái lỗi đang chữa.

    Lọc bằng `laViecHauKy` ngay sau khi đọc chứ không trong SQL: phép phân
    loại phải có MỘT nguồn duy nhất, viết lại bằng tiếng SQL là sớm muộn hai
    bên lệch nhau. Đo 19/11: bỏ 1.366/5.299 việc (26%), đúng những tên
    Photoshop, edit clip, Dựng phim, Xưởng in.
  */
  /** Chỉ buổi TRONG tháng — cho con số ở tiêu đề và bảng Danh sách. */
  const dsThang = ds.filter((l) => l.ngay?.startsWith(thang));
  const hopDongIds = [...new Set([...ds, ...choNgay].map((l) => l.hopDong?.id).filter((x): x is string => !!x))];
  const viecTho = hopDongIds.length
    ? await prisma.congViec.findMany({
        where: { matBenAppSheet: null, hopDongId: { in: hopDongIds } },
        select: {
          id: true,
          hopDongId: true,
          lichChupId: true,
          loai: true,
          thoiHan: true,
          maAppSheet: true,
          /* Gói của việc đã khai buổi chưa — xem "ĐƯỜNG 2 XẾP THEO HẠN" bên dưới. */
          chiTiet: {
            select: {
              dichVu: {
                select: {
                  _count: { select: { buoi: true } },
                  buoi: { select: { loaiBuoi: { select: { ten: true } } } },
                },
              },
            },
          },
          donGia: true,
          soLuong: true,
          nguoiPhuTrachMaNV: true,
          trangThai: true,
          laPhatSinh: true,
          viecGocId: true,
          thuKhach: true,
          ghiChu: true,
        },
        orderBy: [{ loai: "asc" }],
      })
    : [];

  const gon = (v: (typeof viecTho)[number]): ViecBuoi => ({
    id: v.id,
    loai: v.loai,
    /*
      TIỀN CÔNG CHỈ QUẢN LÝ THẤY — sửa 20/11/2026 khi rà lại quyền.

      Bản 19/11 của em gửi con số này xuống cho mọi người đang xem lịch. Lịch
      chụp thì cả tiệm mở được và nó hiện MỌI buổi, nên suốt từ hôm đó 11 nhân
      viên thường nhìn được tiền công của nhau. Trang Đầu việc không hiện con
      số này ở đâu, và studio đã chốt 15/09 chỉ quản lý xem lương mỗi người —
      lỗi là ở chỗ em thêm cột tiền vào lịch mà không mang theo phép kiểm.
    */
    tienCong: quanTri ? Math.round(v.donGia * v.soLuong) : null,
    nguoiPhuTrachMaNV: v.nguoiPhuTrachMaNV,
    /*
      Tên người giữ việc đi kèm từng dòng việc, thay cho việc gửi cả danh bạ
      xuống để máy khách tự tra (nguyên tắc 55). Mã không tra ra tên — người
      đã nghỉ, mã cũ bên AppSheet — thì để null và ô hiện lại chính cái mã.
    */
    tenNguoiLam: v.nguoiPhuTrachMaNV
      ? (bangTen.get(v.nguoiPhuTrachMaNV.toLowerCase()) ?? null)
      : null,
    trangThai: v.trangThai,
    laPhatSinh: v.laPhatSinh,
    viecGocId: v.viecGocId,
    /* Tiền thu khách cùng lẽ với tiền công: chỉ quản lý thấy. */
    thuKhach: quanTri ? v.thuKhach : null,
    ghiChu: v.ghiChu,
  });

  /** Hợp đồng đã khai buổi cho việc — thuộc đường 1, xem chú thích trên. */
  const hdCoBuoi = new Set(
    viecTho.filter((v) => v.lichChupId && v.hopDongId).map((v) => v.hopDongId as string),
  );

  /*
    ĐƯỜNG 2 XẾP THEO HẠN CỦA VIỆC — anh báo 23/12/2026.

    Hợp đồng Xuân Nghi - Thanh Tú (AppSheet) có ba buổi: chụp album 19/11 đã
    xong, cưới nhà gái 26/12, nhà trai 27/12. Năm việc của buổi album (CHỤP
    ALBUM, Hair, Makeup, Stylist — đều "Đã làm") hiện luôn ở buổi cưới 26/12,
    vì đường 2 rải việc ra MỌI buổi.

    Việc AppSheet không có cột buổi nhưng có `thoiHan` — chính là ngày làm.
    Nên: hạn trùng ngày một buổi CỦA CHÍNH HỢP ĐỒNG ĐÓ thì chỉ hiện ở buổi ấy.
    Không trùng buổi nào (hạn trống, hạn lệch ngày) thì vẫn rải mọi buổi như
    cũ — thà hiện thừa còn hơn giấu mất một người cần có mặt.

    Đọc ngày của MỌI buổi trong hợp đồng, không chỉ buổi đang hiện: buổi 19/11
    nằm ngoài tháng 12 mà vẫn phải biết nó có, việc mới có chỗ về.

    Cùng ngày, đồng bộ bắt đầu sinh việc web cho TỪNG DÒNG còn trống của hợp
    đồng AppSheet (`sinhDauViecKhiDongBo`). Hợp đồng vì thế có thể mang cả
    việc AppSheet lẫn việc web gắn buổi — và luật "có việc gắn buổi là đường 1,
    việc không buổi là hậu kỳ cố ý" sẽ giấu sạch việc AppSheet. Nên hai ngoại
    lệ với luật ấy, xét theo TỪNG VIỆC:

    · việc AppSheet: không ai từng chọn buổi cho nó, luôn đi đường 2;
    · việc web của GÓI CHƯA KHAI BUỔI: ô "Làm ở buổi chụp nào" của gói ấy chỉ
      có đúng "Làm sau" (anh chỉ ra 23/12), nên "không buổi" ở đây không phải
      ý ai — hạn trùng ngày buổi nào thì hiện ở buổi đó. Không trùng thì vẫn
      ẩn như luật cũ.
  */
  /*
    VIỆC APPSHEET VỀ BUỔI CÙNG TÊN VỚI GÓI CỦA NÓ — anh báo tiếp 23/12/2026.

    Hợp đồng Ngọc Trinh - Huỳnh Đẩu: bốn việc của gói ảnh cổng (CHỤP ẢNH CỔNG,
    Hair, Makeup, Stylist) hiện ở buổi nhà gái 26/12. AppSheet đặt hạn của
    chúng là 26/12 — ngày ghi trên DÒNG DỊCH VỤ, không phải ngày buổi cổng — nên
    xếp theo hạn ở trên đặt nhầm chỗ.

    Gói GAC đã khai buổi của nó là "Chụp hình cổng", và hợp đồng có đúng một
    dòng lịch tên ấy. Tên buổi vì thế là căn cứ đứng TRƯỚC hạn: gói của việc có
    khai buổi, hợp đồng có dòng lịch cùng tên → việc về dòng đó. Nhiều dòng
    cùng tên (gói hai ngày) thì lấy dòng trùng hạn, không có dòng nào trùng thì
    hiện ở cả mấy dòng cùng tên. Không dòng nào cùng tên mới xét đến hạn.
  */
  const ngayCuaHD = new Map<string, Set<string>>();
  const lichCuaHD = new Map<string, { id: string; ngay: string | null; loai: string | null }[]>();
  if (hopDongIds.length) {
    for (const l of await prisma.lichChup.findMany({
      where: { hopDongId: { in: hopDongIds } },
      select: { id: true, hopDongId: true, ngay: true, loai: true },
    })) {
      if (!l.hopDongId) continue;
      lichCuaHD.set(l.hopDongId, [
        ...(lichCuaHD.get(l.hopDongId) ?? []),
        { id: l.id, ngay: l.ngay, loai: l.loai },
      ]);
      if (!l.ngay) continue;
      ngayCuaHD.set(l.hopDongId, (ngayCuaHD.get(l.hopDongId) ?? new Set()).add(l.ngay));
    }
  }

  /** Đường 1: việc gắn thẳng vào một dòng lịch. */
  const viecTheoBuoi = new Map<string, ViecBuoi[]>();
  /** Đường 2, hạn trùng ngày một buổi: khoá "hợp đồng|ngày". */
  const viecTheoNgay = new Map<string, ViecBuoi[]>();
  /** Đường 2 còn lại: việc chỉ biết hợp đồng, hiện ở mọi buổi của hợp đồng đó. */
  const viecTheoHopDong = new Map<string, ViecBuoi[]>();
  for (const v of viecTho) {
    if (!v.hopDongId) continue;
    if (v.lichChupId) {
      viecTheoBuoi.set(v.lichChupId, [...(viecTheoBuoi.get(v.lichChupId) ?? []), gon(v)]);
      continue;
    }
    if (laViecHauKy(v.loai)) continue;
    const tuAppSheet = !!v.maAppSheet;
    const goiChuaKhaiBuoi = v.chiTiet?.dichVu?._count.buoi === 0;
    /* Hợp đồng đã khai buổi: việc web không buổi là hậu kỳ, cố ý để ngoài lịch. */
    const anTheoLuatCu = hdCoBuoi.has(v.hopDongId) && !tuAppSheet;
    if (anTheoLuatCu && !goiChuaKhaiBuoi) continue;
    const cungTen = buoiCungTenGoi(
      (v.chiTiet?.dichVu?.buoi ?? []).map((b) => b.loaiBuoi.ten),
      v.thoiHan,
      lichCuaHD.get(v.hopDongId) ?? [],
    );
    if (cungTen.length) {
      for (const l of cungTen) {
        viecTheoBuoi.set(l.id, [...(viecTheoBuoi.get(l.id) ?? []), gon(v)]);
      }
      continue;
    }
    if (v.thoiHan && ngayCuaHD.get(v.hopDongId)?.has(v.thoiHan)) {
      const k = `${v.hopDongId}|${v.thoiHan}`;
      viecTheoNgay.set(k, [...(viecTheoNgay.get(k) ?? []), gon(v)]);
      continue;
    }
    if (anTheoLuatCu) continue;
    viecTheoHopDong.set(v.hopDongId, [...(viecTheoHopDong.get(v.hopDongId) ?? []), gon(v)]);
  }

  const [nam, thangSo] = thang.split("-").map(Number);

  /*
    Làm phẳng trước khi gửi xuống trình duyệt: `hopDong.khachHang.soDienThoai`
    lồng ba tầng, mà mỗi tầng là một lớp bọc nữa trong gói dữ liệu gửi kèm
    trang. Phẳng ra thì gói nhẹ hơn và lưới không phải biết hình dạng bảng
    trong database.
  */
  const buoi: BuoiLich[] = ds.map((l) => ({
    id: l.id,
    ngay: l.ngay,
    gio: l.gio,
    loai: l.loai,
    /* Việc tự thêm mang màu riêng của nó; buổi hợp đồng theo màu loại buổi. */
    mau: l.tuThem ? l.mau : mauTheoBuoi(mauBuoi, l.loai),
    tuThem: l.tuThem,
    /* Chỉ việc tự thêm mới cần — buổi của hợp đồng đã có tên khách. */
    tieuDe: l.tuThem ? l.hienThi : null,
    trangThai: l.trangThai,
    ghiChu: l.ghiChu,
    hopDongId: l.hopDong?.id ?? null,
    tenKhach: l.hopDong?.tenKhach ?? null,
    soDienThoai: l.hopDong?.khachHang?.soDienThoai ?? null,
    viec: [
      ...(viecTheoBuoi.get(l.id) ?? []),
      ...(l.hopDong?.id && l.ngay ? (viecTheoNgay.get(`${l.hopDong.id}|${l.ngay}`) ?? []) : []),
      ...(l.hopDong?.id ? (viecTheoHopDong.get(l.hopDong.id) ?? []) : []),
    ],
  }));

  const link = (thay: Record<string, string>) => {
    const p = new URLSearchParams({ thang, loai, xem: xem === "ds" ? "ds" : "", ...thay });
    for (const [k, v] of [...p.entries()]) if (!v) p.delete(k);
    return `/quan-ly/lich?${p}`;
  };
  const nay = homNay();

  return (
    /*
      ĐIỆN THOẠI: MỞ TRANG LÀ THẤY LỊCH — anh yêu cầu 22/12/2026 ("hiện tại phải
      kéo xuống dưới"). Đo trước khi sửa ở màn 375×812: lưới bắt đầu ở 739px,
      tức gần hết màn hình là tiêu đề, khung chép AppSheet và bộ lọc xuống
      dòng thành bốn hàng.

      `flex-col` để dời được khung chép AppSheet XUỐNG CUỐI trên điện thoại
      bằng `order` — vẫn MỘT bản, không gọi database hai lần. Trên máy tính
      thứ tự giữ y như cũ.
    */
    <div className="flex flex-col">
      <div className="flex items-center justify-between gap-x-3 gap-y-2 sm:flex-wrap sm:items-end sm:gap-x-4">
        <div className="min-w-0">
          <h1 className="flex items-center gap-2.5 font-display text-2xl font-medium sm:gap-3.5 sm:text-[1.75rem]">
            <BieuTuongTrang />
            Lịch chụp{" "}
            <span className="rounded-full bg-[var(--sac-nhat)] px-2.5 py-0.5 text-base font-semibold text-[var(--sac)] tabular-nums">
              {dsThang.length}
            </span>
          </h1>
        </div>
        {/*
          Nút thêm việc CŨNG ở đầu trang — anh duyệt 20/11/2026.

          Bản 20/11 sáng chỉ đặt nó trong panel ngày, vì bấm ở đó là ghi thẳng
          vào ngày đang mở. Vẫn đúng, nhưng người mở trang ra mà chưa chọn ngày
          nào thì không thấy nút đâu cả. Ở đây mặc định là HÔM NAY.
        */}
        {quanTri && <NutThemViecLich ngayGoiY={nay} />}
      </div>
      <div className="max-sm:order-last">
        <BangDongBo quanTri={laQuanTri(nguoi)} />
      </div>

      <ThanhLoc lop="mt-4 sm:mt-5">
        {/*
          HAI HÀNG, chia theo hai câu hỏi khác nhau: hàng trên là "xem tháng nào,
          kiểu gì", hàng dưới là "lọc loại buổi nào". Gộp một hàng thì mười mấy
          thứ nối đuôi nhau và nút sang tháng lẫn vào giữa đám chip loại.
        */}
        <HangLoc>
          <span className="inline-flex items-center gap-1 sm:mr-2">
            <Link href={link({ thang: doiThang(thang, -1) })} className="btn px-3" aria-label="Tháng trước">‹</Link>
            {/* Chữ "Tháng" giấu trên điện thoại để cả hàng nằm gọn một dòng. */}
            <span className="min-w-20 text-center font-medium tabular-nums sm:min-w-32">
              <span className="max-sm:sr-only">Tháng </span>
              {String(thangSo).padStart(2, "0")}/{nam}
            </span>
            <Link href={link({ thang: doiThang(thang, 1) })} className="btn px-3" aria-label="Tháng sau">›</Link>
          </span>
          {/* Về tháng này — trước đây lùi năm tháng rồi muốn quay lại phải bấm › năm lần. */}
          {thang !== thangNay() && (
            <Link href={link({ thang: thangNay() })} className="btn px-3">
              Hôm nay
            </Link>
          )}
          <NganLoc />
          {/* Công tắc kiểu xem — từ 15/11/2026 hiện ở mọi cỡ, vì lưới chạy được cả trên điện thoại. */}
          <ChipLoc href={link({ xem: "" })} bat={xem === "luoi"}>
            Lưới<span className="max-sm:hidden"> tháng</span>
          </ChipLoc>
          <ChipLoc href={link({ xem: "ds" })} bat={xem === "ds"}>
            Danh sách
          </ChipLoc>
        </HangLoc>

        {/*
          Chip loại buổi: trên điện thoại MỘT hàng vuốt ngang thay vì xuống ba
          dòng — lọc loại là việc thỉnh thoảng mới làm, không đáng đẩy lịch
          xuống cả trăm pixel.
        */}
        <HangLoc lop="max-sm:-mx-3 max-sm:flex-nowrap max-sm:overflow-x-auto max-sm:px-3 max-sm:pb-0.5 max-sm:[scrollbar-width:none]">
          <ChipLoc href={link({ loai: "" })} bat={!loai}>
            Mọi loại
          </ChipLoc>
          {demLoai
            .filter((d) => d.loai)
            .sort((a, b) => b._count._all - a._count._all)
            .map((d) => (
              <ChipLoc
                key={d.loai}
                href={link({ loai: d.loai! })}
                bat={loai === d.loai}
                so={d._count._all}
              >
                {d.loai}
              </ChipLoc>
            ))}
        </HangLoc>
      </ThanhLoc>

      {/*
        Khu CHỜ XẾP NGÀY — đứng trên lưới vì nó là việc cần làm, còn lưới là
        việc đã xếp xong. Chỉ hiện khi có buổi; không có thì trang y như cũ.

        Nó KHÔNG đổi theo tháng: buổi chưa có ngày không nằm trong tháng nào.
      */}
      {choNgay.length > 0 && (
        <section className="mt-5 rounded-lg border border-amber-300 bg-amber-50 p-4">
          <h2 className="font-display text-lg font-medium text-amber-900">
            Chờ xếp ngày <span className="tabular-nums opacity-70">{choNgay.length}</span>
          </h2>
          <p className="mt-1 text-xs text-amber-900/80">
            Khách đã mua buổi này nhưng chưa có ngày. Gọi khách chốt ngày rồi điền vào lịch của hợp
            đồng — buổi sẽ tự rời khỏi đây.
          </p>
          <ul className="mt-3 grid gap-2">
            {choNgay.map((l) => (
              <li
                key={l.id}
                className="flex flex-wrap items-baseline gap-x-3 gap-y-1 rounded-md border border-amber-300/70 bg-bg-raised px-3.5 py-2.5 text-sm"
              >
                <span className={`inline-flex items-center gap-2 ${LOP_NHOM[nhomMau(l)]}`}>
                  <span className="cham-lich" aria-hidden />
                  {l.loai ?? "—"}
                </span>
                {l.hopDong ? (
                  moHopDong ? (
                    <Link
                      href={`/quan-ly/hop-dong/${l.hopDong.id}`}
                      className="font-medium hover:text-accent"
                    >
                      {l.hopDong.tenKhach}
                    </Link>
                  ) : (
                    <span className="font-medium">{l.hopDong.tenKhach}</span>
                  )
                ) : (
                  <span className="text-fg-faint">chưa nối hợp đồng</span>
                )}
                {l.hopDong?.khachHang?.soDienThoai && (
                  <span className="text-xs text-fg-muted tabular-nums">
                    {l.hopDong.khachHang.soDienThoai}
                  </span>
                )}
                {/*
                  Lý do là thứ quyết việc phải làm, nên tô đậm hơn mọi thứ
                  khác trên dòng: "chưa chốt" thì gọi nhắc, "đã hoãn" thì phải
                  báo lại ekip đã xếp người.
                */}
                <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-medium text-amber-900">
                  {l.lyDoTrong ?? "chưa ghi lý do"}
                </span>
                {l.hopDong?.ngayDat && (
                  <span className="text-xs text-fg-faint">ký {ngayVN(l.hopDong.ngayDat)}</span>
                )}
                {l.ghiChu && <span className="text-xs text-fg-muted">{l.ghiChu}</span>}
              </li>
            ))}
          </ul>
        </section>
      )}

      {xem === "luoi" && (
        <LuoiLich
          ds={buoi}
          thang={thang}
          nay={nay}
          loaiPhatSinh={loaiPhatSinh}
          moHopDong={moHopDong}
          laQuanLy={quanTri}
          /*
            Danh sách nhân viên CẮT Ở MÁY CHỦ (nguyên tắc 55: danh sách nhân
            viên không cho nhân viên thường). Ô chọn người vốn đã lọc ở trình
            duyệt, nhưng lọc kiểu đó thì cả danh sách vẫn nằm trong nguồn
            trang — người thường chỉ cần tên của chính mình để nhận việc.
          */
          nhanVien={dsNhanVien
            .filter((n) => quanTri || khoaNguoi(n) === khoaToi)
            .map((n) => ({ maNV: khoaNguoi(n), ten: n.ten }))}
          quanTri={quanTri}
          maToi={khoaToi}
        />
      )}

      <Bang
        lop={`mt-5 ${xem === "ds" ? "" : "hidden"}`}
        cot={Object.values(COT)}
        trong={
          <>
            Tháng này chưa có lịch nào{loai ? ` thuộc loại “${loai}”` : ""}.{" "}
            {loai && (
              <Link href={link({ loai: "" })} className="text-accent underline underline-offset-2">
                Xem mọi loại
              </Link>
            )}
          </>
        }
      >
        {dsThang.map((l) => (
          <Hang
            key={l.id}
            lop={`align-top transition hover:bg-bg-soft ${l.ngay === nay ? "bg-accent-soft/40" : ""}`}
          >
            <O cot={COT.ngay} lop="whitespace-nowrap font-medium text-[var(--sac)] tabular-nums">
              {ngayVN(l.ngay)}
            </O>
            <O cot={COT.gio} lop="whitespace-nowrap tabular-nums">
              {l.gio ? <span className="font-medium">{l.gio}</span> : <span className="text-fg-faint">—</span>}
            </O>
            {/* Chấm màu cùng bảng với lưới — học màu một lần, đọc được cả hai kiểu xem. */}
            <O cot={COT.loai} lop={`whitespace-nowrap ${LOP_NHOM[nhomMau(l)]}`}>
              <span className="inline-flex items-center gap-2">
                <span className="cham-lich" aria-hidden />
                {/* Việc tự thêm không có loại buổi — tên việc đứng vào chỗ đó. */}
                {l.tuThem ? (l.hienThi ?? "Việc của tiệm") : (l.loai ?? "—")}
              </span>
            </O>
            <O cot={COT.khach}>
              {l.hopDong ? (
                <TenKhach ten={l.hopDong.tenKhach}>
                  {moHopDong ? (
                    <Link href={`/quan-ly/hop-dong/${l.hopDong.id}`} className="font-medium hover:text-accent">
                      {l.hopDong.tenKhach}
                    </Link>
                  ) : (
                    <span className="font-medium">{l.hopDong.tenKhach}</span>
                  )}
                  {l.ghiChu && <span className="block text-xs text-fg-muted">{l.ghiChu}</span>}
                </TenKhach>
              ) : (
                <>
                  <span className="text-fg-faint">—</span>
                  {l.ghiChu && <span className="block text-xs text-fg-muted">{l.ghiChu}</span>}
                </>
              )}
            </O>
            <O cot={COT.trangThai} lop="whitespace-nowrap text-fg-muted">
              {l.trangThai ?? "—"}
            </O>
          </Hang>
        ))}
      </Bang>
    </div>
  );
}
