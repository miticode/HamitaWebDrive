import Link from "next/link";
import { notFound } from "next/navigation";
import { getPrisma } from "@/lib/db";
import { MUI_GIO, boDau, tien } from "@/lib/constants";
import { batBuocDangNhap, laQuanTri, lapHopDong, xemHopDong } from "@/lib/phienNhanVien";
import { XemChoNhanVien } from "./XemChoNhanVien";
import { TEN_LOAI, laLoaiDichVu } from "@/lib/dichVuChung";
import { ngayVN } from "@/lib/hopDongChung";
import { buoiConSauKhiXong } from "@/lib/trangThaiBuoi";
import { albumDungChung } from "@/lib/albumChung";
import { khoaCuaToi, khoaNguoi, tenNV, tenTheoMaNV } from "@/lib/hopDongMayChu";
import { albumCuaHopDong } from "@/lib/noiAlbum";
import { docLoaiBuoi } from "@/lib/loaiBuoi";
import { NHOM, docDanhMuc } from "@/lib/danhMuc";
import { docMaAlbum } from "@/lib/docMaAlbum";
import { coGiaoAnh } from "@/lib/thuMucHopDong";
import { docTaiKhoan } from "@/lib/studioNoiBo";
import { NutTaoThuMuc } from "./NutTaoThuMuc";
import { buocTiepTheo, docBuocDayDu, laBuocXong } from "@/lib/buocHopDong";
import { NutPhieuThu, NutXoaHopDong, ThemPhieuThu } from "./NutHopDong";
import { KhoiLich } from "./KhoiLich";
import { KhoiViec } from "./KhoiViec";
import { DaiTienDo } from "./DaiTienDo";
import { NutKhauCuoi } from "./NutKhauCuoi";
import { ODoiTrangThai } from "./ODoiTrangThai";
import { KhoiTien } from "./KhoiTien";
import { TieuDeKhoi } from "./TieuDeKhoi";
import { buoiCungTenGoi, laViecHauKy } from "@/lib/viecLich";
import { BieuTuong } from "../../BieuTuong";
import { anhTheoHopDong } from "@/lib/soTamHauKy";
import { chuTienCong, kieuGoiDichVu, laViecTheoTam, type KieuGoi } from "@/lib/tienTheoTam";
import { Bang, Hang, O, type CotBang } from "../../_ui/Bang";

export const dynamic = "force-dynamic";

/* Hai bảng của trang này. "Mục" và "Nội dung" là tiêu đề thẻ trên điện thoại. */
const COT_DV = {
  ngayChup: { ten: "Ngày chụp" },
  muc: { ten: "Mục", chinh: true, lop: "min-w-64" },
  sl: { ten: "SL", phai: true },
  donGia: { ten: "Đơn giá", phai: true },
  thanhTien: { ten: "Thành tiền", phai: true },
} satisfies Record<string, CotBang>;

const COT_THU = {
  ngay: { ten: "Ngày" },
  noiDung: { ten: "Nội dung", chinh: true },
  hinhThuc: { ten: "Hình thức" },
  soTien: { ten: "Số tiền", phai: true },
  trangThai: { ten: "Trạng thái" },
  nguoi: { ten: "Người thu · duyệt" },
  viec: { ten: "Việc", phai: true, rong: true },
} satisfies Record<string, CotBang>;

type Props = { params: Promise<{ id: string }> };

const NGAY = new Intl.DateTimeFormat("vi-VN", { timeZone: MUI_GIO, day: "2-digit", month: "2-digit", year: "numeric" });

/** Hôm nay theo giờ studio, dạng "YYYY-MM-DD" — ngày mặc định của phiếu thu mới. */
function homNay(): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: MUI_GIO, year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
}

