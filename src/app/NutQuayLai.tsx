"use client";

import { useRouter } from "next/navigation";

/**
 * Nút "Quay lại trang trước" của trang 404 — anh yêu cầu 21/12/2026.
 *
 * Người rơi vào 404 thường là bấm từ một trang khác của chính web này (nhân
 * viên mở đường dẫn tới trang chỉ quản lý được xem, link cũ trong tin nhắn…).
 * "Về trang chủ" đưa họ ra trang giới thiệu cho khách — xa hẳn chỗ đang làm;
 * lùi một bước mới là thứ họ cần.
 *
 * Không còn trang nào để lùi (mở thẳng link trong tab mới) thì `history.back()`
 * không làm gì cả — khách bấm mà đứng yên. Lúc đó đưa về trang chủ thay vì để
 * nút chết.
 *
 * Đếm `history.length` thôi CHƯA đủ — đo 21/12/2026: tab mở trống rồi mới vào
 * link thì `length` là 2, lùi về trang trắng bị chặn, nút vẫn đứng yên. Nên
 * lùi xong nửa giây mà địa chỉ chưa đổi thì cũng đưa về trang chủ. Lùi sang
 * một web khác (Zalo, Google) thì trang này đã đóng, hẹn giờ không bao giờ chạy.
 */
export function NutQuayLai({ className }: { className?: string }) {
  const router = useRouter();
  return (
    <button
      type="button"
      className={className}
      onClick={() => {
        if (window.history.length <= 1) {
          router.push("/");
          return;
        }
        const dangO = window.location.href;
        router.back();
        setTimeout(() => {
          if (window.location.href === dangO) router.push("/");
        }, 500);
      }}
    >
      <svg
        viewBox="0 0 24 24"
        className="size-4"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden
      >
        <path d="M19 12H5m0 0 6-6m-6 6 6 6" />
      </svg>
      Quay lại trang trước
    </button>
  );
}
