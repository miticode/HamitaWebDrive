import { getPrisma } from "@/lib/db";
import { MUI_GIO } from "@/lib/constants";
import { DON_DANG_TAO, DON_KHONG_DUYET } from "@/lib/donTuChung";

/*
  NHẮC NHỞ CHO NHÂN VIÊN Ở TRANG TỔNG QUAN — anh yêu cầu 24/12/2026 ("phát
  triển thêm nhiều tính năng nữa cho nhân viên chẳng hạn như nhắc nhở").

  MỖI LỜI NHẮC PHẢI LÀ VIỆC CỦA CHÍNH NGƯỜI ĐANG XEM và phải đo được là có
  thật. Đo 24/12/2026 trên 15 người đang làm trước khi chọn:

    · quên bấm ra ca: 37 ngày trong tháng 12, một người 15 ngày — ngày quên ra
      ca web tính 0 công (nguyên tắc 68). Đây là lời nhắc đáng giá nhất: nó
      là tiền của chính họ.
    · đơn từ: 3 người có đơn đang chờ duyệt; đơn duyệt xong không ai báo.
    · thưởng/phạt: 10/15 người có khoản trong tháng; khoản phạt ghi bên
      AppSheet (vd "Ko chuyển trạng thái-[Nội quy]") người bị phạt không biết
      cho tới cuối tháng nhìn phiếu lương.

  KHÔNG nhắc thứ đã có ô riêng ngay phía trên (vào ca) — hai chỗ nói cùng
  một chuyện thì người ta học cách bỏ qua cả hai.

  NGOẠI LỆ: việc quá hạn — anh yêu cầu 28/12/2026 ("nhắc nhân viên hãy vào
  tích việc đã làm khi những việc đã qua mà chưa đổi trạng thái"). Ô "Việc
  quá hạn" chỉ đưa một CON SỐ, không nói phải làm gì; lời nhắc nói rõ VIỆC
  NÀO và VÌ SAO phải tích: tiền việc vào lương theo `ngayHoanThanh`, mà ngày
  ấy chỉ ghi khi bấm "Đã làm" (`luong.ts`). Đo 28/12: 51 việc đã giao quá
  ngày vẫn "Đang làm" trên 10 người, 22 việc quá hơn 30 ngày; 17 việc gắn
  buổi chụp đã qua — buổi đã chụp xong mà chưa ai tích. Cùng điều kiện với ô
  và với bộ lọc `?tt=qua-han` của trang Đầu việc, để bấm vào thấy đúng chừng
  ấy việc.

  Chỉ ĐỌC, chạy khi người ta mở trang — không có lịch chạy đều nào (nguyên
  tắc 53).
*/

export type MucNhac = {
  /** gap = mất tiền / sắp lỡ; tin = báo cho biết; tot = tin vui. */
  muc: "gap" | "tin" | "tot";
  /** Câu chính — viết như người trong tiệm nói với nhau. */
  chu: string;
  /** Câu phụ: lý do, hoặc phải làm gì. */
  phu?: string;
  href: string;
};

/**
 * "2026-12-22" → "22/12"; khác năm hiện tại thì kèm năm — "04/03/2026".
 *
 * Cắt chuỗi tay chứ không dùng `Intl` "vi-VN": đo 24/12/2026, Node trả
 * "08-12" (gạch ngang) trong khi cả trang quản lý viết "08/12".
 */
function ngayNgan(iso: string, namNay?: string): string {
  const [y, m, d] = iso.split("-");
  if (!y || !m || !d) return iso;
  return namNay && y !== namNay ? `${d}/${m}/${y}` : `${d}/${m}`;
}

