"use client";

import Link from "next/link";
import { useState, useTransition, type ReactNode } from "react";
import type { LoaiThongBao, ThongBao as Tin } from "@/lib/thongBao";
import { Chip } from "@/app/quan-ly/(he-thong)/_ui/Chip";
import { danhDauDaDocAction } from "./actions";

/**
 * Khung thông báo trên trang quản lý — những việc studio phải tự làm.
 *
 * Đặt ở CỘT TRÁI, ngay dưới cây lọc theo tháng (studio yêu cầu 07/09/2026): cả
 * hai đều là cách nhìn vào danh sách album, còn cột phải là chỗ TẠO album.
 *
 * KHÔNG tự ẩn khi không có việc (bẫy của nguyên tắc 27): trống thì nói rõ đã
 * kiểm và đang canh những gì. Cũng KHÔNG nhắc lại tin chỗ khác đã báo — Drive
 * đầy ở khung kho ảnh, lần sao lưu ở cạnh nút sao lưu.
 *
 * GIAO DIỆN LÀM LẠI 24/12/2026 (anh: "giao diện và màu sắc thông báo cần được
 * cải thiện"). Bản cũ mọi dòng cùng một màu đồng, chỉ khác nhau một chấm tròn —
 * hạn lấy hình hôm nay trông y hệt lời nhắc đặt gói. Nay theo nguyên tắc 70:
 *   - SẮC nói LOẠI (dải trái + biểu tượng): khách xanh dương, hạn lấy hình
 *     chàm, việc Media cam, thả tim hồng, gói ảnh tím, mất mã đỏ.
 *   - CHIP nói TRẠNG THÁI: "Hôm nay" / "Trễ 2 ngày" / "Khách chờ 33 ngày".
 *   - Thời điểm ("7 giờ trước") để biết việc nào cũ, việc nào mới.
 */

const SAC: Record<LoaiThongBao, string> = {
  han: "lich",
  sua: "viec",
  them: "album",
  xong: "khach",
  duyet: "khach",
  goi: "dich-vu",
  ma: "su-co",
};

/** Nét vẽ 24×24, cùng kiểu nét mảnh với chuông ở đầu khung. */
const HINH: Record<LoaiThongBao, ReactNode> = {
  han: (
    <>
      <rect x="3.5" y="5" width="17" height="15" rx="2" />
      <path d="M8 3v4M16 3v4M3.5 10h17M12 13.5v2.5l1.8 1.2" />
    </>
  ),
  sua: <path d="M4 20h4L19 9a2.8 2.8 0 0 0-4-4L4 16v4zM13.5 6.5l4 4" />,
  them: (
    <>
      <path d="M12 20s-7-4.3-7-9.6A4 4 0 0 1 12 8a4 4 0 0 1 7 2.4c0 .6-.1 1.1-.3 1.6" />
      <path d="M18 15v6M15 18h6" />
    </>
  ),
  xong: (
    <>
      <circle cx="12" cy="12" r="8.5" />
      <path d="m8.3 12.2 2.5 2.5 4.9-5.2" />
    </>
  ),
  duyet: (
    <>
      <path d="M3 12.5 7 16.5 15 8" />
      <path d="m11 15.5 1 1L21 8" />
    </>
  ),
  goi: (
    <>
      <path d="M12 3 4 7v10l8 4 8-4V7z" />
      <path d="M4 7l8 4 8-4M12 11v10" />
    </>
  ),
  ma: (
    <>
      <rect x="4.5" y="10.5" width="15" height="10" rx="2" />
      <path d="M8 10.5V7.5a4 4 0 0 1 7.7-1.5" />
    </>
  ),
};

function Hinh({ children, lop }: { children: ReactNode; lop: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      aria-hidden
      className={lop}
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {children}
    </svg>
  );
}

const DANG_CANH = [
  "khách báo chọn xong",
  "khách duyệt ảnh chỉnh",
  "khách nhờ chỉnh lại",
  "hạn lấy hình",
  "thả tim thêm sau khi báo xong",
  "chưa đặt gói ảnh",
  "album mất mã",
];

