import { tien } from "@/lib/constants";
import { ngayVN } from "@/lib/hopDongChung";
import { NutViec, type NhanVienGon } from "../../cong-viec/NutViec";
import { NutPhatSinh, NutXoaPhatSinh, type LoaiPhatSinh } from "./NutPhatSinh";
import { phatSinhCanDuyet } from "@/lib/phatSinh";
import { NutTachViec } from "./NutTachViec";
import { NutChiaViec } from "./NutChiaViec";
import { TenViec } from "../../_ui/TenViec";

/*
  ĐẦU VIỆC CỦA MỘT HỢP ĐỒNG — anh yêu cầu 20/11/2026.

  "Trong phần chi tiết hợp đồng cũng hãy hiển thị đầu việc và người được chia
  việc, nhận việc."

  Trước đó muốn biết nhà này ai chụp phải sang trang Đầu việc rồi lọc lại theo
  tên khách — mà trang đó xếp theo thời hạn, nên việc của cùng một nhà nằm rải
  khắp bảng.

  GOM THEO BUỔI, dùng `CongViec.lichChupId` (có từ 20/11). Hợp đồng hai ngày
  thì nhà gái một khối, nhà trai một khối, hậu kỳ một khối — đúng cách quản lý
  chia người: xong một buổi rồi mới tính buổi sau.

  Việc chép từ AppSheet không có `lichChupId` nên rơi cả vào khối cuối. Đó là
  giới hạn của dữ liệu cũ, không chữa được ở đây; khối ấy nói rõ "chưa gắn
  buổi" thay vì giả vờ chúng là việc hậu kỳ.
  (Từ 23/12/2026 trang cha đổi `lichChupId` của việc AppSheet sang buổi cùng
  tên với gói của nó khi ra đúng một buổi — xem `buoiHienCua` trong page.tsx.)

  Dùng lại `NutViec` của trang Đầu việc, không dựng ô chọn thứ hai: hai chỗ
  cùng gọi `giaoViecAction` vốn đã kiểm quyền và ghi nhật ký. Bản thứ hai là
  sớm muộn một bên quên mất một phép kiểm.
*/

export type ViecHopDong = {
  id: string;
  loai: string | null;
  lichChupId: string | null;
  /** null = người đang xem không được biết (chỉ quản lý thấy tiền công). */
  tienCong: number | null;
  /** Chữ tiền công đã định dạng ("12 tấm × 2.000đ = 24.000đ") — `chuTienCong`. Có thì thay con số trần. */
  chuTien?: string | null;
  nguoiPhuTrachMaNV: string | null;
  tenNguoiLam: string | null;
  trangThai: string | null;
  ngayHoanThanh: string | null;
  /** Việc đẻ thêm ngoài gói — anh yêu cầu 01/12/2026. */
  laPhatSinh: boolean;
  /** Phát sinh này đẻ ra từ đầu việc nào. null = của cả buổi. */
  viecGocId: string | null;
  /** Tiền khách trả thêm cho việc này. Chỉ quản lý thấy, như `tienCong`. */
  thuKhach: number | null;
  /** Thợ ghi tay mấy giờ tới mấy giờ — anh yêu cầu 02/12/2026. */
  ghiChu: string | null;
  /**
   * Số phần tách được (≥ 2) thì hiện nút Tách — anh chọn 01/01/2027.
   * null = không tách được hoặc người xem không phải quản lý.
   */
  tachDuoc?: number | null;
  /** Việc một phần chia đều được cho nhiều người — anh chọn 02/01/2027. Chỉ quản lý. */
  chiaDuoc?: boolean;
};

export type BuoiGon = {
  id: string;
  ngay: string | null;
  gio: string | null;
  loai: string | null;
};

