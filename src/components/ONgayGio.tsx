"use client";

import { useEffect, useLayoutEffect, useRef, useState, type RefObject } from "react";
import { createPortal } from "react-dom";
import { homNayStudio } from "@/lib/constants";

/*
  Ô NGÀY và Ô GIỜ của cả web — thay `<input type="date">` / `type="time"`
  ngày 21/12/2026, anh yêu cầu: "bộ chọn ngày đổi sang tiếng Việt, ngày trước
  tháng" và "bộ chọn giờ theo 24h (3h chiều là 15h)".

  VÌ SAO PHẢI TỰ LÀM: ô ngày/giờ có sẵn hiện theo NGÔN NGỮ CỦA TRÌNH DUYỆT, không
  theo trang. Máy để tiếng Anh (Mỹ) là ra "12/14/2026" (tháng trước) và giờ
  AM/PM, đặt `lang="vi"` cho trang cũng không đổi được — trình duyệt không cho
  trang web chỉnh định dạng ô này. Mỗi nhân viên một máy một kiểu, nên cách
  duy nhất để AI CŨNG thấy giống nhau là tự vẽ.

  GIÁ TRỊ VẪN Y NHƯ CŨ: ngày "yyyy-mm-dd", giờ "HH:mm" — máy chủ và mọi hàm
  kiểm tra không phải đổi gì. Chỉ phần HIỆN và phần GÕ là kiểu Việt Nam.

  Hai cách nhập, cách nào cũng được:
  - GÕ SỐ: "14122026" tự thành 14/12/2026, "1530" thành 15:30. Gõ "5/3/2026"
    cũng hiểu. Gõ thiếu rồi rời ô thì ô trả lại giá trị cũ — không lưu nửa vời.
  - BẤM: nút lịch / đồng hồ ở mép phải mở bảng chọn. Trên máy tính bấm vào ô
    cũng mở; trên điện thoại bấm vào ô thì hiện bàn phím số (gõ nhanh hơn),
    muốn bảng thì bấm biểu tượng.

  Bảng mở bằng portal ra ngoài khung cuộn (như `MenuThe`) — nằm trong popup
  lập hợp đồng mà để trong khung thì bị cắt. Portal vào chỗ có
  `data-admin-theme` để nền tối vẫn ăn.
*/

const THU = ["T2", "T3", "T4", "T5", "T6", "T7", "CN"];
const TEN_THU = ["Thứ hai", "Thứ ba", "Thứ tư", "Thứ năm", "Thứ sáu", "Thứ bảy", "Chủ nhật"];

const hai = (n: number) => String(n).padStart(2, "0");

function ngayThat(y: number, m: number, d: number): boolean {
  if (y < 1900 || y > 2200 || m < 1 || m > 12 || d < 1) return false;
  const t = new Date(Date.UTC(y, m - 1, d));
  return t.getUTCMonth() === m - 1 && t.getUTCDate() === d;
}

/** "2026-12-14" → "14/12/2026". */
export function hienNgay(iso: string): string {
  const k = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  return k ? `${k[3]}/${k[2]}/${k[1]}` : "";
}

/** Giữ số, tự chèn "/" và tự thêm số 0 đầu ("5" → "05" vì không có ngày 50). */
function nanNgay(tho: string): string {
  let so: string;
  if (tho.includes("/")) {
    const p = tho.split("/").map((x) => x.replace(/\D/g, ""));
    so = p.map((x, i) => (i < 2 && i < p.length - 1 && x ? x.slice(0, 2).padStart(2, "0") : x)).join("");
  } else so = tho.replace(/\D/g, "");
  if (so[0] > "3") so = "0" + so;
  if (so.length >= 3 && so[2] > "1") so = so.slice(0, 2) + "0" + so.slice(2);
  so = so.slice(0, 8);
  return so.slice(0, 2) + (so.length > 2 ? "/" + so.slice(2, 4) : "") + (so.length > 4 ? "/" + so.slice(4) : "");
}

