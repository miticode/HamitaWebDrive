import { getPrisma } from "@/lib/db";
import { motDongMoiNgay } from "@/lib/chamCong";
import { maKy } from "@/lib/luong";

/*
  CHI TIẾT LƯƠNG MỘT NGƯỜI — anh yêu cầu 01/01/2027: "khi ấn vào 1 người hãy
  hiển thị chi tiết lương".

  Bảng lương chỉ có con số gộp; người ta hỏi "24 công là những ngày nào",
  "lương SP 1,2 triệu là việc gì". Trang này trả lời bằng CHÍNH các dòng đã
  cộng ra con số đó — cùng phép lọc với `tinhThuKyLuong`, nếu không thì cộng
  tay danh sách ra một số, phiếu ra số khác:

    chấm công ← ChamCong theo tháng, lọc trùng bằng `motDongMoiNgay`
    việc      ← CongViec theo ngày hoàn thành trong tháng
    thưởng/phạt ← DanhGia theo KỲ LƯƠNG (không theo ngày ghi)

  KHÔNG kiểm quyền ở đây — trang gọi phải tự chặn (nguyên tắc 3).
*/

export type DongChamCong = {
  id: string;
  ngay: string;
  gioVao: Date | null;
  gioRa: Date | null;
  soGio: number;
  soNgayCong: number;
  trangThai: string | null;
  ghiChu: string | null;
};

export type DongViecXong = {
  id: string;
  ngay: string;
  loai: string | null;
  soLuong: number;
  donGia: number;
  thanhTien: number;
  laPhatSinh: boolean;
  hopDongId: string | null;
  tenKhach: string | null;
};

export type DongThuongPhat = {
  id: string;
  ngay: string | null;
  phat: boolean;
  dienGiai: string | null;
  mucTien: number | null;
  soLan: number | null;
  soTien: number;
  ghiChu: string | null;
};

export type SoLuong = {
  luongCung: number;
  soNgayLam: number;
  soGioLam: number;
  luongThang: number;
  luongSP: number;
  thuong: number;
  phat: number;
  tongLuong: number;
  tamUng: number;
  thucLanh: number;
  daThanhToan: number;
  conLai: number;
};

export type ChiTietLuong = {
  maNV: string;
  ten: string | null;
  phongBan: string | null;
  ngayCongThang: number;
  /** Lương cứng đang dùng và nó đến từ đâu — để người xem biết vì sao ra số ấy. */
  luongCung: { soTien: number; nguon: "da-khai" | "lich-su" | "chua-co"; ky: string | null };
  chamCong: DongChamCong[];
  viec: DongViecXong[];
  thuongPhat: DongThuongPhat[];
  /** Tính từ các dòng trên, ngay lúc mở trang. */
  hienTai: SoLuong;
  /** Phiếu đã lưu khi quản lý bấm "Tính kỳ này". null = kỳ chưa tính cho người này. */
  phieu: SoLuong | null;
  daChot: boolean;
};