export function KhoiViec({
  hopDongId,
  buoi,
  viec,
  nhanVien,
  quanTri,
  maToi,
  loaiPhatSinh,
}: {
  hopDongId: string;
  buoi: BuoiGon[];
  viec: ViecHopDong[];
  nhanVien: NhanVienGon[];
  quanTri: boolean;
  maToi: string | null;
  /** Danh mục việc phát sinh đang dùng. Rỗng thì không hiện nút thêm. */
  loaiPhatSinh: LoaiPhatSinh[];
}) {
  /* Việc của từng buổi, đúng thứ tự buổi trong lịch; còn lại dồn vào cuối. */
  const theoBuoi = buoi.map((b) => ({
    buoi: b,
    ds: viec.filter((v) => v.lichChupId === b.id),
  }));
  const coBuoi = new Set(buoi.map((b) => b.id));
  const conLai = viec.filter((v) => !v.lichChupId || !coBuoi.has(v.lichChupId));

  const chuaGiao = viec.filter((v) => !v.nguoiPhuTrachMaNV).length;

  return (
    <div className="mt-3 grid gap-3">
      {chuaGiao > 0 && (
        /*
          Câu quản lý mở hợp đồng ra để hỏi là "nhà này đủ người chưa", không
          phải đọc từng dòng — nên con số đứng trên đầu, trước mọi khối.
        */
        <p className="text-sm text-amber-800">
          <span className="font-medium tabular-nums">{chuaGiao}</span> việc chưa có người.
        </p>
      )}

      {theoBuoi.map(({ buoi: b, ds }) => (
        <Khoi
          key={b.id}
          nhan={[
            b.loai ?? "Buổi chụp",
            b.ngay ? ngayVN(b.ngay) : "chưa có ngày",
            b.gio ?? null,
          ]
            .filter(Boolean)
            .join(" · ")}
          ds={ds}
          nhanVien={nhanVien}
          quanTri={quanTri}
          maToi={maToi}
          trong="Buổi này chưa có đầu việc nào."
          hopDongId={hopDongId}
          lichChupId={b.id}
          loaiPhatSinh={loaiPhatSinh}
        />
      ))}

      {conLai.length > 0 && (
        <Khoi
          nhan={
            buoi.length > 0
              ? "Không thuộc buổi nào · hậu kỳ, hoặc chưa gắn buổi"
              : "Đầu việc của hợp đồng"
          }
          ds={conLai}
          nhanVien={nhanVien}
          quanTri={quanTri}
          maToi={maToi}
          hopDongId={hopDongId}
          lichChupId={null}
          loaiPhatSinh={loaiPhatSinh}
        />
      )}
    </div>
  );
}