/** Cộng `n` ngày vào chuỗi "YYYY-MM-DD" (theo lịch, không dính múi giờ). */
export function congNgay(iso: string, n: number): string {
  const d = new Date(`${iso}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

/** Giờ:phút hiện tại theo giờ studio, dạng "HH:MM" — để so với giờ tan ca. */
function gioPhutBayGio(): string {
  return new Intl.DateTimeFormat("en-GB", { timeZone: MUI_GIO, hour: "2-digit", minute: "2-digit", hour12: false }).format(
    new Date(),
  );
}

function tien(n: number): string {
  return n.toLocaleString("vi-VN");
}

/** Liệt kê tối đa ba ngày, phần dư nói bằng số — "22/12, 23/12 và 2 ngày nữa". */
function keNgay(ds: string[]): string {
  const dau = ds.slice(0, 3).map((x) => ngayNgan(x)).join(", ");
  return ds.length > 3 ? `${dau} và ${ds.length - 3} ngày nữa` : dau;
}

/** "01/2027" → "?ky=2027-01"; không đọc được thì bỏ, trang tự lấy tháng này. */
function kyTuKyLuong(k: string | null): string {
  const m = k?.match(/^(\d{1,2})\/(\d{4})$/);
  return m ? `?ky=${m[2]}-${m[1].padStart(2, "0")}` : "";
}

export async function docNhacCuaToi({
  khoa,
  homNay,
  gioKetThuc,
  chuaRaHomNay,
}: {
  /** Mã nhân viên (hoặc tên đăng nhập với học viên) — `khoaCuaToi`. */
  khoa: string | null;
  homNay: string;
  gioKetThuc: string | null;
  /** Hôm nay đã vào ca mà chưa ra ca. */
  chuaRaHomNay: boolean;
}): Promise<MucNhac[]> {
  if (!khoa) return [];
  const prisma = getPrisma();
  const cuaToi = { equals: khoa, mode: "insensitive" as const };
  const bayNgayTruoc = congNgay(homNay, -7);

  const quaHanWhere = {
    matBenAppSheet: null,
    nguoiPhuTrachMaNV: cuaToi,
    trangThai: { not: "Đã làm" },
    thoiHan: { lt: homNay },
  };
  const [chamCu, donCho, donVuaXet, danhGia, viecQua, soViecQua] = await Promise.all([
    /*
      Bảy ngày qua, KHÔNG tính hôm nay (hôm nay ô Chấm công đã nói). Lấy cả
      dòng chép từ AppSheet để biết ngày nào bên đó đã có công: trong lúc chạy
      song song, ngày quên ra ca trên web mà AppSheet có dòng thì lương vẫn đủ
      (`motDongMoiNgay` ưu tiên AppSheet) — nhắc ngày đó là báo động giả.
    */
    prisma.chamCong.findMany({
      where: { matBenAppSheet: null, maNV: cuaToi, ngay: { gte: bayNgayTruoc, lt: homNay } },
      select: { ngay: true, gioVao: true, gioRa: true, bamAppSheet: true },
    }),
    prisma.donTu.findMany({
      where: { matBenAppSheet: null, maNV: cuaToi, trangThai: DON_DANG_TAO },
      select: { loaiDon: true, ngayYeuCau: true },
      orderBy: { ngayYeuCau: "asc" },
      take: 3,
    }),
    prisma.donTu.findMany({
      where: {
        matBenAppSheet: null,
        maNV: cuaToi,
        trangThai: { not: DON_DANG_TAO },
        ngayDuyet: { gte: bayNgayTruoc, lte: homNay },
      },
      select: { loaiDon: true, ngayYeuCau: true, trangThai: true },
      orderBy: { ngayDuyet: "desc" },
      take: 3,
    }),
    /*
      Khoản có NGÀY trong bảy ngày qua, HOẶC khoản web vừa GHI trong bảy ngày
      qua — sửa 01/01/2027. Trước đó chỉ xét ngày vi phạm, nên quản lý ghi
      muộn một khoản phạt của hai tuần trước thì người bị phạt không bao giờ
      thấy lời nhắc. Vế `taoLuc` chỉ cho dòng web (`maAppSheet` null): dòng
      chép từ AppSheet mang `taoLuc` là lúc đồng bộ, không phải lúc ghi.
    */
    prisma.danhGia.findMany({
      where: {
        matBenAppSheet: null,
        maNV: cuaToi,
        OR: [
          { ngay: { gte: bayNgayTruoc, lte: homNay } },
          { maAppSheet: null, taoLuc: { gte: new Date(`${bayNgayTruoc}T00:00:00+07:00`) } },
        ],
      },
      select: { ngay: true, loai: true, soTien: true, dienGiai: true, kyLuong: true },
      orderBy: [{ taoLuc: "desc" }, { ngay: "desc" }],
      take: 3,
    }),
    /* Việc gần nhất trước — việc vừa làm hôm qua là việc dễ nhớ ra để tích nhất. */
    prisma.congViec.findMany({
      where: quaHanWhere,
      select: { loai: true, thoiHan: true, hopDong: { select: { tenKhach: true } } },
      orderBy: [{ thoiHan: "desc" }, { taoLuc: "asc" }],
      take: 3,
    }),
    prisma.congViec.count({ where: quaHanWhere }),
  ]);

  const nhac: MucNhac[] = [];

  /*
    Ra ca: chỉ nhắc khi ĐÃ QUA giờ được về — trước đó "chưa ra ca" là bình
    thường. Từ 29/12/2026 giờ này là của riêng từng người (giờ vào + 8 giờ +
    nghỉ giữa buổi), không còn là 18:00 chung.
  */
  if (chuaRaHomNay && gioKetThuc && gioPhutBayGio() >= gioKetThuc) {
    nhac.push({
      muc: "gap",
      chu: `Đã đủ giờ (được về từ ${gioKetThuc}) — nhớ bấm ra ca trước khi về.`,
      phu: "Quên bấm thì web tính hôm nay 0 công.",
      href: "/quan-ly/cham-cong",
    });
  }

  const coAppSheet = new Set(chamCu.filter((c) => c.bamAppSheet && c.ngay).map((c) => c.ngay!));
  const quenRa = [
    ...new Set(
      chamCu
        .filter((c) => !c.bamAppSheet && c.ngay && c.gioVao && !c.gioRa && !coAppSheet.has(c.ngay))
        .map((c) => c.ngay!),
    ),
  ].sort();
  if (quenRa.length) {
    nhac.push({
      muc: "gap",
      chu: `Quên bấm ra ca ${quenRa.length} ngày: ${keNgay(quenRa)}.`,
      phu: "Web chưa tính công những ngày này — báo quản lý để ghi bù.",
      href: "/quan-ly/cham-cong",
    });
  }

  if (soViecQua > 0) {
    const ke = viecQua
      /* "Chụp nhà gái 26/12 (Kim Ngân - Gia Phú)". Ngày là HẠN CỦA VIỆC, đứng
         sát tên việc — tên hợp đồng tự mang ngày tiệc, mà việc hậu kỳ có hạn
         khác hẳn ngày ấy, nên để hai ngày cạnh nhau thì đọc như lặp. */
      .map((v) => {
        const ten = `${v.loai ?? "Việc"}${v.thoiHan ? ` ${ngayNgan(v.thoiHan, homNay.slice(0, 4))}` : ""}`;
        return v.hopDong?.tenKhach ? `${ten} (${v.hopDong.tenKhach})` : ten;
      })
      .join("; ");
    nhac.push({
      muc: "gap",
      chu: `${soViecQua} việc đã qua ngày mà chưa tích "Đã làm" — làm xong rồi thì vào tích ngay.`,
      phu: `Chưa tích thì tiền việc chưa vào lương. ${ke}${soViecQua > viecQua.length ? ` và ${soViecQua - viecQua.length} việc nữa` : ""}.`,
      href: `/quan-ly/cong-viec?tt=qua-han&nguoi=${encodeURIComponent(khoa)}`,
    });
  }

  for (const d of donVuaXet) {
    const khong = d.trangThai === DON_KHONG_DUYET;
    nhac.push({
      muc: khong ? "tin" : "tot",
      chu: `Đơn ${(d.loaiDon ?? "từ").toLowerCase()}${d.ngayYeuCau ? ` ngày ${ngayNgan(d.ngayYeuCau, homNay.slice(0, 4))}` : ""} ${
        khong ? "không được duyệt" : "đã được duyệt"
      }.`,
      href: "/quan-ly/don-tu",
    });
  }
  for (const d of donCho) {
    const daQua = !!d.ngayYeuCau && d.ngayYeuCau < homNay;
    nhac.push({
      muc: "tin",
      chu: `Đơn ${(d.loaiDon ?? "từ").toLowerCase()}${d.ngayYeuCau ? ` ngày ${ngayNgan(d.ngayYeuCau, homNay.slice(0, 4))}` : ""} đang chờ duyệt.`,
      phu: daQua ? "Ngày xin đã qua mà đơn chưa ai duyệt — nhắc quản lý giúp." : undefined,
      href: "/quan-ly/don-tu",
    });
  }

  for (const g of danhGia) {
    const phat = g.loai === "Phạt";
    nhac.push({
      muc: phat ? "gap" : "tot",
      chu: `${phat ? "Bị phạt" : "Được thưởng"} ${tien(g.soTien)}đ${g.ngay ? ` ngày ${ngayNgan(g.ngay, homNay.slice(0, 4))}` : ""}.`,
      /* "Ko chuyển trạng thái-[Nội quy]" — bỏ đuôi ngoặc vuông cho dễ đọc. */
      phu: g.dienGiai?.replace(/\s*-?\s*\[[^\]]*\]\s*$/, "").trim() || undefined,
      /* Mở thẳng trang chi tiết lương kỳ đó của chính mình — khoản này nằm
         trong mục Thưởng / phạt ở đó, cạnh số đã cộng trừ (01/01/2027). */
      href: `/quan-ly/luong/nhan-vien/${encodeURIComponent(khoa)}${kyTuKyLuong(g.kyLuong)}`,
    });
  }

  return nhac;
}
