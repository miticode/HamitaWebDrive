import { databaseIsConfigured } from "@/lib/db";
import { laQuanTri, layNguoiDung } from "@/lib/phienNhanVien";
import { nhacRaCa } from "@/lib/nhacRaCa";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Nhắc bấm ra ca khi đã đủ giờ — xem `src/lib/nhacRaCa.ts`.
 *
 * Lịch Vercel gọi 10 phút một lần, 10h–23h giờ Việt Nam (`vercel.json`), kèm
 * `Authorization: Bearer <CRON_SECRET>`. Kiểm mã trước, chỉ thiếu mã mới hỏi
 * phiên đăng nhập — cùng thứ tự với `drive-moi`. Quản lý đã đăng nhập gọi
 * tay được để thử.
 */
export async function GET(req: Request) {
  const biMat = process.env.CRON_SECRET?.trim();
  const dungMa = !!biMat && req.headers.get("authorization") === `Bearer ${biMat}`;
  if (!dungMa) {
    const nguoi = await layNguoiDung();
    if (!nguoi || !laQuanTri(nguoi)) return Response.json({ error: "Không có quyền" }, { status: 401 });
  }
  if (!databaseIsConfigured()) return Response.json({ error: "Chưa có database" }, { status: 503 });

  try {
    const kq = await nhacRaCa();
    if (kq.daGui.length) console.log("[nhac-ra-ca] đã nhắc:", kq.daGui.map((x) => `${x.maNV} (${x.soMay} máy)`).join(", "));
    return Response.json(kq, { headers: { "Cache-Control": "no-store" } });
  } catch (loi) {
    console.error("[nhac-ra-ca] lỗi:", loi);
    return Response.json({ error: loi instanceof Error ? loi.message : String(loi) }, { status: 500 });
  }
}
