import { databaseIsConfigured } from "@/lib/db";
import { quyenAlbum } from "@/lib/quyenAlbum";
import { quetDriveMoi } from "@/lib/theoDoiDrive";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
/*
  Đọc Drive cho vài album (album lớn nhất 5,1 giây) cộng phần dựng sẵn ảnh
  chạy nền trong `after()` — mỗi album có ngân sách 45 giây (`warmGallery`).
*/
export const maxDuration = 120;

/**
 * Tự làm mới album khi Drive có ảnh mới — xem `src/lib/theoDoiDrive.ts`.
 *
 * Lịch của Vercel gọi 5 phút một lần, 7h–22h giờ Việt Nam (`vercel.json`).
 *
 * KIỂM MẬT MÃ TRƯỚC, KHÔNG ĐỤNG DATABASE: lịch gọi kèm
 * `Authorization: Bearer <CRON_SECRET>`, so chuỗi là xong. Chỉ khi thiếu mã
 * mới hỏi tới phiên đăng nhập — mà phiên đăng nhập đọc database. Đảo thứ tự
 * thì mỗi lượt lịch gọi đều đánh thức Neon dù Drive không có gì mới, phá đúng
 * điều cả tính năng này được dựng để tránh (nguyên tắc 53).
 *
 * Quản lý đã đăng nhập cũng gọi được, để thử bằng tay.
 */
export async function GET(req: Request) {
  const biMat = process.env.CRON_SECRET?.trim();
  const dungMa = !!biMat && req.headers.get("authorization") === `Bearer ${biMat}`;
  if (!dungMa && !(await quyenAlbum())) {
    return Response.json({ error: "Không có quyền" }, { status: 401 });
  }
  if (!databaseIsConfigured()) {
    return Response.json({ error: "Chưa có database" }, { status: 503 });
  }

  try {
    const kq = await quetDriveMoi();
    if (kq.album.length > 0) {
      console.log(
        `[drive-moi] ${kq.soTep} tệp mới → làm mới ${kq.album.length} album:`,
        kq.album.map((a) => a.ten + (a.loi ? ` (LỖI: ${a.loi})` : "")).join(" · "),
      );
    }
    return Response.json(kq, { headers: { "Cache-Control": "no-store" } });
  } catch (loi) {
    console.error("[drive-moi] không quét được Drive:", loi);
    return Response.json(
      { error: loi instanceof Error ? loi.message : String(loi) },
      { status: 500 },
    );
  }
}
