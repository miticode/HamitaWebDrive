"use client";

import { useLayoutEffect, useRef, useState, type InputHTMLAttributes } from "react";

/*
  Ô NHẬP SỐ CÓ DẤU CHẤM HÀNG NGHÌN — anh yêu cầu 23/12/2026.

  "Các ô nhập số lượng hoặc giá tiền phải có dấu chấm tự động, ví dụ nhập
  300000 thì tự thành 300.000. Đơn vị tiền là VNĐ."

  Một ô dùng chung cho mọi ô tiền và số lượng của web, thay cho từng nơi tự
  `toLocaleString` lấy (mỗi nơi một kiểu, và kiểu đó nhảy con trỏ về cuối khi
  sửa giữa chừng).

  · Tiền (mặc định): chỉ nhận chữ số, VNĐ không có phần lẻ.
  · `thapPhan`: số lượng được có phần lẻ, viết bằng DẤU PHẨY như người Việt
    (0,5 · 1.000,25). Gõ dấu chấm ở cuối cũng hiểu là dấu phẩy, vì bàn phím
    số của điện thoại nhiều máy chỉ có dấu chấm.

  Giá trị trả ra (`onChange`) là chuỗi thô kiểu máy hiểu: "300000", "0.5", ""
  — nơi gọi `Number()` thẳng được, không phải bóc dấu chấm nữa.

  Ô có `name` (form gửi thẳng lên máy chủ) thì gửi bằng một ô ẩn mang chuỗi
  thô, nên phía máy chủ không phải sửa gì.
*/

/**
 * Vị trí dấu thập phân trong chuỗi gõ vào, -1 nếu không có.
 *
 * Dấu phẩy luôn là dấu thập phân. Dấu chấm thì phải phân biệt với dấu nghìn
 * web tự chèn: so với chuỗi đang hiện (`truoc`), chuỗi mới NHIỀU dấu chấm hơn
 * thì dấu chấm mới thêm là người gõ — bàn phím số điện thoại nhiều máy chỉ có
 * dấu chấm. Không có `truoc` thì chỉ nhận dấu chấm đứng cuối.
 */
function viTriThapPhan(s: string, truoc?: string): number {
  const phay = s.indexOf(",");
  if (phay >= 0) return phay;
  if (truoc === undefined) return s.endsWith(".") ? s.length - 1 : -1;
  const dem = (x: string) => x.split(".").length - 1;
  if (dem(s) <= dem(truoc)) return -1;
  let i = 0;
  while (i < s.length && s[i] === truoc[i]) i++;
  return s.indexOf(".", Math.max(0, i - 1));
}

/** Chuỗi gõ vào → chuỗi thô ("" | "300000" | "12.5" | "12." khi đang gõ dở phần lẻ). */
export function docSo(s: string, thapPhan = false, truoc?: string): string {
  const vt = thapPhan ? viTriThapPhan(s, truoc) : -1;
  const nguyen = vt >= 0 ? s.slice(0, vt) : s;
  const so = nguyen.replace(/\D/g, "").replace(/^0+(?=\d)/, "").slice(0, 15);
  if (vt < 0) return so;
  return `${so || "0"}.${s.slice(vt + 1).replace(/\D/g, "").slice(0, 3)}`;
}

/** Chuỗi thô → chuỗi hiện: "300000" → "300.000", "1000.5" → "1.000,5". */
export function hienSo(tho: string): string {
  if (tho === "") return "";
  const [nguyen, le] = tho.split(".");
  const coDau = nguyen.replace(/\B(?=(\d{3})+(?!\d))/g, ".");
  return le === undefined ? coDau : `${coDau},${le}`;
}

