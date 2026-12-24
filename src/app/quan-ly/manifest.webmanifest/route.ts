import { STUDIO_NAME } from "@/lib/constants";

/*
  Bản khai báo để trang nhân viên cài ra màn hình chính như một app — 24/12/2026.

  Cần cho THÔNG BÁO ĐẨY: iPhone chỉ cho web xin quyền thông báo khi đã được
  cài ra màn hình chính (từ iOS 16.4). Không có bản này thì nhân viên dùng
  iPhone không bao giờ nhận được tin "được giao việc".

  Một bản chung cho cả tiệm (khác trang khách, mỗi album một bản): mọi nhân
  viên mở vào cùng một chỗ — Tổng quan.
*/
export function GET() {
  return Response.json(
    {
      name: `${STUDIO_NAME} — Nhân viên`,
      short_name: "Hamita NV",
      description: `Trang nhân viên của ${STUDIO_NAME}: chấm công, lịch chụp, đầu việc.`,
      start_url: "/quan-ly",
      /* Phạm vi đúng phần nhân viên — bấm sang trang khách thì mở tab thường. */
      scope: "/quan-ly",
      display: "standalone",
      orientation: "portrait",
      background_color: "#fdfcfa",
      theme_color: "#fdfcfa",
      lang: "vi",
      /* Cùng bộ biểu tượng logo studio với app của khách (nguyên tắc 22). */
      icons: [
        { src: "/icon-app-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
        { src: "/icon-app-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
        { src: "/icon-app-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
      ],
    },
    {
      headers: {
        "Content-Type": "application/manifest+json; charset=utf-8",
        "Cache-Control": "public, max-age=3600, s-maxage=3600",
      },
    },
  );
}
