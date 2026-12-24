/*
  Service worker của TRANG NHÂN VIÊN (/quan-ly) — 24/12/2026.

  Tách khỏi `sw.js` của khách có chủ đích: tệp đó đang chạy trên máy mọi khách
  nhận tin ảnh mới, sửa nó là đụng vào họ. Hai tệp, hai phạm vi (`/g/` và
  `/quan-ly/`), không dẫm lên nhau.

  CÙNG LUẬT với `sw.js` (nguyên tắc 21): KHÔNG cache gì cả. Trang quản lý là
  dữ liệu sống — lịch, đầu việc, chấm công; giữ bản cũ là cho người ta chấm
  công trên một trang của hôm qua.

  Làm đúng ba việc:
    1. có mặt để trang cài được ra màn hình chính (Android cần fetch handler);
    2. nhận tin và hiện lên màn hình khoá kể cả khi đã đóng web;
    3. bấm vào tin thì mở đúng trang.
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
    self.registration.showNotification(tin.tieuDe || "Hamita Studio", {
      body: tin.loi || "Anh chị có tin mới từ studio.",
      icon: "/icon-app-192.png",
      badge: "/logo.png",
      vibrate: [120, 60, 120],
      data: { duongDan },
      /*
        KHÔNG gom theo đường dẫn như bên khách: hai việc được giao liền nhau là
        hai tin khác nhau, gom lại thì người ta chỉ thấy việc thứ hai.
      */
    }),
  );
});

self.addEventListener("notificationclick", (e) => {
  e.notification.close();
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
