import { after } from "next/server";
import { getPrisma } from "@/lib/db";
import { invalidate } from "@/lib/cache";
import { anhMoiTuLuc, mapLimit, thuMucCha } from "@/lib/drive";
import { datTreeMoc } from "@/lib/store";
import { syncGalleryMeta, warmGallery } from "@/lib/warm";

/**
 * TỰ LÀM MỚI ALBUM KHI DRIVE CÓ ẢNH MỚI — anh yêu cầu 16/12/2026.
 *
 * Lịch của Vercel gọi `/api/cron/drive-moi` 5 phút một lần, 7h–22h giờ Việt
 * Nam. Mỗi lượt hỏi Drive "có ảnh hay thư mục nào mới không", dò ngược lên
 * xem chúng nằm trong album nào, rồi làm ĐÚNG việc của nút "Làm mới" cho riêng
 * những album đó: đánh dấu để mọi máy chủ bỏ cây cũ, chụp lại số liệu vào
 * database, dựng sẵn ảnh đầu.
 *
 * NHỮNG GÌ KHÔNG ĐỔI:
 *  - Nút "Làm mới" vẫn còn, cho lúc cần thấy NGAY chứ không đợi tới 5 phút.
 *  - KHÔNG tự gửi thông báo cho khách (nguyên tắc 34). Tự cập nhật số liệu
 *    thì được; tự làm điện thoại khách rung thì không.
 *  - Trang quản lý vẫn không gọi Drive (nguyên tắc 9) — người hỏi Drive là
 *    lịch chạy nền này, trang chỉ đọc database như cũ.
 *
 * TIỀN (nguyên tắc 53): lượt nào Drive trả "không có gì mới" thì dừng ngay,
 * KHÔNG chạm database. Chỉ khi có ảnh mới thật mới mở database — mà lúc đó
 * studio đang up ảnh nên database vốn đã thức. Chỗ duy nhất không né được:
 * phiếu đăng nhập Google nằm trong database, máy chạy hàm giữ nó 50 phút rồi
 * phải đọc lại (`getUserAccessToken`).
 *
 * KHÔNG BẮT ĐƯỢC — vẫn phải bấm "Làm mới":
 *  - XOÁ ảnh (kể cả bỏ thùng rác). Hỏi theo giờ chỉ thấy thứ mới xuất hiện.
 *  - Album dựng bằng LỐI TẮT sang thư mục ở chỗ khác (`thuMucDich` trong
 *    drive.ts): ảnh up vào thư mục thật thì dò ngược lên không gặp album.
 */

/** Lịch gọi mấy phút một lần — phải khớp `vercel.json`. */
const NHIP_PHUT = 5;

/**
 * Mỗi lượt nhìn lại bao xa. GẤP ĐÔI nhịp: lịch của Vercel có thể trễ vài chục
 * giây, nhìn lại đúng 5 phút là có ảnh lọt khe giữa hai lượt. Hệ quả của việc
 * nhìn trùng: một đợt up có thể làm mới cùng album hai lần — vô hại, chỉ là
 * ghi lại đúng con số đó lần nữa.
 */
const NHIN_LAI_PHUT = 10;

/**
 * Dò ngược tối đa bao nhiêu tầng. Cây album đi sâu tối đa 4 tầng (`MAX_DEPTH`
 * trong drive.ts); thêm hai tầng dư cho chắc.
 */
const DO_SAU = 6;

/** Trần số thư mục phải hỏi cha trong một lượt — chặn một lượt quét vô tận. */
const TRAN_THU_MUC = 300;

/** Việt Nam không đổi giờ theo mùa nên lệch cố định 7 tiếng. */
const LECH_VN_PHUT = 7 * 60;

/**
 * Mốc bắt đầu nhìn lại.
 *
 * Lượt ĐẦU NGÀY (7h00–7h04 giờ Việt Nam) nhìn lại tới 21h50 tối hôm trước:
 * lịch nghỉ đêm, mà thợ chỉnh ảnh hay up khuya — không có lượt này thì ảnh up
 * lúc 23h phải đợi ai đó bấm tay. 21h50 chứ không phải 22h00 để chồng lên
 * lượt cuối hôm trước (21h55, nhìn lại tới 21h45).
 */
export function mocBatDau(nay: Date): Date {
  const phutVN = (nay.getUTCHours() * 60 + nay.getUTCMinutes() + LECH_VN_PHUT) % (24 * 60);
  const dauNgay = 7 * 60;
  if (phutVN >= dauNgay && phutVN < dauNgay + NHIP_PHUT) {
    const tuToiQua = (24 * 60 - (21 * 60 + 50)) + phutVN;
    return new Date(nay.getTime() - tuToiQua * 60_000);
  }
  return new Date(nay.getTime() - NHIN_LAI_PHUT * 60_000);
}

