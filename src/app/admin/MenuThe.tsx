"use client";

import Link from "next/link";
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";

/**
 * Bảng "…" ở góc thẻ album — chỗ để mọi việc làm với album đó.
 *
 * Anh yêu cầu 21/09/2026: thẻ album trông như bên Gump — ảnh bìa to, dưới ảnh
 * chỉ còn tên và một hàng số liệu nhỏ. Hàng bốn nút cũ ăn mất 57px mỗi thẻ, mà
 * đúng 57px đó là phần ảnh bìa bị cắt cụt.
 *
 * Mở ra thì có một tấm trong suốt phủ kín màn hình phía sau: bấm đâu cũng đóng
 * được bảng. Cách này chắc hơn nghe `click` trên `document` — không phải gỡ
 * listener, không lo thứ tự sự kiện, và bấm ra ngoài KHÔNG đồng thời bấm trúng
 * thứ nằm dưới (tấm phủ nuốt cú bấm đó).
 *
 * `stopPropagation` ở thân bảng để bấm một mục không đóng ngay trước khi mục
 * đó kịp chạy; riêng các mục đi tới trang khác thì tự đóng khi trang đổi.
 */
/** Khoảng chừa với mép màn hình và với nút "…". */
const LE = 8;

type ViTri = { top: number; right: number; maxH?: number };

export function MenuThe({ ten, children }: { ten: string; children: ReactNode }) {
  const [mo, setMo] = useState(false);
  /*
    BẢNG VẼ RA NGOÀI THẺ (portal vào <body>) VÀ ĐO THẬT RỒI MỚI ĐẶT CHỖ.

    Bản cũ đặt bảng `absolute` ngay trong thẻ, đoán cao 340px để chọn mở
    xuống hay mở ngược lên. Anh báo 21/12/2026: thẻ ở hàng đầu lưới, bảng mở
    ngược lên bị cắt mất mục trên cùng ("Đã sửa xong · …"). Hai lý do cộng lại:
      1. Lưới album là ô cuộn riêng (`overflow-y-auto`, nguyên tắc 45) — mọi
         thứ `absolute` bên trong bị cắt theo khung ô đó, không thò ra được.
      2. Bảng có thêm mục "Đã sửa xong…" nên cao hơn con số 340 đoán sẵn.
    Giờ bảng là `fixed` gắn vào <body> nên không ô cuộn nào cắt được nó; đo
    chiều cao thật sau khi vẽ: đủ chỗ phía dưới thì mở xuống, không thì mở
    lên, cả hai phía đều thiếu thì lấy phía rộng hơn và cho bảng tự cuộn.
  */
  const [viTri, setViTri] = useState<ViTri | null>(null);
  const nut = useRef<HTMLButtonElement>(null);
  const bang = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    if (!mo || !nut.current || !bang.current) return;
    const r = nut.current.getBoundingClientRect();
    const cao = bang.current.scrollHeight;
    const right = Math.max(LE, window.innerWidth - r.right);
    const duoi = window.innerHeight - r.bottom - LE * 1.5;
    const tren = r.top - LE * 1.5;
    if (cao <= duoi) setViTri({ top: r.bottom + 4, right });
    else if (cao <= tren) setViTri({ top: r.top - 4 - cao, right });
    else {
      const maxH = catGiuaMuc(bang.current, Math.max(duoi, tren));
      if (duoi >= tren) setViTri({ top: r.bottom + 4, right, maxH });
      else setViTri({ top: r.top - 4 - maxH, right, maxH });
    }
  }, [mo]);

  /*
    z-[45]: trên tấm phủ (z-40) nhưng DƯỚI các hộp thoại (z-50, z-60). "Đổi
    ảnh bìa", "Xoá album" mở hộp thoại nằm ngoài bảng trong khi bảng vẫn mở —
    bảng mà cùng z-50 thì nó vẽ đè lên hộp thoại vì nằm sau trong <body>.
  */
  /* Bảng `fixed` không chạy theo khi trang cuộn hay đổi cỡ — đóng luôn cho gọn. */
  useEffect(() => {
    if (!mo) return;
    const dong = (e: Event) => {
      if (e.type === "scroll" && bang.current?.contains(e.target as Node)) return;
      setMo(false);
    };
    window.addEventListener("resize", dong);
    window.addEventListener("scroll", dong, true);
    return () => {
      window.removeEventListener("resize", dong);
      window.removeEventListener("scroll", dong, true);
    };
  }, [mo]);

  return (
    <div className="relative shrink-0">
      <button
        ref={nut}
        type="button"
        onClick={() => {
          setViTri(null);
          setMo((m) => !m);
        }}
        aria-expanded={mo}
        aria-haspopup="menu"
        title={`Việc cần làm với album "${ten}"`}
        /* 44px trên điện thoại, 32px từ 640px trở lên — cùng luật với `.btn-gon`. */
        className="grid size-11 place-items-center rounded-full text-fg-faint transition hover:bg-bg-soft hover:text-fg sm:size-8"
      >
        <svg viewBox="0 0 24 24" className="size-5" fill="currentColor" aria-hidden>
          <circle cx="5" cy="12" r="1.6" />
          <circle cx="12" cy="12" r="1.6" />
          <circle cx="19" cy="12" r="1.6" />
        </svg>
        <span className="sr-only">Mở bảng việc cần làm</span>
      </button>

      {mo &&
        createPortal(
          <>
            <button
              type="button"
              aria-label="Đóng bảng"
              onClick={() => setMo(false)}
              className="fixed inset-0 z-40 cursor-default"
            />
            <div
              ref={bang}
              role="menu"
              onClick={(e) => e.stopPropagation()}
              style={{
                top: viTri?.top ?? 0,
                right: viTri?.right ?? 0,
                maxHeight: viTri?.maxH,
                /* Lượt vẽ đầu chỉ để đo — giấu đi cho khỏi nháy ở góc màn. */
                visibility: viTri ? "visible" : "hidden",
              }}
              className="fixed z-[45] grid w-60 gap-0.5 overflow-y-auto overscroll-contain rounded-md border border-line bg-bg-raised p-1.5 shadow-[var(--shadow-lift)]"
            >
              {children}
            </div>
          </>,
          document.body,
        )}
    </div>
  );
}

