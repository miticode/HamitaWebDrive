"use client";

import { useEffect } from "react";

/*
  XOÁ SỐ ĐỎ TRÊN APP NHÂN VIÊN — anh yêu cầu 01/01/2027.

  `public/sw-nv.js` cộng một vào số đỏ mỗi lần có tin (được giao việc, đơn
  được duyệt, được thưởng / bị phạt). Mở app ra hoặc quay lại app là đã xem,
  nên xoá. Phải làm HAI việc: xoá con số đang hiện, và nhắn service worker xoá
  bộ đếm của nó — không thì tin kế tiếp cộng tiếp từ số cũ, người ta thấy "3"
  trong khi chỉ có một tin mới. Cùng cách với trang khách (`TuLamMoi.tsx`).
*/
function xoaSoDo() {
  try {
    navigator.clearAppBadge?.();
    navigator.serviceWorker?.controller?.postMessage({ kieu: "xoaSoDo" });
  } catch {
    /* Máy không hỗ trợ số đỏ thì thôi, không phải lỗi. */
  }
}

export function XoaSoDoNV() {
  useEffect(() => {
    xoaSoDo();
    const khiHien = () => {
      if (document.visibilityState === "visible") xoaSoDo();
    };
    document.addEventListener("visibilitychange", khiHien);
    return () => document.removeEventListener("visibilitychange", khiHien);
  }, []);
  return null;
}