const veTho = (v: number | string | null | undefined, thapPhan: boolean): string => {
  if (v === null || v === undefined || v === "") return "";
  if (typeof v === "number") return Number.isFinite(v) ? docSo(String(v).replace(".", ","), thapPhan) : "";
  /* Chuỗi từ nơi gọi có thể là "300000", "300.000" hay "0.5" — đều đọc được. */
  return thapPhan && /^\d+\.\d+$/.test(v) ? docSo(v.replace(".", ","), true) : docSo(v, thapPhan);
};

const giaTri = (tho: string): number | null => (tho === "" ? null : Number(tho));

type Props = Omit<InputHTMLAttributes<HTMLInputElement>, "value" | "defaultValue" | "onChange" | "type"> & {
  /** Có `value` là ô điều khiển; bỏ trống thì ô tự giữ giá trị (dùng kèm `name`). */
  value?: number | string | null;
  defaultValue?: number | string | null;
  /** `tho`: "300000" / "0.5" / "" · `so`: số tương ứng, null khi ô trống. */
  onChange?: (tho: string, so: number | null) => void;
  /** Số lượng có phần lẻ (0,5). Mặc định là tiền: chỉ số nguyên. */
  thapPhan?: boolean;
};

export function OSo({ value, defaultValue, onChange, thapPhan = false, name, ...rest }: Props) {
  const dieuKhien = value !== undefined;
  const [tho, setTho] = useState(() => veTho(dieuKhien ? value : defaultValue, thapPhan));
  /*
    Theo giá trị bên ngoài khi nó đổi THẬT — chứ không mỗi lần vẽ lại: đang gõ
    "0," thì bên ngoài vẫn là 0, mà ép theo thì dấu phẩy biến mất, không gõ
    nổi 0,5 (lỗi cũ của ô số lượng trên form hợp đồng).
  */
  const [ngoaiTruoc, setNgoaiTruoc] = useState(value);
  if (dieuKhien && value !== ngoaiTruoc) {
    setNgoaiTruoc(value);
    const moi = veTho(value, thapPhan);
    /*
      Ô trống và 0 coi như một: xoá trắng ô thì nơi gọi thường giữ số 0
      (`so ?? 0`), ép ô hiện lại "0" thì con trỏ đứng TRƯỚC số 0 và gõ 5 ra 50
      — bắt được khi gõ thử 23/12/2026.
    */
    if ((giaTri(moi) ?? 0) !== (giaTri(tho) ?? 0)) setTho(moi);
  }

  const o = useRef<HTMLInputElement>(null);
  /** Con trỏ đứng sau bao nhiêu "ký tự có nghĩa" (chữ số, dấu phẩy) — đặt lại sau khi chèn dấu chấm. */
  const conTro = useRef<number | null>(null);
  useLayoutEffect(() => {
    const el = o.current;
    const k = conTro.current;
    if (!el || k === null || document.activeElement !== el) return;
    conTro.current = null;
    let vt = 0;
    for (let dem = 0; vt < el.value.length && dem < k; vt++) if (/[\d,]/.test(el.value[vt])) dem++;
    el.setSelectionRange(vt, vt);
  });

  const hien = hienSo(tho);
  return (
    <>
      <input
        {...rest}
        ref={o}
        type="text"
        inputMode={rest.inputMode ?? (thapPhan ? "decimal" : "numeric")}
        autoComplete="off"
        value={hien}
        onChange={(e) => {
          const go = e.target.value;
          const moi = docSo(go, thapPhan, hien);
          /* Đếm ký tự có nghĩa đứng trước con trỏ: chữ số, và dấu thập phân nếu nó đứng trước. */
          const viTri = e.target.selectionStart ?? go.length;
          const tp = thapPhan ? viTriThapPhan(go, hien) : -1;
          conTro.current = (go.slice(0, viTri).match(/\d/g)?.length ?? 0) + (tp >= 0 && tp < viTri ? 1 : 0);
          setTho(moi);
          onChange?.(moi, giaTri(moi));
        }}
      />
      {name && <input type="hidden" name={name} value={tho} />}
    </>
  );
}
