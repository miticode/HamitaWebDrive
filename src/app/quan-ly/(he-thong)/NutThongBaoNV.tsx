"use client";

import { useEffect, useState } from "react";

/*
  BẬT THÔNG BÁO TRÊN MÁY NÀY — trang nhân viên, 24/12/2026.

  Hai dạng, cùng một ruột:
    · `gon`  — lời mời ở Tổng quan. Chỉ hiện khi máy CHƯA bật; bật xong hoặc
      bấm "Để sau" là biến mất (nhớ trong máy). Lời mời hiện mãi thì thành
      thứ người ta học cách bỏ qua.
    · `day`  — ở "Tài khoản của tôi": luôn hiện, có "Gửi thử" để biết chắc
      tin tới được, và "Tắt".

  Service worker riêng `/sw-nv.js` phạm vi `/quan-ly` — không dùng `sw.js` của
  khách (xem chú thích đầu tệp đó). Phạm vi viết KHÔNG có gạch chéo cuối: Tổng
  quan nằm ở `/quan-ly`, mà phạm vi `/quan-ly/` thì không bao được nó.
*/

const PHAM_VI = "/quan-ly";
const KHOA_DE_SAU = "hamita-nv-thong-bao-de-sau";

function doiKhoa(chuoi: string): Uint8Array<ArrayBuffer> {
  const dem = "=".repeat((4 - (chuoi.length % 4)) % 4);
  const raw = atob((chuoi + dem).replace(/-/g, "+").replace(/_/g, "/"));
  const byte = new Uint8Array(new ArrayBuffer(raw.length));
  for (let i = 0; i < raw.length; i++) byte[i] = raw.charCodeAt(i);
  return byte;
}

type TrangThai =
  | "chua-biet"
  | "iphone-chua-cai"
  | "ios-cu"
  | "khong-ho-tro"
  | "chua-bat"
  | "da-bat"
  | "bi-chan";

/*
  CÂU HƯỚNG DẪN CHO IPHONE — sửa 24/12/2026 sau khi anh báo: "điện thoại đã
  cài app trước đó rồi thì không có nút nhận thông báo mà chỉ có hướng dẫn cài
  app".

  Vì sao xảy ra: trước 24/12 trang /quan-ly chưa có bản khai báo app (manifest)
  lẫn thẻ "web-app". Biểu tượng thêm ra màn hình chính lúc ấy iPhone chỉ lưu như
  một DẤU TRANG — bấm vào vẫn mở Safari thường, mà Safari thường không cho web
  nhận thông báo. iPhone không tự nâng biểu tượng đã lưu, nên phải XOÁ biểu
  tượng cũ rồi thêm lại. Câu cũ chỉ bảo "cài ra màn hình chính" — với người đã
  cài rồi thì câu đó vô nghĩa.
*/
const HUONG_DAN_IPHONE =
  "Máy đang mở web bằng Safari thường nên chưa nhận được thông báo. Biểu tượng Hamita trên màn hình chính thêm TRƯỚC 24/12 là biểu tượng cũ: giữ tay lên nó → Xoá. Rồi mở hamitastudio.com/quan-ly bằng Safari → nút Chia sẻ → “Thêm vào MH chính” (có ô “Mở dưới dạng ứng dụng web” thì để bật) → mở web từ biểu tượng mới và bật thông báo.";

/** Số phiên bản iOS đọc từ chuỗi trình duyệt — "OS 16_3" → [16, 3]. */
function phienBanIOS(): [number, number] | null {
  const m = navigator.userAgent.match(/OS (\d+)[_.](\d+)/);
  return m ? [Number(m[1]), Number(m[2])] : null;
}

function laIPhone(): boolean {
  const ua = navigator.userAgent;
  return /iPhone|iPad|iPod/.test(ua) || (ua.includes("Macintosh") && navigator.maxTouchPoints > 1);
}

function daCaiApp(): boolean {
  return (
    window.matchMedia("(display-mode: standalone)").matches ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true
  );
}

async function dangKy(): Promise<ServiceWorkerRegistration> {
  return navigator.serviceWorker.register("/sw-nv.js", { scope: PHAM_VI });
}

