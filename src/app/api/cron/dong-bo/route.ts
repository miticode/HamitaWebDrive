import { databaseIsConfigured } from "@/lib/db";
import { quyenAlbumNguyHiem } from "@/lib/quyenAlbum";
import { dongBoAppSheet, type CheDo } from "@/lib/dongBoAppSheet";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
/* Tải cả file AppSheet (~30.000 dòng) rồi so từng dòng — lần đầu mất cả phút. */
export const maxDuration = 300;

/**
 * Chép hợp đồng, khách, phiếu thu từ AppSheet sang web (src/lib/dongBoAppSheet.ts).
 *
 * CHỈ MỘT NGƯỜI GỌI: nút "Đồng bộ ngay" của quản lý — xem trước bằng GET,
 * ghi bằng POST (16/12/2026).
 *
 * Lịch chạy mỗi đêm 2 giờ 30 đã BỎ ngày 13/11/2026 — anh chốt chỉ đồng bộ
 * bằng nút bấm. (Lịch này vốn đã tắt từ 21/09, bật lại 13/11 rồi bỏ hẳn trong
 * cùng ngày.) Đường này giữ nguyên vì nút bấm gọi vào đây.
 *
 * ━━ ĐÓNG CỬA NGƯỜI LẠ 13/11/2026 ━━
 *
 * Bản cũ cho người CHƯA ĐĂNG NHẬP gọi được, tối đa một lần mỗi 50 phút. Lý do
 * khi đó chính đáng: lịch của Vercel chạy mỗi giờ mà chưa đặt CRON_SECRET, nên
 * chính nó cũng bị tính là người lạ — khoá chặt là lịch chết theo.
 *
 * Cùng ngày hôm nay hai lịch Vercel đã BỎ HẲN, nên không còn ai cần gọi mà
 * không đăng nhập. Cửa đó giờ chỉ còn là chỗ để phá: ai biết địa chỉ cũng kích
 * được một lượt chép đè, cứ 50 phút một lần — đúng thứ có thể đè mất hợp đồng
 * cũ vừa sửa trên web. Kịch bản thử phân quyền 13/11 bắt được.
 *
 * CRON_SECRET giữ lại: ngày nào anh bật lại lịch thì khai biến đó là chạy được
 * ngay, không phải sửa mã.
 */
/*
 * ━━ HAI BƯỚC — XEM RỒI MỚI GHI (16/12/2026) ━━
 *
 * GET  → chỉ XEM: đọc AppSheet, đếm, không ghi một dòng nào.
 * POST → GHI, kèm `{ che: "them" | "them-sua" }`. Không có `che` hợp lệ thì
 *        từ chối, không đoán — bản cũ gọi một phát là ghi đè ngay.
 *
 * Xem `src/lib/dongBoAppSheet.ts` cho ý nghĩa từng chế độ.
 */
async function coQuyen(req: Request): Promise<{ ok: boolean; quanTri: boolean }> {
  const quanTri = await quyenAlbumNguyHiem();
  const biMat = process.env.CRON_SECRET?.trim();
  const dungMa = !!biMat && req.headers.get("authorization") === `Bearer ${biMat}`;
  return { ok: quanTri || dungMa, quanTri };
}

async function chay(req: Request, che: CheDo) {
  if (!databaseIsConfigured()) {
    return Response.json({ error: "Chưa có database" }, { status: 503 });
  }
  const { ok, quanTri } = await coQuyen(req);
  if (!ok) return Response.json({ error: "Không có quyền" }, { status: 401 });

  try {
    const ketQua = await dongBoAppSheet(che, quanTri ? "Quản lý bấm đồng bộ" : "Đồng bộ tự động");
    return Response.json({ ok: true, ketQua }, { headers: { "Cache-Control": "no-store" } });
  } catch (loi) {
    console.error("[dong-bo] khong dong bo duoc:", loi);
    if (!quanTri) return Response.json({ error: "Không đồng bộ được" }, { status: 500 });
    return Response.json({ error: loi instanceof Error ? loi.message : String(loi) }, { status: 500 });
  }
}

export async function GET(req: Request) {
  return chay(req, "xem");
}

export async function POST(req: Request) {
  const body = (await req.json().catch(() => null)) as { che?: unknown } | null;
  const che = body?.che;
  if (che !== "them" && che !== "them-sua") {
    return Response.json({ error: "Thiếu chế độ ghi (them / them-sua)." }, { status: 400 });
  }
  return chay(req, che);
}
