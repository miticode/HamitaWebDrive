"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { tien } from "@/lib/constants";
import { Bang, Hang, HangRong, O, type CotBang } from "../_ui/Bang";
import {
  suaLoaiPhatSinhAction,
  themLoaiPhatSinhAction,
  xoaLoaiPhatSinhAction,
} from "../../actionsPhatSinh";
import { OSo } from "@/components/OSo";
import {
  CACH_TINH,
  gioTuPhut,
  mocMacDinh,
  phutTuGio,
  type CachTinh,
} from "@/lib/phatSinh";

const COT = {
  ten: { ten: "Việc phát sinh", chinh: true },
  giaThu: { ten: "Thu của khách", phai: true },
  giaTra: { ten: "Trả người làm", phai: true },
  donVi: { ten: "Đơn vị" },
  cachTinh: { ten: "Cách tính" },
  dangDung: { ten: "Đang dùng", phai: true },
  viec: { ten: "Việc", phai: true, rong: true },
} satisfies Record<string, CotBang>;

export type DongPhatSinh = {
  id: string;
  ten: string;
  giaThu: number;
  giaTra: number;
  donVi: string | null;
  cachTinh: string;
  moc: number | null;
  dangDung: boolean;
  /** Bao nhiêu dòng phát sinh thật đã ghi theo loại này. */
  daDung: number;
};

