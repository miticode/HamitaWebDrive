import { DurableObject } from "cloudflare:workers";

/*
  ĐỒNG HỒ HẸN GIỜ — anh yêu cầu 01/01/2027: "khi nào có bấm vào ca thì cứ
  cộng đủ 8 tiếng trừ nghỉ trưa ra rồi gửi 1 thông báo thôi, anh không muốn
  tốn thêm tiền".

  Vì sao cần Worker: thông báo phải do máy chủ gửi ĐÚNG LÚC đủ giờ, mà dịch vụ
  đẩy tin của Apple/Google không có "gửi hẹn giờ", Vercel cũng không có "chạy
  một lần lúc 16:49". Lịch chạy đều (10 phút/lần) thì đánh thức database cả
  buổi tối — tốn tiền Neon (nguyên tắc 53).

  Cách làm: mỗi lượt vào ca là MỘT Durable Object (đặt tên theo id dòng chấm
  công) giữ MỘT báo thức. Tới giờ nó gọi về web đúng một lần rồi tự xoá.
  Database chỉ bị gọi đúng lúc ấy — thường rơi vào giờ làm việc, lúc database
  vốn đang thức.

  KHÔNG GIỮ BÍ MẬT NÀO. Web ký sẵn con dấu `ky` (HMAC bằng khoá chỉ Vercel
  biết) rồi gửi kèm; Worker cất nguyên và trả lại khi gọi về. Web kiểm con dấu
  TRƯỚC khi chạm database, nên ai gọi bừa vào đây cũng chỉ tạo được một cú
  gọi về bị từ chối ngay, không đánh thức được Neon.
*/

const ID_HOP_LE = /^[a-z0-9]{20,40}$/;
const KY_HOP_LE = /^[0-9a-f]{64}$/;
const MOT_NGAY = 24 * 3600 * 1000;

export class HenGio extends DurableObject {
  async fetch(req) {
    const { id, luc, ky } = await req.json();
    await this.ctx.storage.put("viec", { id, luc, ky });
    await this.ctx.storage.setAlarm(luc);
    return new Response("ok");
  }

  async alarm() {
    const viec = await this.ctx.storage.get("viec");
    if (!viec) return;
    const r = await fetch(`${this.env.NEN_WEB}/api/nhac-ra-ca/mot`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(viec),
    });
    /*
      Web trục trặc (5xx) thì NÉM LỖI: Cloudflare tự gọi lại báo thức vài lần
      với khoảng chờ tăng dần. 4xx (con dấu sai, dòng không còn) thì thôi hẳn.
    */
    if (r.status >= 500) throw new Error(`web trả ${r.status}`);
    await this.ctx.storage.deleteAll();
  }
}

export default {
  async fetch(req, env) {
    const url = new URL(req.url);
    if (req.method !== "POST" || url.pathname !== "/hen") return new Response("Không có gì ở đây", { status: 404 });

    let b;
    try {
      b = await req.json();
    } catch {
      return new Response("Sai dữ liệu", { status: 400 });
    }
    const bayGio = Date.now();
    if (
      typeof b?.id !== "string" || !ID_HOP_LE.test(b.id) ||
      typeof b?.ky !== "string" || !KY_HOP_LE.test(b.ky) ||
      typeof b?.luc !== "number" || b.luc < bayGio - 60_000 || b.luc > bayGio + MOT_NGAY
    ) {
      return new Response("Sai dữ liệu", { status: 400 });
    }
    const hop = env.HEN_GIO.get(env.HEN_GIO.idFromName(b.id));
    return hop.fetch("https://hen-gio/", { method: "POST", body: JSON.stringify({ id: b.id, luc: b.luc, ky: b.ky }) });
  },
};
