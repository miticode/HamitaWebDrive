import { tinhTrangWorker } from "@/lib/luotWorker";

/**
 * Trình duyệt hỏi: Worker còn lượt miễn phí hôm nay không?
 *
 * Chỉ được gọi khi một tấm ảnh từ Worker vừa hỏng (script trong
 * `src/lib/luiAnh.ts`), mỗi trang nhiều nhất một lần. Trả `het: true` thì
 * trình duyệt đi thẳng qua Vercel trong `con` mili-giây, hết là tự về Cloudflare.
 *
 * Gửi `con` (còn bao lâu) chứ không bắt trình duyệt so `den` với đồng hồ của
 * nó: điện thoại khách để sai giờ thì mốc tuyệt đối lệch theo, máy chạy chậm
 * ba tiếng là dùng Vercel thêm ba tiếng. Khoảng thời gian thì không lệch.
 *
 * KHÔNG cho CDN giữ: bản giữ lại mang `con` cũ, khách nhận lúc 6:59 một câu trả
 * lời đo từ 6:56 là nhớ quá 7 giờ. Không tốn bao nhiêu vì mỗi máy chủ đã tự
 * nhớ kết quả đo (`tinhTrangWorker`), và mỗi trình duyệt chỉ hỏi khi ảnh hỏng.
 */
export async function GET() {
  const kq = await tinhTrangWorker();
  return Response.json(
    { het: kq.het, con: Math.max(0, kq.den - Date.now()) },
    { headers: { "Cache-Control": "private, no-store" } }
  );
}
