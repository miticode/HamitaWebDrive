import { STUDIO_NAME } from "@/lib/constants";

/**
 * Logo studio.
 *
 * File PNG la net ve mau den tren nen trong suot, nen chi can dao mau la ra
 * ban trang — khong phai giu hai file rieng cho nen sang va nen toi.
 *
 * HUY HIỆU (`huyHieu`) — 18/12/2026, anh báo "logo cảm giác đang bị chìm".
 * Nét logo rất mảnh (PNG 288px, chữ "WEDDING HOUSE" cao vài pixel), đặt thẳng
 * lên nền kem thì tan vào nền; ở tông tối trang quản lý nét đen gần như mất
 * hẳn. Giờ logo nằm trên một đĩa TRẮNG có viền đồng mảnh và bóng đổ nhẹ:
 * logo vốn là vòng tròn nên vào đĩa tròn khớp như con dấu, và nổi lên ở cả
 * nền sáng, nền tối lẫn trên ảnh bìa. Nét được dày thêm chút bằng hai lớp
 * drop-shadow 0,35px — cách rẻ nhất để làm đậm nét vẽ mà không cần file mới.
 *
 * Chỗ logo chỉ để ký tên cuối trang (mờ 60%) thì KHÔNG dùng huy hiệu — nó
 * phải lùi lại, không tranh với nội dung.
 */
export function Logo({
  size = "md",
  on = "page",
  huyHieu = false,
  className = "",
}: {
  size?: "sm" | "md" | "lg";
  /** "page" doi mau theo che do sang/toi; "dark" luon la ban trang (dat tren anh). */
  on?: "page" | "dark";
  /** Đặt logo trong đĩa trắng có viền + bóng — dùng ở đầu trang. */
  huyHieu?: boolean;
  className?: string;
}) {
  if (huyHieu) {
    const coDia = { sm: "size-12 sm:size-[3.25rem]", md: "size-24 sm:size-28", lg: "size-28 sm:size-32" };
    return (
      <span className={`huy-hieu ${coDia[size]} ${className}`}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/logo.png" alt={STUDIO_NAME} className="lam-dam-net" />
      </span>
    );
  }

  const heights = { sm: "h-9 sm:h-10", md: "h-16 sm:h-20", lg: "h-24 sm:h-28" };
  // Net ve mau den; dat tren anh thi dao mau thanh trang.
  const tone = on === "dark" ? "invert" : "";

  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src="/logo.png"
      alt={STUDIO_NAME}
      className={`${heights[size]} w-auto ${tone} ${className}`}
    />
  );
}
