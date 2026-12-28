import { tinhTrangWorker } from "@/lib/luotWorker";

/**
 * Trình duyệt hỏi: Worker còn lượt miễn phí hôm nay không?
 *
 * Chỉ được gọi khi một tấm ảnh từ Worker vừa hỏng (script `LUI_ANH` trong
 * `src/lib/luiAnh.ts`). Trả `het: true` thì trình duyệt đi thẳng qua Vercel
 * tới mốc `den` (0 giờ UTC = 7 giờ sáng), qua mốc là tự về Cloudflare.
 *
 * Cho CDN Vercel giữ câu trả lời một lúc: cả trăm khách cùng gặp ảnh hỏng thì
 * chỉ vài lượt thật chạm tới máy chủ. Giữ không quá mốc cấp lại, để 7 giờ sáng
 * không còn ai nhận câu "hết lượt" cũ.
 */
export async function GET() {
  const kq = await tinhTrangWorker();
  const conGiay = Math.max(0, Math.floor((kq.den - Date.now()) / 1000));
  const giu = Math.min(kq.het ? 300 : 60, conGiay);
  return Response.json(kq, {
    headers: { "Cache-Control": `public, max-age=0, s-maxage=${giu}` },
  });
}
