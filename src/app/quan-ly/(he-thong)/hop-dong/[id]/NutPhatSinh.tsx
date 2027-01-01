"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { tien } from "@/lib/constants";
import { themPhatSinhAction, xoaPhatSinhAction } from "../../../actionsPhatSinh";
import { OSo } from "@/components/OSo";
import { phutTuGio, quySoLuong } from "@/lib/phatSinh";

export type LoaiPhatSinh = {
  id: string;
  ten: string;
  giaThu: number;
  giaTra: number;
  donVi: string | null;
  /** "so-luong" | "gio-som" | "km" — xem `src/lib/phatSinh.ts`. */
  cachTinh: string;
  moc: number | null;
};

/*
  THÊM VIỆC PHÁT SINH VÀO MỘT BUỔI — anh yêu cầu 01/12/2026.

  Đặt ngay trong khối của buổi, không gom về một chỗ cuối trang: phát sinh
  luôn thuộc về một buổi cụ thể ("thêm giờ ở nhà gái", "makeup khách tiệc nhà
  trai"), mà người bấm thì đang đọc đúng khối ấy. Một nút chung ở cuối trang
  là bắt họ chọn lại buổi bằng trí nhớ.

  HIỆN SẴN HAI MỨC GIÁ ngay lúc chọn loại, nhân với số lượng: người bấm phải
  thấy mình sắp cộng bao nhiêu vào hợp đồng và trả bao nhiêu cho thợ TRƯỚC khi
  bấm, chứ không phải bấm xong rồi đi dò lại ở chỗ khác.
*/
export function NutPhatSinh({
  hopDongId,
  lichChupId,
  loai,
  viecGocId,
  tenViecGoc,
}: {
  hopDongId: string;
  /** null = phát sinh của cả hợp đồng, không thuộc buổi nào. */
  lichChupId: string | null;
  loai: LoaiPhatSinh[];
  /**
   * Đầu việc đã đẻ ra phát sinh này — anh yêu cầu 01/12/2026.
   * null = phát sinh của cả buổi, nút nằm ở chân khối như trước.
   */
  viecGocId?: string | null;
  tenViecGoc?: string | null;
}) {
  const router = useRouter();
  const [dang, batDau] = useTransition();
  const [mo, setMo] = useState(false);
  const [loi, setLoi] = useState<string | null>(null);
  const [chon, setChon] = useState("");
  const [soLuong, setSoLuong] = useState("1");
  /* Đi sớm: giờ có mặt gõ dạng "5:30"; đi xa: tổng số km cả quãng. */
  const [gio, setGio] = useState("");
  const [km, setKm] = useState("");
  const [ghiChu, setGhiChu] = useState("");

  if (loai.length === 0) return null;

  const dangChon = loai.find((l) => l.id === chon);
  const cach = dangChon?.cachTinh ?? "so-luong";
  /* Thứ gửi lên máy chủ — máy chủ tự quy ra số lượng bằng đúng hàm dưới. */
  const nhap =
    cach === "gio-som" ? phutTuGio(gio) : cach === "km" ? (km === "" ? null : Number(km)) : Number(soLuong) || 0;
  const quy = dangChon && nhap !== null ? quySoLuong(dangChon, nhap) : null;
  const sl = quy && "soLuong" in quy ? quy.soLuong : 0;

  const luu = () => {
    setLoi(null);
    batDau(async () => {
      const kq = await themPhatSinhAction(
        hopDongId,
        lichChupId,
        chon,
        nhap ?? 0,
        viecGocId ?? null,
        ghiChu,
      );
      if (kq.loi) setLoi(kq.loi);
      else {
        setMo(false);
        setChon("");
        setSoLuong("1");
        setGio("");
        setKm("");
        setGhiChu("");
        router.refresh();
      }
    });
  };

  if (!mo) {
    /*
      HAI DÁNG CHO HAI CHỖ ĐỨNG.

      Gắn vào một đầu việc thì nút phải nhỏ và nằm trong hàng của việc ấy —
      một nút `.btn` cao 44px chen vào giữa hàng sẽ đội cả hàng lên và kéo ô
      chọn người lệch đi. Ở chân khối thì ngược lại: đứng một mình nên cần
      đủ to để thấy.
    */
    if (viecGocId) {
      return (
        <button
          type="button"
          onClick={() => setMo(true)}
          title={tenViecGoc ? `Thêm việc phát sinh cho ${tenViecGoc}` : "Thêm việc phát sinh"}
          className="rounded-full border border-line px-2 py-0.5 text-xs text-fg-muted transition hover:border-accent hover:text-accent"
        >
          + phát sinh
        </button>
      );
    }
    return (
      <div className="border-t border-line px-4 py-2">
        <button type="button" onClick={() => setMo(true)} className="btn btn-gon">
          + Việc phát sinh của cả buổi
        </button>
      </div>
    );
  }

  return (
    <div
      className={
        viecGocId
          ? "mt-2 w-full rounded-md border border-line bg-bg-soft px-3 py-3"
          : "border-t border-line bg-bg-soft px-4 py-3"
      }
    >
      {tenViecGoc && (
        <p className="mb-2 text-xs text-fg-muted">
          Phát sinh của <span className="font-medium text-fg">{tenViecGoc}</span> — người làm
          việc này nhận luôn phần phát sinh.
        </p>
      )}
      <div className="flex flex-wrap items-end gap-2">
        {/*
          Ô CHỌN VIỆC CHIẾM TRỌN HÀNG DƯỚI 640px — đo 02/12/2026.

          `flex-1` chia phần còn lại SAU khi ô số lượng và hai nút đã lấy
          chỗ. Trên máy tính còn dư; ở 375px thì phần còn lại chỉ khoảng 40px,
          nên ô chọn co thành một sợi và nhãn "Việc phát sinh" xuống ba dòng
          đè lên nhãn "Số lượng". Lỗi có từ hôm dựng form, chỉ không thấy vì
          lúc đó đo ở bề ngang máy tính.
        */}
        <label className="w-full sm:w-auto sm:min-w-0 sm:flex-1">
          <span className="eyebrow">Việc phát sinh</span>
          <select
            autoFocus
            value={chon}
            onChange={(e) => setChon(e.target.value)}
            className="input mt-1"
          >
            <option value="">— chọn việc —</option>
            {loai.map((l) => (
              <option key={l.id} value={l.id}>
                {l.ten}
                {l.donVi ? ` (${l.donVi})` : ""}
              </option>
            ))}
          </select>
        </label>
        {/*
          Ô NHẬP ĐỔI THEO CÁCH TÍNH — anh yêu cầu 01/01/2027. Thợ gõ thứ
          họ biết (giờ có mặt, số km cả quãng), không tự nhẩm trừ ngưỡng.
        */}
        {cach === "gio-som" ? (
          <label className="w-28">
            <span className="eyebrow">Có mặt lúc</span>
            <input
              value={gio}
              onChange={(e) => setGio(e.target.value)}
              placeholder="5:30"
              inputMode="decimal"
              className="input mt-1 text-right tabular-nums"
            />
          </label>
        ) : cach === "km" ? (
          <label className="w-28">
            <span className="eyebrow">Tổng số km</span>
            <OSo
              thapPhan
              value={km}
              onChange={(t) => setKm(t)}
              placeholder="22"
              className="input mt-1 text-right tabular-nums"
            />
          </label>
        ) : (
          <label className="w-24">
            <span className="eyebrow">Số lượng</span>
            <OSo
              thapPhan
              value={soLuong}
              onChange={(t) => setSoLuong(t)}
              className="input mt-1 text-right tabular-nums"
            />
          </label>
        )}
        <button
          type="button"
          disabled={dang || !dangChon || sl <= 0}
          onClick={luu}
          className="btn btn-gon btn-primary"
        >
          Thêm
        </button>
        <button
          type="button"
          onClick={() => {
            setMo(false);
            setLoi(null);
          }}
          className="btn btn-gon"
        >
          Thôi
        </button>
      </div>

      {/*
        Ô GHI CHÚ XUỐNG HÀNG RIÊNG, không chen vào hàng trên — anh yêu cầu
        02/12/2026 ("để thợ note từ mấy giờ tới mấy giờ").

        Hàng trên đã có ô chọn việc co giãn, ô số lượng và hai nút; nhét thêm
        một ô chữ nữa là ô chọn việc bị bóp lại còn vài chữ, mà tên loại phát
        sinh thì dài. Xuống hàng thì ô ghi chú được trọn bề ngang — đúng thứ
        một câu chữ cần.

        Không bắt buộc: tiền phà, tiền xe thì tên loại đã nói đủ.
      */}
      <label className="mt-2 block">
        <span className="eyebrow">Ghi chú</span>
        <input
          value={ghiChu}
          onChange={(e) => setGhiChu(e.target.value)}
          maxLength={200}
          placeholder="VD: 18:00 → 20:30, chụp thêm ở nhà trai"
          className="input mt-1"
        />
      </label>

      {/*
        Hai con số bày ra TRƯỚC khi bấm. Khoản nào bằng 0 thì nói thẳng là
        không có, đừng hiện "0đ" — số không ở đây nghĩa là "khoản này không
        tồn tại", khác hẳn "miễn phí".
      */}
      {quy && "loi" in quy && (gio !== "" || km !== "" || cach === "so-luong") && (
        <p className="mt-2 text-xs text-amber-800">{quy.loi}</p>
      )}
      {cach === "gio-som" && gio !== "" && nhap === null && (
        <p className="mt-2 text-xs text-amber-800">Gõ giờ dạng 5:30 giúp em.</p>
      )}
      {quy && "moTa" in quy && quy.moTa && (
        <p className="mt-2 text-xs text-fg-muted">{quy.moTa}.</p>
      )}
      {dangChon && sl > 0 && (
        <p className="mt-2 text-xs text-fg-muted">
          Cộng vào hợp đồng{" "}
          <span className="font-medium tabular-nums text-fg">
            {dangChon.giaThu > 0 ? `${tien(Math.round(dangChon.giaThu * sl))}đ` : "không thu thêm"}
          </span>
          {" · "}trả người làm{" "}
          <span className="font-medium tabular-nums text-fg">
            {dangChon.giaTra > 0 ? `${tien(Math.round(dangChon.giaTra * sl))}đ` : "không trả ai"}
          </span>
          .
        </p>
      )}

      {loi && <p className="mt-2 text-xs text-red-700">{loi}</p>}
    </div>
  );
}