/** "14/12/2026" → "2026-12-14"; chưa đủ / sai → null. `het`: đã rời ô, nhận cả năm 2 số. */
function docNgay(chu: string, het = false): string | null {
  const so = chu.replace(/\D/g, "");
  let y: number;
  if (so.length === 8) y = +so.slice(4);
  else if (het && so.length === 6) y = 2000 + +so.slice(4);
  else return null;
  const d = +so.slice(0, 2);
  const m = +so.slice(2, 4);
  return ngayThat(y, m, d) ? `${y}-${hai(m)}-${hai(d)}` : null;
}

function nanGio(tho: string): string {
  let so: string;
  if (tho.includes(":")) {
    const p = tho.split(":").map((x) => x.replace(/\D/g, ""));
    so = p.map((x, i) => (i === 0 && p.length > 1 && x ? x.slice(0, 2).padStart(2, "0") : x)).join("");
  } else so = tho.replace(/\D/g, "");
  if (so[0] > "2") so = "0" + so;
  if (so.length >= 3 && so[2] > "5") so = so.slice(0, 2) + "0" + so.slice(2);
  so = so.slice(0, 4);
  return so.length > 2 ? so.slice(0, 2) + ":" + so.slice(2) : so;
}

/** "1530" → "15:30". `het`: đã rời ô — "15" hiểu là 15:00, "153" là 15:30. */
function docGio(chu: string, het = false): string | null {
  let so = chu.replace(/\D/g, "");
  if (het && so.length > 0 && so.length <= 2) so = so.padStart(2, "0") + "00";
  if (het && so.length === 3) so = so + "0";
  if (so.length !== 4) return null;
  const h = +so.slice(0, 2);
  const p = +so.slice(2);
  return h <= 23 && p <= 59 ? `${hai(h)}:${hai(p)}` : null;
}

/*
  Lớp lề (mt-1.5…) của người gọi phải chuyển ra VỎ: biểu tượng đặt tuyệt đối
  theo vỏ, để lề ở ô thì biểu tượng lệch xuống so với ô.
*/
function tachLe(lop = ""): [string, string] {
  const ds = lop.split(/\s+/).filter(Boolean);
  const laLe = (t: string) => /^(?:[a-z0-9]+:)*-?m[trblxy]?-/.test(t);
  return [ds.filter(laLe).join(" "), ds.filter((t) => !laLe(t)).join(" ")];
}

const laChuotThat = () => typeof window !== "undefined" && window.matchMedia("(pointer: fine)").matches;

/* ------------------------------------------------------------------ */

function BangNoi({
  neo,
  khung,
  nhan,
  onDong,
  children,
}: {
  neo: RefObject<HTMLDivElement | null>;
  khung: HTMLElement;
  nhan: string;
  onDong: (traLaiO: boolean) => void;
  children: React.ReactNode;
}) {
  const bang = useRef<HTMLDivElement>(null);

  // Đặt vị trí bằng tay trên DOM trước khi vẽ — dưới ô, hết chỗ thì lật lên trên.
  useLayoutEffect(() => {
    const dat = () => {
      const a = neo.current;
      const b = bang.current;
      if (!a || !b) return;
      const r = a.getBoundingClientRect();
      const h = b.offsetHeight;
      const w = b.offsetWidth;
      let top = r.bottom + 4;
      if (top + h > innerHeight - 8 && r.top - h - 4 >= 8) top = r.top - h - 4;
      top = Math.max(8, Math.min(top, innerHeight - h - 8));
      b.style.top = `${top}px`;
      b.style.left = `${Math.max(8, Math.min(r.left, innerWidth - w - 8))}px`;
    };
    dat();
    addEventListener("scroll", dat, true);
    addEventListener("resize", dat);
    return () => {
      removeEventListener("scroll", dat, true);
      removeEventListener("resize", dat);
    };
  }, [neo]);

  useEffect(() => {
    const ngoai = (e: PointerEvent) => {
      const t = e.target as Node;
      if (!bang.current?.contains(t) && !neo.current?.contains(t)) onDong(false);
    };
    /*
      Esc chỉ đóng BẢNG, không đóng luôn popup chứa nó: các popup nghe Esc ở
      `window` pha nổi bọt, nên chặn ở pha bắt (chạy trước) là đủ.
    */
    const phim = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      e.stopPropagation();
      onDong(true);
    };
    document.addEventListener("pointerdown", ngoai);
    window.addEventListener("keydown", phim, true);
    return () => {
      document.removeEventListener("pointerdown", ngoai);
      window.removeEventListener("keydown", phim, true);
    };
  }, [neo, onDong]);

  return createPortal(
    <div
      ref={bang}
      role="dialog"
      aria-label={nhan}
      // Bấm trong bảng không được lọt lên lớp nền của popup (lớp nền bấm là đóng).
      onClick={(e) => e.stopPropagation()}
      className="fixed top-0 left-0 z-[90] w-[18rem] rounded-lg border border-line bg-bg-raised p-3 text-fg shadow-[var(--shadow-lift)]"
    >
      {children}
    </div>,
    khung,
  );
}