/*
  DANH MỤC VIỆC PHÁT SINH — anh yêu cầu 01/12/2026.

  HAI CỘT TIỀN, và đó là điểm khác hẳn mọi danh mục khác của trang này:

    Thu của khách — khách trả thêm cho tiệm, cộng vào hợp đồng
    Trả người làm — tiệm trả thêm cho nhân viên, vào lương sản phẩm

  Một việc có thể chỉ có một trong hai. Tiền đi phà thường chỉ có phần trả;
  ngược lại một khoản phụ thu mà tiệm không thuê ai làm thì chỉ có phần thu.
  Để 0 là không tính khoản đó, nên bảng hiện dấu gạch thay vì "0đ" — số không
  ở đây nghĩa là "không có khoản này", không phải "miễn phí".

  Cột "Đã dùng" là cột đáng nhìn nhất khi định xoá: nó nói xoá dòng này có ảnh
  hưởng tiệc nào không. Câu trả lời luôn là KHÔNG, vì dòng phát sinh đã ghi
  chép sẵn tên và giá sang chỗ riêng — nhưng người đang cầm chuột cần đọc được
  điều đó chứ không phải tin lời hứa.
*/
export function BangPhatSinh({ ds }: { ds: DongPhatSinh[] }) {
  const router = useRouter();
  const [dang, batDau] = useTransition();
  const [loi, setLoi] = useState<string | null>(null);
  const [suaId, setSuaId] = useState<string | null>(null);
  const [themMo, setThemMo] = useState(false);
  const [xoaId, setXoaId] = useState<string | null>(null);

  const chay = (viec: () => Promise<{ loi?: string; ok?: true }>, xong?: () => void) => {
    setLoi(null);
    batDau(async () => {
      const kq = await viec();
      if (kq.loi) setLoi(kq.loi);
      else {
        xong?.();
        router.refresh();
      }
    });
  };

  return (
    <div className="mt-4">
      {loi && (
        <p className="notice mb-3 border border-red-300 bg-red-50 text-red-800">{loi}</p>
      )}

      <Bang
        cot={Object.values(COT)}
        trong="Chưa có loại việc phát sinh nào. Thêm một dòng để bắt đầu."
      >
        {themMo && (
          <HangThem
            dang={dang}
            huy={() => setThemMo(false)}
            luu={(ten, thu, tra, donVi, _dangDung, cachTinh, moc) =>
              chay(
                () => themLoaiPhatSinhAction(ten, thu, tra, donVi, cachTinh, moc),
                () => setThemMo(false),
              )
            }
          />
        )}

        {ds.map((d) =>
          suaId === d.id ? (
            <HangThem
              key={d.id}
              dang={dang}
              banDau={d}
              huy={() => setSuaId(null)}
              luu={(ten, thu, tra, donVi, dangDung, cachTinh, moc) =>
                chay(
                  () =>
                    suaLoaiPhatSinhAction(
                      d.id,
                      ten,
                      thu,
                      tra,
                      donVi,
                      dangDung ?? d.dangDung,
                      cachTinh,
                      moc,
                    ),
                  () => setSuaId(null),
                )
              }
            />
          ) : (
            <Hang key={d.id} lop={d.dangDung ? "" : "opacity-60"}>
              <O cot={COT.ten} lop="font-medium">
                {d.ten}
              </O>
              <O cot={COT.giaThu} lop="tabular-nums">
                {d.giaThu > 0 ? `${tien(d.giaThu)}đ` : null}
              </O>
              <O cot={COT.giaTra} lop="tabular-nums">
                {d.giaTra > 0 ? `${tien(d.giaTra)}đ` : null}
              </O>
              <O cot={COT.donVi} lop="text-fg-muted">
                {d.donVi}
              </O>
              <O cot={COT.cachTinh} lop="text-fg-muted">
                {moTaCachTinh(d)}
              </O>
              <O cot={COT.dangDung} lop="text-fg-muted">
                {d.dangDung ? "có" : "ngưng"}
              </O>
              <O cot={COT.viec}>
                {xoaId === d.id ? (
                  <span className="flex flex-wrap items-center justify-end gap-2">
                    <span className="text-xs text-fg-muted">
                      {d.daDung > 0
                        ? `${d.daDung} dòng đã ghi vẫn giữ nguyên tiền. Xoá khỏi ô chọn?`
                        : "Xoá khỏi ô chọn?"}
                    </span>
                    <button
                      type="button"
                      disabled={dang}
                      onClick={() => chay(() => xoaLoaiPhatSinhAction(d.id), () => setXoaId(null))}
                      className="btn btn-gon btn-danger"
                    >
                      Xoá
                    </button>
                    <button type="button" onClick={() => setXoaId(null)} className="btn btn-gon">
                      Thôi
                    </button>
                  </span>
                ) : (
                  <span className="flex flex-wrap items-center justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setXoaId(null);
                        setSuaId(d.id);
                      }}
                      className="btn btn-gon"
                    >
                      Sửa
                    </button>
                    <button type="button" onClick={() => setXoaId(d.id)} className="btn btn-gon">
                      Xoá
                    </button>
                  </span>
                )}
              </O>
            </Hang>
          ),
        )}

        {!themMo && (
          <HangRong soCot={Object.keys(COT).length}>
            <button
              type="button"
              onClick={() => {
                setSuaId(null);
                setThemMo(true);
              }}
              className="btn btn-gon"
            >
              + Thêm loại việc phát sinh
            </button>
          </HangRong>
        )}
      </Bang>
    </div>
  );
}

/** "× số lượng" · "có mặt trước 6:30" · "miễn 10 km đầu". */
function moTaCachTinh(d: { cachTinh: string; moc: number | null }): string {
  if (d.cachTinh === "gio-som") return `có mặt trước ${gioTuPhut(d.moc ?? 390)}`;
  if (d.cachTinh === "km") return `miễn ${d.moc ?? 10} km đầu`;
  return "× số lượng";
}