/** Nút xoá một dòng phát sinh đã ghi, hỏi lại một nhịp trước khi xoá. */
export function NutXoaPhatSinh({ id }: { id: string }) {
  const router = useRouter();
  const [dang, batDau] = useTransition();
  const [hoi, setHoi] = useState(false);
  const [loi, setLoi] = useState<string | null>(null);

  if (loi) return <span className="text-xs text-red-700">{loi}</span>;

  if (!hoi) {
    return (
      <button
        type="button"
        onClick={() => setHoi(true)}
        title="Xoá việc phát sinh này"
        className="text-xs text-fg-faint underline underline-offset-2 transition hover:text-red-700"
      >
        Xoá
      </button>
    );
  }

  return (
    <span className="inline-flex items-center gap-2">
      <button
        type="button"
        disabled={dang}
        onClick={() =>
          batDau(async () => {
            const kq = await xoaPhatSinhAction(id);
            if (kq.loi) setLoi(kq.loi);
            else router.refresh();
          })
        }
        className="text-xs text-red-700 underline underline-offset-2"
      >
        Xoá thật
      </button>
      <button
        type="button"
        onClick={() => setHoi(false)}
        className="text-xs text-fg-muted underline underline-offset-2"
      >
        Thôi
      </button>
    </span>
  );
}
