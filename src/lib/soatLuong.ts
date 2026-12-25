import { getPrisma } from "@/lib/db";
import { anhTheoHopDong, laViecTheoTam } from "@/lib/soTamHauKy";
import { TEN_VIEC_VUOT_GOI, kieuGoiDichVu, type KieuGoi } from "@/lib/tienTheoTam";
import { tenTheoMaNV, tenNV } from "@/lib/hopDongMayChu";

/*
  SOÁT LƯƠNG CUỐI THÁNG — anh yêu cầu 24/12/2026, sau bản rà gian lận:
  "gần đến cuối tháng thì quản lý có thể xem lại được ai làm cái gì để xem
  xét kĩ số tiền lương".

  Anh KHÔNG muốn thêm bước duyệt (nhân viên vẫn tự nhận, tự bấm xong như cũ).
  Thay vào đó quản lý có MỘT chỗ xem lại trước khi chốt kỳ: từng việc được
  tính tiền trong tháng của từng người, ai giao, ai bấm xong, và vài DẤU để
  mắt dừng đúng chỗ đáng ngờ.

  Cùng phép lọc với `tinhThuKyLuong` (ngày hoàn thành trong tháng, bỏ dòng mất
  bên AppSheet, gom theo mã đã hạ chữ thường) — tổng của trang này phải bằng
  cột "Sản phẩm" của bảng lương. Lệch là một trong hai chỗ đã sai.

  Chỉ ĐỌC. Trang gọi là trang chỉ quản lý (`laQuanTri`).
*/

export type KieuDau = "nguy" | "canh-bao" | "trung-tinh";
export type Dau = { kieu: KieuDau; chu: string; giaiThich: string };

export type ViecSoat = {
  id: string;
  hopDongId: string | null;
  tenKhach: string | null;
  loai: string | null;
  soLuong: number;
  thanhTien: number;
  thoiHan: string | null;
  ngayHoanThanh: string;
  ngayChup: string | null;
  nguon: "AppSheet" | "Web";
  nguoiGiao: string | null;
  nguoiXong: string | null;
  dau: Dau[];
};

export type NguoiSoat = { ma: string; ten: string; viec: ViecSoat[]; tong: number; canXem: number };

/** "2026-12" → số tháng tuyệt đối, để trừ hai tháng cho nhau. */
const soThang = (s: string) => Number(s.slice(0, 4)) * 12 + Number(s.slice(5, 7));