/** Một hàng đang nhập — dùng chung cho cả thêm mới lẫn sửa. */
function HangThem({
  dang,
  banDau,
  huy,
  luu,
}: {
  dang: boolean;
  banDau?: DongPhatSinh;
  huy: () => void;
  luu: (
    ten: string,
    giaThu: number,
    giaTra: number,
    donVi: string,
    dangDung: boolean,
    cachTinh: CachTinh,
    moc: number | null,
  ) => void;
}) {
  const [ten, setTen] = useState(banDau?.ten ?? "");
  const [thu, setThu] = useState(String(banDau?.giaThu ?? 0));
  const [tra, setTra] = useState(String(banDau?.giaTra ?? 0));
  const [donVi, setDonVi] = useState(banDau?.donVi ?? "");
  const [dangDung, setDangDung] = useState(banDau?.dangDung ?? true);
  const [cachTinh, setCachTinh] = useState<CachTinh>(
    (CACH_TINH.find((c) => c.ma === banDau?.cachTinh)?.ma ?? "so-luong") as CachTinh,
  );
  /* Mốc giữ dạng chữ khi gõ: giờ là "6:30", km là "10". */
  const chuMoc = (c: CachTinh, m: number | null) =>
    m === null ? "" : c === "gio-som" ? gioTuPhut(m) : String(m);
  const [moc, setMoc] = useState(chuMoc(cachTinh, banDau?.moc ?? mocMacDinh(cachTinh)));
  const doiCachTinh = (c: CachTinh) => {
    setCachTinh(c);
    setMoc(chuMoc(c, mocMacDinh(c)));
  };
  const mocSo =
    cachTinh === "gio-som" ? phutTuGio(moc) : cachTinh === "km" ? (moc === "" ? null : Number(moc)) : null;
  const thieuMoc = cachTinh !== "so-luong" && (mocSo === null || !Number.isFinite(mocSo));
  const donViCo = CACH_TINH.find((c) => c.ma === cachTinh)?.donVi ?? null;

  return (
    <Hang lop="bg-bg-soft">
      <O cot={COT.ten}>
        <input
          autoFocus
          value={ten}
          onChange={(e) => setTen(e.target.value)}
          placeholder="Thêm giờ chụp, Tiền đi phà…"
          className="input"
        />
      </O>
      <O cot={COT.giaThu}>
        <OSo
          value={thu}
          onChange={(t) => setThu(t)}
          className="input text-right tabular-nums"
        />
      </O>
      <O cot={COT.giaTra}>
        <OSo
          value={tra}
          onChange={(t) => setTra(t)}
          className="input text-right tabular-nums"
        />
      </O>
      <O cot={COT.donVi}>
        {/* Loại có ngưỡng thì đơn vị đi theo cách tính — gõ tay "phút" cho
            loại tính theo giờ là người bấm đọc sai ô nhập. */}
        {donViCo ? (
          <span className="text-sm text-fg-muted">{donViCo}</span>
        ) : (
          <input
            value={donVi}
            onChange={(e) => setDonVi(e.target.value)}
            placeholder="giờ, người…"
            className="input"
          />
        )}
      </O>
      <O cot={COT.cachTinh}>
        <span className="flex flex-col gap-2">
          <select
            value={cachTinh}
            onChange={(e) => doiCachTinh(e.target.value as CachTinh)}
            className="input min-w-48"
          >
            {CACH_TINH.map((c) => (
              <option key={c.ma} value={c.ma}>
                {c.ten}
              </option>
            ))}
          </select>
          {cachTinh === "gio-som" && (
            <label className="flex items-center gap-2 text-sm text-fg-muted">
              trước
              <input
                value={moc}
                onChange={(e) => setMoc(e.target.value)}
                placeholder="6:30"
                inputMode="numeric"
                className="input w-24 text-right tabular-nums"
              />
            </label>
          )}
          {cachTinh === "km" && (
            <label className="flex items-center gap-2 text-sm text-fg-muted">
              miễn
              <OSo
                value={moc}
                onChange={(t) => setMoc(t)}
                className="input w-20 text-right tabular-nums"
              />
              km đầu
            </label>
          )}
        </span>
      </O>
      <O cot={COT.dangDung}>
        {banDau ? (
          <label className="inline-flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={dangDung}
              onChange={(e) => setDangDung(e.target.checked)}
            />
            dùng
          </label>
        ) : null}
      </O>
      <O cot={COT.viec}>
        <span className="flex flex-wrap items-center justify-end gap-2">
          <button
            type="button"
            disabled={dang || !ten.trim() || thieuMoc}
            onClick={() =>
              luu(ten, Number(thu) || 0, Number(tra) || 0, donVi, dangDung, cachTinh, mocSo)
            }
            className="btn btn-gon btn-primary"
          >
            Lưu
          </button>
          <button type="button" onClick={huy} className="btn btn-gon">
            Thôi
          </button>
        </span>
      </O>
    </Hang>
  );
}