const LOP_BIEU_TUONG =
  "absolute inset-y-0 right-0 grid w-9 place-items-center rounded-r-lg text-fg-faint transition hover:text-fg disabled:opacity-40";

type Chung = {
  id?: string;
  name?: string;
  required?: boolean;
  disabled?: boolean;
  className?: string;
  "aria-label"?: string;
  onChange?: (giaTri: string) => void;
  value?: string;
  defaultValue?: string;
};

/** Giá trị có điều khiển hoặc tự giữ (form gửi thẳng bằng `name`). */
function useGiaTri(value: string | undefined, defaultValue: string | undefined, onChange?: (v: string) => void) {
  const [noiBo, setNoiBo] = useState(defaultValue ?? "");
  const giaTri = value ?? noiBo;
  const doi = (v: string) => {
    if (value === undefined) setNoiBo(v);
    onChange?.(v);
  };
  return [giaTri, doi, setNoiBo] as const;
}

/* ------------------------------------------------------------------ */

export function ONgay({
  value,
  defaultValue,
  onChange,
  min,
  max,
  className,
  name,
  required,
  disabled,
  id,
  "aria-label": nhan,
}: Chung & { min?: string; max?: string }) {
  const [iso, doi, setNoiBo] = useGiaTri(value, defaultValue, onChange);
  const [chu, setChu] = useState(() => hienNgay(iso));
  const [daThay, setDaThay] = useState(iso);
  // Cha đổi giá trị (chọn gói tự điền ngày, form reset…) thì chữ đổi theo.
  if (iso !== daThay) {
    setDaThay(iso);
    if (docNgay(chu) !== iso) setChu(hienNgay(iso));
  }
  const [khung, setKhung] = useState<HTMLElement | null>(null);
  const [xem, setXem] = useState({ y: 2026, m: 1 });
  const vo = useRef<HTMLDivElement>(null);
  const o = useRef<HTMLInputElement>(null);
  const [lopVo, lopO] = tachLe(className);

  const hopLe = (v: string) => (!min || v >= min) && (!max || v <= max);

  // form.reset() (các form gửi bằng `name`) không chạm được state — tự nghe.
  useEffect(() => {
    const f = o.current?.form;
    if (!f || value !== undefined) return;
    const datLai = () => {
      setNoiBo(defaultValue ?? "");
      setChu(hienNgay(defaultValue ?? ""));
    };
    f.addEventListener("reset", datLai);
    return () => f.removeEventListener("reset", datLai);
  }, [value, defaultValue, setNoiBo]);

  const mo = () => {
    if (disabled || khung) return;
    const goc = iso || homNayStudio();
    setXem({ y: +goc.slice(0, 4), m: +goc.slice(5, 7) });
    setKhung((vo.current?.closest("[data-admin-theme]") as HTMLElement | null) ?? document.body);
  };
  const dong = (traLaiO: boolean) => {
    setKhung(null);
    if (traLaiO) o.current?.focus();
  };
  const chon = (v: string) => {
    setChu(hienNgay(v));
    o.current?.setCustomValidity("");
    if (v !== iso) doi(v);
    dong(true);
  };

  return (
    <div ref={vo} className={`relative ${lopVo}`}>
      <input
        ref={o}
        id={id}
        type="text"
        inputMode="numeric"
        autoComplete="off"
        placeholder="dd/mm/yyyy"
        aria-label={nhan}
        required={required}
        disabled={disabled}
        value={chu}
        maxLength={10}
        onClick={() => laChuotThat() && mo()}
        onKeyDown={(e) => {
          if (e.key === "ArrowDown" && e.altKey) mo();
        }}
        onChange={(e) => {
          const moi = nanNgay(e.target.value);
          setChu(moi);
          const v = docNgay(moi);
          e.target.setCustomValidity(moi && !(v && hopLe(v)) ? "Ngày chưa đúng — gõ ngày/tháng/năm, ví dụ 14/12/2026." : "");
          if (moi === "") {
            if (iso) doi("");
          } else if (v && hopLe(v)) {
            if (v !== iso) doi(v);
            setXem({ y: +v.slice(0, 4), m: +v.slice(5, 7) });
          }
        }}
        onBlur={(e) => {
          if (!chu) return;
          const v = docNgay(chu, true);
          if (v && hopLe(v)) {
            setChu(hienNgay(v));
            if (v !== iso) doi(v);
          } else setChu(hienNgay(iso));
          e.target.setCustomValidity("");
        }}
        className={`${lopO} tabular-nums`}
        style={{ paddingRight: "2.25rem" }}
      />
      {name && <input type="hidden" name={name} value={iso} />}
      <button
        type="button"
        tabIndex={-1}
        disabled={disabled}
        aria-label="Mở lịch chọn ngày"
        aria-expanded={!!khung}
        onClick={() => (khung ? dong(true) : mo())}
        className={LOP_BIEU_TUONG}
      >
        <svg viewBox="0 0 24 24" className="size-4" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden>
          <rect x="3.5" y="5" width="17" height="15.5" rx="2" />
          <path d="M3.5 9.5h17M8 3v4M16 3v4" strokeLinecap="round" />
        </svg>
      </button>
      {khung && (
        <BangNoi neo={vo} khung={khung} nhan="Chọn ngày" onDong={dong}>
          <Lich iso={iso} xem={xem} setXem={setXem} hopLe={hopLe} chon={chon} min={min} max={max} />
        </BangNoi>
      )}
    </div>
  );
}

