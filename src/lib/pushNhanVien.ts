import webpush from "web-push";
import { after } from "next/server";
import { getPrisma, databaseIsConfigured } from "@/lib/db";
import { chuanBi, phieuChet, type NoiDung } from "@/lib/push";

/*
  THÔNG BÁO ĐẨY CHO NHÂN VIÊN — anh yêu cầu 24/12/2026 (chọn hướng 2 sau đợt
  nhắc nhở ở Tổng quan: "báo lên điện thoại khi được giao việc hoặc đơn được
  duyệt").

  Vì sao cần thêm thứ này khi Tổng quan đã có khối "Nhắc anh chị": khối đó chỉ
  hiện khi người ta MỞ web. Được giao một buổi chụp sáng mai lúc 10 giờ tối thì
  không ai mở web để biết.

  Dùng lại đúng hạ tầng của trang khách (`push.ts`: khoá VAPID, cách nhận phiếu
  chết) nhưng TÁCH BẢNG và TÁCH SERVICE WORKER (`public/sw-nv.js`): phiếu khách
  gắn với album, phiếu ở đây gắn với người; và đụng vào `sw.js` là đụng vào
  máy của mọi khách đang nhận tin ảnh mới.
*/

/** Tin gửi cho nhân viên — giống `NoiDung` của khách, đổi chữ mặc định. */
export type TinNhanVien = NoiDung;

/**
 * Gửi cho mọi máy đã bật thông báo của MỘT người.
 *
 * `khoa` là thứ ghi trong `CongViec.nguoiPhuTrachMaNV` / `DonTu.maNV`: mã
 * nhân viên, hoặc tên đăng nhập với học viên chưa có mã (`khoaNguoi`). So
 * không phân biệt hoa thường — dữ liệu chép từ AppSheet mỗi nơi một kiểu
 * ("LHMT0908" / "Lhmt0908").
 */
export async function guiChoNhanVien(khoa: string, tin: TinNhanVien): Promise<{ daGui: number; daXoa: number }> {
  const k = khoa.trim();
  if (!k || !databaseIsConfigured() || !chuanBi()) return { daGui: 0, daXoa: 0 };

  const prisma = getPrisma();
  const ds = await prisma.pushNhanVien.findMany({
    where: {
      nhanVien: {
        dangLam: true,
        OR: [
          { maNV: { equals: k, mode: "insensitive" } },
          { tenDangNhap: { equals: k, mode: "insensitive" } },
        ],
      },
    },
    select: { endpoint: true, p256dh: true, auth: true },
  });
  if (!ds.length) return { daGui: 0, daXoa: 0 };

  const goi = JSON.stringify(tin);
  let daGui = 0;
  const hong: string[] = [];
  await Promise.all(
    ds.map(async (s) => {
      try {
        await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, goi);
        daGui++;
      } catch (err) {
        if (phieuChet(err)) hong.push(s.endpoint);
      }
    }),
  );
  if (hong.length) await prisma.pushNhanVien.deleteMany({ where: { endpoint: { in: hong } } });
  return { daGui, daXoa: hong.length };
}

/**
 * Hẹn gửi SAU khi trả kết quả cho người bấm (`after` của Next).
 *
 * Người quản lý bấm giao việc thì nút phải xong ngay — không bắt họ chờ dịch
 * vụ đẩy tin của Apple/Google trả lời. Gửi hỏng cũng chỉ là người kia không
 * nhận được tin; việc vẫn đã giao, nên nuốt lỗi chứ không làm hỏng thao tác.
 */
export function henGuiNhanVien(khoa: string | null | undefined, tin: TinNhanVien): void {
  if (!khoa?.trim()) return;
  after(async () => {
    try {
      await guiChoNhanVien(khoa, tin);
    } catch (e) {
      console.error("[push-nv] gửi không được:", e);
    }
  });
}

/** "2026-12-26" → "26/12" — cắt tay, không qua `Intl` (Node trả "26-12"). */
export function ngayTin(iso: string | null | undefined): string | null {
  if (!iso) return null;
  const [, m, d] = iso.split("-");
  return m && d ? `${d}/${m}` : null;
}