export function ThongBao({ tin }: { tin: Tin[] }) {
  /*
    Bỏ dòng NGAY khi bấm, không đợi máy chủ: cùng lắm ghi hụt một dấu tích và
    thông báo hiện lại ở lần tải sau — không đáng bắt studio nhìn vòng xoay.
  */
  const [conLai, setConLai] = useState(tin);
  const [, start] = useTransition();

  const daDoc = (id: string) => {
    setConLai((ds) => ds.filter((t) => t.id !== id));
    start(async () => {
      await danhDauDaDocAction(id).catch(() => ({}));
    });
  };

  const soGap = conLai.filter((t) => t.mucDo === "gap").length;

  return (
    <section className="card p-4 sm:p-5">
      <div className="flex items-center gap-2.5">
        <span
          className={`grid size-8 shrink-0 place-items-center rounded-full ${
            soGap > 0 ? "bg-accent-soft text-[var(--accent-chu)]" : "bg-bg-soft text-fg-faint"
          }`}
        >
          <Hinh lop="size-[17px]">
            <path d="M18 8a6 6 0 1 0-12 0c0 6-2 7-2 7h16s-2-1-2-7" />
            <path d="M10.5 20a1.8 1.8 0 0 0 3 0" />
          </Hinh>
        </span>
        <div className="min-w-0">
          <h2 className="font-display text-xl leading-tight font-semibold">Thông báo</h2>
          <p className="text-[11px] text-fg-faint">Việc của studio</p>
        </div>
        {conLai.length > 0 && (
          <span className="ml-auto">
            {soGap > 0 ? (
              <Chip kieu="nguy" tieuDe={`${soGap} việc gấp trên tổng ${conLai.length}`}>
                {soGap} gấp
              </Chip>
            ) : (
              <Chip>{conLai.length}</Chip>
            )}
          </span>
        )}
      </div>

      {conLai.length === 0 ? (
        <div className="mt-4 rounded-lg border border-dashed border-line-strong p-3.5">
          <p className="flex items-center gap-2 text-sm font-medium">
            <Hinh lop="size-4 shrink-0 text-emerald-800">
              <circle cx="12" cy="12" r="8.5" />
              <path d="m8.3 12.2 2.5 2.5 4.9-5.2" />
            </Hinh>
            {tin.length > 0 ? "Đã xem hết" : "Không có việc nào cần làm"}
          </p>
          <p className="mt-1 text-xs text-fg-muted">
            {tin.length > 0
              ? "Tải lại trang để xem việc mới."
              : "Có việc mới là hiện ở đây ngay khi tải trang."}
          </p>
          {/*
            Nói rõ khung này canh những gì — không có thì studio nhìn khung trống
            không biết nó đang canh gì để mà tin.
          */}
          <p className="mt-3 text-[11px] tracking-wide text-fg-faint uppercase">Đang canh</p>
          <ul className="mt-1.5 flex flex-wrap gap-1.5">
            {DANG_CANH.map((x) => (
              <li key={x}>
                <Chip>{x}</Chip>
              </li>
            ))}
          </ul>
        </div>
      ) : (
        <>
          <ul className="mt-4 space-y-2.5">
            {conLai.map((t) => {
              const gap = t.mucDo === "gap";
              return (
                <li key={t.id} data-sac={SAC[t.loai]} className="relative">
                  {/*
                    CẢ THẺ là nút "đã đọc" — việc studio làm nhiều nhất là đọc
                    rồi dẹp, không phải đi tìm một dấu ✕ bé tí.
                  */}
                  <button
                    type="button"
                    onClick={() => daDoc(t.id)}
                    title="Bấm để ẩn thông báo này"
                    className={`block w-full rounded-lg border border-l-[3px] border-l-[var(--sac)] p-3 text-left transition hover:border-[var(--sac)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--sac)] ${
                      gap ? "border-[var(--sac-vien)] bg-[var(--sac-nhat)]" : "border-line bg-bg-raised"
                    }`}
                  >
                    <div className="flex gap-2.5">
                      <span className="mt-0.5 grid size-7 shrink-0 place-items-center rounded-md bg-bg-raised text-[var(--sac)] shadow-[inset_0_0_0_1px_var(--sac-vien)]">
                        <Hinh lop="size-4">{HINH[t.loai]}</Hinh>
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="text-sm leading-snug font-semibold text-fg">{t.tieuDe}</p>
                        {t.tenAlbum && (
                          <p className="mt-0.5 line-clamp-2 text-xs font-medium text-[var(--sac)]">
                            {t.tenAlbum}
                          </p>
                        )}
                      </div>
                    </div>
                    <p className="mt-2 text-xs leading-relaxed text-fg-muted">{t.chiTiet}</p>
                    {/* Hàng cuối luôn có — chừa chỗ cho nút "Mở album" đặt đè ở góc phải. */}
                    <div className="mt-2 flex min-h-6 flex-wrap items-center gap-x-2 gap-y-1 pr-24">
                      {t.nhan && <Chip kieu={t.nhan.kieu}>{t.nhan.chu}</Chip>}
                      {t.khi && <span className="text-[11px] text-fg-faint">{t.khi}</span>}
                    </div>
                  </button>

                  {/*
                    Đường sang album ĐÈ LÊN thẻ, góc dưới phải. Hai thẻ anh em chứ
                    không lồng nhau: `a` trong `button` là HTML sai.
                  */}
                  {t.slug && (
                    <Link
                      href={`/admin/${t.slug}`}
                      className="absolute right-3 bottom-3 rounded-full border border-[var(--sac-vien)] bg-bg-raised px-2.5 py-0.5 text-[11px] font-medium text-[var(--sac)] transition hover:border-[var(--sac)] hover:bg-[var(--sac-nhat)]"
                    >
                      Mở album →
                    </Link>
                  )}
                </li>
              );
            })}
          </ul>

          <p className="mt-3 text-[11px] leading-relaxed text-fg-faint">
            Bấm vào thông báo để ẩn. Việc còn dở — như khách chờ chỉnh lại, hạn lấy
            hình — sẽ tự hiện lại khi tới mốc tiếp theo.
          </p>
        </>
      )}
    </section>
  );
}