/** Một hợp đồng: khách, tiền, từng dòng dịch vụ, từng phiếu thu. Chỉ xem — xem BangDongBo. */
export default async function ChiTietHopDongPage({ params }: Props) {
  // Hợp đồng dính tiền và công nợ cả tiệm: bản đầy đủ chỉ quản lý và sale (anh chốt 21/09/2026).
  const nguoi = await batBuocDangNhap();
  const { id } = await params;
  /*
    Nhân viên khác thì xem BẢN KHÔNG TIỀN (anh yêu cầu 24/12/2026) thay vì bị
    đá về Tổng quan — xem `XemChoNhanVien`. Rẽ TRƯỚC mọi câu hỏi database của
    bản đầy đủ, để không ô tiền nào được đọc ra cho người này.
  */
  if (!xemHopDong(nguoi)) return <XemChoNhanVien id={id} nguoi={nguoi} />;
  const duocSua = lapHopDong(nguoi);
  const quanTri = laQuanTri(nguoi);
  const prisma = getPrisma();

  const [hd, bangTen, album, cacBuoc, loaiBuoi, boMa, dsLyDo, dsNhanVien, loaiPhatSinh] =
    await Promise.all([
    prisma.hopDong.findUnique({
      where: { id },
      include: {
        khachHang: true,
        chiTiet: {
          where: { matBenAppSheet: null },
          orderBy: [{ ngayChup: { sort: "asc", nulls: "last" } }, { taoLuc: "asc" }],
        },
        phieuThu: {
          where: { matBenAppSheet: null },
          orderBy: [{ ngayThu: { sort: "asc", nulls: "last" } }, { taoLuc: "asc" }],
        },
        lich: {
          where: { matBenAppSheet: null },
          orderBy: [{ ngay: { sort: "asc", nulls: "last" } }, { taoLuc: "asc" }],
          /* Đếm việc của từng buổi để nút "Bỏ" biết mà hỏi lại — xem `KhoiLich`. */
          include: { _count: { select: { congViec: true } } },
        },
        /*
          ĐẦU VIỆC CỦA HỢP ĐỒNG — anh yêu cầu 20/11/2026 ("trong phần chi tiết
          hợp đồng cũng hãy hiển thị đầu việc và người được chia việc, nhận
          việc"). Trước đó muốn biết nhà này ai chụp phải sang trang Đầu việc
          rồi lọc lại theo tên khách.
        */
        congViec: {
          where: { matBenAppSheet: null },
          orderBy: [{ loai: "asc" }, { taoLuc: "asc" }],
          select: {
            id: true,
            loai: true,
            soLuong: true,
            donGia: true,
            lichChupId: true,
            /* Ba ô dưới để xếp việc AppSheet về buổi — xem `buoiHienCua` bên dưới. */
            maAppSheet: true,
            thoiHan: true,
            chiTiet: {
              select: {
                dichVu: {
                  select: {
                    maDV: true,
                    ten: true,
                    maAlbum: true,
                    buoi: { select: { loaiBuoi: { select: { ten: true } } } },
                  },
                },
              },
            },
            nguoiPhuTrachMaNV: true,
            trangThai: true,
            ngayHoanThanh: true,
            laPhatSinh: true,
            thuKhach: true,
            viecGocId: true,
            ghiChu: true,
          },
        },
      },
    }),
    tenTheoMaNV(),
    albumCuaHopDong(id),
    docBuocDayDu(),
    docLoaiBuoi(),
    docMaAlbum(),
    docDanhMuc(NHOM.lyDoTrongNgay),
    /*
      Nhân viên còn làm, cho ô chọn người của từng đầu việc. CẮT Ở MÁY CHỦ với
      người không phải quản lý (nguyên tắc 55) — giống hệt trang Lịch và trang
      Đầu việc, xem chú thích ở hai nơi đó.
    */
    prisma.nhanVien.findMany({
      where: { dangLam: true },
      orderBy: { ten: "asc" },
      select: { maNV: true, tenDangNhap: true, ten: true },
    }),
    /*
      Danh mục việc phát sinh — anh yêu cầu 01/12/2026. Chỉ lấy loại đang dùng:
      loại đã ngưng vẫn phải đọc được ở những dòng cũ (chúng chép sẵn tên rồi),
      nhưng không được mời thêm mới nữa.
    */
    prisma.viecPhatSinh.findMany({
      where: { dangDung: true },
      select: { id: true, ten: true, giaThu: true, giaTra: true, donVi: true, cachTinh: true, moc: true },
      orderBy: [{ thuTu: "asc" }, { ten: "asc" }],
    }),
  ]);
  if (!hd) notFound();
  /* Gói ảnh của album — để quy tiền Photoshop trọn bộ ra mỗi tấm (chỉ quản lý thấy tiền). */
  /*
    Gói ảnh theo PHẦN của từng việc (album / hình cổng / cả hợp đồng) — anh
    chốt 25/12/2026: hợp đồng có cả hình cổng lẫn album thì mỗi việc
    Photoshop đối chiếu với gói của phần mình.
  */
  const goiTheoKieu = new Map<KieuGoi | null, number | null>();
  /* Photoshop trọn bộ ngày cưới đối chiếu với ảnh khách thả tim ở thư mục ngày cưới — không với gói in. */
  let anhNgayCuoi: number | null = null;
  const kieuCo = quanTri
    ? [...new Set(hd.congViec.filter((v) => laViecHauKy(v.loai)).map((v) => kieuGoiDichVu(v.chiTiet?.dichVu)))]
    : [];
  const kieuRieng = kieuCo.filter((k): k is KieuGoi => k !== null);
  const [anhCaHopDong, kqKieu, ngay] = await Promise.all([
    /* Cả hợp đồng: cho dòng nhắc thu thêm khách (ai xem hợp đồng cũng cần) và gói của việc không thuộc phần nào. */
    anhTheoHopDong([hd.id]).then((m) => m.get(hd.id) ?? null),
    Promise.all(kieuRieng.map((k) => anhTheoHopDong([hd.id], k))),
    kieuCo.includes(null) ? anhTheoHopDong([hd.id], "NGAY") : Promise.resolve(null),
  ]);
  goiTheoKieu.set(null, anhCaHopDong?.soAnhGoi ?? null);
  kieuRieng.forEach((k, i) => goiTheoKieu.set(k, kqKieu[i].get(hd.id)?.soAnhGoi ?? null));
  anhNgayCuoi = ngay?.get(hd.id)?.anhChon ?? null;

  /*
    NHẮC SALE THU TIỀN ẢNH VƯỢT GÓI — anh chốt 25/12/2026 ("1 tấm ảnh phát
    sinh sẽ thu 15.000 của khách"), chọn CHỈ NHẮC chứ không tự cộng vào hợp
    đồng: sale vẫn thêm dòng "Hình lụa" như trước (đo 25/12: 19/110 hợp đồng
    gói album có dòng ấy, giá 10.000–15.000đ), web tự cộng thì có ngày thu
    khách hai lần. Kèm số tấm Hình lụa đang có trên hợp đồng để sale tự so.
  */
  const vuotGoiKhach = anhCaHopDong?.vuotGoi ?? 0;
  const thuThemKhach = anhCaHopDong?.thuThem ?? 0;
  const tamHinhLua = hd.chiTiet
    .filter((d) => boDau(d.tenDV ?? "").includes("hinh lua"))
    .reduce((s, d) => s + d.soLuong, 0);
  /*
    GÓI CHỈ CHỈNH SỬA, KHÔNG IN (25/12/2026): tấm vượt là tấm CHỈNH thêm, sale
    thu bằng dòng "Chỉnh sửa file ảnh" (mã pts) chứ không phải Hình lụa. Chia
    phần vượt theo kiểu gói để nói đúng dòng cần thêm.
  */
  const tamChinhThem = hd.chiTiet
    .filter((d) => boDau(d.tenDV ?? "").includes("chinh sua file"))
    .reduce((s, d) => s + d.soLuong, 0);
  const vuotChinh = (anhCaHopDong?.nhomVuot ?? []).filter((n) => n.chiChinh).reduce((s, n) => s + n.vuot, 0);
  const vuotIn = (anhCaHopDong?.nhomVuot ?? []).filter((n) => !n.chiChinh).reduce((s, n) => s + n.vuot, 0);
  const daCoDong = (vuotIn === 0 || tamHinhLua > 0) && (vuotChinh === 0 || tamChinhThem > 0);

  /*
    DÒNG PHÁT SINH HIỆN LUÔN TRONG BẢNG DỊCH VỤ — anh yêu cầu 02/12/2026
    ("khi có việc phát sinh thì sẽ tự tạo trong hợp đồng thêm phần dịch vụ
    phát sinh thêm").

    Trước đó tiền phát sinh CHỈ chảy ngầm vào "Tiền hàng" qua `tinhLaiTien`,
    nên bảng này cộng lại không ra con số ở khối Tiền: nhà tùnghamita có
    20.170.000đ hai dòng dịch vụ mà Tiền hàng ghi 20.370.000đ, chênh đúng
    200.000đ của một phát sinh không ai nhìn thấy ở đây.

    DỰNG TỪ ĐẦU VIỆC, KHÔNG TẠO DÒNG `ChiTietHopDong` THẬT. Tạo dòng thật
    nghe thuận tai hơn nhưng đẻ ra hai nguồn sự thật cho cùng một khoản tiền:
    sửa giá phát sinh thì phải nhớ sửa cả hai, xoá sót một bên là hợp đồng
    lệch mà không ai biết. Thêm nữa `ChiTietHopDong.maAppSheet` là cột bắt
    buộc và duy nhất — muốn tạo dòng là phải bịa mã AppSheet cho thứ AppSheet
    chưa từng có.

    LỌC `thuKhach > 0` chứ không lấy mọi phát sinh: bảng này cộng lại phải
    bằng đúng "Tiền hàng", mà `tinhLaiTien` chỉ cộng `thuKhach`. Phát sinh
    chỉ trả thợ (tiền đi phà, tiền xe) là chi phí của tiệm, không phải thứ
    khách mua — nó nằm ở khối Đầu việc và ở lương sản phẩm.
  */
  /*
    VIỆC APPSHEET HIỆN Ở BUỔI CÙNG TÊN VỚI GÓI CỦA NÓ — anh báo 23/12/2026:
    hợp đồng Ngọc Trinh - Huỳnh Đẩu, buổi "Chụp hình cổng" trống trơn trong khi
    bốn việc của gói ảnh cổng nằm dưới "Không thuộc buổi nào".

    Cùng luật với Lịch chụp (`buoiCungTenGoi`), chỉ khác một chỗ: ở đây mỗi
    việc nằm ĐÚNG MỘT khối, nên chỉ nhận khi ra đúng một buổi; ra nhiều buổi
    (gói hai ngày, hạn không trùng ngày nào) thì để ở khối cuối như cũ.

    Chỉ để HIỂN THỊ — không ghi `lichChupId` vào database. Việc AppSheet vẫn là
    việc AppSheet; việc hậu kỳ (Photoshop…) vẫn ở khối cuối dù gói có buổi.

    GÓI CHƯA KHAI BUỔI — anh báo tiếp 23/12/2026: hợp đồng Ti Trần (gói BBTK3,
    một buổi "chụp bé" 23/12) có CHỤP BÉ, Stylist nằm dưới "Không thuộc buổi
    nào". 76/96 gói đang dùng chưa khai buổi, nên ghép theo tên không có gì để
    ghép. Khi đó đi y như Lịch chụp: hạn trùng ngày đúng một buổi thì về buổi
    ấy; hợp đồng chỉ có một buổi thì về buổi duy nhất (lịch cũng hiện việc ở
    mọi buổi khi hạn không trùng). Áp cho cả việc web của gói chưa khai buổi —
    ô "Làm ở buổi nào" của gói đó chỉ có "Làm sau", nên "không buổi" không
    phải ý ai.
  */
  const buoiHienCua = (v: (typeof hd.congViec)[number]): string | null => {
    if (v.lichChupId || v.laPhatSinh || laViecHauKy(v.loai)) return v.lichChupId;
    const buoiGoi = v.chiTiet?.dichVu?.buoi;
    const goiChuaKhaiBuoi = !!v.chiTiet?.dichVu && buoiGoi?.length === 0;
    if (!v.maAppSheet && !goiChuaKhaiBuoi) return null;
    const ra = buoiCungTenGoi((buoiGoi ?? []).map((b) => b.loaiBuoi.ten), v.thoiHan, hd.lich);
    if (ra.length) return ra.length === 1 ? ra[0].id : null;
    const trungHan = hd.lich.filter((l) => l.ngay && l.ngay === v.thoiHan);
    if (trungHan.length === 1) return trungHan[0].id;
    /* Việc web: lịch chỉ rải ra mọi buổi khi hợp đồng chưa có việc nào gắn buổi — theo đúng vậy. */
    const raiMoiBuoi = !!v.maAppSheet || !hd.congViec.some((x) => x.lichChupId);
    return raiMoiBuoi && hd.lich.length === 1 ? hd.lich[0].id : null;
  };

  const phatSinhThu = hd.congViec
    .filter((v) => v.laPhatSinh && v.thuKhach > 0)
    .map((v) => {
      const goc = v.viecGocId ? hd.congViec.find((g) => g.id === v.viecGocId) : null;
      /* Buổi của chính nó; không có thì mượn buổi của việc gốc. */
      const buoiId = v.lichChupId ?? goc?.lichChupId ?? null;
      return {
        id: v.id,
        ten: v.loai ?? "Việc phát sinh",
        soLuong: v.soLuong,
        thuKhach: v.thuKhach,
        ghiChu: v.ghiChu,
        ngay: buoiId ? (hd.lich.find((l) => l.id === buoiId)?.ngay ?? null) : null,
        tenGoc: goc?.loai ?? null,
      };
    })
    .sort((a, b) => (a.ngay ?? "9999-99-99").localeCompare(b.ngay ?? "9999-99-99"));

  /*
    BƯỚC TIẾP THEO và AI LO — đợt soát UX, mục P1-5.

    Bảng `BuocHopDong` chép về 13/11 mang sẵn bước trước, bước sau và trách
    nhiệm (Sale 7 bước, Nhiếp ảnh 4), nhưng chưa hiện ra đâu cả. Trước đó muốn
    biết bước sau là gì phải mở form sửa rồi đọc hết mười tám dòng trong ô chọn.

    Hiện ở ĐÂY chứ không ở danh sách: danh sách đã có chip mang số bước, thêm
    một dòng nữa cho 100 dòng bảng là làm bảng khó đọc hơn chứ không dễ hơn.
  */
  /*
    ALBUM DÙNG CHUNG với hợp đồng khác — anh chốt 27/11/2026.

    Khối album dưới đây vốn chỉ đọc `HopDong.album`, tức qua cột
    `Gallery.hopDongId`. Hợp đồng thứ hai của một khách dùng lại album cũ thì
    cột ấy không trỏ về nó, nên trang báo "Chưa có album nào" trong khi ảnh
    của nhà ấy đang nằm trong album cũ.
  */
  const dungChung = await albumDungChung(hd.id);

  /* Buổi còn sót sau khi hợp đồng đã đi hết nhánh — xem `buoiConSauKhiXong`. */
  const buoiCon = buoiConSauKhiXong(hd.buoc, hd.lich);
  const buocSau = buocTiepTheo(cacBuoc, hd.trangThai);
  const xongNhanh = laBuocXong(cacBuoc, hd.trangThai);

  /*
    Khách đã bấm "đã chọn xong" mà hợp đồng vẫn đứng ở bước chờ khách (4 nhánh
    chụp, 13 nhánh tiệc) — nhắc một câu để người phụ trách chuyển bước.

    TỪ 19/11/2026 WEB TỰ CHUYỂN bước này (anh yêu cầu): khách bấm "đã chọn
    xong" là hợp đồng sang 5 hoặc 14 ngay, xem `buocSauKhiKhachChonXong`. Đảo
    ngược hẳn câu trước đó ở chỗ này — "web không tự chuyển, phải do người nhìn
    rồi quyết" — vì thực tế câu nhắc cũng bị bỏ qua, nên hợp đồng vẫn kẹt.

    CÂU NHẮC VẪN GIỮ, và không phải thừa: nó bắt những hợp đồng kẹt lại từ
    TRƯỚC 19/11 (khách đã báo xong hồi đó mà bước vẫn đứng ở 4 hoặc 13), và
    bắt cả trường hợp việc đổi bước tự động gặp sự cố — `doiBuocAlbum` nuốt
    lỗi để không làm hỏng việc báo của khách, nên nó có thể im lặng không đổi.
    Mất câu nhắc thì những hợp đồng đó không ai thấy nữa.
  */
  const daChonXong = album.find((a) => a.xongLuc);
  const nhacChuyenBuoc = daChonXong && (hd.buoc === 4 || hd.buoc === 13);

  /*
    SỐ TÀI KHOẢN CỦA TIỆM, cho ô "Vào tài khoản" của phiếu thu — anh yêu cầu
    02/12/2026.

    CHỈ HỎI KHI NGƯỜI ĐANG XEM SỬA ĐƯỢC: người chỉ-xem không có nút "Thêm
    phiếu thu" nào để mà chọn tài khoản, hỏi thêm một câu nữa là tốn thời gian
    database thức không để làm gì (nguyên tắc 53).
  */
  const dsTaiKhoan = duocSua
    ? docTaiKhoan(
        (
          await prisma.thongTinStudio.findUnique({
            where: { id: "studio" },
            select: { soTaiKhoan: true },
          })
        )?.soTaiKhoan,
      )
    : [];

  const choDuyet = hd.phieuThu.filter((p) => p.trangThai === "Chờ duyệt");

  return (
    <div className="max-w-5xl">
      <Link href="/quan-ly/hop-dong" className="eyebrow transition hover:text-accent">← Hợp đồng</Link>
      <div className="mt-3 flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <h1 className="font-display text-[1.75rem] font-medium text-balance">{hd.tenKhach || hd.khachHang?.ten || hd.maHD}</h1>
          <p className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-fg-muted">
            {hd.loaiDV && <span>{hd.loaiDV}</span>}
            {hd.ngayDat && (
              <>
                <span aria-hidden>·</span>
                <span>đặt {ngayVN(hd.ngayDat)}</span>
              </>
            )}
            {hd.nguoiLapMaNV && (
              <>
                <span aria-hidden>·</span>
                <span>{tenNV(bangTen, hd.nguoiLapMaNV)} lập</span>
              </>
            )}
          </p>
          <p className="mt-1 text-xs break-all text-fg-faint">{hd.maHD}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {/*
            In: ai vào được trang này thì in được — tờ giấy không có gì mà
            trang này chưa hiện. Sửa: quản lý + sale. Xoá: chỉ quản lý, và còn
            phải bấm hai lần trong hộp xác nhận. Giấu nút chỉ để đỡ bấm nhầm —
            chặn thật nằm trong server action (nguyên tắc 3).
          */}
          <Link href={`/quan-ly/in-hop-dong/${hd.id}`} className="btn">
            In hợp đồng
          </Link>
          {duocSua && (
            <Link href={`/quan-ly/hop-dong/${hd.id}/sua`} className="btn">
              Sửa hợp đồng
            </Link>
          )}
          {/*
            NÚT XOÁ TÁCH KHỎI HAI NÚT KIA — sửa 18/11/2026.

            Trước đó nó đứng sát "Sửa hợp đồng", cùng cỡ cùng dáng, chỉ khác
            màu chữ. Hai nút cạnh nhau mà một cái sửa được còn một cái xoá hẳn
            cả hợp đồng là mời người ta bấm nhầm — nhất là trên điện thoại khi
            các nút xuống dòng và đổi chỗ cho nhau.

            Hộp xác nhận hai lần bấm vẫn còn nguyên, đây chỉ là lớp đầu tiên.
          */}
          {quanTri && (
            <>
              <span className="mx-1 hidden h-5 w-px bg-line sm:block" aria-hidden />
              <NutXoaHopDong id={hd.id} maHD={hd.maHD} tenKhach={hd.tenKhach} />
            </>
          )}
        </div>
      </div>

      {/*
        DẢI TIẾN ĐỘ — anh yêu cầu 18/11/2026, dựng lại thành năm chặng 20/11.

        "Hợp đồng này đang ở bước nào, ai làm gì tiếp" là câu đầu tiên người
        mở trang cần trả lời. Bản 18/11 trả lời bằng một chip mang tên bước —
        đúng, nhưng phải thuộc lòng cả mười tám bước mới biết còn bao xa tới
        lúc giao hình. Nay năm chặng vẽ ra, nhìn một cái là thấy.

        Để ở đây, ngay dưới tên khách và chạy hết chiều ngang, vì nó nói về
        CẢ hợp đồng chứ không thuộc khối nào.
      */}
      <div className="mt-4">
        <DaiTienDo
          buoc={hd.buoc}
          tenBuoc={hd.trangThai}
          buocSau={buocSau?.ten ?? null}
          aiLo={buocSau?.trachNhiem ?? null}
          xongNhanh={xongNhanh && !!buocSau}
        />
        {/*
          Nút của hai khâu cuối nằm NGAY DƯỚI dải, không nằm trong dải: dải cố
          ý không phải nút bấm (xem chú thích đầu `DaiTienDo`), còn đây là chỗ
          duy nhất đẩy được bốn mối nối cuối mà trước 27/11/2026 không có
          đường nào đi.

          Chỉ người được sửa hợp đồng mới thấy nút. Giấu nút CHỈ để đỡ bấm
          nhầm — chặn thật nằm trong `xacNhanKhauCuoiAction` (nguyên tắc 3).
        */}
        {duocSua && (
          <NutKhauCuoi hopDongId={hd.id} buoc={hd.buoc} guiFile={!!anhCaHopDong?.coChinh && tamHinhLua === 0} />
        )}
        {/* Quản lý + sale tự chọn trạng thái (25/12/2026) — chặn thật ở `doiTrangThaiAction`. */}
        {duocSua && (
          <ODoiTrangThai hopDongId={hd.id} hienTai={hd.trangThai} cacBuoc={cacBuoc.map((b) => b.ten)} />
        )}

        {/*
          NHẮC KHI HỢP ĐỒNG ĐÃ XONG MÀ LỊCH CÒN BUỔI — anh yêu cầu 27/11/2026.

          Khách quay lại book thêm thì có người thêm thẳng buổi mới vào hợp
          đồng cũ. Hợp đồng ấy đã ở bước 9 hoặc 18 nên bước đứng nguyên — đúng
          theo phép chỉ-nâng, nhưng buổi mới không có bước nào theo dõi: nhà
          đang chụp mà hợp đồng nói "hoàn thành".

          CHỈ NÓI RA, không tự xử. Hai cách giải quyết đều hợp lệ tuỳ nhà, mà
          web đoán hộ là chọn thay người đang ngồi với khách.
        */}
        {buoiCon.length > 0 && (
          <p className="mt-3 rounded-md border border-amber-300 bg-amber-50 px-4 py-3 text-sm leading-relaxed text-amber-900">
            Hợp đồng đã ở bước cuối, nhưng lịch còn{" "}
            <b>
              {buoiCon.length} buổi chưa chụp xong
            </b>
            : {buoiCon.map((b) => `${b.loai ?? "buổi"}${b.ngay ? ` ${ngayVN(b.ngay)}` : ""}`).join(" · ")}.{" "}
            Khách book thêm thì nên <b>lập hợp đồng riêng</b> cho lần sau — buổi thêm vào đây
            không có bước nào theo dõi, và tiền cũng gộp chung vào hợp đồng cũ.
          </p>
        )}
      </div>

      {hd.matBenAppSheet && (
        <p className="mt-4 rounded-md border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-900">
          Hợp đồng này không còn bên AppSheet (thấy mất lúc {NGAY.format(hd.matBenAppSheet)}). Web vẫn giữ lại để tra.
        </p>
      )}

      {/*
        BỐ CỤC WORKSPACE — anh duyệt 20/11/2026 (KE-HOACH-GIAO-DIEN §4.3).

        Trước đó bảy khối xếp dọc một mạch: Khách · Tiền · Album · Dịch vụ ·
        Lịch · Đầu việc · Phiếu thu. Trên màn rộng thì nửa phải trống trơn, mà
        muốn xem còn nợ bao nhiêu với album tới đâu vẫn phải cuộn qua nhau.

        Hai cột từ 1024px: TRÁI là thứ người ta làm việc trên đó (lịch, đầu
        việc, dịch vụ, phiếu thu), PHẢI là thứ liếc một cái rồi thôi (tiền,
        album, liên hệ khách). Cột phải hẹp và `sticky` nên cuộn tới đâu nó
        vẫn đứng đó.

        TRÊN ĐIỆN THOẠI CỘT PHẢI LÊN TRƯỚC (`order-first`): tiền và album là
        hai thứ mở hợp đồng ra để liếc, không phải thứ cuộn mãi mới tới.
      */}
      <div className="mt-6 grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_21rem]">
      <div className="order-first grid min-w-0 grid-cols-1 gap-6 lg:order-none lg:col-start-2">
        <section data-sac="khach" className="overflow-hidden rounded-md border border-line bg-bg-raised p-4">
          {/* Dải đầu thẻ mang sắc của loại (nguyên tắc 70) — Khách xanh dương. */}
          <h2 className="eyebrow -mx-4 -mt-4 flex items-center gap-2 bg-[var(--sac-nhat)] px-4 py-2.5 font-semibold">
            <BieuTuong href="/quan-ly/khach-hang" />
            Khách
          </h2>
          <dl className="mt-3 grid grid-cols-[7rem_1fr] gap-x-3 gap-y-1.5 text-sm">
            <dt className="text-fg-muted">Tên</dt>
            <dd>
              {hd.khachHang ? (
                <Link href={`/quan-ly/khach-hang/${hd.khachHang.id}`} className="hover:text-accent">
                  {hd.khachHang.ten}
                </Link>
              ) : (
                hd.tenKhach
              )}
            </dd>
            <dt className="text-fg-muted">Điện thoại</dt>
            <dd className="tabular-nums">
              {hd.khachHang?.soDienThoai ? (
                <a href={`tel:${hd.khachHang.soDienThoai}`} className="hover:text-accent">{hd.khachHang.soDienThoai}</a>
              ) : (
                "—"
              )}
            </dd>
            {hd.khachHang?.tinh && (
              <>
                <dt className="text-fg-muted">Tỉnh</dt>
                <dd>{hd.khachHang.tinh}</dd>
              </>
            )}
            {hd.diaChi && (
              <>
                <dt className="text-fg-muted">Địa chỉ</dt>
                <dd>{hd.diaChi}</dd>
              </>
            )}
          </dl>
        </section>

        <KhoiTien
          thanhTien={hd.thanhTien}
          khuyenMai={hd.khuyenMai}
          tongTien={hd.tongTien}
          daThu={hd.daThu}
          conLai={hd.conLai}
          soPhieuChoDuyet={choDuyet.length}
        />

      <section data-sac="album">
        <TieuDeKhoi bieuTuong="/admin" ten="Album ảnh" so={album.length + dungChung.length} />
        {nhacChuyenBuoc && (
          <p className="mt-2 rounded-md border border-amber-300 bg-amber-50 px-4 py-2.5 text-sm text-amber-900">
            Khách đã báo chọn xong ảnh ngày {NGAY.format(daChonXong!.xongLuc!)} mà hợp đồng còn ở bước{" "}
            {hd.buoc}.{" "}
            {duocSua ? (
              <Link href={`/quan-ly/hop-dong/${hd.id}/sua`} className="underline underline-offset-2">
                Chuyển bước
              </Link>
            ) : (
              "Nhờ quản lý hoặc sale chuyển bước giúp."
            )}
          </p>
        )}
        {vuotGoiKhach > 0 && (
          <p
            className={`mt-2 rounded-md border px-4 py-2.5 text-sm ${
              daCoDong ? "border-line bg-bg-raised text-fg-muted" : "border-amber-300 bg-amber-50 text-amber-900"
            }`}
          >
            {vuotIn === 0 ? "Khách chọn chỉnh vượt gói" : "Khách thả tim vượt gói"}{" "}
            <b className="tabular-nums">{vuotGoiKhach} tấm</b> — thu thêm{" "}
            <b className="tabular-nums">{tien(thuThemKhach)}đ</b>
            {" ("}
            {[
              ...anhCaHopDong!.nhomVuot
                .filter((n) => n.vuot > 0)
                .map(
                  (n) =>
                    `${n.ten === "gói chung" || n.muc.length === 1 ? n.muc.join(", ") : n.ten} ${n.soTam}/gói ${n.chiChinh ? "chỉnh " : ""}${n.goi}`,
                ),
              ...(anhCaHopDong!.tangDung > 0 ? [`đã trừ ${anhCaHopDong!.tangDung} tấm tặng`] : []),
            ].join(" · ")}
            ).{" "}
            {[
              vuotIn > 0 &&
                (tamHinhLua > 0
                  ? `Hợp đồng đang có ${tamHinhLua} tấm Hình lụa — so lại xem đã đủ chưa.`
                  : "Hợp đồng chưa có dòng thu ảnh thêm — sale thêm dòng Hình lụa giúp."),
              vuotChinh > 0 &&
                (tamChinhThem > 0
                  ? `Hợp đồng đang có ${tamChinhThem} tấm “Chỉnh sửa file ảnh” — so lại xem đã đủ chưa.`
                  : "Hợp đồng chưa có dòng thu chỉnh thêm — sale thêm dòng “Chỉnh sửa file ảnh” giúp."),
            ]
              .filter(Boolean)
              .join(" ")}
          </p>
        )}
        {/*
          Gói chỉ chỉnh mà hợp đồng lại có dòng Hình lụa: khách đã đặt IN LẺ
          (anh chốt 25/12/2026 — muốn in thì sale/quản lý thêm dòng in lẻ). Tim
          trong album là ảnh cần CHỈNH, không cho biết tấm nào in — nhắc hỏi khách.
        */}
        {anhCaHopDong?.coChinh && tamHinhLua > 0 && (
          <p className="mt-2 rounded-md border border-line bg-bg-raised px-4 py-2.5 text-sm text-fg-muted">
            Gói chỉ chỉnh sửa, gửi file — nhưng hợp đồng có <b className="tabular-nums">{tamHinhLua} tấm Hình lụa</b> (in
            lẻ). Hỏi khách in tấm nào trước khi gửi xưởng.
          </p>
        )}
        {album.length === 0 ? (
          <div className="mt-2">
            {/*
              ĐÃ CÓ ALBUM DÙNG CHUNG thì đừng giục tạo album — anh chốt
              27/11/2026. Câu "web đang tự tạo thư mục, tải lại sau vài giây"
              nói sai hẳn ở cảnh này: web đã gộp xong vào album lần chụp
              trước, không tạo gì nữa. Để nguyên là mời người ta bấm nút tạo
              thêm một album thứ hai, đúng thứ vừa tránh được.
            */}
            {dungChung.length > 0 ? (
              <p className="text-sm text-fg-muted">
                Hợp đồng này không có album riêng — ảnh của nó nằm trong album dùng chung
                ngay dưới, để khách không phải cài app lần nữa.
              </p>
            ) : (
              <>
                <p className="text-sm text-fg-muted">
                  Chưa có album nào.{" "}
                  {coGiaoAnh(hd.loaiDV)
                    ? "Hợp đồng vừa lập thì web đang tự tạo thư mục — tải lại trang sau vài giây. Lâu quá thì bấm nút dưới."
                    : `Loại “${hd.loaiDV ?? "—"}” thường không giao ảnh, nên web không tự tạo thư mục.`}{" "}
                  Album đã có sẵn trên Drive thì mở trang quản lý album rồi bấm “Gắn hợp đồng”.
                </p>
                {duocSua && <NutTaoThuMuc hopDongId={hd.id} tenKhach={hd.tenKhach} boMa={boMa} />}
              </>
            )}
          </div>
        ) : (
          <ul className="mt-3 divide-y divide-line rounded-md border border-line bg-bg-raised text-sm">
            {album.map((a) => (
              <li key={a.id} className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 px-4 py-3">
                <span className="min-w-0">
                  <Link href={`/admin/${a.slug}`} className="font-medium hover:text-accent">
                    {a.ten}
                  </Link>
                  <span className="block text-xs text-fg-muted">
                    Tạo {NGAY.format(a.taoLuc)}
                    {a.xongLuc ? ` · khách báo chọn xong ${NGAY.format(a.xongLuc)}` : " · khách chưa báo chọn xong"}
                    {a.soMucXong > 1 ? ` (${a.soMucXong} thư mục)` : ""}
                  </span>
                </span>
                <span className="shrink-0 text-right">
                  <span className="font-medium tabular-nums">{a.soTim}</span>
                  <span className="text-fg-muted"> tấm khách chọn in</span>
                  <Link
                    href={`/admin/${a.slug}/don-in`}
                    className="ml-3 text-xs text-fg-muted underline underline-offset-2 hover:text-accent"
                  >
                    Đơn giao in
                  </Link>
                </span>
              </li>
            ))}
          </ul>
        )}
        {/*
          ALBUM DÙNG CHUNG đứng riêng một khối, không trộn vào danh sách trên:
          album trên là của RIÊNG hợp đồng này, còn đây là album của lần chụp
          trước mà nay ảnh nhà này gửi nhờ vào — khác nhau ở chỗ bấm "Bỏ gắn"
          hay xoá album sẽ đụng tới ai.

          Kèm tên thư mục vì trong một album chung, chỉ mấy thư mục ấy mới là
          phần ảnh của hợp đồng này.
        */}
        {dungChung.length > 0 && (
          <div className="mt-3 rounded-md border border-line bg-bg-raised px-4 py-3 text-sm">
            <p className="eyebrow">Dùng chung album của lần chụp trước</p>
            <ul className="mt-2 grid gap-2">
              {dungChung.map((a) => (
                <li key={a.id} className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                  <Link href={`/admin/${a.slug}`} className="font-medium hover:text-accent">
                    {a.title}
                  </Link>
                  <span className="text-xs text-fg-faint">
                    {a.thuMuc.length
                      ? `ảnh nhà này ở: ${a.thuMuc.join(" · ")}`
                      : "chưa gắn thư mục nào — khách báo chọn xong sẽ không đổi được bước"}
                  </span>
                </li>
              ))}
            </ul>
            <p className="mt-2 text-xs leading-relaxed text-fg-muted">
              Khách không phải cài app lần nữa: ảnh lần này nằm chung app cũ.
            </p>
          </div>
        )}

        {/*
          Nút tạo hiện CẢ KHI đã có album — anh yêu cầu 15/11/2026. Gói cưới
          hai ngày cần hai album (HER nhà gái, HIS nhà trai), và 2.400 hợp
          đồng cũ có thể thiếu một bên. Bấm nhầm thì server action hỏi lại kèm
          tên album đang có, không tạo ngay.
        */}
        {album.length > 0 && duocSua && <NutTaoThuMuc hopDongId={hd.id} tenKhach={hd.tenKhach} boMa={boMa} />}
      </section>

      </div>

      <div className="grid min-w-0 grid-cols-1 gap-6 lg:col-start-1 lg:row-start-1">
      <section data-sac="dich-vu">
        <TieuDeKhoi bieuTuong="/quan-ly/dich-vu" ten="Dịch vụ, trang phục" so={hd.chiTiet.length + phatSinhThu.length} />
        <Bang lop="mt-3" cot={Object.values(COT_DV)} trong="Chưa có dòng nào.">
          {/*
            MỘT mảng duy nhất chứ không phải hai biểu thức `.map` cạnh nhau:
            `Bang` nhận ra bảng rỗng bằng `children.length === 0`, mà hai
            mảng rỗng đặt cạnh nhau lại cho `children.length === 2` — bảng
            trống trơn mà câu "Chưa có dòng nào." không bao giờ hiện.
          */}
          {[
            ...hd.chiTiet.map((c) => (
            <Hang key={c.id} lop="align-top">
              <O cot={COT_DV.ngayChup} lop="whitespace-nowrap text-fg-muted tabular-nums">
                {ngayVN(c.ngayChup) || "—"}
              </O>
              <O cot={COT_DV.muc}>
                <span className="text-xs text-fg-faint">
                  {c.loai && laLoaiDichVu(c.loai) ? TEN_LOAI[c.loai] : ""}
                  {c.maDV ? ` · ${c.maDV}` : ""}
                </span>
                <span className="block font-medium">
                  {c.dichVuId ? (
                    <Link href={`/quan-ly/dich-vu/${c.dichVuId}`} className="hover:text-accent">
                      {c.tenDV ?? c.maDV}
                    </Link>
                  ) : (
                    (c.tenDV ?? c.maDV ?? "—")
                  )}
                </span>
                {c.chiTiet && c.chiTiet !== c.tenDV && (
                  <span className="mt-0.5 block text-xs leading-relaxed whitespace-pre-line text-fg-muted">
                    {c.chiTiet}
                  </span>
                )}
                {c.ghiChu && (
                  <span className="mt-1 block rounded-sm bg-amber-50 px-1.5 py-1 text-xs text-amber-900">
                    {c.ghiChu}
                  </span>
                )}
              </O>
              <O cot={COT_DV.sl} lop="tabular-nums">
                {c.soLuong}
              </O>
              <O cot={COT_DV.donGia} lop="whitespace-nowrap tabular-nums">
                {tien(c.donGia)}đ
              </O>
              <O cot={COT_DV.thanhTien} lop="whitespace-nowrap tabular-nums">
                {tien(c.thanhTien)}đ
              </O>
            </Hang>
            )),
            ...phatSinhThu.map((p) => (
              <Hang key={p.id} lop="align-top">
                <O cot={COT_DV.ngayChup} lop="whitespace-nowrap text-fg-muted tabular-nums">
                  {ngayVN(p.ngay) || "—"}
                </O>
                <O cot={COT_DV.muc}>
                  {/*
                    Chip "phát sinh" đứng đúng chỗ dòng thường để mã dịch vụ:
                    người đọc bảng cần tách ngay thứ khách mua từ đầu với thứ
                    đẻ thêm trong ngày chạy tiệc — hai khoản ấy khác nhau ở
                    chỗ đã hỏi khách chưa.
                  */}
                  <span className="chip-phat-sinh">
                    phát sinh
                  </span>
                  <span className="mt-1 block font-medium">{p.ten}</span>
                  {p.tenGoc && (
                    <span className="mt-0.5 block text-xs text-fg-muted">của {p.tenGoc}</span>
                  )}
                  {/*
                    GHI CHÚ CỦA THỢ — anh yêu cầu 02/12/2026. Để nguyên xuống
                    dòng người ta gõ (`whitespace-pre-line`), giống hệt ô ghi
                    chú của dòng dịch vụ ngay phía trên.
                  */}
                  {p.ghiChu && (
                    <span className="mt-1 block rounded-sm bg-amber-50 px-1.5 py-1 text-xs whitespace-pre-line text-amber-900">
                      {p.ghiChu}
                    </span>
                  )}
                </O>
                <O cot={COT_DV.sl} lop="tabular-nums">
                  {p.soLuong}
                </O>
                <O cot={COT_DV.donGia} lop="whitespace-nowrap tabular-nums">
                  {p.soLuong > 0 ? `${tien(Math.round(p.thuKhach / p.soLuong))}đ` : "—"}
                </O>
                <O cot={COT_DV.thanhTien} lop="whitespace-nowrap tabular-nums">
                  {tien(p.thuKhach)}đ
                </O>
              </Hang>
            )),
          ]}
        </Bang>
      </section>

      <section data-sac="lich">
        <TieuDeKhoi bieuTuong="/quan-ly/lich" ten="Lịch chụp" so={hd.lich.length} />
        <KhoiLich
          loaiBuoi={loaiBuoi}
          lyDo={dsLyDo}
          hopDongId={hd.id}
          duocSua={duocSua}
          banDau={hd.lich.map((l) => ({
            id: l.id,
            ngay: l.ngay ?? "",
            gio: l.gio ?? "",
            loai: l.loai ?? "Ngày chụp",
            lyDoTrong: l.lyDoTrong ?? "",
            ghiChu: l.ghiChu ?? "",
            trangThai: l.trangThai ?? "Chưa làm",
            /* Database giữ MỐC, form chỉ cần biết có hay không — xem `DongLichSua`. */
            daGiaoVay: l.daGiaoVay !== null,
            daGuiAnhGoc: l.daGuiAnhGoc !== null,
            soViec: l._count.congViec,
          }))}
        />
      </section>

      {/*
        ĐẦU VIỆC đứng NGAY SAU LỊCH CHỤP, trước phiếu thu: nó gom theo buổi,
        nên đọc liền mạch với khối lịch ngay trên. Để sau phiếu thu thì người
        xem phải cuộn qua chuyện tiền nong mới tới chuyện chia người.
      */}
      {/*
        Hiện khối cả khi CHƯA có việc nào, miễn là có buổi hoặc có danh mục phát
        sinh: hợp đồng vừa lập chưa sinh việc vẫn có thể phát sinh thêm giờ ngay
        hôm chụp, mà giấu cả khối đi thì không còn chỗ nào để bấm.
      */}
      {(hd.congViec.length > 0 || (loaiPhatSinh.length > 0 && hd.lich.length > 0)) && (
        <section data-sac="viec">
          <TieuDeKhoi bieuTuong="/quan-ly/cong-viec" ten="Đầu việc" so={hd.congViec.length} />
          <KhoiViec
            hopDongId={hd.id}
            loaiPhatSinh={loaiPhatSinh}
            buoi={hd.lich.map((l) => ({
              id: l.id,
              ngay: l.ngay,
              gio: l.gio,
              loai: l.loai,
            }))}
            viec={hd.congViec.map((v) => ({
              id: v.id,
              loai: v.loai,
              lichChupId: buoiHienCua(v),
              /* Tiền công chỉ quản lý — studio chốt 15/09, xem lich/page.tsx. */
              tienCong: quanTri ? Math.round(v.donGia * v.soLuong) : null,
              /* Theo tấm / trọn bộ — anh chốt 25/12/2026, xem `chuTienCong`. */
              chuTien: quanTri
                ? chuTienCong(
                    v,
                    goiTheoKieu.get(kieuGoiDichVu(v.chiTiet?.dichVu)) ?? null,
                    kieuGoiDichVu(v.chiTiet?.dichVu),
                    kieuGoiDichVu(v.chiTiet?.dichVu) ? null : anhNgayCuoi,
                  )
                : null,
              nguoiPhuTrachMaNV: v.nguoiPhuTrachMaNV,
              tenNguoiLam: v.nguoiPhuTrachMaNV
                ? (bangTen.get(v.nguoiPhuTrachMaNV.toLowerCase()) ?? null)
                : null,
              trangThai: v.trangThai,
              ngayHoanThanh: v.ngayHoanThanh,
              laPhatSinh: v.laPhatSinh,
              viecGocId: v.viecGocId,
              /* Tiền thu khách cũng chỉ quản lý, cùng lẽ với tiền công. */
              thuKhach: quanTri ? v.thuKhach : null,
            ghiChu: v.ghiChu,
              /* Nút Tách — cùng phép chặn với `tachViecAction`, máy chủ kiểm lại. */
              tachDuoc:
                quanTri &&
                !v.laPhatSinh &&
                v.trangThai !== "Đã làm" &&
                Number.isInteger(v.soLuong) &&
                v.soLuong >= 2 &&
                !laViecTheoTam(v)
                  ? v.soLuong
                  : null,
              /* Nút Chia — cùng phép chặn với `chiaViecAction`, máy chủ kiểm lại. */
              chiaDuoc:
                quanTri && !v.laPhatSinh && v.trangThai !== "Đã làm" && v.soLuong === 1 && !laViecTheoTam(v),
            }))}
            nhanVien={dsNhanVien
              .filter((n) => quanTri || khoaNguoi(n) === khoaCuaToi(nguoi))
              .map((n) => ({ maNV: khoaNguoi(n), ten: n.ten }))}
            quanTri={quanTri}
            maToi={khoaCuaToi(nguoi)}
          />
        </section>
      )}

      <section data-sac="tien">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <TieuDeKhoi bieuTuong="/quan-ly/phieu-thu" ten="Phiếu thu" so={hd.phieuThu.length} />
          {duocSua && (
            <ThemPhieuThu hopDongId={hd.id} homNay={homNay()} laQuanLy={quanTri} taiKhoan={dsTaiKhoan} />
          )}
        </div>
        <Bang
          lop="mt-3"
          cot={[
            COT_THU.ngay,
            COT_THU.noiDung,
            COT_THU.hinhThuc,
            COT_THU.soTien,
            COT_THU.trangThai,
            COT_THU.nguoi,
            ...(quanTri ? [COT_THU.viec] : []),
          ]}
          trong="Chưa có phiếu thu nào."
        >
          {hd.phieuThu.map((p) => (
            <Hang key={p.id} lop="align-top">
              <O cot={COT_THU.ngay} lop="whitespace-nowrap text-fg-muted tabular-nums">
                {ngayVN(p.ngayThu)}
              </O>
              <O cot={COT_THU.noiDung}>
                {p.noiDung ?? "—"}
                {p.ghiChu && <span className="block text-xs text-fg-muted">{p.ghiChu}</span>}
              </O>
              <O cot={COT_THU.hinhThuc} lop="whitespace-nowrap text-fg-muted">
                {p.hinhThuc}
                {p.taiKhoan && <span className="block text-xs text-fg-faint">{p.taiKhoan}</span>}
              </O>
              <O cot={COT_THU.soTien} lop="whitespace-nowrap tabular-nums">
                {tien(p.soTien)}đ
              </O>
              <O
                cot={COT_THU.trangThai}
                lop={`whitespace-nowrap ${p.trangThai === "Chờ duyệt" ? "font-medium text-amber-800" : "text-fg-muted"}`}
              >
                {p.trangThai}
              </O>
              <O cot={COT_THU.nguoi} lop="whitespace-nowrap text-fg-muted">
                {tenNV(bangTen, p.nguoiTaoMaNV) ?? "—"}
                {p.nguoiDuyetMaNV && (
                  <span className="block text-xs text-fg-faint">duyệt: {tenNV(bangTen, p.nguoiDuyetMaNV)}</span>
                )}
              </O>
              {quanTri && (
                <O cot={COT_THU.viec}>
                  <NutPhieuThu id={p.id} choDuyet={p.trangThai === "Chờ duyệt"} />
                </O>
              )}
            </Hang>
          ))}
        </Bang>
      </section>

      </div>
      </div>

      {hd.ghiChu && (
        <section className="mt-8">
          <h2 className="eyebrow">Ghi chú</h2>
          <p className="mt-2 rounded-md border border-line bg-bg-raised px-4 py-3 text-sm leading-relaxed whitespace-pre-line">{hd.ghiChu}</p>
        </section>
      )}
    </div>
  );
}