function Khoi({
  nhan,
  ds,
  nhanVien,
  quanTri,
  maToi,
  trong,
  hopDongId,
  lichChupId,
  loaiPhatSinh,
}: {
  nhan: string;
  ds: ViecHopDong[];
  nhanVien: NhanVienGon[];
  quanTri: boolean;
  maToi: string | null;
  /** Câu hiện khi khối rỗng. Không truyền thì khối rỗng không vẽ ra. */
  trong?: string;
  hopDongId: string;
  lichChupId: string | null;
  loaiPhatSinh: LoaiPhatSinh[];
}) {
  /*
    Khối rỗng VẪN VẼ RA nếu thêm phát sinh được: buổi chưa có việc nào cũng là
    buổi có thể phát sinh thêm giờ, mà giấu cả khối đi thì không còn chỗ bấm.
  */
  if (ds.length === 0 && !trong && loaiPhatSinh.length === 0) return null;

  /*
    PHÁT SINH ĐỨNG DƯỚI ĐÚNG VIỆC ĐẺ RA NÓ — anh yêu cầu 01/12/2026.

    Trộn chung một danh sách phẳng thì một buổi bốn thợ, mỗi người một phát
    sinh, thành tám dòng ngang hàng nhau và không ai đọc ra tiền của ai. Tách
    ra đây chứ không lọc ở nơi gọi: nơi gọi chỉ biết "việc của buổi này",
    còn chuyện xếp cha con là chuyện của khối.
  */
  const conTheoGoc = new Map<string, ViecHopDong[]>();
  for (const v of ds) {
    if (!v.viecGocId) continue;
    const cu = conTheoGoc.get(v.viecGocId);
    if (cu) cu.push(v);
    else conTheoGoc.set(v.viecGocId, [v]);
  }
  /* Phát sinh có cha thì không đứng riêng nữa; cha bị xoá thì nó quay lại
     hàng chính, không biến mất. */
  const coTrongKhoi = new Set(ds.map((v) => v.id));
  const hangChinh = ds.filter((v) => !v.viecGocId || !coTrongKhoi.has(v.viecGocId));
  return (
    <div className="overflow-hidden rounded-md border border-line bg-bg-raised">
      <p className="border-b border-line bg-bg-soft px-4 py-2 text-[11px] tracking-wide text-fg-muted uppercase">
        {nhan}
        {ds.length > 0 && <span className="ml-2 tabular-nums opacity-70">{ds.length} việc</span>}
      </p>
      {ds.length === 0 ? (
        <p className="px-4 py-4 text-center text-sm text-fg-faint">{trong}</p>
      ) : (
        <div className="divide-y divide-line">
          {hangChinh.map((v) => (
            <div key={v.id} className="flex flex-wrap items-center gap-x-3 gap-y-2 px-4 py-2.5">
              <TenViec ten={v.loai ?? "—"} coNguoi={!!v.nguoiPhuTrachMaNV} lop="min-w-28 text-sm" />
              {/*
                Nhãn PHÁT SINH đứng ngay cạnh tên: đọc bảng này người ta cần phân
                biệt ngay việc trong gói với việc đẻ thêm, vì hai thứ đó khác nhau
                cả về tiền lẫn về chuyện có hỏi khách chưa.
              */}
              {v.laPhatSinh && (
                <span className="chip-phat-sinh">
                  phát sinh
                </span>
              )}
              {v.tienCong !== null && (
                <span className="text-xs text-fg-muted tabular-nums">{v.chuTien ?? `${tien(v.tienCong)}đ`}</span>
              )}
              {v.laPhatSinh && v.thuKhach !== null && v.thuKhach > 0 && (
                <span className="text-xs text-emerald-700 tabular-nums">
                  thu khách {tien(v.thuKhach)}đ
                </span>
              )}
              <span className="ml-auto flex flex-wrap items-center gap-2">
                {v.trangThai === "Đã làm" && v.ngayHoanThanh && (
                  <span className="text-xs text-fg-faint">xong {ngayVN(v.ngayHoanThanh)}</span>
                )}
                <NutViec
                  id={v.id}
                  nguoiPhuTrachMaNV={v.nguoiPhuTrachMaNV}
                  tenNguoiLam={v.tenNguoiLam}
                  trangThai={v.trangThai}
                  nhanVien={nhanVien}
                  quanTri={quanTri}
                  maToi={maToi}
                  canDuyet={phatSinhCanDuyet(v)}
                />
                {v.laPhatSinh && <NutXoaPhatSinh id={v.id} />}
                {v.tachDuoc ? <NutTachViec id={v.id} soLuong={v.tachDuoc} /> : null}
                {v.chiaDuoc ? <NutChiaViec id={v.id} /> : null}
                {/* Việc trong gói mới đẻ phát sinh được — xem phép chặn ở action. */}
                {!v.laPhatSinh && (
                  <NutPhatSinh
                    hopDongId={hopDongId}
                    lichChupId={lichChupId}
                    loai={loaiPhatSinh}
                    viecGocId={v.id}
                    tenViecGoc={v.loai}
                  />
                )}
              </span>

              {/*
                Phát sinh của việc này, thụt vào và có vạch nối bên trái: nhìn là
                biết nó thuộc hàng trên chứ không phải một việc ngang hàng.
              */}
              {(conTheoGoc.get(v.id) ?? []).map((c) => (
                <div
                  key={c.id}
                  className="flex w-full flex-wrap items-center gap-x-3 gap-y-1 border-l-2 border-accent/30 pl-3 ml-1 text-sm"
                >
                  <TenViec ten={c.loai ?? "—"} coNguoi={!!c.nguoiPhuTrachMaNV} />
                  <span className="chip-phat-sinh">
                    phát sinh
                  </span>
                  {c.tienCong !== null && (
                    <span className="text-xs text-fg-muted tabular-nums">{c.chuTien ?? `${tien(c.tienCong)}đ`}</span>
                  )}
                  {c.thuKhach !== null && c.thuKhach > 0 && (
                    <span className="text-xs text-emerald-700 tabular-nums">
                      thu khách {tien(c.thuKhach)}đ
                    </span>
                  )}
                  <span className="ml-auto flex flex-wrap items-center gap-2">
                    <NutViec
                      id={c.id}
                      nguoiPhuTrachMaNV={c.nguoiPhuTrachMaNV}
                      tenNguoiLam={c.tenNguoiLam}
                      trangThai={c.trangThai}
                      nhanVien={nhanVien}
                      quanTri={quanTri}
                      maToi={maToi}
                      canDuyet={phatSinhCanDuyet(c)}
                    />
                    <NutXoaPhatSinh id={c.id} />
                  </span>
                  {/* Ghi chú chiếm trọn hàng dưới, không chen vào hàng tiền. */}
                  {c.ghiChu && (
                    <span className="w-full text-xs whitespace-pre-line text-fg-muted">
                      {c.ghiChu}
                    </span>
                  )}
                </div>
              ))}
            </div>
          ))}
        </div>
      )}
      <NutPhatSinh hopDongId={hopDongId} lichChupId={lichChupId} loai={loaiPhatSinh} />
    </div>
  );
}
