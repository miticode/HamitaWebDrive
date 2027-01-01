import Link from "next/link";
import { homNayStudio, MUI_GIO, tien } from "@/lib/constants";
import { gioVN } from "@/lib/chamCongChung";
import type { TienTheoNgay } from "@/lib/luong";
import { Bang, Hang, O, type CotBang } from "../_ui/Bang";

/**
 * TIỀN CỦA TÔI THEO TỪNG NGÀY — anh yêu cầu 01/12/2026 ("cá nhân từng người
 * sẽ theo dõi được tiền của mình qua từng ngày").
 *
 * Trước đó trang Lương chỉ có một ô "Tiền công tháng này của tôi" ghi đúng
 * một con số gộp, và con số ấy mới chỉ là lương sản phẩm. Người làm không có
 * cách nào biết hôm qua mình được bao nhiêu, hay tuần này hơn tuần trước ở
 * chỗ nào.
 *
 * CHỈ HIỆN NGÀY CÓ PHÁT SINH. Tháng ba mươi ngày mà hai mươi ngày trống trơn
 * thì bảng dài gấp đôi mà không thêm một thông tin nào.
 */
const COT = {
  ngay: { ten: "Ngày", chinh: true },
  cong: { ten: "Công", phai: true },
  tienCong: { ten: "Tiền công", phai: true },
  viec: { ten: "Việc xong", phai: true },
  tienViec: { ten: "Tiền việc", phai: true },
  thuongPhat: { ten: "Thưởng / phạt", phai: true },
  congNgay: { ten: "Cộng ngày", phai: true },
} satisfies Record<string, CotBang>;

/*
  Ô KHÔNG CÓ GÌ THÌ ĐỂ TRỐNG, KHÔNG ĐIỀN DẤU GẠCH — khác các bảng khác của
  dự án, và cố ý.

  Bảng này thưa hơn hẳn: một ngày hiếm khi vừa có chấm công, vừa có việc
  xong, vừa có thưởng phạt — thường chỉ một hai thứ, nên bốn trong sáu ô là
  rỗng. Dưới 768px `Bang` đổi mỗi hàng thành một thẻ, và CSS của nó đã có sẵn
  luật "ô rỗng trên thẻ thì bỏ hẳn, đừng để một nhãn trỏ vào khoảng trống".
  Điền dấu gạch vào là ô không còn rỗng, luật ấy không chạy, và một tháng hai
  mươi lăm ngày thành hai mươi lăm thẻ sáu dòng — quá nửa chỉ để nói "không
  có gì".

  Nhờ vậy dấu "—" còn lại trong bảng mang đúng MỘT nghĩa: chưa tính được, vì
  thiếu lương cứng. Trống là không có, gạch là không biết — hai chuyện khác
  nhau thì đừng dùng chung một ký hiệu.
*/

/** Ngày "2026-12-01" → "01/12". Năm bỏ đi: cả bảng nằm trong một tháng. */
function ngayGon(s: string): string {
  const [, th, ng] = s.split("-");
  return th && ng ? `${ng}/${th}` : s;
}

