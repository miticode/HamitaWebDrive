import Link from "next/link";
import { LOP_NHOM, nhomCuaBuoi } from "@/lib/lichChung";

/**
 * LỊCH HÔM NAY TRÊN TRANG TỔNG QUAN — anh yêu cầu 01/12/2026.
 *
 * Vì sao thay thẻ số: thẻ cũ ghi đúng một chữ số — "12 buổi" — rồi hết. Người
 * mở web buổi sáng muốn biết MÌNH đi đâu, mấy giờ, nhà nào; con số 12 không
 * trả lời câu nào trong ba câu đó, nên ai cũng phải bấm sang trang Lịch. Ảnh
 * CRM mẫu anh gửi chỉ đúng chỗ này: nó bày thẳng từng buổi kèm giờ.
 *
 * Màu lấy từ hệ màu lịch sẵn có (`nhomCuaBuoi` + `LOP_NHOM`, 6 nhóm, đã có
 * bản tối). Không đặt bảng màu thứ hai: hai bảng màu cho cùng một thứ thì
 * sớm muộn một buổi cưới ở trang này một màu, ở trang Lịch một màu khác.
 *
 * SỐ BUỔI CÓ HẠN (xem `SO_TOI_DA` ở trang gọi): ngày đông có thể hai ba chục
 * buổi, đổ hết vào đây thì phần dưới của trang Tổng quan bị đẩy khỏi màn hình.
 */
export type BuoiHomNay = {
  id: string;
  gio: string | null;
  loai: string | null;
  mau: string | null;
  tuThem: boolean;
  tenKhach: string | null;
  hopDongId: string | null;
  /**
   * Người đang xem có việc ghi tên mình ở buổi này — anh yêu cầu 24/12/2026.
   * Lịch hôm nay là của CẢ TIỆM; ngày đông sáu buổi thì phải đọc hết từng
   * dòng mới biết mình đi buổi nào. Một dấu nhỏ trả lời ngay câu đó.
   */
  cuaToi?: boolean;
};

export function LichHomNay({
  buoi,
  tong,
  ngayMai,
  moHopDong,
}: {
  buoi: BuoiHomNay[];
  /** Tổng số buổi hôm nay — có thể lớn hơn `buoi.length` vì đã cắt bớt. */
  tong: number;
  ngayMai: number;
  /**
   * Người này có được mở hợp đồng không (`xemHopDong`). Nhân viên thường thì
   * KHÔNG — anh báo 24/12/2026: tài khoản Lê Huỳnh Minh Trí bấm buổi "Hồng thơ
   * - Đức thịnh" thì bị trang hợp đồng đá về Tổng quan, trông như web hỏng.
   * Trang Lịch đã chặn đúng chuyện này từ trước (`moHopDong` ở `lich/page.tsx`);
   * khối này quên làm theo.
   */
  moHopDong: boolean;
}) {
  /*
    CỘT GIỜ CHỈ HIỆN KHI NGÀY ĐÓ CÓ AI KHAI GIỜ.

    Đo 01/12/2026 (`scripts/thu-lich-hom-nay.mts`): ngày đông nhất trong cả
    dữ liệu — 02/08/2026, 12 buổi — có ĐÚNG 0 buổi khai giờ. Cột `gio` mới
    thêm 13/11 và bắt đầu từ con số không, nên phần lớn ngày vẫn trống.

    Một cột toàn dấu gạch ngang chiếm chỗ mà không nói gì, lại còn khiến
    người đọc tưởng dữ liệu hỏng. Ngày nào chưa ai khai thì bỏ hẳn cột, tên
    khách lùi sát mép — vẫn đọc được, chỉ là không có giờ để xếp.
  */
  const coGio = buoi.some((b) => b.gio);

  return (
    <section className="card flex flex-col p-4 sm:p-5">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <h2 className="eyebrow">Lịch hôm nay</h2>
        <Link
          href="/quan-ly/lich"
          className="text-xs text-fg-muted underline underline-offset-2 transition hover:text-accent"
        >
          Cả lịch
        </Link>
      </div>

      {tong === 0 ? (
        <p className="mt-4 text-sm text-fg-muted">
          Hôm nay không có buổi nào.
          {ngayMai > 0 && ` Mai có ${ngayMai} buổi.`}
        </p>
      ) : (
        <>
          <ol className="mt-3 -mx-1">
            {buoi.map((b) => {
              const nhom = nhomCuaBuoi(b);
              return (
                <li key={b.id}>
                  <Link
                    /*
                      Buổi của hợp đồng thì đi thẳng vào hợp đồng — đó là chỗ
                      có mọi thứ về buổi ấy. Việc tự thêm (họp, giao hàng) thì
                      không có hợp đồng nào để vào, nên về trang Lịch. Người
                      không được xem hợp đồng cũng về trang Lịch — ở đó có đủ
                      buổi, giờ và việc của họ.
                    */
                    href={moHopDong && b.hopDongId ? `/quan-ly/hop-dong/${b.hopDongId}` : "/quan-ly/lich"}
                    className="flex items-start gap-3 rounded-md px-1 py-2 transition hover:bg-bg-soft"
                  >
                    {/*
                      Giờ dùng chữ số bảng (tabular-nums) và rộng cố định để mọi
                      hàng thẳng cột — một cột giờ so le rất mệt mắt.
                    */}
                    {coGio && (
                      <span className="w-11 shrink-0 pt-px text-xs tabular-nums text-fg-muted">
                        {b.gio ?? ""}
                      </span>
                    )}
                    {/*
                      Vạch màu thay cho chấm tròn: vạch cao bằng cả hàng nên
                      nó vừa là màu nhóm vừa là ranh giới giữa cột giờ và nội
                      dung, đỡ một đường kẻ.
                    */}
                    <span
                      className={`vach-lich mt-0.5 ${LOP_NHOM[nhom]}`}
                      aria-hidden
                    />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-medium">
                        {b.tenKhach?.trim() || "Chưa có tên"}
                      </span>
                      {(b.loai || b.cuaToi) && (
                        <span className="block truncate text-xs text-fg-faint">
                          {b.loai}
                          {b.cuaToi && (
                            <span className="font-medium text-[var(--accent-chu)]">
                              {b.loai ? " · " : ""}có việc của anh chị
                            </span>
                          )}
                        </span>
                      )}
                    </span>
                  </Link>
                </li>
              );
            })}
          </ol>

          <p className="mt-3 border-t border-line pt-3 text-xs text-fg-faint">
            {tong > buoi.length ? (
              <>
                Còn {tong - buoi.length} buổi nữa —{" "}
                <Link href="/quan-ly/lich" className="text-accent underline underline-offset-2">
                  xem cả lịch
                </Link>
                .
              </>
            ) : (
              <>Tất cả {tong} buổi của hôm nay.</>
            )}
            {ngayMai > 0 && ` Mai ${ngayMai} buổi.`}
          </p>
        </>
      )}
    </section>
  );
}
