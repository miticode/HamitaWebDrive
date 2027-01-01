import { createHmac, timingSafeEqual } from "node:crypto";
import { after } from "next/server";

/*
  HẸN GIỜ QUA WORKER CLOUDFLARE `hamita-hen-gio` — anh yêu cầu 01/01/2027.
  Mã Worker ở `worker-hen-gio/`; lý do có nó: xem chú thích đầu tệp ấy.

  CON DẤU `ky` = HMAC-SHA256(TOKEN_KEY, "nhac-ra-ca:<id>:<luc>"). TOKEN_KEY là
  khoá Vercel ĐÃ CÓ (mã hoá phiếu Google) — dùng lại để khỏi thêm biến môi
  trường; chuỗi tiền tố "nhac-ra-ca:" tách hẳn mục đích, con dấu này không
  giải mã hay giả được thứ gì khác. Worker không biết khoá, chỉ cất con dấu
  rồi trả lại; web kiểm nó TRƯỚC khi đụng database (nguyên tắc 53).
*/

const DIA_CHI_WORKER = "https://hamita-hen-gio.hamitastudio.workers.dev/hen";

function kyHen(id: string, luc: number): string | null {
  const khoa = process.env.TOKEN_KEY?.trim();
  if (!khoa) return null;
  return createHmac("sha256", khoa).update(`nhac-ra-ca:${id}:${luc}`).digest("hex");
}

/** Con dấu gửi về có đúng là do web ký cho đúng dòng, đúng giờ này không. */
export function dungKyHen(id: string, luc: number, ky: string): boolean {
  const dung = kyHen(id, luc);
  if (!dung || ky.length !== dung.length) return false;
  return timingSafeEqual(Buffer.from(ky), Buffer.from(dung));
}

/**
 * Hẹn Worker gọi về lúc `luc` (mili-giây) để nhắc ra ca cho dòng `id`.
 *
 * Chạy SAU khi trả kết quả cho người bấm (`after`): nút Vào ca phải xong ngay,
 * không chờ Cloudflare. Hẹn hỏng thì chỉ là không có tin nhắc — khung đỏ
 * "chưa bấm ra ca" và lời nhắc ở Tổng quan vẫn còn đó.
 */
export function henNhacRaCa(id: string, luc: number): void {
  const ky = kyHen(id, luc);
  if (!ky) return;
  after(async () => {
    try {
      const r = await fetch(DIA_CHI_WORKER, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ id, luc, ky }),
      });
      if (!r.ok) console.error("[hen-gio] Worker trả", r.status, await r.text().catch(() => ""));
    } catch (e) {
      console.error("[hen-gio] không gọi được Worker:", e);
    }
  });
}
