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

  KHÔNG nhắc thứ đã có ô riêng ngay phía trên (vào ca, việc quá hạn) — hai
  chỗ nói cùng một chuyện thì người ta học cách bỏ qua cả hai.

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

  const [chamCu, donCho, donVuaXet, danhGia] = await Promise.all([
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
    prisma.danhGia.findMany({
      where: { matBenAppSheet: null, maNV: cuaToi, ngay: { gte: bayNgayTruoc, lte: homNay } },
      select: { ngay: true, loai: true, soTien: true, dienGiai: true },
      orderBy: { ngay: "desc" },
      take: 3,
    }),
  ]);

  const nhac: MucNhac[] = [];

  /* Ra ca: chỉ nhắc khi ĐÃ QUA giờ tan ca — trước đó "chưa ra ca" là bình thường. */
  if (chuaRaHomNay && gioKetThuc && gioPhutBayGio() >= gioKetThuc) {
    nhac.push({
      muc: "gap",
      chu: `Đã qua giờ tan ca (${gioKetThuc}) — nhớ bấm ra ca trước khi về.`,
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
      chu: `${phat ? "Bị phạt" : "Được thưởng"} ${tien(g.soTien)}đ${g.ngay ? ` ngày ${ngayNgan(g.ngay)}` : ""}.`,
      /* "Ko chuyển trạng thái-[Nội quy]" — bỏ đuôi ngoặc vuông cho dễ đọc. */
      phu: g.dienGiai?.replace(/\s*-?\s*\[[^\]]*\]\s*$/, "").trim() || undefined,
      href: phat && /n[oộ]i quy/i.test(g.dienGiai ?? "") ? "/quan-ly/noi-quy" : "/quan-ly/luong",
    });
  }

  return nhac;
}