export async function soatViecThang(nam: number, thang: number): Promise<NguoiSoat[]> {
  const prisma = getPrisma();
  const thangChuoi = `${nam}-${String(thang).padStart(2, "0")}`;

  const [viec, bang, nhanVien] = await Promise.all([
    prisma.congViec.findMany({
      where: { ngayHoanThanh: { startsWith: thangChuoi }, matBenAppSheet: null },
      select: {
        id: true,
        hopDongId: true,
        chiTietId: true,
        loai: true,
        soLuong: true,
        donGia: true,
        thanhTien: true,
        thoiHan: true,
        ngayHoanThanh: true,
        nguoiPhuTrachMaNV: true,
        laPhatSinh: true,
        bamAppSheet: true,
        taoLuc: true,
        ghiChu: true,
        chiTiet: { select: { dichVu: { select: { maDV: true, ten: true, maAlbum: true } } } },
        hopDong: { select: { tenKhach: true } },
        lichChup: { select: { ngay: true } },
      },
      orderBy: [{ ngayHoanThanh: "asc" }],
    }),
    tenTheoMaNV(),
    prisma.nhanVien.findMany({ select: { ten: true, vaiTro: true } }),
  ]);
  if (viec.length === 0) return [];
  const laQuanLy = new Set(nhanVien.filter((n) => n.vaiTro === "quan-tri").map((n) => n.ten));

  const ids = viec.map((v) => v.id);
  const [nkViec, nkPhatSinh, asCungDong] = await Promise.all([
    /* Dấu vết trên web: ai giao, ai bấm "Đã làm". Việc làm bên AppSheet không có dòng nào ở đây. */
    prisma.nhatKy.findMany({
      where: {
        doiTuong: "CongViec",
        doiTuongId: { in: ids },
        hanhDong: { in: ["giao-dau-viec", "doi-trang-thai-viec"] },
      },
      select: { nguoiTen: true, hanhDong: true, doiTuongId: true, chiTiet: true, luc: true },
      orderBy: { luc: "asc" },
    }),
    /*
      Phát sinh được ghi nhật ký theo HỢP ĐỒNG, không theo id việc (việc chưa
      có id lúc ghi) — nên ghép bằng hợp đồng + tên loại + thời điểm tạo.
    */
    viec.some((v) => v.laPhatSinh && !v.bamAppSheet)
      ? prisma.nhatKy.findMany({
          where: {
            hanhDong: "them-phat-sinh",
            doiTuongId: {
              in: [...new Set(viec.filter((v) => v.laPhatSinh && v.hopDongId).map((v) => v.hopDongId as string))],
            },
          },
          select: { nguoiTen: true, doiTuongId: true, chiTiet: true, luc: true },
        })
      : Promise.resolve([]),
    /*
      Việc web nằm chung dòng dịch vụ với việc AppSheet — kiểu trùng đã trả hai
      lần ở buổi cổng Cẩm Tiên 25/11. Lượt đồng bộ đã tự bỏ bản trùng CÙNG người
      (`boViecTrungNguoi`); khác người thì máy không dám đoán, đưa ra đây.
    */
    prisma.congViec.findMany({
      where: {
        chiTietId: {
          in: viec
            .filter((v) => !v.bamAppSheet && !v.laPhatSinh && v.chiTietId)
            .map((v) => v.chiTietId as string),
        },
        bamAppSheet: { not: null },
        matBenAppSheet: null,
      },
      select: { chiTietId: true, loai: true, nguoiPhuTrachMaNV: true },
    }),
  ]);

  const giaoBoi = new Map<string, string>();
  const xongBoi = new Map<string, string>();
  for (const n of nkViec) {
    const c = (n.chiTiet ?? {}) as Record<string, unknown>;
    const id = n.doiTuongId as string;
    if (n.hanhDong === "giao-dau-viec") giaoBoi.set(id, n.nguoiTen);
    else {
      if (c.tuNhan) giaoBoi.set(id, n.nguoiTen);
      if (c.trangThai === "Đã làm") xongBoi.set(id, n.nguoiTen);
    }
  }
  const dongAS = new Map<string, string[]>();
  for (const a of asCungDong) {
    const k = a.chiTietId as string;
    dongAS.set(k, [...(dongAS.get(k) ?? []), `${a.loai ?? "việc"} (${tenNV(bang, a.nguoiPhuTrachMaNV) ?? "chưa giao"})`]);
  }

  /*
    Ảnh khách chọn của các hợp đồng có việc theo tấm — chỉ đọc khi cần, và
    đếm theo PHẦN của gói (hình cổng / album / cả hợp đồng) như lúc bấm xong.
    Dòng tấm vượt gói thuộc phần album.
  */
  const kieuCua = (v: (typeof viec)[number]): KieuGoi | null =>
    v.loai === TEN_VIEC_VUOT_GOI ? "AB" : kieuGoiDichVu(v.chiTiet?.dichVu);
  const canDem = viec.filter((v) => laViecTheoTam(v) || v.loai === TEN_VIEC_VUOT_GOI);
  const kieuCo = [...new Set(canDem.map(kieuCua))];
  const demTheoKieu = new Map(
    await Promise.all(
      kieuCo.map(
        async (k) =>
          [k, await anhTheoHopDong(canDem.filter((v) => kieuCua(v) === k).map((v) => v.hopDongId ?? ""), k)] as const,
      ),
    ),
  );
  const anhCuaViec = (v: (typeof viec)[number]) => (v.hopDongId ? demTheoKieu.get(kieuCua(v))?.get(v.hopDongId) : undefined);

  const theoNguoi = new Map<string, NguoiSoat>();
  for (const v of viec) {
    const ma = (v.nguoiPhuTrachMaNV ?? "").trim().toLowerCase();
    const ten = tenNV(bang, v.nguoiPhuTrachMaNV) ?? "(chưa ghi người)";
    const nguon = v.bamAppSheet ? "AppSheet" : "Web";
    const dau: Dau[] = [];

    const giao = giaoBoi.get(v.id) ?? null;
    if (giao && giao === ten && !laQuanLy.has(ten)) {
      dau.push({
        kieu: "canh-bao",
        chu: "Tự nhận",
        giaiThich: "Người làm tự nhận việc này từ kho việc chưa giao, không ai giao.",
      });
    }

    let nguoiThemPS: string | null = null;
    if (v.laPhatSinh && v.loai === TEN_VIEC_VUOT_GOI) {
      /*
        TẤM VƯỢT GÓI ALBUM — sinh lúc bấm xong Photoshop album (anh chốt
        25/12/2026). Đếm lại ảnh khách chọn và gói lúc soát, không tin số ghi
        lúc bấm: người làm gõ số tấm, có khi gõ cả gói.
      */
      const a = anhCuaViec(v);
      const tuGo = !a || a.anhChon === 0 || !a.soAnhGoi;
      const duocVuot = a?.soAnhGoi ? Math.max(0, a.anhChon - a.soAnhGoi) : null;
      dau.push(
        tuGo
          ? {
              kieu: "canh-bao",
              chu: `Vượt gói ${v.soLuong} tấm · tự gõ`,
              giaiThich: `${v.ghiChu ?? ""}. Album phần AB chưa nối, chưa có tim hoặc chưa đặt gói — số do người làm gõ.`,
            }
          : v.soLuong > (duocVuot ?? 0)
            ? {
                kieu: "canh-bao",
                chu: `Vượt gói ${v.soLuong} > ${duocVuot}`,
                giaiThich: `Khách thả tim ${a!.anhChon} ảnh ở thư mục album, gói ${a!.soAnhGoi} tấm — chỉ vượt ${duocVuot} tấm.`,
              }
            : {
                kieu: "trung-tinh",
                chu: `Vượt gói ${v.soLuong} tấm`,
                giaiThich: `Khách thả tim ${a!.anhChon} ảnh ở thư mục album, gói ${a!.soAnhGoi} tấm.`,
              },
      );
    } else if (v.laPhatSinh) {
      const ung = nkPhatSinh
        .filter(
          (n) =>
            n.doiTuongId === v.hopDongId &&
            (n.chiTiet as Record<string, unknown> | null)?.viec === v.loai &&
            Math.abs(n.luc.getTime() - v.taoLuc.getTime()) < 5 * 60_000,
        )
        .sort((a, b) => Math.abs(a.luc.getTime() - v.taoLuc.getTime()) - Math.abs(b.luc.getTime() - v.taoLuc.getTime()));
      nguoiThemPS = ung[0]?.nguoiTen ?? null;
      const tuThem = nguoiThemPS === ten && !laQuanLy.has(ten);
      dau.push({
        kieu: tuThem ? "canh-bao" : "trung-tinh",
        chu: tuThem ? `Tự thêm phát sinh × ${v.soLuong}` : `Phát sinh × ${v.soLuong}`,
        giaiThich: tuThem
          ? "Người làm tự thêm việc phát sinh này cho chính mình — xem số lượng có đúng thực tế không."
          : `Việc phát sinh ngoài gói${nguoiThemPS ? `, ${nguoiThemPS} thêm` : ""}.`,
      });
    }

    if (v.lichChup?.ngay && v.ngayHoanThanh && v.ngayHoanThanh < v.lichChup.ngay) {
      dau.push({
        kieu: "nguy",
        chu: "Xong trước ngày chụp",
        giaiThich: `Bấm xong ngày ${v.ngayHoanThanh} mà buổi chụp ngày ${v.lichChup.ngay}.`,
      });
    }

    if (v.thoiHan && /^\d{4}-\d{2}/.test(v.thoiHan) && soThang(thangChuoi) - soThang(v.thoiHan) >= 2) {
      dau.push({
        kieu: "canh-bao",
        chu: `Việc tồn từ ${v.thoiHan.slice(5, 7)}/${v.thoiHan.slice(0, 4)}`,
        giaiThich: "Hạn của việc đã qua từ hai tháng trước, tháng này mới bấm xong.",
      });
    }

    /*
      SỐ TẤM PHOTOSHOP — anh chốt 25/12/2026. Số tấm do người làm gõ lúc tick
      xong, và nó nhân thẳng ra tiền, nên đối chiếu với ảnh khách thả tim
      (đếm lại lúc soát, không tin số ghi lúc tick). Nhiều hơn ảnh khách chọn,
      hoặc không có album để đối chiếu, thì cần xem.

      Chỉ việc BẤM XONG TRÊN WEB: việc xong bên AppSheet mang số tấm AppSheet
      ghi, web không có gì mới để soát.
    */
    if (laViecTheoTam(v) && xongBoi.has(v.id)) {
      const a = anhCuaViec(v);
      const sl = v.soLuong;
      if (!a || a.anhChon === 0) {
        dau.push({
          kieu: "canh-bao",
          chu: `${sl} tấm · tự gõ`,
          giaiThich: a
            ? "Album của hợp đồng chưa có ảnh nào được thả tim — số tấm do người làm tự gõ."
            : "Hợp đồng chưa nối album nên web không đếm được ảnh khách chọn — số tấm do người làm tự gõ.",
        });
      } else if (sl > a.anhChon) {
        dau.push({
          kieu: "canh-bao",
          chu: `${sl} tấm > khách chọn ${a.anhChon}`,
          giaiThich: `Ghi ${sl} tấm mà khách chỉ thả tim ${a.anhChon} ảnh ở thư mục file gốc. Xem có làm thêm ảnh nào ngoài danh sách không.`,
        });
      } else {
        dau.push({
          kieu: "trung-tinh",
          chu: `${sl}/${a.anhChon} tấm`,
          giaiThich: `Ghi ${sl} tấm, khách thả tim ${a.anhChon} ảnh.`,
        });
      }
    }

    const trung = v.chiTietId && !v.bamAppSheet && !v.laPhatSinh ? dongAS.get(v.chiTietId) : undefined;
    if (trung?.length) {
      dau.push({
        kieu: "nguy",
        chu: "Có thể trùng",
        giaiThich: `Dòng dịch vụ này còn việc bên AppSheet: ${trung.join(", ")}. Xem có phải một việc bị tính hai lần không.`,
      });
    }

    let n = theoNguoi.get(ma);
    if (!n) {
      n = { ma, ten, viec: [], tong: 0, canXem: 0 };
      theoNguoi.set(ma, n);
    }
    n.viec.push({
      id: v.id,
      hopDongId: v.hopDongId,
      tenKhach: v.hopDong?.tenKhach ?? null,
      loai: v.loai,
      soLuong: v.soLuong,
      thanhTien: v.thanhTien,
      thoiHan: v.thoiHan,
      ngayHoanThanh: v.ngayHoanThanh as string,
      ngayChup: v.lichChup?.ngay ?? null,
      nguon,
      nguoiGiao: giao ?? (nguon === "AppSheet" ? "AppSheet" : null),
      nguoiXong: xongBoi.get(v.id) ?? (nguon === "AppSheet" ? "AppSheet" : null),
      dau,
    });
    n.tong += v.thanhTien;
    if (dau.some((d) => d.kieu !== "trung-tinh")) n.canXem++;
  }

  return [...theoNguoi.values()].sort((a, b) => b.tong - a.tong);
}
