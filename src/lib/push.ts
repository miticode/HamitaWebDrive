import webpush from "web-push";
import { getPrisma, databaseIsConfigured } from "@/lib/db";
import { STUDIO_NAME } from "@/lib/constants";

/**
 * Đẩy thông báo về máy khách, hiện ngay trên màn hình khoá kể cả khi họ đã
 * đóng web.
 *
 * Chỉ tới được máy nào đã cài album ra màn hình chính VÀ bấm đồng ý nhận thông
 * báo. Riêng iPhone bắt buộc phải cài ra màn hình chính trước (từ iOS 16.4) —
 * Apple không cho web trong Safari thường gửi thông báo.
 *
 * Nội dung được mã hoá bằng hai khoá của chính máy khách, nên dịch vụ đẩy tin
 * của Apple/Google chỉ chuyển hộ chứ không đọc được studio nhắn gì.
 */

/**
 * Loại máy đoán từ địa chỉ dịch vụ đẩy tin — chỉ để ghi nhật ký cho studio đọc
 * (anh yêu cầu 21/12/2026). Không in cả địa chỉ: đó là chìa riêng của máy khách.
 */
export function loaiMay(endpoint: string): string {
  let host = "";
  try {
    host = new URL(endpoint).host;
  } catch {
    return "máy lạ";
  }
  if (host.endsWith("push.apple.com")) return "iPhone / iPad";
  if (host.endsWith("googleapis.com")) return "Android / Chrome";
  if (host.endsWith("mozilla.com")) return "Firefox";
  if (host.endsWith("notify.windows.com")) return "Edge / Windows";
  return "máy khác";
}

export function pushDaBat(): boolean {
  return Boolean(
    process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY?.trim() &&
    process.env.VAPID_PRIVATE_KEY?.trim(),
  );
}

export function chuanBi(): boolean {
  if (!pushDaBat()) return false;
  webpush.setVapidDetails(
    // Địa chỉ liên hệ, để dịch vụ đẩy tin biết tìm ai khi có sự cố.
    `mailto:hamita.studio@gmail.com`,
    process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY!.trim(),
    process.env.VAPID_PRIVATE_KEY!.trim(),
  );
  return true;
}

/**
 * Phiếu này chết hẳn hay chỉ trục trặc nhất thời?
 *
 * Phân biệt cho đúng mới quan trọng: xoá nhầm phiếu còn sống thì khách im lặng
 * không nhận được tin nữa mà chẳng ai biết; giữ lại phiếu chết thì mỗi lần gửi
 * đều tốn công thử một địa chỉ không bao giờ tới, và database phình dần.
 *
 * Chết hẳn có hai kiểu:
 *
 * - Dịch vụ đẩy tin trả về 404/410: khách đã gỡ app, hoặc phiếu bị thu hồi.
 *
 * - Dữ liệu phiếu tự nó hỏng (khoá sai dạng). Kiểu này KHÔNG có mã trạng thái
 *   vì lỗi xảy ra lúc mã hoá, chưa kịp gửi đi đâu cả — đã đo thật và gặp đúng
 *   trường hợp này. Bỏ sót nó thì phiếu rác nằm lại vĩnh viễn.
 *
 * Mọi lỗi khác (mất mạng, dịch vụ quá tải, 429, 5xx) đều coi là nhất thời và
 * giữ phiếu lại để lần sau gửi tiếp.
 */
export function phieuChet(err: unknown): boolean {
  const ma = (err as { statusCode?: number }).statusCode;
  if (ma === 404 || ma === 410) return true;

  // Không có mã mà lời lỗi nói về khoá thì là phiếu hỏng dữ liệu, không phải mạng.
  if (ma === undefined) {
    const loi = String((err as Error)?.message ?? "").toLowerCase();
    return (
      loi.includes("public key") ||
      loi.includes("curve") ||
      loi.includes("invalid") ||
      loi.includes("decrypt")
    );
  }

  return false;
}

export type NoiDung = {
  tieuDe: string;
  loi: string;
  /** Bấm vào thông báo thì mở đường nào. */
  duongDan: string;
  /** Ảnh nhỏ hiện kèm — thường là ảnh bìa album. */
  bieuTuong?: string;
};

/**
 * Gửi cho mọi máy đã đăng ký của một album.
 *
 * Trả về số máy nhận được. Máy nào báo phiếu hỏng (khách gỡ app, đổi máy) thì
 * xoá luôn khỏi database — giữ lại chỉ tổ gửi hụt mãi về sau.
 */
export async function guiChoAlbum(
  galleryId: string,
  noiDung: NoiDung,
): Promise<{ daGui: number; daXoa: number }> {
  if (!databaseIsConfigured() || !chuanBi()) return { daGui: 0, daXoa: 0 };

  const prisma = getPrisma();
  const ds = await prisma.pushSub.findMany({ where: { galleryId } });
  if (ds.length === 0) return { daGui: 0, daXoa: 0 };

  const goi = JSON.stringify(noiDung);
  let daGui = 0;
  const hong: string[] = [];

  await Promise.all(
    ds.map(async (s) => {
      try {
        await webpush.sendNotification(
          {
            endpoint: s.endpoint,
            keys: { p256dh: s.p256dh, auth: s.auth },
          },
          goi,
        );
        daGui++;
      } catch (err) {
        if (phieuChet(err)) hong.push(s.endpoint);
      }
    }),
  );

  if (hong.length > 0) {
    await prisma.pushSub.deleteMany({ where: { endpoint: { in: hong } } });
  }

  return { daGui, daXoa: hong.length };
}

/**
 * Đếm máy đang chờ cho MỌI album một lượt, trả về bảng tra theo id.
 *
 * Trang quản lý cần con số này cho từng thẻ. Đếm riêng từng album là ba mươi
 * lượt hỏi database cho một con số nhỏ — một phép gộp là đủ. (Bản đếm-một-album
 * `demNguoiNhan()` đã gỡ ngày 09/09/2026 vì không còn chỗ nào gọi.)
 */
export async function demNguoiNhanMoiAlbum(): Promise<Record<string, number>> {
  if (!databaseIsConfigured() || !pushDaBat()) return {};
  const gom = await getPrisma().pushSub.groupBy({
    by: ["galleryId"],
    _count: { _all: true },
  });
  return Object.fromEntries(gom.map((g) => [g.galleryId, g._count._all]));
}

/**
 * Lời nhắn duy nhất gửi khách khi studio thêm ảnh.
 *
 * Cố ý KHÔNG nêu tên thư mục hay số tấm. Nút gửi tin nay đứng riêng khỏi nút
 * làm mới, nên lúc studio bấm gửi thì số liệu đã cập nhật xong — không còn gì
 * để so ra "thư mục nào vừa thêm". Xem `guiThongBaoAnhMoi` trong warm.ts.
 *
 * Khách vẫn nhận ra chỗ mới: ở trang bìa, thư mục họ chưa từng mở mang sẵn
 * chấm "Mới".
 */
export function tinAnhMoiChung(duongDan: string): NoiDung {
  return {
    tieuDe: `${STUDIO_NAME} vừa thêm ảnh mới`,
    loi: "Anh chị vào xem ảnh mới nhé ạ.",
    duongDan,
  };
}
