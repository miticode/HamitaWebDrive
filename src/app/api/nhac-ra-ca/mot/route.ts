import { databaseIsConfigured } from "@/lib/db";
import { dungKyHen } from "@/lib/henGio";
import { nhacMotDong } from "@/lib/nhacRaCa";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Worker `hamita-hen-gio` gọi về đây đúng giờ được về của một lượt vào ca —
 * xem `src/lib/nhacRaCa.ts` và `worker-hen-gio/`.
 *
 * KIỂM CON DẤU TRƯỚC, CHƯA ĐỤNG DATABASE: sai dấu thì trả 401 ngay. Đường này
 * công khai, ai gọi bừa mà chạm được database thì mỗi cú gọi đánh thức Neon
 * thêm 5 phút (nguyên tắc 53).
 *
 * 4xx = đừng gọi lại; 5xx = Worker sẽ tự gọi lại sau.
 */
export async function POST(req: Request) {
  let b: { id?: unknown; luc?: unknown; ky?: unknown };
  try {
    b = await req.json();
  } catch {
    return Response.json({ error: "Sai dữ liệu" }, { status: 400 });
  }
  const { id, luc, ky } = b;
  if (typeof id !== "string" || typeof luc !== "number" || typeof ky !== "string" || !dungKyHen(id, luc, ky)) {
    return Response.json({ error: "Không có quyền" }, { status: 401 });
  }
  if (!databaseIsConfigured()) return Response.json({ error: "Chưa có database" }, { status: 503 });

  try {
    const kq = await nhacMotDong(id);
    if (kq.daGui) console.log(`[nhac-ra-ca] đã nhắc ${kq.maNV} (${kq.soMay} máy)`);
    return Response.json(kq, { headers: { "Cache-Control": "no-store" } });
  } catch (loi) {
    console.error("[nhac-ra-ca] lỗi:", loi);
    return Response.json({ error: "Lỗi máy chủ" }, { status: 500 });
  }
}