export function TienTungNgay({ du, thang, nam }: { du: TienTheoNgay; thang: number; nam: number }) {
  const { dong, tong, luongCung, ngayCongThang, chuaRaCa } = du;
  const homNay = homNayStudio();
  const chuaRa = new Set(chuaRaCa.map((c) => c.ngay));

  /*
    Cộng cả tháng. Tiền công có thể null (chưa khai lương cứng) — lúc đó cả
    dòng tổng cũng phải nói "chưa khai", không được lặng lẽ coi như 0.
  */
  const tongCong =
    tong.tienCong === null ? null : tong.tienCong + tong.tienViec + tong.thuong - tong.phat;

  return (
    <section className="mt-5">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <h2 className="eyebrow">Tiền của tôi từng ngày</h2>
        <p className="text-xs text-fg-faint tabular-nums">
          Tháng {String(thang).padStart(2, "0")}/{nam}
        </p>
      </div>

      {/*
        Bốn ô tóm tắt trước bảng: mở trang ra là thấy ngay con số tháng này,
        còn muốn biết nó đến từ ngày nào thì đọc bảng bên dưới.
      */}
      <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4">
        <OTom
          nhan="Ngày công"
          chu={`${tong.ngayCong}`}
          phu={luongCung === null ? undefined : `${tien(tong.tienCong ?? 0)}đ`}
        />
        <OTom nhan="Tiền việc" chu={`${tien(tong.tienViec)}đ`} phu={`${dong.reduce((s, d) => s + d.soViec, 0)} việc`} />
        <OTom
          nhan="Thưởng − phạt"
          chu={`${tien(tong.thuong - tong.phat)}đ`}
          phu={tong.phat > 0 ? `đã trừ phạt ${tien(tong.phat)}đ` : undefined}
        />
        <OTom nhan="Cộng tháng này" chu={tongCong === null ? "—" : `${tien(tongCong)}đ`} nhan_manh />
      </div>

      {/*
        CHƯA KHAI LƯƠNG CỨNG THÌ NÓI THẲNG, không hiện 0đ.

        Đo 01/12/2026: 15/15 người đang làm để trống ô lương cứng ở bảng Nhân
        viên; 13 người còn tra được từ lịch sử lương chép về, 2 người không có
        ở đâu cả. Với hai người ấy, hiện "0đ" là nói với họ rằng công cả tháng
        không đáng đồng nào — trong khi sự thật là tiệm chưa khai.
      */}
      {luongCung === null && (
        <p className="notice mt-3 border border-amber-300 bg-amber-50 text-amber-900">
          Chưa có mức lương cứng cho anh chị nên phần tiền công chưa tính được — cột “Tiền công”
          để trống, không phải bằng không. Nhờ quản lý khai giúp ở mục Nhân viên.
        </p>
      )}

      {/*
        CHƯA BẤM RA CA → CHƯA TÍNH CÔNG — anh yêu cầu 01/01/2027 ("nêu lí do
        là chưa bấm ra ca thật rõ ràng"). Trước đó ngày ấy chỉ hiện ô Công
        trống, người xem không biết vì sao hôm nay mình 0đ tiền công.
      */}
      {chuaRaCa.length > 0 && <BaoChuaRaCa ds={chuaRaCa} homNay={homNay} />}

      <Bang
        lop="mt-3"
        cot={Object.values(COT)}
        trong="Tháng này chưa có ngày nào phát sinh. Chấm công hoặc tick xong một đầu việc là hiện lên ngay."
      >
        {dong.map((d) => {
          const congNgay =
            d.tienCong === null ? null : d.tienCong + d.tienViec + d.thuong - d.phat;
          return (
            <Hang key={d.ngay} lop="transition hover:bg-bg-soft">
              <O cot={COT.ngay} lop="whitespace-nowrap tabular-nums">
                {ngayGon(d.ngay)}
              </O>
              <O cot={COT.cong} lop="tabular-nums text-fg-muted">
                {chuaRa.has(d.ngay) ? (
                  <span className="font-medium text-red-700">chưa bấm ra ca</span>
                ) : d.soNgayCong > 0 ? (
                  d.soNgayCong.toFixed(2).replace(/\.00$/, "")
                ) : null}
              </O>
              <O cot={COT.tienCong} lop="tabular-nums">
                {d.tienCong === null ? "—" : d.tienCong > 0 ? `${tien(d.tienCong)}đ` : null}
              </O>
              <O cot={COT.viec} lop="tabular-nums text-fg-muted">
                {d.soViec > 0 ? d.soViec : null}
              </O>
              <O cot={COT.tienViec} lop="tabular-nums">
                {d.tienViec > 0 ? `${tien(d.tienViec)}đ` : null}
              </O>
              <O cot={COT.thuongPhat} lop="tabular-nums">
                {d.thuong === 0 && d.phat === 0 ? null : (
                  <>
                    {d.thuong > 0 && <span className="text-emerald-700">+{tien(d.thuong)}đ</span>}
                    {d.thuong > 0 && d.phat > 0 && " "}
                    {/* Phạt tô đỏ: đây là thứ người ta cần thấy ngay, không phải dò. */}
                    {d.phat > 0 && <span className="text-red-700">−{tien(d.phat)}đ</span>}
                  </>
                )}
              </O>
              <O cot={COT.congNgay} lop="font-medium tabular-nums">
                {congNgay === null ? "—" : `${tien(congNgay)}đ`}
              </O>
            </Hang>
          );
        })}
      </Bang>

      <p className="mt-3 text-xs leading-relaxed text-fg-faint">
        Số tạm tính, cập nhật ngay sau mỗi lần chấm công hoặc tick xong việc. Tiền công một ngày
        = lương cứng ÷ {ngayCongThang} ngày công, nhân với phần ngày chấm được. Lương thật là
        phiếu lương bên dưới, sau khi quản lý chốt kỳ — ở đó còn tạm ứng nữa.
      </p>
    </section>
  );
}

