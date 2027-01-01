/*
  Service worker của TRANG NHÂN VIÊN (/quan-ly) — 24/12/2026.

  Tách khỏi `sw.js` của khách có chủ đích: tệp đó đang chạy trên máy mọi khách
  nhận tin ảnh mới, sửa nó là đụng vào họ. Hai tệp, hai phạm vi (`/g/` và
  `/quan-ly/`), không dẫm lên nhau.

  CÙNG LUẬT với `sw.js` (nguyên tắc 21): KHÔNG cache gì cả. Trang quản lý là
  dữ liệu sống — lịch, đầu việc, chấm công; giữ bản cũ là cho người ta chấm
  công trên một trang của hôm qua.

  Làm đúng bốn việc:
    1. có mặt để trang cài được ra màn hình chính (Android cần fetch handler);
    2. nhận tin và hiện lên màn hình khoá kể cả khi đã đóng web;
    3. bấm vào tin thì mở đúng trang;
    4. đặt SỐ ĐỎ trên biểu tượng app (01/01/2027), xoá khi mở app.
*/

self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (e) => e.waitUntil(self.clients.claim()));

/* Để trống có chủ đích — không respondWith() là trình duyệt tự đi lấy như thường. */
self.addEventListener("fetch", () => {});

self.addEventListener("push", (e) => {
  let tin = {};
  try {
    tin = e.data ? e.data.json() : {};
  } catch {
    tin = {};
  }
  const duongDan = typeof tin.duongDan === "string" && tin.duongDan.startsWith("/") ? tin.duongDan : "/quan-ly";
  e.waitUntil(
    Promise.all([datSoDo(), self.registration.showNotification(tin.tieuDe || "Hamita Studio", {
      body: tin.loi || "Anh chị có tin mới từ studio.",
      icon: "/icon-app-192.png",
      badge: "/logo.png",
      vibrate: [120, 60, 120],
      data: { duongDan },
      /*
        KHÔNG gom theo đường dẫn như bên khách: hai việc được giao liền nhau là
        hai tin khác nhau, gom lại thì người ta chỉ thấy việc thứ hai.
      */
    })]),
  );
});

self.addEventListener("notificationclick", (e) => {
  e.notification.close();
  e.waitUntil(xoaSoDo());
  const duongDan = (e.notification.data && e.notification.data.duongDan) || "/quan-ly";
  e.waitUntil(
    (async () => {
      const dsTab = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
      /* Đang mở trang quản lý thì dùng lại cửa sổ đó, chuyển tới đúng trang. */
      for (const tab of dsTab) {
        if (!new URL(tab.url).pathname.startsWith("/quan-ly")) continue;
        if ("navigate" in tab) {
          const moi = await tab.navigate(duongDan).catch(() => null);
          if (moi) return moi.focus();
        }
        break;
      }
      if (self.clients.openWindow) return self.clients.openWindow(duongDan);
    })(),
  );
});

/* ── Số đỏ trên biểu tượng app — anh yêu cầu 01/01/2027 ─────────────────────

  Cùng cách với `sw.js` của khách (nguyên tắc 41): tin trên màn hình khoá rất
  dễ vuốt qua, con số thì nằm lì trên biểu tượng tới khi mở app. Chỉ chạy trên
  máy đã CÀI app; máy không hỗ trợ thì lặng lẽ bỏ qua.

  KHO RIÊNG "hamita-so-do-nv": Cache API dùng chung cho cả tên miền, trùng tên
  kho với bên khách là hai bộ đếm cộng lẫn vào nhau. Kho chỉ giữ MỘT CON SỐ,
  không giữ trang hay dữ liệu gì (nguyên tắc 21) — đừng mở rộng nó.
*/
const KHO_DEM = "hamita-so-do-nv";
const KHOA_DEM = "/so";

async function datSoDo() {
  let so = 1;
  try {
    const kho = await caches.open(KHO_DEM);
    const co = await kho.match(KHOA_DEM);
    so = (co ? Number(await co.text()) || 0 : 0) + 1;
    await kho.put(KHOA_DEM, new Response(String(so)));
  } catch {
    /* Không ghi được bộ đếm thì vẫn đặt được số đỏ. */
  }
  try {
    if (self.navigator.setAppBadge) await self.navigator.setAppBadge(so);
  } catch {
    /* Máy không hỗ trợ hoặc app chưa cài — không phải lỗi. */
  }
}

async function xoaSoDo() {
  try {
    await caches.delete(KHO_DEM);
  } catch {
    /* Bỏ qua. */
  }
  try {
    if (self.navigator.clearAppBadge) await self.navigator.clearAppBadge();
  } catch {
    /* Bỏ qua. */
  }
}

/* Trang quản lý đang mở và đang nhìn thấy thì báo về để xoá số (XoaSoDoNV.tsx). */
self.addEventListener("message", (e) => {
  if (e.data && e.data.kieu === "xoaSoDo") e.waitUntil(xoaSoDo());
});