function Lich({
  iso,
  xem,
  setXem,
  hopLe,
  chon,
  min,
  max,
}: {
  iso: string;
  xem: { y: number; m: number };
  setXem: (x: { y: number; m: number }) => void;
  hopLe: (v: string) => boolean;
  chon: (v: string) => void;
  min?: string;
  max?: string;
}) {
  const nay = homNayStudio();
  const namNay = +nay.slice(0, 4);
  const tuNam = Math.min(min ? +min.slice(0, 4) : namNay - 10, xem.y);
  const denNam = Math.max(max ? +max.slice(0, 4) : namNay + 5, xem.y);
  const lui = (n: number) => {
    const t = xem.y * 12 + (xem.m - 1) + n;
    setXem({ y: Math.floor(t / 12), m: (t % 12) + 1 });
  };
  // Luôn 6 hàng — bảng không đổi chiều cao khi lật tháng, khỏi nhảy vị trí.
  const dau = new Date(Date.UTC(xem.y, xem.m - 1, 1));
  const lech = (dau.getUTCDay() + 6) % 7;
  const o = Array.from({ length: 42 }, (_, i) => {
    const t = new Date(Date.UTC(xem.y, xem.m - 1, 1 + i - lech));
    const v = `${t.getUTCFullYear()}-${hai(t.getUTCMonth() + 1)}-${hai(t.getUTCDate())}`;
    return { v, d: t.getUTCDate(), trong: t.getUTCMonth() === xem.m - 1, thu: i % 7 };
  });
  const lopChon = "min-h-8 rounded-md border border-line-strong bg-bg-raised px-1.5 text-sm text-fg";
  const lopMui = "grid size-8 place-items-center rounded-md text-fg-muted transition hover:bg-bg-soft hover:text-fg";

  return (
    <>
      <div className="flex items-center gap-1.5">
        <button type="button" onClick={() => lui(-1)} aria-label="Tháng trước" className={lopMui}>
          ‹
        </button>
        <select
          aria-label="Tháng"
          value={xem.m}
          onChange={(e) => setXem({ y: xem.y, m: +e.target.value })}
          className={`${lopChon} flex-1`}
        >
          {Array.from({ length: 12 }, (_, i) => (
            <option key={i} value={i + 1}>
              Tháng {i + 1}
            </option>
          ))}
        </select>
        <select
          aria-label="Năm"
          value={xem.y}
          onChange={(e) => setXem({ y: +e.target.value, m: xem.m })}
          className={lopChon}
        >
          {Array.from({ length: denNam - tuNam + 1 }, (_, i) => (
            <option key={i} value={tuNam + i}>
              {tuNam + i}
            </option>
          ))}
        </select>
        <button type="button" onClick={() => lui(1)} aria-label="Tháng sau" className={lopMui}>
          ›
        </button>
      </div>
      <div className="mt-2 grid grid-cols-7 gap-0.5 text-center">
        {THU.map((t, i) => (
          <span key={t} className={`py-1 text-[11px] font-semibold ${i === 6 ? "text-red-700" : "text-fg-faint"}`}>
            {t}
          </span>
        ))}
        {o.map((x) => {
          const dang = x.v === iso;
          const homNay = x.v === nay;
          const duoc = hopLe(x.v);
          return (
            <button
              key={x.v}
              type="button"
              disabled={!duoc}
              onClick={() => chon(x.v)}
              aria-pressed={dang}
              aria-label={`${TEN_THU[x.thu]}, ${hienNgay(x.v)}${homNay ? " (hôm nay)" : ""}`}
              className={`h-9 rounded-md text-sm tabular-nums transition disabled:cursor-not-allowed disabled:opacity-30 ${
                dang
                  ? "bg-fg font-semibold text-bg-raised"
                  : homNay
                    ? "font-semibold text-accent ring-1 ring-accent ring-inset hover:bg-bg-soft"
                    : x.trong
                      ? "text-fg hover:bg-bg-soft"
                      : "text-fg-faint hover:bg-bg-soft"
              }`}
            >
              {x.d}
            </button>
          );
        })}
      </div>
      <div className="mt-2 flex items-center justify-between border-t border-line pt-2 text-sm">
        <button
          type="button"
          disabled={!hopLe(nay)}
          onClick={() => chon(nay)}
          className="rounded-md px-2 py-1 font-medium text-accent hover:bg-bg-soft disabled:opacity-40"
        >
          Hôm nay
        </button>
        {iso && (
          <button type="button" onClick={() => chon("")} className="rounded-md px-2 py-1 text-fg-muted hover:bg-bg-soft">
            Xoá ngày
          </button>
        )}
      </div>
    </>
  );
}

