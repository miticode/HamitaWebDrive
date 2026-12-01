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

const COT = {
  ten: { ten: "Việc phát sinh", chinh: true },
  giaThu: { ten: "Thu của khách", phai: true },
  giaTra: { ten: "Trả người làm", phai: true },
  donVi: { ten: "Đơn vị" },
  dangDung: { ten: "Đang dùng", phai: true },
  viec: { ten: "Việc", phai: true, rong: true },
} satisfies Record<string, CotBang>;

export type DongPhatSinh = {
  id: string;
  ten: string;
  giaThu: number;
  giaTra: number;
  donVi: string | null;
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
            luu={(ten, thu, tra, donVi) =>
              chay(() => themLoaiPhatSinhAction(ten, thu, tra, donVi), () => setThemMo(false))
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
              luu={(ten, thu, tra, donVi, dangDung) =>
                chay(
                  () => suaLoaiPhatSinhAction(d.id, ten, thu, tra, donVi, dangDung ?? d.dangDung),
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
  luu: (ten: string, giaThu: number, giaTra: number, donVi: string, dangDung?: boolean) => void;
}) {
  const [ten, setTen] = useState(banDau?.ten ?? "");
  const [thu, setThu] = useState(String(banDau?.giaThu ?? 0));
  const [tra, setTra] = useState(String(banDau?.giaTra ?? 0));
  const [donVi, setDonVi] = useState(banDau?.donVi ?? "");
  const [dangDung, setDangDung] = useState(banDau?.dangDung ?? true);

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
        <input
          value={thu}
          onChange={(e) => setThu(e.target.value)}
          inputMode="numeric"
          className="input text-right tabular-nums"
        />
      </O>
      <O cot={COT.giaTra}>
        <input
          value={tra}
          onChange={(e) => setTra(e.target.value)}
          inputMode="numeric"
          className="input text-right tabular-nums"
        />
      </O>
      <O cot={COT.donVi}>
        <input
          value={donVi}
          onChange={(e) => setDonVi(e.target.value)}
          placeholder="giờ, người…"
          className="input"
        />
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
            disabled={dang || !ten.trim()}
            onClick={() => luu(ten, Number(thu) || 0, Number(tra) || 0, donVi, dangDung)}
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
