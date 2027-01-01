import { getPrisma } from "@/lib/db";

/*
  SỬA GIÁ GÓI THÌ HỎI CÓ ÁP CHO VIỆC CHƯA LÀM KHÔNG — anh chốt 01/01/2027.

  Đầu việc là BẢN CHÉP tiền công lúc lập hợp đồng (`sinhDauViec.ts`). Anh sửa
  Hair 75.000 → 85.000 ở gói Nến Xanh mà lịch chụp Lan Anh vẫn hiện 75.000 —
  đúng thiết kế cũ, nhưng không đúng điều anh cần. Anh chọn "hỏi mỗi lần sửa":
  lưu bảng giá xong, web liệt kê việc chưa làm còn theo giá cũ, anh bấm mới đổi.

  Việc nào được tính là "còn theo giá cũ":
  · sinh từ gói này (`chiTiet.dichVuId`), không phải phát sinh;
  · sinh ở WEB (`maAppSheet` rỗng). Việc chép từ AppSheet mang giá bên đó và
    đã qua kỳ lương AppSheet — đo 01/01 có 10 việc như vậy, hạn từ 08/2026,
    đổi tiền chúng là sửa lịch sử chứ không phải áp giá mới;
  · chưa "Đã làm" — việc đã làm đã vào bảng lương, đổi tiền là đổi lịch sử
    người ta đã nhận;
  · tên việc trùng ĐÚNG MỘT giá trong bảng mới. Hai dòng cùng tên "Chụp" mà
    khác giá (buổi 1, buổi 2) thì không biết việc nào ứng dòng nào — thà bỏ
    qua còn hơn đổi nhầm tiền của thợ khác. Cùng quy tắc với đổi tên ở
    `datBangGiaAction`.

  CÓ Ô TÍCH TỪNG VIỆC, không một nút áp hết: đo 01/01 gói tiệc cưới 2 ngày có
  "Makeup 1" 600.000 ở hợp đồng mà bảng giờ ghi 300.000 — bấm áp hết là cắt
  nửa tiền công thợ của sáu đám cưới. Anh phải thấy từng dòng cũ → mới.

  Tính lại NGAY LÚC BẤM, client chỉ gửi id việc được tích: giữa lúc báo và lúc
  bấm có thể ai đó đã tích "Đã làm" hay sửa bảng lần nữa — giá lấy từ bảng
  lúc bấm, không lấy từ client.
*/

export type ViecLechGia = {
  id: string;
  hopDongId: string | null;
  tenKhach: string;
  loai: string;
  soLuong: number;
  giaCu: number;
  giaMoi: number;
  /** "YYYY-MM-DD" — hạn việc, để anh biết việc của buổi nào. */
  thoiHan: string | null;
};

export async function viecLechGia(dichVuId: string): Promise<ViecLechGia[]> {
  const prisma = getPrisma();
  const bang = await prisma.giaHangMuc.findMany({
    where: { dichVuId },
    select: { hangMuc: true, donGia: true },
  });
  const giaTheoTen = new Map<string, Set<number>>();
  for (const b of bang) {
    const t = (b.hangMuc ?? "").trim();
    if (!t) continue;
    giaTheoTen.set(t, (giaTheoTen.get(t) ?? new Set()).add(b.donGia));
  }
  const motGia = new Map<string, number>();
  for (const [t, s] of giaTheoTen) if (s.size === 1) motGia.set(t, [...s][0]);
  if (motGia.size === 0) return [];

  const viec = await prisma.congViec.findMany({
    where: {
      chiTiet: { dichVuId },
      laPhatSinh: false,
      maAppSheet: null,
      loai: { in: [...motGia.keys()] },
      OR: [{ trangThai: null }, { trangThai: { not: "Đã làm" } }],
    },
    select: {
      id: true,
      hopDongId: true,
      loai: true,
      soLuong: true,
      donGia: true,
      thoiHan: true,
      hopDong: { select: { tenKhach: true } },
    },
    orderBy: [{ thoiHan: "asc" }, { id: "asc" }],
  });

  const ra: ViecLechGia[] = [];
  for (const v of viec) {
    const giaMoi = motGia.get((v.loai ?? "").trim());
    if (giaMoi === undefined || giaMoi === v.donGia) continue;
    ra.push({
      id: v.id,
      hopDongId: v.hopDongId,
      tenKhach: v.hopDong?.tenKhach ?? "",
      loai: v.loai ?? "",
      soLuong: v.soLuong,
      giaCu: v.donGia,
      giaMoi,
      thoiHan: v.thoiHan ?? null,
    });
  }
  return ra;
}

/**
 * Áp giá bảng mới cho các việc chưa làm còn theo giá cũ. Ghi có điều kiện
 * (giá cũ y nguyên, vẫn chưa "Đã làm") để không đè lên thay đổi chen giữa.
 */
export async function apGiaMoi(dichVuId: string, chon: string[]): Promise<ViecLechGia[]> {
  const prisma = getPrisma();
  const duocChon = new Set(chon);
  const ds = (await viecLechGia(dichVuId)).filter((v) => duocChon.has(v.id));
  if (ds.length === 0) return [];
  const kq = await prisma.$transaction(
    ds.map((v) =>
      prisma.congViec.updateMany({
        where: {
          id: v.id,
          donGia: v.giaCu,
          laPhatSinh: false,
          OR: [{ trangThai: null }, { trangThai: { not: "Đã làm" } }],
        },
        data: { donGia: v.giaMoi, thanhTien: Math.round(v.giaMoi * v.soLuong) },
      }),
    ),
  );
  return ds.filter((_, i) => kq[i].count === 1);
}