/* ------------------------------------------------------------------ */

const PHUT = Array.from({ length: 12 }, (_, i) => hai(i * 5));

export function OGio({ value, defaultValue, onChange, className, name, required, disabled, id, "aria-label": nhan }: Chung) {
  const [gio, doi, setNoiBo] = useGiaTri(value, defaultValue, onChange);
  const [chu, setChu] = useState(gio);
  const [daThay, setDaThay] = useState(gio);
  if (gio !== daThay) {
    setDaThay(gio);
    if (docGio(chu) !== gio) setChu(gio);
  }
  const [khung, setKhung] = useState<HTMLElement | null>(null);
  const vo = useRef<HTMLDivElement>(null);
  const o = useRef<HTMLInputElement>(null);
  const [lopVo, lopO] = tachLe(className);

  useEffect(() => {
    const f = o.current?.form;
    if (!f || value !== undefined) return;
    const datLai = () => {
      setNoiBo(defaultValue ?? "");
      setChu(defaultValue ?? "");
    };
    f.addEventListener("reset", datLai);
    return () => f.removeEventListener("reset", datLai);
  }, [value, defaultValue, setNoiBo]);

  const mo = () => {
    if (disabled || khung) return;
    setKhung((vo.current?.closest("[data-admin-theme]") as HTMLElement | null) ?? document.body);
  };
  const dong = (traLaiO: boolean) => {
    setKhung(null);
    if (traLaiO) o.current?.focus();
  };
  const dat = (v: string) => {
    setChu(v);
    o.current?.setCustomValidity("");
    if (v !== gio) doi(v);
  };
  const [hh, pp] = gio ? gio.split(":") : ["", ""];

  return (
    <div ref={vo} className={`relative ${lopVo}`}>
      <input
        ref={o}
        id={id}
        type="text"
        inputMode="numeric"
        autoComplete="off"
        placeholder="--:--"
        aria-label={nhan}
        required={required}
        disabled={disabled}
        value={chu}
        maxLength={5}
        onClick={() => laChuotThat() && mo()}
        onKeyDown={(e) => {
          if (e.key === "ArrowDown" && e.altKey) mo();
        }}
        onChange={(e) => {
          const moi = nanGio(e.target.value);
          setChu(moi);
          const v = docGio(moi);
          e.target.setCustomValidity(moi && !v ? "Giờ chưa đúng — gõ theo 24 giờ, ví dụ 15:30." : "");
          if (moi === "") {
            if (gio) doi("");
          } else if (v && v !== gio) doi(v);
        }}
        onBlur={(e) => {
          if (!chu) return;
          const v = docGio(chu, true);
          if (v) dat(v);
          else setChu(gio);
          e.target.setCustomValidity("");
        }}
        className={`${lopO} tabular-nums`}
        style={{ paddingRight: "2.25rem" }}
      />
      {name && <input type="hidden" name={name} value={gio} />}
      <button
        type="button"
        tabIndex={-1}
        disabled={disabled}
        aria-label="Mở bảng chọn giờ"
        aria-expanded={!!khung}
        onClick={() => (khung ? dong(true) : mo())}
        className={LOP_BIEU_TUONG}
      >
        <svg viewBox="0 0 24 24" className="size-4" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden>
          <circle cx="12" cy="12" r="8.5" />
          <path d="M12 7.5V12l3 2" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </button>
      {khung && (
        <BangNoi neo={vo} khung={khung} nhan="Chọn giờ" onDong={dong}>
          {/*
            24 GIỜ, không sáng/chiều — anh dặn "3h chiều thì là 15h". Bấm giờ
            trước (giữ phút đang có, chưa có thì :00), rồi bấm phút là xong.
          */}
          <p className="eyebrow">Giờ</p>
          <div className="mt-1.5 grid grid-cols-6 gap-1">
            {Array.from({ length: 24 }, (_, i) => hai(i)).map((h) => (
              <button
                key={h}
                type="button"
                aria-pressed={h === hh}
                onClick={() => dat(`${h}:${pp || "00"}`)}
                className={`h-8 rounded-md text-sm tabular-nums transition ${
                  h === hh ? "bg-fg font-semibold text-bg-raised" : "text-fg hover:bg-bg-soft"
                }`}
              >
                {h}
              </button>
            ))}
          </div>
          <p className="eyebrow mt-3">Phút</p>
          <div className="mt-1.5 grid grid-cols-6 gap-1">
            {PHUT.map((p) => (
              <button
                key={p}
                type="button"
                disabled={!hh}
                aria-pressed={p === pp}
                onClick={() => {
                  dat(`${hh}:${p}`);
                  dong(true);
                }}
                className={`h-8 rounded-md text-sm tabular-nums transition disabled:cursor-not-allowed disabled:opacity-30 ${
                  p === pp ? "bg-fg font-semibold text-bg-raised" : "text-fg hover:bg-bg-soft"
                }`}
              >
                :{p}
              </button>
            ))}
          </div>
          <div className="mt-2 flex items-center justify-between border-t border-line pt-2 text-sm">
            <span className="text-xs text-fg-faint">{hh ? "Bấm phút để xong" : "Chọn giờ trước"}</span>
            <span className="flex gap-1">
              {gio && (
                <button
                  type="button"
                  onClick={() => {
                    dat("");
                    dong(true);
                  }}
                  className="rounded-md px-2 py-1 text-fg-muted hover:bg-bg-soft"
                >
                  Xoá
                </button>
              )}
              <button
                type="button"
                onClick={() => dong(true)}
                className="rounded-md px-2 py-1 font-medium text-accent hover:bg-bg-soft"
              >
                Xong
              </button>
            </span>
          </div>
        </BangNoi>
      )}
    </div>
  );
}