export async function docChiTietLuong(maNV: string, nam: number, thang: number): Promise<ChiTietLuong> {
  const prisma = getPrisma();
  const ky = maKy(nam, thang);
  const thangChuoi = `${nam}-${String(thang).padStart(2, "0")}`;
  const khoa = maNV.trim().toLowerCase();
  const theoMa = { equals: maNV, mode: "insensitive" as const };

  const [tt, cham, viec, danhGia, nv, luongCu, phieu, kyLuong] = await Promise.all([
    prisma.thongTinStudio.findFirst({ select: { ngayCongThang: true } }),
    prisma.chamCong.findMany({
      where: { maNV: theoMa, ngay: { startsWith: thangChuoi }, matBenAppSheet: null },
      select: {
        id: true, maNV: true, ngay: true, bamAppSheet: true, gioVao: true, gioRa: true,
        soGio: true, soNgayCong: true, trangThai: true, ghiChu: true,
      },
    }),
    prisma.congViec.findMany({
      where: { nguoiPhuTrachMaNV: theoMa, ngayHoanThanh: { startsWith: thangChuoi }, matBenAppSheet: null },
      select: {
        id: true, ngayHoanThanh: true, loai: true, soLuong: true, donGia: true, thanhTien: true,
        laPhatSinh: true, hopDongId: true, hopDong: { select: { tenKhach: true } },
      },
      orderBy: [{ ngayHoanThanh: "desc" }, { id: "asc" }],
    }),
    prisma.danhGia.findMany({
      where: { maNV: theoMa, kyLuong: ky, matBenAppSheet: null },
      select: { id: true, ngay: true, loai: true, dienGiai: true, mucTien: true, soLan: true, soTien: true, ghiChu: true },
      orderBy: [{ ngay: "desc" }, { taoLuc: "desc" }],
    }),
    prisma.nhanVien.findFirst({
      where: { maNV: theoMa },
      select: { ten: true, phongBan: true, luongCung: true, maNV: true },
    }),
    prisma.luongNhanVien.findFirst({
      where: { maNV: theoMa, luongCung: { gt: 0 }, matBenAppSheet: null },
      select: { luongCung: true, kyLuong: true },
      orderBy: [{ nam: "desc" }, { thang: "desc" }],
    }),
    prisma.luongNhanVien.findFirst({ where: { maNV: theoMa, kyLuong: ky, matBenAppSheet: null } }),
    prisma.kyLuong.findFirst({ where: { maAppSheet: ky }, select: { daChot: true } }),
  ]);

  const ngayCongThang = tt?.ngayCongThang ?? 30;
  /* Cùng thứ tự ưu tiên với `tinhThuKyLuong`: số đã khai đè lên lịch sử. */
  const luongCung =
    nv?.luongCung != null
      ? { soTien: nv.luongCung, nguon: "da-khai" as const, ky: null }
      : luongCu
        ? { soTien: luongCu.luongCung, nguon: "lich-su" as const, ky: luongCu.kyLuong }
        : { soTien: 0, nguon: "chua-co" as const, ky: null };

  const chamCong: DongChamCong[] = motDongMoiNgay(cham)
    .filter((c) => c.ngay && (c.maNV ?? "").trim().toLowerCase() === khoa)
    .map((c) => ({
      id: c.id,
      ngay: c.ngay!,
      gioVao: c.gioVao,
      gioRa: c.gioRa,
      soGio: c.soGio ?? 0,
      soNgayCong: c.soNgayCong ?? 0,
      trangThai: c.trangThai,
      ghiChu: c.ghiChu,
    }))
    .sort((a, b) => b.ngay.localeCompare(a.ngay));

  const dsViec: DongViecXong[] = viec.map((v) => ({
    id: v.id,
    ngay: v.ngayHoanThanh!,
    loai: v.loai,
    soLuong: v.soLuong,
    donGia: v.donGia,
    thanhTien: v.thanhTien ?? 0,
    laPhatSinh: v.laPhatSinh,
    hopDongId: v.hopDongId,
    tenKhach: v.hopDong?.tenKhach ?? null,
  }));

  const thuongPhat: DongThuongPhat[] = danhGia.map((d) => ({
    id: d.id,
    ngay: d.ngay,
    phat: d.loai === "Phạt",
    dienGiai: d.dienGiai,
    mucTien: d.mucTien,
    soLan: d.soLan,
    soTien: d.soTien,
    ghiChu: d.ghiChu,
  }));

  /* Cùng công thức, cùng cách làm tròn với `tinhThuKyLuong`. */
  const soNgayLam = Math.round(chamCong.reduce((s, c) => s + c.soNgayCong, 0) * 100) / 100;
  const soGioLam = Math.round(chamCong.reduce((s, c) => s + c.soGio, 0) * 100) / 100;
  const luongThang = Math.round((luongCung.soTien / ngayCongThang) * soNgayLam);
  const luongSP = dsViec.reduce((s, v) => s + v.thanhTien, 0);
  const thuong = thuongPhat.filter((d) => !d.phat).reduce((s, d) => s + d.soTien, 0);
  const phat = thuongPhat.filter((d) => d.phat).reduce((s, d) => s + d.soTien, 0);
  const tongLuong = luongThang + luongSP + thuong - phat;
  /* Tạm ứng và đã trả do người nhập — chỉ phiếu đã lưu mới có. */
  const tamUng = phieu?.tamUng ?? 0;
  const daThanhToan = phieu?.daThanhToan ?? 0;
  const thucLanh = tongLuong - tamUng;

  return {
    maNV: nv?.maNV ?? phieu?.maNV ?? maNV,
    ten: nv?.ten ?? null,
    phongBan: nv?.phongBan ?? phieu?.phongBan ?? null,
    ngayCongThang,
    luongCung,
    chamCong,
    viec: dsViec,
    thuongPhat,
    hienTai: {
      luongCung: luongCung.soTien,
      soNgayLam,
      soGioLam,
      luongThang,
      luongSP,
      thuong,
      phat,
      tongLuong,
      tamUng,
      thucLanh,
      daThanhToan,
      conLai: thucLanh - daThanhToan,
    },
    phieu: phieu
      ? {
          luongCung: phieu.luongCung,
          soNgayLam: phieu.soNgayLam,
          soGioLam: phieu.soGioLam,
          luongThang: phieu.luongThang,
          luongSP: phieu.luongSP,
          thuong: phieu.thuong,
          phat: phieu.phat,
          tongLuong: phieu.tongLuong,
          tamUng: phieu.tamUng,
          thucLanh: phieu.thucLanh,
          daThanhToan: phieu.daThanhToan,
          conLai: phieu.conLai,
        }
      : null,
    daChot: !!kyLuong?.daChot,
  };
}