export type KetQuaQuet = {
  tu: string;
  /** Số ảnh / thư mục Drive báo là mới. */
  soTep: number;
  /** Số thư mục đã phải hỏi cha để dò ngược. */
  soThuMucDo: number;
  /** Album đã được làm mới. */
  album: { id: string; ten: string; loi?: string }[];
  giay: number;
};

/**
 * Dựng sẵn ảnh đầu, chạy nền sau khi lịch đã có câu trả lời.
 *
 * `after()` chỉ chạy được trong một request; gọi từ script chạy tay thì nó
 * ném lỗi — và nếu để chung khối `try` với phần cập nhật số liệu thì album đã
 * cập nhật xong vẫn bị báo LỖI oan. Tách riêng, ngoài request thì chạy thẳng.
 */
function dungSanAnh(folderId: string) {
  const viec = () => warmGallery(folderId).catch(() => 0);
  try {
    after(viec);
  } catch {
    void viec();
  }
}

export async function quetDriveMoi(nay = new Date()): Promise<KetQuaQuet> {
  const batDau = Date.now();
  const tu = mocBatDau(nay);
  const xong = (p: Omit<KetQuaQuet, "tu" | "giay">): KetQuaQuet => ({
    tu: tu.toISOString(),
    giay: Math.round((Date.now() - batDau) / 100) / 10,
    ...p,
  });

  /* 1. Hỏi Drive. Không có gì mới thì về luôn — KHÔNG chạm database. */
  const tep = await anhMoiTuLuc(tu);
  if (tep.length === 0) return xong({ soTep: 0, soThuMucDo: 0, album: [] });

  /*
    2. Dò ngược lên, gom MỌI thư mục tổ tiên. Chưa biết thư mục nào là album
    nên gom hết rồi hỏi database đúng một câu ở bước 3 — thay vì tải cả 251
    album về rồi so.

    Một đợt up 300 tấm vào cùng một thư mục chỉ có MỘT thư mục cha, nên chỉ tốn
    chừng năm sáu lượt hỏi Drive dù ảnh nhiều tới đâu.
  */
  const cha = new Map<string, string[]>();
  const toTien = new Set<string>();
  let tang = [...new Set(tep.flatMap((f) => f.parents))];
  for (let d = 0; d < DO_SAU && tang.length > 0; d++) {
    for (const id of tang) toTien.add(id);
    const canHoi = tang.filter((id) => !cha.has(id)).slice(0, Math.max(0, TRAN_THU_MUC - cha.size));
    await mapLimit(canHoi, 4, async (id) => {
      cha.set(id, await thuMucCha(id));
    });
    tang = [...new Set(canHoi.flatMap((id) => cha.get(id) ?? []))].filter((id) => !toTien.has(id));
  }
  for (const id of tang) toTien.add(id);

  /* 3. Thư mục nào trong đám đó là thư mục gốc của một album. */
  const dsAlbum = await getPrisma().gallery.findMany({
    where: { driveFolderId: { in: [...toTien] } },
    select: { id: true, driveFolderId: true, title: true, clientName: true },
  });

  /*
    4. Làm mới từng album — y hệt `refreshGalleryAction`, cùng thứ tự:
    xoá cây trong bộ nhớ máy này → đặt mốc để MỌI máy chủ bỏ cây cũ → đọc lại
    Drive, ghi số liệu → dựng sẵn ảnh chạy nền. Chạy LẦN LƯỢT chứ không song
    song: album lớn nhất tiệm đọc Drive mất 5,1 giây, ba bốn album cùng lúc là
    dồn cả chục lượt gọi Drive vào một nhịp.
  */
  const album: KetQuaQuet["album"] = [];
  for (const a of dsAlbum) {
    const ten = a.clientName ?? a.title;
    try {
      invalidate(`tree:${a.driveFolderId}`);
      invalidate(`subs:${a.driveFolderId}`);
      await datTreeMoc(a.id);
      await syncGalleryMeta(a.id, a.driveFolderId);
      dungSanAnh(a.driveFolderId);
      album.push({ id: a.id, ten });
    } catch (loi) {
      album.push({ id: a.id, ten, loi: loi instanceof Error ? loi.message : String(loi) });
    }
  }

  return xong({ soTep: tep.length, soThuMucDo: cha.size, album });
}
