"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { setAnhTangAction } from "./actions";

/**
 * Ảnh studio TẶNG THÊM cho cả album — anh chốt 25/12/2026 ("trong gói đã cố
 * định nhưng sau gặp sự cố hoặc lí do khác thì sẽ tặng thêm ảnh").
 *
 * Ghi riêng, không sửa thẳng số gói: gói gốc còn nguyên để tra lại, và lý do
 * bắt buộc để sau này biết vì sao tặng. Trừ vào số tấm vượt gói tính tiền
 * khách; khách thấy "Hamita tặng thêm N tấm" ở trang chọn ảnh.
 */
export function TangThem({
  galleryId,
  anhTang,
  lyDoTang,
}: {
  galleryId: string;
  anhTang: number;
  lyDoTang: string | null;
}) {
  const router = useRouter();
  const [mo, setMo] = useState(false);
  const [so, setSo] = useState(anhTang ? String(anhTang) : "");
  const [lyDo, setLyDo] = useState(lyDoTang ?? "");
  const [loi, setLoi] = useState<string | null>(null);
  const [dangLuu, start] = useTransition();

  const luu = () =>
    start(async () => {
      setLoi(null);
      const kq = await setAnhTangAction(galleryId, so, lyDo);
      if (kq?.error) {
        setLoi(kq.error);
        return;
      }
      setMo(false);
      router.refresh();
    });

  if (!mo) {
    return (
      <div className="flex items-baseline gap-2 py-2 text-xs">
        <span className="w-24 shrink-0 text-fg-muted">Tặng thêm</span>
        <span
          title={lyDoTang ?? undefined}
          className={`min-w-0 flex-1 truncate ${anhTang ? "" : "text-fg-faint"}`}
        >
          {anhTang ? (
            <>
              <b>{anhTang} ảnh</b> · {lyDoTang}
            </>
          ) : (
            "không tặng"
          )}
        </span>
        <button
          type="button"
          onClick={() => setMo(true)}
          className="shrink-0 text-fg-faint underline underline-offset-2 hover:text-accent"
        >
          sửa
        </button>
      </div>
    );
  }

  return (
    <div className="my-2 border border-line-strong bg-bg-soft p-3">
      <label className="eyebrow block">Studio tặng thêm cho cả album</label>
      <div className="mt-1.5 flex items-center gap-2 text-sm">
        <input
          type="number"
          inputMode="numeric"
          min={0}
          max={1000}
          value={so}
          autoFocus
          onChange={(e) => setSo(e.target.value)}
          placeholder="0"
          className="input w-24 tabular-nums"
        />
        <span>ảnh</span>
      </div>
      <input
        value={lyDo}
        onChange={(e) => setLyDo(e.target.value)}
        maxLength={200}
        placeholder="Lý do — ví dụ: bù sự cố mất ảnh buổi lễ"
        className="input mt-2"
      />
      <p className="mt-1.5 text-[11px] leading-relaxed text-fg-faint">
        Trừ vào số ảnh vượt gói tính tiền khách. Khách thấy “Hamita tặng thêm” ở trang chọn ảnh. Để trống hoặc 0 là
        thôi tặng.
      </p>

      {loi && <p className="mt-2 text-xs text-red-700">{loi}</p>}

      <div className="mt-2 flex gap-2">
        <button type="button" onClick={luu} disabled={dangLuu} className="btn">
          {dangLuu ? "Đang lưu…" : "Lưu"}
        </button>
        <button
          type="button"
          onClick={() => {
            setMo(false);
            setLoi(null);
            setSo(anhTang ? String(anhTang) : "");
            setLyDo(lyDoTang ?? "");
          }}
          className="btn"
        >
          Huỷ
        </button>
      </div>
    </div>
  );
}