function OTom({
  nhan,
  chu,
  phu,
  nhan_manh,
}: {
  nhan: string;
  chu: string;
  phu?: string;
  nhan_manh?: boolean;
}) {
  return (
    <div
      className={`rounded-md p-4 ${
        nhan_manh ? "border-2 border-accent/40 bg-accent-soft/40" : "border border-line bg-bg-raised"
      }`}
    >
      <p className="text-xs text-fg-muted">{nhan}</p>
      <p className="mt-1 font-display text-xl tabular-nums">{chu}</p>
      {phu && <p className="mt-0.5 text-xs text-fg-faint tabular-nums">{phu}</p>}
    </div>
  );
}

/**
 * Khung đỏ nói thẳng: ngày nào, vào ca lúc mấy giờ, vì sao chưa có công, và
 * phải làm gì. Hôm nay thì còn kịp tự bấm; ngày đã qua thì phải nhờ quản lý
 * ghi bù giờ ra — hai lời khuyên khác nhau nên tách hai câu.
 */
export function BaoChuaRaCa({ ds, homNay }: { ds: { ngay: string; gioVao: Date }[]; homNay: string }) {
  const homNayChua = ds.find((c) => c.ngay === homNay);
  const cu = ds.filter((c) => c.ngay !== homNay);
  return (
    <div role="alert" className="mt-3 rounded-md border-2 border-red-300 bg-red-50 px-4 py-3 text-sm text-red-900">
      <p className="font-semibold">
        {ds.length === 1
          ? "Chưa bấm ra ca 1 ngày — ngày này CHƯA ĐƯỢC TÍNH CÔNG (0 công, 0đ tiền công)."
          : `Chưa bấm ra ca ${ds.length} ngày — những ngày này CHƯA ĐƯỢC TÍNH CÔNG (0 công, 0đ tiền công).`}
      </p>
      <ul className="mt-1.5 list-disc space-y-0.5 pl-5">
        {ds.map((c) => (
          <li key={c.ngay} className="tabular-nums">
            {c.ngay === homNay ? "Hôm nay" : `Ngày ${ngayGon(c.ngay)}`}: vào ca lúc {gioVN(c.gioVao, MUI_GIO)}, chưa
            bấm ra ca.
          </li>
        ))}
      </ul>
      <p className="mt-1.5">
        Công chỉ được ghi lúc bấm <b>Ra ca</b>.{" "}
        {homNayChua && (
          <>
            Hôm nay:{" "}
            <Link href="/quan-ly/cham-cong" className="font-semibold underline underline-offset-2">
              bấm ra ca ngay
            </Link>{" "}
            trước khi về.{" "}
          </>
        )}
        {cu.length > 0 && "Ngày đã qua: báo quản lý để ghi bù giờ ra."}
      </p>
    </div>
  );
}
