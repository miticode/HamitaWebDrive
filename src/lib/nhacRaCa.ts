import { getPrisma } from "@/lib/db";
import { homNayStudio, MUI_GIO } from "@/lib/constants";
import { docCaiDatCham, phutTheoGioStudio, type CaiDatCham } from "@/lib/chamCong";
import { gioDuocVe, gioVN, phutTrongNgay } from "@/lib/chamCongChung";
import { guiChoNhanVien } from "@/lib/pushNhanVien";

/*
  NHẮC BẤM RA CA KHI ĐÃ ĐỦ GIỜ — anh yêu cầu 01/01/2027 ("khi đã bấm vào ca,
  khi đã đủ giờ làm thì web tự gửi thông báo cho mọi người nhắc nhở bấm ra
  ca").

  Vì sao cần: công chỉ được ghi lúc bấm ra ca, quên bấm là ngày đó 0 công —
  đo 24/12/2026: 37 ngày quên trong tháng 12. Ngày đầu dùng web (01/01/2027)
  có 3/11 người vào ca mà tới tối chưa ra.

  HẸN MỘT LẦN, KHÔNG QUÉT ĐỀU. Bản đầu (cùng ngày) là lịch quét 10 phút/lần
  từ 10h tới 23h; anh gạt đi: "chỉ cần xác định khi nào có bấm vào ca thì cứ
  cộng đủ 8 tiếng trừ nghỉ trưa ra rồi gửi 1 thông báo thôi, anh không muốn
  tốn thêm tiền". Nay lúc bấm vào ca, web hẹn Worker `hamita-hen-gio` một báo
  thức đúng giờ được về (`henGio.ts`); tới giờ Worker gọi `nhacMotDong`.

  "ĐỦ GIỜ" = giờ được về của CHÍNH người đó (`gioDuocVe`: giờ vào + giờ chuẩn
  + nghỉ giữa buổi) — cùng hàm ô Chấm công và lời nhắc Tổng quan đang dùng.

  MỖI DÒNG NHẮC ĐÚNG MỘT LẦN (`nhacRaCaLuc`): đánh dấu bằng `updateMany` có
  điều kiện TRƯỚC khi gửi, Worker có gọi lại mấy lần cũng chỉ một tin.
*/

/** Giờ được về (mili-giây) của một lượt vào ca — để hẹn báo thức. */
export function lucDuocVe(ngay: string, gioVao: Date, caiDat: CaiDatCham): number | null {
  const gioVe = gioDuocVe(phutTheoGioStudio(gioVao), caiDat, caiDat.gioNghiGiuaBuoi);
  if (!gioVe) return null;
  return new Date(`${ngay}T${gioVe}:00+07:00`).getTime();
}

export type KetQuaNhacMot =
  | { daGui: true; maNV: string; soMay: number }
  | { daGui: false; vi: "khong-con" | "khac-ngay" | "da-ra-ca" | "da-nhac" | "chua-toi-gio" };

export async function nhacMotDong(id: string): Promise<KetQuaNhacMot> {
  const prisma = getPrisma();
  const c = await prisma.chamCong.findUnique({
    where: { id },
    select: { id: true, maNV: true, ngay: true, gioVao: true, gioRa: true, nhacRaCaLuc: true, bamAppSheet: true },
  });
  if (!c || !c.maNV || !c.gioVao || c.bamAppSheet) return { daGui: false, vi: "khong-con" };
  /* Báo thức trễ sang hôm sau (Cloudflare gọi lại sau sự cố) thì thôi. */
  if (c.ngay !== homNayStudio()) return { daGui: false, vi: "khac-ngay" };
  if (c.gioRa) return { daGui: false, vi: "da-ra-ca" };
  if (c.nhacRaCaLuc) return { daGui: false, vi: "da-nhac" };

  const caiDat = await docCaiDatCham();
  const gioVe = gioDuocVe(phutTheoGioStudio(c.gioVao), caiDat, caiDat.gioNghiGiuaBuoi);
  /* Chừa 1 phút: đồng hồ Cloudflare và Vercel lệch nhau vài giây. */
  const ve = phutTrongNgay(gioVe);
  if (ve === null || phutTheoGioStudio(new Date()) < ve - 1) return { daGui: false, vi: "chua-toi-gio" };

  const giu = await prisma.chamCong.updateMany({
    where: { id, nhacRaCaLuc: null, gioRa: null },
    data: { nhacRaCaLuc: new Date() },
  });
  if (giu.count !== 1) return { daGui: false, vi: "da-nhac" };

  const kq = await guiChoNhanVien(c.maNV, {
    tieuDe: "Đã đủ giờ — nhớ bấm ra ca",
    loi: `Anh chị vào ca lúc ${gioVN(c.gioVao, MUI_GIO)}, được về từ ${gioVe}. Chưa bấm ra ca thì hôm nay không được tính công.`,
    duongDan: "/quan-ly/cham-cong",
  });
  return { daGui: true, maNV: c.maNV, soMay: kq.daGui };
}