/**
 * Bảng phải tự cuộn (điện thoại màn thấp, ví dụ iPhone SE / 8) thì cho mép
 * cắt rơi vào GIỮA một mục, đừng rơi đúng khe giữa hai mục.
 *
 * Đo 21/12/2026 ở 320×568: mép cắt rơi gọn sau "Đã gửi ảnh cho khách", trông
 * y như bảng hết ở đó — "Chép link", "Đổi ảnh bìa", "Xoá album" như bị mất.
 * Thấy nửa dòng chữ lấp ló thì ai cũng biết còn nữa, vuốt lên là ra.
 */
function catGiuaMuc(bang: HTMLElement, choCo: number): number {
  /* Chỉ tính các mục thật; vạch ngăn cao 1px thì bỏ qua. */
  const muc = (Array.from(bang.children) as HTMLElement[]).filter((m) => m.offsetHeight >= 20);
  /* Chữ nằm giữa mục cao 44px, nên hở 13px vẫn chỉ thấy khoảng trống — phải
     cắt ngang chính dòng chữ (khoảng 45–75% chiều cao mục) mới nhìn ra.
     `maxHeight` tính cả 2px viền, `offsetTop` thì không — bù 2px hai chiều. */
  const VIEN = 2;
  const giua = (m: HTMLElement) => m.offsetTop + m.offsetHeight * 0.6 + VIEN;
  let truoc: HTMLElement | null = null;
  for (const m of muc) {
    const dau = m.offsetTop;
    const cao = m.offsetHeight;
    if (dau + cao <= choCo - VIEN) {
      truoc = m;
      continue;
    }
    const ho = choCo - VIEN - dau;
    if (ho >= cao * 0.45 && ho <= cao * 0.75) return choCo;
    if (ho > cao * 0.75) return giua(m);
    return Math.max(giua(truoc ?? m), 120);
  }
  return choCo;
}

/** Một dòng trong bảng, dạng liên kết sang trang khác. */
export function MucMenuLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <Link href={href} className="muc-menu" role="menuitem">
      {children}
    </Link>
  );
}
