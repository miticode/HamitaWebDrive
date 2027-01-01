import { getPrisma } from "@/lib/db";
import { boDau } from "@/lib/constants";
import { locHauKy } from "@/lib/nhomViec";
import { congNgay } from "@/lib/nhacNhanVien";

/*
  BA CÂU HỎI THÊM CHO TỔNG QUAN CỦA QUẢN LÝ — anh duyệt 02/01/2027 ("làm hết
  đi em"), sau khi em đề xuất ở lần làm danh sách "Việc của anh hôm nay".
  Mỗi hàm trả đúng thứ trang cần bày, không hơn (nguyên tắc 53: trang Tổng
  quan mở nhiều lần mỗi ngày).
*/

export type NhaGon = { hopDongId: string; tenKhach: string; ngay: string | null };

/**
 * Nhà SẮP CHỤP (hôm nay tới `soNgay` ngày tới) mà CHƯA ĐÓNG ĐỒNG NÀO — để gọi
 * nhắc cọc trước khi đi chụp. Đo 02/01/2027: 6 buổi trong 4 ngày tới, 0 nhà
 * như vậy — dòng này chỉ hiện khi có, nên ngày thường không làm rối trang.
 *
 * Hợp đồng tổng 0đ (chụp tặng, chụp mẫu) không tính: không có gì để nhắc.
 */
export async function nhaChuaDongCoc(homNay: string, soNgay: number): Promise<NhaGon[]> {
  const ds = await getPrisma().lichChup.findMany({
    where: {
      matBenAppSheet: null,
      ngay: { gte: homNay, lte: congNgay(homNay, soNgay) },
      hopDong: { matBenAppSheet: null, daThu: 0, tongTien: { gt: 0 } },
    },
    select: { ngay: true, hopDongId: true, hopDong: { select: { tenKhach: true } } },
    orderBy: { ngay: "asc" },
  });
  /* Một nhà nhiều buổi thì kể một lần, theo buổi sớm nhất. */
  const gap = new Map<string, NhaGon>();
  for (const b of ds) {
    if (b.hopDongId && !gap.has(b.hopDongId)) {
      gap.set(b.hopDongId, { hopDongId: b.hopDongId, tenKhach: b.hopDong?.tenKhach ?? "Khách", ngay: b.ngay });
    }
  }
  return [...gap.values()];
}

/**
 * Nhà KHÁCH ĐÃ CHỌN XONG ẢNH mà việc hậu kỳ còn CHƯA AI NHẬN.
 *
 * "Chọn xong" = khách bấm "đã chọn xong" ở một thư mục FILE GỐC (`MucXong`,
 * loai "xong") trong 30 ngày qua — thư mục hoàn thiện không tính, đó là khách
 * duyệt ảnh đã chỉnh chứ không phải chọn ảnh để chỉnh. Album nối hợp đồng qua
 * cả hai đường: cột `Gallery.hopDongId` và bảng `AlbumHopDong` (album chung).
 *
 * Giới hạn 30 ngày vì việc hậu kỳ chép từ AppSheet nhiều dòng không bao giờ
 * được ghi người làm — nhìn ngược cả năm thì danh sách thành tồn kho cũ, không
 * phải việc hôm nay. Đo 02/01/2027: 111 lượt chọn xong / 71 album / 20 album
 * đã gắn hợp đồng → 11 nhà còn 22 việc hậu kỳ chưa ai nhận.
 */
export async function hauKyChuaAiNhan(): Promise<{ nha: NhaGon[]; soViec: number }> {
  const prisma = getPrisma();
  const muc = await prisma.mucXong.findMany({
    where: { loai: "xong", xongLuc: { gte: new Date(Date.now() - 30 * 86_400_000) } },
    select: { galleryId: true, tenMuc: true },
  });
  const gIds = [...new Set(muc.filter((m) => /\bgoc\b/.test(boDau(m.tenMuc))).map((m) => m.galleryId))];
  if (!gIds.length) return { nha: [], soViec: 0 };

  const [album, noi] = await Promise.all([
    prisma.gallery.findMany({ where: { id: { in: gIds } }, select: { hopDongId: true } }),
    prisma.albumHopDong.findMany({ where: { galleryId: { in: gIds } }, select: { hopDongId: true } }),
  ]);
  const hdIds = [...new Set([...album.flatMap((a) => (a.hopDongId ? [a.hopDongId] : [])), ...noi.map((n) => n.hopDongId)])];
  if (!hdIds.length) return { nha: [], soViec: 0 };

  const viec = await prisma.congViec.findMany({
    where: {
      hopDongId: { in: hdIds },
      matBenAppSheet: null,
      laPhatSinh: false,
      trangThai: { not: "Đã làm" },
      OR: [{ nguoiPhuTrachMaNV: null }, { nguoiPhuTrachMaNV: "" }],
      AND: [locHauKy()],
    },
    select: { hopDongId: true, hopDong: { select: { tenKhach: true, matBenAppSheet: true } } },
  });
  const nha = new Map<string, NhaGon>();
  let soViec = 0;
  for (const v of viec) {
    if (!v.hopDongId || v.hopDong?.matBenAppSheet) continue;
    soViec++;
    if (!nha.has(v.hopDongId)) nha.set(v.hopDongId, { hopDongId: v.hopDongId, tenKhach: v.hopDong?.tenKhach ?? "Khách", ngay: null });
  }
  return { nha: [...nha.values()], soViec };
}

/**
 * Hợp đồng LẬP trong tháng này (tới giờ), hôm nay, và CÙNG KỲ tháng trước
 * (ngày 1 tới đúng ngày này) — so cùng số ngày mới công bằng; so cả tháng
 * trước với nửa tháng này thì lúc nào cũng thấy tụt.
 *
 * Theo `taoLuc` = ngày lập (web) hoặc "Ngày tạo" (AppSheet), cùng cột trang
 * Hợp đồng đang nhóm theo ngày.
 */
export async function hopDongThang(homNay: string) {
  const prisma = getPrisma();
  const luc = (ngay: string) => new Date(`${ngay}T00:00:00+07:00`);
  const dauThang = `${homNay.slice(0, 7)}-01`;
  const dauThangTruoc = new Date(Date.UTC(Number(homNay.slice(0, 4)), Number(homNay.slice(5, 7)) - 2, 1))
    .toISOString()
    .slice(0, 10);
  /* Ngày này tháng trước + 1; tháng trước ngắn hơn (31/03 → 28/02) thì dừng ở đầu tháng này. */
  const cungKy = congNgay(`${dauThangTruoc.slice(0, 7)}-${homNay.slice(8, 10)}`, 1);
  const denCungKy = cungKy < dauThang ? cungKy : dauThang;
  const dem = (tu: string, den: string) =>
    prisma.hopDong.aggregate({
      where: { matBenAppSheet: null, taoLuc: { gte: luc(tu), lt: luc(den) } },
      _sum: { tongTien: true },
      _count: { _all: true },
    });
  const mai = congNgay(homNay, 1);
  const [thang, homNayKq, truoc] = await Promise.all([
    dem(dauThang, mai),
    dem(homNay, mai),
    dem(dauThangTruoc, denCungKy),
  ]);
  return {
    tien: thang._sum.tongTien ?? 0,
    so: thang._count._all,
    homNay: homNayKq._count._all,
    truocTien: truoc._sum.tongTien ?? 0,
    truocSo: truoc._count._all,
  };
}
