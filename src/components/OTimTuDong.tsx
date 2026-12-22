"use client";

import { useEffect, useRef, useTransition } from "react";
import { useRouter } from "next/navigation";

/**
 * Ô tìm của các trang danh sách lọc bằng ĐƯỜNG LINK (`?q=…` — Hợp đồng, Khách
 * hàng, Đầu việc, Hậu kỳ, Dịch vụ, Nhân viên). Anh yêu cầu 22/12/2026: tìm
 * ngay khi gõ, không phải bấm nút "Tìm".
 *
 * Vẫn là một ô trong `<form>` như cũ, chỉ thêm việc tự gửi:
 * - Ngừng gõ `cho` mili-giây thì đọc CẢ FORM (các ô ẩn giữ bộ lọc đang bật,
 *   ô chọn trạng thái…) thành địa chỉ mới — đúng thứ trình duyệt gửi khi bấm
 *   nút cũ, nên gõ tên không âm thầm tắt bộ lọc nào.
 * - `router.replace`, không `push`: gõ "Ngọc Hân" không được để lại tám bước
 *   trong nút Back.
 * - Đang gõ dấu bằng bộ gõ (lúc ghép chữ) thì chưa gửi.
 * - Enter vẫn gửi form như xưa, và địa chỉ trang vẫn gửi cho nhau được.
 *
 * Ô nằm trong component máy khách nên khi trang dựng lại với kết quả mới, ô
 * KHÔNG bị dựng lại: con trỏ và chữ đang gõ giữ nguyên.
 */
export function OTimTuDong({
  cho = 350,
  defaultValue,
  className = "",
  ...props
}: Omit<React.InputHTMLAttributes<HTMLInputElement>, "defaultValue" | "onChange" | "type"> & {
  defaultValue: string;
  cho?: number;
}) {
  const router = useRouter();
  const [dangTai, batDau] = useTransition();
  const o = useRef<HTMLInputElement>(null);
  const hen = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const dangGhepChu = useRef(false);

  useEffect(() => () => clearTimeout(hen.current), []);

  /*
    Bấm Back/Forward hay bấm "Bỏ tìm" thì địa chỉ đổi mà ô vẫn giữ chữ cũ (ô
    không điều khiển). Đồng bộ lại — trừ khi người ta đang gõ trong ô.
  */
  useEffect(() => {
    const el = o.current;
    if (el && document.activeElement !== el && el.value !== defaultValue) el.value = defaultValue;
  }, [defaultValue]);

  const gui = () => {
    const el = o.current;
    const form = el?.form;
    if (!el || !form) return;
    const ts = new URLSearchParams();
    for (const [k, v] of new FormData(form)) {
      if (typeof v !== "string") continue;
      ts.append(k, k === el.name ? v.trim() : v);
    }
    const dich = new URL(form.getAttribute("action") || location.pathname, location.href);
    const moi = `${dich.pathname}?${ts}`;
    if (moi === `${location.pathname}${location.search}`) return;
    batDau(() => router.replace(moi, { scroll: false }));
  };

  return (
    <span className={`relative inline-flex ${className}`}>
      <input
        ref={o}
        type="search"
        autoComplete="off"
        defaultValue={defaultValue}
        onChange={() => {
          clearTimeout(hen.current);
          if (!dangGhepChu.current) hen.current = setTimeout(gui, cho);
        }}
        onCompositionStart={() => {
          dangGhepChu.current = true;
        }}
        onCompositionEnd={() => {
          dangGhepChu.current = false;
          clearTimeout(hen.current);
          hen.current = setTimeout(gui, cho);
        }}
        onKeyDown={(e) => {
          // Enter: form tự gửi theo kiểu cũ — huỷ lượt hẹn để khỏi gửi hai lần.
          if (e.key === "Enter") clearTimeout(hen.current);
        }}
        aria-busy={dangTai}
        /*
          Chừa chỗ cho vòng xoay CHỈ lúc đang tìm. Chừa sẵn thường trực thì đo
          ở 375px: chữ gợi ý "Tìm tên khách, số điện thoại, mã HĐ…" bị cắt
          còn "…mã H" — mất 32px cho một thứ chỉ hiện nửa giây.
        */
        className={`input w-full ${dangTai ? "pr-9" : ""}`}
        {...props}
      />
      {dangTai && (
        <span
          aria-hidden
          className="pointer-events-none absolute top-1/2 right-3 size-3.5 -translate-y-1/2 animate-spin rounded-full border-2 border-line-strong border-t-fg-muted"
        />
      )}
    </span>
  );
}