export function NutThongBaoNV({ kieu }: { kieu: "gon" | "day" }) {
  const [trangThai, setTrangThai] = useState<TrangThai>("chua-biet");
  const [dangChay, setDangChay] = useState(false);
  const [loi, setLoi] = useState<string | null>(null);
  const [daThu, setDaThu] = useState<string | null>(null);
  const [deSau, setDeSau] = useState(false);

  useEffect(() => {
    const id = setTimeout(async () => {
      if (kieu === "gon" && localStorage.getItem(KHOA_DE_SAU)) setDeSau(true);
      const du = "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;
      if (!du) {
        /*
          iPhone thiếu mấy mảnh này vì một trong hai lẽ: iOS dưới 16.4 (Apple
          chưa cho web nhận thông báo), hoặc đang mở bằng Safari thường — kể cả
          mở từ một biểu tượng CŨ (xem `HUONG_DAN_IPHONE`).
        */
        const pb = laIPhone() ? phienBanIOS() : null;
        if (pb && (pb[0] < 16 || (pb[0] === 16 && pb[1] < 4))) setTrangThai("ios-cu");
        else setTrangThai(laIPhone() && !daCaiApp() ? "iphone-chua-cai" : "khong-ho-tro");
        return;
      }
      if (Notification.permission === "denied") {
        setTrangThai("bi-chan");
        return;
      }
      try {
        const dk = await dangKy();
        const co = await dk.pushManager.getSubscription();
        setTrangThai(co && Notification.permission === "granted" ? "da-bat" : "chua-bat");
      } catch {
        setTrangThai("khong-ho-tro");
      }
    }, 0);
    return () => clearTimeout(id);
  }, [kieu]);

  const bat = async () => {
    setDangChay(true);
    setLoi(null);
    try {
      const quyen = await Notification.requestPermission();
      if (quyen !== "granted") {
        setTrangThai(quyen === "denied" ? "bi-chan" : "chua-bat");
        return;
      }
      const khoa = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
      if (!khoa) {
        setLoi("Web chưa cài khoá thông báo — báo quản lý giúp em.");
        return;
      }
      const dk = await dangKy();
      const phieu =
        (await dk.pushManager.getSubscription()) ??
        (await dk.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: doiKhoa(khoa) }));
      const j = phieu.toJSON();
      const res = await fetch("/api/push-nv", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ endpoint: phieu.endpoint, p256dh: j.keys?.p256dh, auth: j.keys?.auth }),
      });
      if (!res.ok) {
        /* Máy chủ không lưu được thì huỷ phiếu, đừng để người ta tưởng đã bật. */
        await phieu.unsubscribe().catch(() => {});
        const d = (await res.json().catch(() => null)) as { error?: string } | null;
        setLoi(d?.error ?? "Chưa bật được — thử lại sau giúp em.");
        return;
      }
      setTrangThai("da-bat");
    } catch {
      setLoi("Chưa bật được — thử lại sau giúp em.");
    } finally {
      setDangChay(false);
    }
  };

  const tat = async () => {
    setDangChay(true);
    setLoi(null);
    try {
      const dk = await dangKy();
      const phieu = await dk.pushManager.getSubscription();
      if (phieu) {
        await fetch("/api/push-nv", {
          method: "DELETE",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ endpoint: phieu.endpoint }),
        });
        await phieu.unsubscribe().catch(() => {});
      }
      setTrangThai("chua-bat");
      setDaThu(null);
    } finally {
      setDangChay(false);
    }
  };

  const guiThu = async () => {
    setDangChay(true);
    setLoi(null);
    try {
      const res = await fetch("/api/push-nv?thu=1", { method: "POST" });
      const d = (await res.json().catch(() => null)) as { daGui?: number; error?: string } | null;
      if (!res.ok) setLoi(d?.error ?? "Gửi thử không được.");
      else setDaThu(d?.daGui ? `Đã gửi tới ${d.daGui} máy — xem màn hình thông báo.` : "Chưa máy nào nhận — bấm Tắt rồi bật lại.");
    } finally {
      setDangChay(false);
    }
  };

  const deSauDi = () => {
    localStorage.setItem(KHOA_DE_SAU, "1");
    setDeSau(true);
  };

  if (trangThai === "chua-biet") return null;

  /* ── Dạng gọn ở Tổng quan: chỉ mời khi chưa bật, và tôn trọng "Để sau". ── */
  if (kieu === "gon") {
    if (deSau || trangThai === "da-bat" || trangThai === "khong-ho-tro" || trangThai === "bi-chan") return null;
    return (
      <div className="mt-6 flex flex-wrap items-center gap-x-4 gap-y-2 rounded-md border border-accent/40 bg-accent-soft/40 px-4 py-3">
        <ChuongNho />
        <p className="min-w-0 flex-1 text-sm">
          {trangThai === "iphone-chua-cai" ? (
            <>
              <span className="font-medium">Muốn nhận thông báo trên iPhone:</span>{" "}
              <span className="text-fg-muted">{HUONG_DAN_IPHONE}</span>
            </>
          ) : trangThai === "ios-cu" ? (
            <>
              <span className="font-medium">iPhone này chưa nhận được thông báo:</span>{" "}
              <span className="text-fg-muted">
                Apple chỉ cho web gửi thông báo từ iOS 16.4. Vào Cài đặt → Cài đặt chung → Cập nhật phần mềm.
              </span>
            </>
          ) : (
            <>
              <span className="font-medium">Nhận thông báo khi được giao việc, khi đơn được duyệt</span>{" "}
              <span className="text-fg-muted">— hiện ngay trên điện thoại, kể cả lúc đã đóng web.</span>
            </>
          )}
          {loi && <span className="mt-1 block text-xs text-red-700">{loi}</span>}
        </p>
        <div className="flex items-center gap-3">
          {trangThai === "chua-bat" && (
            <button
              type="button"
              onClick={bat}
              disabled={dangChay}
              className="rounded-md bg-fg px-3 py-1.5 text-sm font-medium text-bg transition hover:opacity-90 disabled:opacity-60"
            >
              {dangChay ? "Đang bật…" : "Bật thông báo"}
            </button>
          )}
          <button type="button" onClick={deSauDi} className="text-xs text-fg-muted underline underline-offset-2 hover:text-fg">
            Để sau
          </button>
        </div>
      </div>
    );
  }

  /* ── Dạng đầy đủ ở Tài khoản của tôi. ── */
  return (
    <div className="flex flex-col gap-3">
      <p className="text-sm">
        {trangThai === "da-bat" && (
          <>
            <span className="mr-2 inline-block size-2 rounded-full bg-emerald-500 align-middle" aria-hidden />
            Máy này <strong className="font-medium">đang nhận</strong> thông báo: được giao việc, đơn từ được duyệt.
          </>
        )}
        {trangThai === "chua-bat" && "Máy này chưa nhận thông báo. Bật lên để biết ngay khi được giao việc, khi đơn từ được duyệt."}
        {trangThai === "bi-chan" &&
          "Máy đang CHẶN thông báo của trang này — mở cài đặt của trình duyệt (biểu tượng ổ khoá cạnh địa chỉ web) và cho phép thông báo, rồi tải lại trang."}
        {trangThai === "iphone-chua-cai" && HUONG_DAN_IPHONE}
        {trangThai === "ios-cu" &&
          "Apple chỉ cho web gửi thông báo từ iOS 16.4 trở lên. Cập nhật iPhone (Cài đặt → Cài đặt chung → Cập nhật phần mềm) rồi mở lại trang này."}
        {trangThai === "khong-ho-tro" && "Trình duyệt này không nhận được thông báo đẩy. Dùng Chrome trên Android, hoặc Safari trên iPhone đã cài ra màn hình chính."}
      </p>
      <div className="flex flex-wrap items-center gap-2">
        {trangThai === "chua-bat" && (
          <button
            type="button"
            onClick={bat}
            disabled={dangChay}
            className="rounded-md bg-fg px-4 py-2 text-sm font-medium text-bg transition hover:opacity-90 disabled:opacity-60"
          >
            {dangChay ? "Đang bật…" : "Bật thông báo trên máy này"}
          </button>
        )}
        {trangThai === "da-bat" && (
          <>
            <button
              type="button"
              onClick={guiThu}
              disabled={dangChay}
              className="rounded-md border border-line-strong px-4 py-2 text-sm transition hover:border-fg disabled:opacity-60"
            >
              Gửi thử
            </button>
            <button
              type="button"
              onClick={tat}
              disabled={dangChay}
              className="px-2 py-2 text-sm text-fg-muted underline underline-offset-2 hover:text-fg disabled:opacity-60"
            >
              Tắt trên máy này
            </button>
          </>
        )}
      </div>
      {daThu && <p className="text-xs text-fg-muted">{daThu}</p>}
      {loi && <p className="text-xs text-red-700">{loi}</p>}
    </div>
  );
}

function ChuongNho() {
  return (
    <span className="grid size-8 shrink-0 place-items-center rounded-full bg-accent text-white" aria-hidden>
      <svg viewBox="0 0 24 24" className="size-4" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
        <path d="M18 8a6 6 0 1 0-12 0c0 6-2 7-2 7h16s-2-1-2-7" />
        <path d="M10.5 20a1.8 1.8 0 0 0 3 0" />
      </svg>
    </span>
  );
}
