import Link from "next/link";
import type { ReactNode } from "react";

/**
 * THANH CÔNG CỤ CỦA TRANG DANH SÁCH — 01/12/2026.
 *
 * Đo trước khi làm: ba trang dùng hàng ngày (Hợp đồng, Lịch chụp, Đầu việc)
 * đều xếp ô tìm, ô chọn và dãy chip thành hai ba hàng trôi nổi ngay dưới tiêu
 * đề, không có ranh giới nào. Mắt phải tự đoán đâu là "chỗ chỉnh bộ lọc", đâu
 * là nội dung — mà trang Đầu việc có tới tám chip trên một hàng.
 *
 * Gom vào một dải có nền thì ba thứ rõ ra cùng lúc: đây là chỗ lọc, lọc xong
 * kết quả nằm ngay dưới, và số hàng trong dải nói luôn trang này lọc được bao
 * nhiêu kiểu.
 *
 * NỀN `bg-bg-soft` chứ không `.card`: ô nhập và chip đều dùng `--bg-raised`,
 * đặt chúng trên nền soft thì nổi lên: bài học đo được hôm nay ở trang Tổng
 * quan là thẻ nền raised nằm trong khung nền raised sẽ chìm hẳn ở chế độ tối.
 */
export function ThanhLoc({ children, lop = "" }: { children: ReactNode; lop?: string }) {
  return (
    <div className={`flex flex-col gap-3 rounded-md border border-line bg-bg-soft p-3 ${lop}`}>
      {children}
    </div>
  );
}

/** Một hàng trong thanh — các thứ trong hàng tự xuống dòng khi hết chỗ. */
export function HangLoc({ children, lop = "" }: { children: ReactNode; lop?: string }) {
  return <div className={`flex flex-wrap items-center gap-2 ${lop}`}>{children}</div>;
}

/**
 * Chip lọc BẤM ĐƯỢC — khác `Chip` ở chỗ Chip là nhãn đứng yên, cái này là một
 * đường dẫn có trạng thái bật/tắt.
 *
 * Gom hai bản sao: `lopChip` viết y hệt nhau trong `hop-dong/page.tsx` và
 * `cong-viec/page.tsx` (vấn đề B3 của KE-HOACH-GIAO-DIEN.md). Hai bản giống
 * nhau hôm nay, nhưng sửa một bên là lệch.
 *
 * `aria-pressed` chứ không chỉ đổi màu: người dùng trình đọc màn hình cần
 * biết chip nào đang bật, mà màu thì họ không nghe được.
 *
 * CHỮ CHIP ĐANG BẬT DÙNG `text-fg`, KHÔNG PHẢI `text-accent`.
 *
 * Bản `lopChip` chép tay ở hai trang cũ đặt chữ màu đồng trên nền đồng nhạt.
 * Đo 01/12 ở bản sáng: tương phản **3,33** — dưới chuẩn đọc được 4,5, trong
 * khi chip TẮT cạnh nó đạt 5,48. Tức chip đang bật, thứ cần đọc rõ nhất trên
 * cả hàng vì nó nói "anh chị đang lọc theo cái này", lại là chữ mờ nhất.
 *
 * Vẫn phân biệt thừa sức bằng NỀN đồng nhạt, VIỀN đồng và chữ đậm — ba dấu
 * hiệu, không cần dấu hiệu thứ tư phải trả bằng việc khó đọc.
 */
/*
  CÓ MÀU từ 18/12/2026 (nguyên tắc 70):
  · Chip ĐANG BẬT mang sắc của trang (Lịch chàm, Đầu việc cam…) thay vì đồng
    chung — chữ `--sac` trên nền `--sac-nhat` đo thấp nhất 4,63, vẫn qua 4,5.
  · Chip TẮT viền `line-strong` (≥ 3:1, nguyên tắc 69) — viền `line` cũ 1,2:1
    khiến hàng lọc trông như dòng chữ, không như thứ bấm được.
  · `kieu` tô SỐ ĐẾM thành viên màu trạng thái: "Quá hạn 3" số đỏ, "Hôm nay 5"
    số vàng — cùng nghĩa với Chip (nguy / cảnh báo), không phải sắc loại.
*/
export function ChipLoc({
  href,
  bat,
  children,
  so,
  kieu,
}: {
  href: string;
  bat: boolean;
  children: ReactNode;
  /** Số đếm bên cạnh chữ. Không truyền thì không hiện gì. */
  so?: number;
  /** Số đếm này là tín hiệu trạng thái — chỉ tô khi số > 0. */
  kieu?: "nguy" | "canh-bao";
}) {
  const mauSo =
    kieu && so
      ? kieu === "nguy"
        ? "rounded-full bg-red-700 px-1.5 font-semibold text-white"
        : "rounded-full bg-amber-100 px-1.5 font-semibold text-amber-900"
      : "opacity-70";
  return (
    <Link
      href={href}
      aria-pressed={bat}
      className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs whitespace-nowrap transition ${
        bat
          ? "border-[var(--sac,var(--accent))] bg-[var(--sac-nhat,var(--accent-soft))] font-semibold text-[var(--sac,var(--fg))]"
          : "border-line-strong bg-bg-raised text-fg-muted hover:border-[var(--sac,var(--accent))] hover:text-fg"
      }`}
    >
      {children}
      {so !== undefined && <span className={`tabular-nums ${mauSo}`}>{so}</span>}
    </Link>
  );
}

/**
 * Vạch ngăn giữa hai nhóm chip lọc theo hai trục khác nhau.
 *
 * GIẤU DƯỚI 640px: ở đó chip tự xuống dòng, nên vạch rất dễ rơi xuống đầu một
 * hàng mới và thành một gạch đứng lạc lõng trước chip đầu tiên — đo 01/12 trên
 * màn 375px thì đúng hai vạch của trang Đầu việc đều rơi như vậy. Ranh giới
 * giữa hai nhóm ở đó đã do chính việc xuống dòng nói hộ.
 */
export function NganLoc() {
  return <span className="mx-1 hidden h-4 w-px bg-line-strong sm:inline-block" aria-hidden />;
}
