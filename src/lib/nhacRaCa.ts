import { getPrisma } from "@/lib/db";
import { homNayStudio, MUI_GIO } from "@/lib/constants";
import { docCaiDatCham, phutTheoGioStudio } from "@/lib/chamCong";
import { gioDuocVe, gioVN } from "@/lib/chamCongChung";
import { guiChoNhanVien } from "@/lib/pushNhanVien";

/*
  TỰ NHẮC BẤM RA CA KHI ĐÃ ĐỦ GIỜ — anh yêu cầu 01/01/2027 ("khi đã bấm vào
  ca, khi đã đủ giờ làm thì web tự gửi thông báo cho mọi người nhắc nhở bấm
  ra ca").

  Vì sao cần: công chỉ được ghi lúc bấm ra ca, quên bấm là ngày đó 0 công —
  đo 24/12/2026: 37 ngày quên trong tháng 12, một người 15 ngày. Ngày đầu dùng
  web (01/01/2027) có 3/11 người vào ca mà tới tối chưa ra. Lời nhắc ở Tổng
  quan chỉ hiện khi người ta MỞ web; cần một tin lên điện thoại.

  "ĐỦ GIỜ" = giờ được về của CHÍNH người đó (`gioDuocVe`: giờ vào + giờ chuẩn
  + nghỉ giữa buổi) — cùng hàm ô Chấm công và lời nhắc Tổng quan đang dùng, để
  tin nhắn và màn hình không nói hai giờ khác nhau.

  MỖI DÒNG CHẤM CÔNG NHẮC ĐÚNG MỘT LẦN (`nhacRaCaLuc`). Đánh dấu bằng
  `updateMany` có điều kiện TRƯỚC khi gửi: hai lượt lịch chạy chồng nhau thì
  chỉ lượt nào đổi được dòng mới gửi, không ai nhận hai tin.

  CHI PHÍ (nguyên tắc 53): mỗi lượt là MỘT câu đọc nhỏ. Lịch chạy 10 phút/lần
  từ 10h tới 23h (`vercel.json`) — giữ Neon thức suốt khung ấy, mà phần lớn
  khung ấy là giờ làm việc, database vốn đã thức vì nhân viên chấm công, xem
  lịch. Phần tốn thêm là buổi tối không ai mở web: ≈ 0,25 CU × vài giờ.
*/

export type KetQuaNhac = { soDong: number; daGui: { maNV: string; gioVe: string; soMay: number }[] };

/** "HH:MM" của bây giờ theo giờ studio — so chuỗi được với `gioDuocVe`. */
function gioBayGio(): string {
  const p = phutTheoGioStudio(new Date());
  return `${String(Math.floor(p / 60)).padStart(2, "0")}:${String(p % 60).padStart(2, "0")}`;
}

/**
 * `chiMaNV` CHỈ để thử bằng dòng giả: giới hạn vào một mã, để phép thử không
 * gửi tin thật cho người đang quên ra ca. Lịch chạy không truyền.
 */
export async function nhacRaCa(chiMaNV?: string): Promise<KetQuaNhac> {
  const prisma = getPrisma();
  const homNay = homNayStudio();
  const ds = await prisma.chamCong.findMany({
    where: {
      matBenAppSheet: null,
      bamAppSheet: null,
      ngay: homNay,
      gioVao: { not: null },
      gioRa: null,
      nhacRaCaLuc: null,
      ...(chiMaNV ? { maNV: chiMaNV } : {}),
    },
    select: { id: true, maNV: true, gioVao: true },
  });
  if (!ds.length) return { soDong: 0, daGui: [] };

  const caiDat = await docCaiDatCham();
  const bayGio = gioBayGio();
  const daGui: KetQuaNhac["daGui"] = [];

  for (const c of ds) {
    if (!c.maNV || !c.gioVao) continue;
    const gioVe = gioDuocVe(phutTheoGioStudio(c.gioVao), caiDat, caiDat.gioNghiGiuaBuoi);
    if (!gioVe || bayGio < gioVe) continue;

    /* Giành dòng trước: ai đổi được thì người đó gửi. Vừa bấm ra ca thì thôi. */
    const giu = await prisma.chamCong.updateMany({
      where: { id: c.id, nhacRaCaLuc: null, gioRa: null },
      data: { nhacRaCaLuc: new Date() },
    });
    if (giu.count !== 1) continue;

    const kq = await guiChoNhanVien(c.maNV, {
      tieuDe: "Đã đủ giờ — nhớ bấm ra ca",
      loi: `Anh chị vào ca lúc ${gioVN(c.gioVao, MUI_GIO)}, được về từ ${gioVe}. Chưa bấm ra ca thì hôm nay không được tính công.`,
      duongDan: "/quan-ly/cham-cong",
    });
    daGui.push({ maNV: c.maNV, gioVe, soMay: kq.daGui });
  }
  return { soDong: ds.length, daGui };
}
