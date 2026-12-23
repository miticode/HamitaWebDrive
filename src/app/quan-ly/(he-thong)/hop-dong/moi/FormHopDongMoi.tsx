"use client";

import { useCallback, useEffect, useMemo, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { tien } from "@/lib/constants";
import { docTien } from "@/lib/studioNoiBo";
import { LOAI_DICH_VU, TEN_LOAI, laLoaiDichVu } from "@/lib/dichVuChung";
import { loaiBuoiGoiY, soBuoiCuaGoi } from "@/lib/goiNhieuNgay";
import { MA_ALBUM, ganNhieuMa, type MaAlbum } from "@/lib/maAlbum";
import {
  BUOC_MOI_LAP,
  CAC_BUOC,
  HINH_THUC_THU,
  LOAI_DV_HD,
  LOAI_LICH,
  LY_DO_TRONG_NGAY,
  NOI_DUNG_THU,
  ngayVN,
  type DongDichVuMoi,
  type DongThuMoi,
} from "@/lib/hopDongChung";
import { khachTheoSoAction, lapHopDongAction, timKhachAction, type KhachTim } from "../../../actionsHopDong";
import { useTimTuDong } from "@/components/useTimTuDong";
import { ChonDichVu, Hang, Khung, O, type DichVuGon, type GiaGon } from "../ChonDichVu";
import { KhoiMaAlbum } from "./KhoiMaAlbum";
import { KhoiDauViec, type BuoiChon } from "./KhoiDauViec";
import { KhoiLichChup, boPhanForm, dongLichTrang, laBuoiCua, taoUid, type DongLichForm } from "./KhoiLichChup";
import { chuanTenBuoi } from "@/lib/viecLich";
import { ONgay } from "@/components/ONgayGio";

/** Dòng dịch vụ trong form: thêm `uid` để lịch và đầu việc trỏ về nó — xem `DongLichForm`. */
type DongForm = DongDichVuMoi & { uid: string };

/**
 * Form lập hợp đồng — một trang đi từ khách tới đầu việc, đúng thứ tự nhân
 * viên vẫn làm bên AppSheet: chọn khách → loại hợp đồng → các dòng dịch vụ →
 * cọc → lịch chụp → đầu việc.
 *
 * Tiền hiện ở đây chỉ để NGƯỜI LẬP nhìn. Con số ghi vào database do máy chủ
 * cộng lại trong `kiemHopDongMoi` — hai bên dùng chung một hàm nên không lệch,
 * mà máy chủ vẫn không phải tin con số trình duyệt gửi lên.
 */
export function FormHopDongMoi({
  dichVu,
  giaHangMuc,
  luotDung,
  homNay,
  laQuanLy,
  tenNguoiLap,
  cacBuoc = CAC_BUOC,
  loaiBuoi,
  danhMuc,
  taiKhoan,
  boMa = MA_ALBUM,
  onThoi,
  onXong,
  tuLich,
}: {
  /**
   * LẬP TỪ MỘT VIỆC TỰ THÊM TRÊN LỊCH — anh yêu cầu 23/12/2026: khách hẹn chụp
   * mà chưa có hợp đồng thì ghi vào lịch trước, chốt rồi bấm "Lập hợp đồng"
   * ngay ở việc đó. Ngày, giờ chảy vào buổi đầu tiên của gói chọn đầu tiên;
   * lưu xong việc tự thêm tự gỡ khỏi lịch (`lapHopDongAction`).
   */
  tuLich?: { id: string; ngay: string | null; gio: string | null; tieuDe: string | null; ghiChu: string | null };
  dichVu: DichVuGon[];
  giaHangMuc: GiaGon[];
  /** maDV → số lần đã dùng trong hợp đồng; để danh sách bày sẵn xếp hay-dùng-trước. */
  luotDung?: Record<string, number>;
  homNay: string;
  /**
   * Mười tám bước, đọc từ bảng `BuocHopDong` (đợt 6). Mặc định là bảng cứng
   * `CAC_BUOC` — ô chọn không được phép rỗng dù bảng kia chưa chép.
   */
  cacBuoc?: readonly string[];
  /**
   * Loại buổi chụp, đọc từ bảng `LoaiBuoi` (anh yêu cầu 18/11/2026).
   *
   * Thiếu thì dùng bảng cứng `LOAI_LICH` — y như `cacBuoc`. Ô chọn không bao
   * giờ được phép rỗng, kể cả khi chưa ai nhập gì vào bảng mới.
   */
  loaiBuoi?: readonly { ten: string; maAlbum: string | null }[];
  /**
   * Ba danh mục nhỏ đọc từ bảng `DanhMuc` (anh yêu cầu 18/11/2026).
   * Thiếu thì dùng bảng cứng — ô chọn không bao giờ được phép rỗng.
   */
  danhMuc?: { loaiHopDong: string[]; hinhThucThu: string[]; noiDungThu: string[]; lyDoTrongNgay?: string[] };
  /**
   * SỐ TÀI KHOẢN CỦA TIỆM, đọc từ bảng `ThongTinStudio` — anh yêu cầu
   * 02/12/2026 ("nếu chọn cọc thì hãy cho chọn cọc vào số tài khoản nào").
   *
   * KHÔNG có bảng cứng đỡ lưng như `cacBuoc` hay `boMa`: số tài khoản là
   * thứ chỉ tiệm biết, bịa một dãy số vào ô chọn là mời người ta chuyển tiền
   * sai chỗ. Chưa khai số nào thì ô không mọc ra — xem `dsTaiKhoan`.
   */
  taiKhoan?: string[];
  /**
   * Bộ mã album, đọc từ bảng `MaAlbum` (anh yêu cầu 19/11/2026).
   * Thiếu thì dùng bộ cứng — ô chọn không bao giờ được phép rỗng.
   */
  boMa?: readonly MaAlbum[];
  /** Quản lý lập phiếu thu thì ghi thẳng "đã thu"; sale thì phiếu nằm chờ duyệt. */
  laQuanLy: boolean;
  tenNguoiLap: string;
  /**
   * Bấm "Thôi" thì làm gì. Để trống = quay về danh sách hợp đồng (trang riêng);
   * trong cửa sổ bật lên thì truyền hàm đóng cửa sổ vào đây.
   */
  onThoi?: () => void;
  /**
   * Lưu xong thì làm gì. Để trống = đi thẳng sang trang hợp đồng vừa lập;
   * trong cửa sổ bật lên thì đóng cửa sổ trước rồi mới đi.
   */
  onXong?: (id: string) => void;
}) {
  const router = useRouter();
  const [dangLuu, start] = useTransition();
  const [loi, setLoi] = useState<string | null>(null);

  // ── Khách ───────────────────────────────────────────────────────────────
  const [khachCu, setKhachCu] = useState<KhachTim | null>(null);
  const [tuKhoa, setTuKhoa] = useState("");
  /*
    Tìm ngay khi gõ (anh yêu cầu 22/12/2026), thay cho nút "Tìm". Ba ký tự trở
    lên mới hỏi — đúng ngưỡng `timKhachAction` đang chặn ở máy chủ.
  */
  const { ketQua, dangTim, go: timKhach, datLai: xoaKetQuaTim } = useTimTuDong(timKhachAction, { toiThieu: 3 });
  const [khachMoi, setKhachMoi] = useState({ ten: "", soDienThoai: "", tinh: "", ghiChu: "" });

  // ── Hợp đồng ────────────────────────────────────────────────────────────
  const [tenKhach, setTenKhach] = useState("");
  /*
    TÊN HỢP ĐỒNG CHÉP Y CHANG TÊN KHÁCH — anh chốt 15/11/2026.

    Cờ này nhớ "người dùng đã tự gõ vào ô tên hợp đồng chưa". Chưa gõ thì ô
    tên hợp đồng bám theo ô tên khách từng ký tự; gõ rồi thì thôi bám, vì
    hợp đồng cưới hay ghi "Minh Trí & Thuỳ Dung" trong khi ô khách chỉ có
    một người đứng tên.

    Bẫy của bản cũ (`if (!tenKhach.trim())`): nó chép đúng MỘT lần. Gõ "M"
    thì chép được "M", tới ký tự thứ hai `tenKhach` đã có chữ nên điều kiện
    tắt — tên hợp đồng kẹt ở một chữ cái. Phải nhớ Ý ĐỊNH của người dùng,
    không suy ra từ ô có rỗng hay không.

    Xoá trắng ô tên hợp đồng là quay về bám tiếp — đó là cách rút lại ý định
    mà không cần thêm nút nào.
  */
  const [tenTuGo, setTenTuGo] = useState(false);
  const [loaiDV, setLoaiDV] = useState<string>(LOAI_DV_HD[1]);
  /*
    Ngày lập = hôm nay, KHÔNG sửa được (anh chốt 14/11/2026).

    Đây là dấu thời gian của tờ hợp đồng, không phải ô để điền. Máy chủ chốt
    lại lần nữa lúc lưu (`lapHopDongAction`), nên giá trị ở đây chỉ để nhìn và
    để làm ngày mặc định cho phiếu thu đầu tiên.
  */
  const ngayDat = homNay;
  const [diaChi, setDiaChi] = useState("");
  const [ghiChu, setGhiChu] = useState(tuLich?.ghiChu ?? "");
  const [khuyenMai, setKhuyenMai] = useState(0);
  /*
    Ngày giờ của việc trên lịch, dùng ĐÚNG MỘT LẦN cho gói chọn đầu tiên. Ref
    chứ không phải state: nó chỉ là thứ để rót vào, đổi nó không phải vẽ lại.
  */
  const goiYLich = useRef(tuLich?.ngay ? { ngay: tuLich.ngay, gio: tuLich.gio ?? "" } : null);
  /** null = chưa ai đụng vào ô trạng thái, để web tự đoán theo ngày chụp. */
  const [ttTuChon, setTtTuChon] = useState<string | null>(null);
  const [moHetBuoc, setMoHetBuoc] = useState(false);

  /*
    BA BƯỚC — anh yêu cầu 18/11/2026 ("form lập dài quá, gom lại thành các
    bước đi").

    Chia theo đúng mạch người lập vẫn làm: ai là khách → mua gì, trả bao
    nhiêu → chụp khi nào, album tên gì. Mỗi bước vừa một màn hình, không phải
    cuộn qua tám khối mới tới nút Lưu.

    KHÔNG ÉP THỨ TỰ. Bấm số nào cũng nhảy thẳng tới bước đó, và nút "Lập hợp
    đồng" nằm ở thanh dưới nên bấm được từ bất cứ bước nào. Hợp đồng khách lẻ
    chỉ có một dòng dịch vụ thì không việc gì bắt đi hết ba bước. Bước ở đây
    là cách CHIA MÀN HÌNH, không phải cái khoá.
  */
  const [buoc, setBuoc] = useState(1);

  // ── Các dòng ────────────────────────────────────────────────────────────
  const [dong, setDong] = useState<DongForm[]>([]);
  const [thu, setThu] = useState<DongThuMoi[]>([
    { soTien: 0, hinhThuc: HINH_THUC_THU[0], taiKhoan: "", noiDung: NOI_DUNG_THU[0], ngayThu: homNay, ghiChu: "" },
  ]);
  const [lich, setLich] = useState<DongLichForm[]>([]);
  /** Đầu việc người lập bỏ tick — lưu theo khoá dòng|tên việc. */
  const [boViec, setBoViec] = useState<Set<string>>(new Set());
  /*
    Buổi người lập TỰ ĐỔI cho một đầu việc, đè lên buổi khai sẵn ở bảng giá.
    Chỉ chứa việc đã đụng tới — việc chưa đụng thì theo gợi ý, nên sửa bảng
    giá ở trang Dịch vụ là mọi hợp đồng sau tự theo.
  */
  const [buoiViec, setBuoiViec] = useState<Map<string, string>>(new Map());
  /*
    ĐẦU VIỆC THÊM TAY — anh yêu cầu 20/11/2026.

    Vì sao cần: 924/1.020 dịch vụ chưa khai bảng giá hạng mục nào, chọn phải
    một gói như vậy là hợp đồng không sinh được việc nào cả. Và ngay cả gói đã
    khai cũng gặp việc phát sinh — đo 20/11 trên dữ liệu AppSheet: 607 dòng
    việc gõ tay kiểu "Chụp nhà gái", "Chụp nhà trai", "Chụp lễ tối", ba tên
    không hề có trong bảng giá nào.

    Gửi lên với `dong: -1` — cố ý không thuộc dòng dịch vụ nào.
  */
  const [viecTay, setViecTay] = useState<{ loai: string; donGia: string; buoi: string }[]>([]);

  const giaTheoDV = useMemo(() => {
    const m = new Map<string, GiaGon[]>();
    for (const g of giaHangMuc) m.set(g.dichVuId, [...(m.get(g.dichVuId) ?? []), g]);
    return m;
  }, [giaHangMuc]);

  /*
    Đầu việc gợi ý theo BẢNG GIÁ HẠNG MỤC của từng dịch vụ — đúng cách AppSheet
    sinh việc khi lập hợp đồng. Chỉ 96/1.018 dịch vụ có bảng giá này, nên dòng
    nào không có thì đơn giản là không sinh việc, không phải lỗi.

    Tên việc lấy thẳng tên hạng mục ("PHOTO", "Makeup", "Photoshop"…). Bên
    AppSheet tên việc đôi khi khác tên hạng mục ("CHỤP TIỆC" cho hạng mục
    "PHOTO") — quy tắc đổi tên đó không đoán ra được từ dữ liệu (đo 21/09: chỉ
    121/380 việc trùng tên hạng mục), nên web ghi tên hạng mục và để người lập
    sửa nếu muốn.
  */
  /*
    MÃ ALBUM — anh chốt 18/11/2026.

    Web tự suy từ hai nguồn: mã gắn trên dịch vụ, và loại buổi trong lịch
    (nhà gái ra HER, Đính Hôn ra ĐH…). Nhưng đo 325 dòng dùng mấy gói "NGÀY
    CƯỚI/HỎI 1 NGÀY" thì chỉ 215 ca suy ra được — 34% còn lại lịch chỉ ghi
    "Ngày chụp" chung chung, mà chính gói đó dùng cho cả cưới lẫn đám hỏi.

    Nên gợi ý sẵn, rồi để người lập sửa. Họ đang ngồi với khách, họ biết.

    `maTuGo === null` nghĩa là CHƯA AI ĐỤNG VÀO, cứ theo gợi ý. Khác hẳn
    mảng rỗng — mảng rỗng là cố ý không gắn mã nào. Gộp hai cái đó lại thì
    người cố tình bỏ hết mã sẽ thấy nó tự mọc lại.
  */
  /* Danh sách cho ô chọn, và bảng tra mã — cùng một nguồn. */
  const dsLoai = useMemo(
    () => (loaiBuoi && loaiBuoi.length > 0 ? loaiBuoi : LOAI_LICH.map((ten) => ({ ten, maAlbum: null }))),
    [loaiBuoi],
  );
  const loaiDau = dsLoai[0]?.ten ?? LOAI_LICH[0];
  const dsLoaiHD = danhMuc?.loaiHopDong?.length ? danhMuc.loaiHopDong : [...LOAI_DV_HD];
  const dsHinhThuc = danhMuc?.hinhThucThu?.length ? danhMuc.hinhThucThu : [...HINH_THUC_THU];
  const dsNoiDung = danhMuc?.noiDungThu?.length ? danhMuc.noiDungThu : [...NOI_DUNG_THU];
  const dsTaiKhoan = taiKhoan ?? [];
  const dsLyDo = danhMuc?.lyDoTrongNgay?.length ? danhMuc.lyDoTrongNgay : [...LY_DO_TRONG_NGAY];
  const maTheoLoai = useMemo(() => {
    const m = new Map<string, string>();
    for (const l of dsLoai) if (l.maAlbum) m.set(l.ten.trim().toLowerCase(), l.maAlbum);
    return m;
  }, [dsLoai]);

  const maGoiY = useMemo(() => {
    const tu = [
      ...lich.map((l) => maTheoLoai.get((l.loai ?? "").trim().toLowerCase()) ?? null),
    ].filter((m): m is string => !!m);
    return [...new Set(tu)];
    /*
      Chỉ `lich` và `maTheoLoai`. `dong` với `dichVu` là vết của bản cũ, hồi
      mã album còn đoán từ dòng dịch vụ; từ khi đoán theo loại buổi thì giữ
      chúng ở đây chỉ làm phép tính chạy lại mỗi lần người lập gõ một chữ vào
      dòng dịch vụ.
    */
  }, [lich, maTheoLoai]);
  const [maTuGo, setMaTuGo] = useState<string[] | null>(null);
  const maAlbum = maTuGo ?? maGoiY;
  const tenAlbumXem = maAlbum.length > 0 ? ganNhieuMa(tenKhach || "tên khách", maAlbum, boMa) : tenKhach || "tên khách";

  const doiMa = (m: string) =>
    setMaTuGo(maAlbum.includes(m) ? maAlbum.filter((x) => x !== m) : [...maAlbum, m]);

  /*
    HAI HÀM NÀY PHẢI ĐỨNG TRƯỚC `viecGoiY` — nó gọi `viTriLich` ngay trong
    thân `useMemo`, mà `useMemo` chạy ngay lúc render. Khai sau là lỗi
    "Cannot access before initialization" ngay lần dựng đầu tiên.
  */
  const soBuoiCuaDong = useCallback(
    (d: DongDichVuMoi): number => {
      const dv = dichVu.find((x) => x.id === d.dichVuId);
      const gan = dv?.buoi?.length ?? 0;
      /* Gói một buổi chiếm đúng một buổi dù khai bao nhiêu loại. */
      if (gan > 0) return dv?.motBuoi ? 1 : gan;
      return soBuoiCuaGoi(d.tenDV) >= 2 ? soBuoiCuaGoi(d.tenDV) : 0;
    },
    [dichVu],
  );
  /**
   * Vị trí trong lịch của buổi thứ `k` (đếm từ 0) thuộc dòng dịch vụ `uidDong`;
   * -1 nếu buổi đó đã bị bỏ.
   *
   * Tìm theo `chu` + `k` ghi trên dòng lịch, KHÔNG cộng dồn số buổi của các
   * dòng đứng trước như bản cũ — cộng dồn là lệch ngay khi bỏ một dòng (xem
   * `DongLichForm`).
   *
   * `useCallback` vì `viecGoiY` gọi nó trong thân `useMemo`.
   */
  const viTriBuoi = useCallback(
    (uidDong: string, k: number): number => lich.findIndex((l) => laBuoiCua(l, uidDong, k)),
    [lich],
  );

  /*
    ĐẦU VIỆC GỢI Ý, MỖI VIỆC MANG THEO BUỔI CỦA NÓ — anh chốt 20/11/2026.

    `g.buoiThu` là buổi thứ mấy CỦA GÓI (1, 2…), còn `buoi` gửi lên máy chủ
    là dòng thứ mấy TRONG LỊCH của cả hợp đồng. Hai con số khác nhau khi hợp
    đồng có nhiều dòng dịch vụ: gói thứ hai mà bảo "buổi 1" thì nó là dòng
    lịch thứ ba, không phải thứ nhất. `viTriBuoi` là chỗ dời đó.

    Khoá phải có CHỈ SỐ HẠNG MỤC (`j`): gói LUXURY khai "Dựng phim TT
    250.000" hai lần, khoá cũ (dòng|tên|giá) cho ra hai khoá y hệt nhau, bỏ
    tick một cái là mất luôn cái kia.
  */
  const viecGoiY = useMemo(
    () =>
      dong.flatMap((d, i) => {
        return (d.dichVuId ? (giaTheoDV.get(d.dichVuId) ?? []) : []).map((g, j) => {
          /* Buổi đã bị bỏ, hoặc gói khai nhiều buổi hơn lịch đang có, thì bỏ gắn. */
          const vt = g.buoiThu === null ? -1 : viTriBuoi(d.uid, g.buoiThu - 1);
          const buoi = vt >= 0 ? lich[vt].uid : null;
          return {
            /*
              Khoá theo `uid` dòng dịch vụ, không theo vị trí `i` — bỏ một dòng
              phía trên là vị trí dồn lên, và dấu "bỏ tick", "đổi buổi" của
              dòng này sẽ dính sang dòng kế (sửa 21/12/2026).
            */
            khoa: `${d.uid}|${j}|${g.hangMuc ?? ""}`,
            dong: i,
            loai: g.hangMuc?.trim() || "Việc",
            donGia: g.donGia,
            soLuong: d.soLuong,
            /* Việc của một buổi thì hạn là NGÀY BUỔI ĐÓ, không phải ngày của dòng dịch vụ. */
            thoiHan: (vt >= 0 ? lich[vt].ngay : "") || d.ngayChup,
            tenDV: d.tenDV,
            buoi,
          };
        });
      }),
    [dong, giaTheoDV, lich, viTriBuoi],
  );

  /** Vị trí của một buổi theo `uid`; -1 nếu buổi đó không còn. */
  const viTriUid = (uid: string | null): number => (uid ? lich.findIndex((l) => l.uid === uid) : -1);

  /** Buổi thật sự của một việc: người lập đổi rồi thì theo họ, chưa thì theo bảng giá. */
  const buoiCua = (v: { khoa: string; buoi: string | null }): string | null => {
    const tay = buoiViec.get(v.khoa);
    const uid = tay === undefined ? v.buoi : tay || null;
    /* Buổi người lập chọn mà sau đó bị bỏ thì về "làm sau", không trỏ vào khoảng trống. */
    return viTriUid(uid) >= 0 ? uid : null;
  };

  /*
    Buổi của một việc thêm tay. Lịch đúng MỘT buổi thì ô chọn ẩn đi (anh chốt
    20/11) và mọi việc thuộc buổi ấy — kể cả việc thêm lúc lịch còn trống, mà
    bản cũ để kẹt ở "làm sau" không có ô nào để đổi.
  */
  const buoiViecTay = (v: { buoi: string }): string | null =>
    lich.length === 1 ? lich[0].uid : viTriUid(v.buoi) >= 0 ? v.buoi : null;

  /** Các buổi cho ô chọn: "Buổi 2 · nhà trai 24/11". */
  const dsBuoi: BuoiChon[] = lich.map((l, i) => ({
    uid: l.uid,
    ngay: l.ngay,
    nhan: `Buổi ${i + 1} · ${l.loai}${l.ngay ? ` ${ngayVN(l.ngay)}` : " (chưa có ngày)"}`,
  }));

  /** Bao nhiêu việc (còn tick) đang trỏ vào một buổi — để nút Bỏ buổi hỏi lại. */
  const soViecCuaBuoi = (uid: string): number =>
    viecGoiY.filter((v) => !boViec.has(v.khoa) && buoiCua(v) === uid).length +
    viecTay.filter((v) => v.loai.trim() && buoiViecTay(v) === uid).length;

  /*
    Trạng thái tự nhảy theo việc ĐÃ CÓ NGÀY CHỤP hay chưa — đúng hai bước hợp
    đồng mới lập hay đứng bên AppSheet. Người lập chọn tay một lần thì từ đó
    web thôi đoán, không giật lại lựa chọn của họ mỗi lần thêm dòng.
  */
  /* Có ngày chụp chưa — tính cả lịch, vì gói nhiều ngày để ngày ở bên lịch. */
  const coNgayChup = dong.some((d) => d.ngayChup) || lich.some((l) => l.ngay);
  const trangThai = ttTuChon ?? (coNgayChup ? BUOC_MOI_LAP[1] : BUOC_MOI_LAP[0]);

  const thanhTien = dong.reduce((s, d) => s + Math.round(d.donGia * d.soLuong), 0);
  const tongTien = Math.max(0, thanhTien - khuyenMai);
  const daThu = thu.reduce((s, t) => s + (t.soTien || 0), 0);

  const ngayChupChuaCoLich = useMemo(() => {
    const daCo = new Set(lich.map((l) => l.ngay));
    return [...new Set(dong.map((d) => d.ngayChup).filter((n) => n && !daCo.has(n)))].sort();
  }, [dong, lich]);

  /*
    BÁO TRÙNG SỐ ĐIỆN THOẠI — anh yêu cầu 21/12/2026. Xem `khachTheoSoAction`.

    Hỏi máy chủ khi người lập NGỪNG GÕ 400ms, không phải mỗi phím: số điện
    thoại mười chữ số mà hỏi mười lần thì chín lần là hỏi một số dở dang.
    Câu trả lời về muộn cho một số đã bị sửa tiếp thì bỏ (`daHuy`).
  */
  /* Giữ kèm SỐ ĐÃ HỎI: số trong ô đổi rồi thì kết quả cũ tự thôi hiện, không phải xoá tay. */
  const [traSo, setTraSo] = useState<{ so: string; k: Awaited<ReturnType<typeof khachTheoSoAction>> } | null>(null);
  const soMoi = khachMoi.soDienThoai.replace(/[^\d+]/g, "");
  const trungSo = !khachCu && traSo?.so === soMoi ? traSo.k : null;
  useEffect(() => {
    if (khachCu || soMoi.length < 8) return;
    let daHuy = false;
    const hen = setTimeout(async () => {
      const k = await khachTheoSoAction(soMoi);
      if (!daHuy) setTraSo({ so: soMoi, k });
    }, 400);
    return () => {
      daHuy = true;
      clearTimeout(hen);
    };
  }, [soMoi, khachCu]);

  const chonKhach = (k: KhachTim) => {
    setKhachCu(k);
    xoaKetQuaTim();
    setTuKhoa("");
    if (!tenTuGo) setTenKhach(k.ten);
  };

  const doiDong = (i: number, sua: Partial<DongDichVuMoi>) =>
    setDong((ds) => ds.map((d, j) => (i === j ? { ...d, ...sua } : d)));

  /** Loại của buổi thứ `k` mà dịch vụ khai sẵn — để dựng lại buổi đã bị bỏ. */
  const loaiBuoiCua = (d: DongForm, k: number): string =>
    dichVu.find((x) => x.id === d.dichVuId)?.buoi?.[k] ?? loaiDau;

  /**
   * Đặt ngày cho buổi thứ `k` của dòng dịch vụ `d` — gọi từ ô "Ngày chụp k"
   * trên dòng dịch vụ.
   *
   * Ghi thẳng vào dòng lịch của buổi đó, vì mấy ô trên kia chính là cửa sổ
   * nhìn vào lịch chứ không phải một bản sao. Buổi đã bị bỏ thì dựng lại,
   * đúng loại dịch vụ khai: người lập có thể đã bấm Bỏ rồi mới quay lên điền.
   */
  const datNgayBuoi = (d: DongForm, k: number, ngay: string) =>
    setLich((ds) => {
      const vt = ds.findIndex((l) => laBuoiCua(l, d.uid, k));
      if (vt >= 0) return ds.map((l, j) => (j === vt ? { ...l, ngay } : l));
      return [...ds, { ...dongLichTrang(loaiBuoiCua(d, k)), ngay, chu: d.uid, k }];
    });

  /*
    Dòng gửi lên máy chủ: gói nhiều ngày lấy NGÀY ĐẦU trong lịch làm `ngayChup`.

    Cột `ngayChup` của dòng chi tiết chỉ chứa được một ngày, mà gói hai ngày có
    hai buổi — buổi thứ hai sống ở bảng Lịch chụp, nơi vốn dành cho từng buổi.
    Tính ở đây thay vì giữ thêm một state nữa: hai state cùng nói về một ngày
    là sớm muộn cũng lệch nhau.
  */
  const dongDeLuu = (): DongDichVuMoi[] =>
    dong.map(({ uid, ...d }) =>
      soBuoiCuaDong(d) > 0 ? { ...d, ngayChup: lich[viTriBuoi(uid, 0)]?.ngay ?? d.ngayChup } : d,
    );

  /*
    MỘT DÒNG DỊCH VỤ CHIẾM MẤY DÒNG LỊCH, VÀ TỪ ĐÂU — anh chỉ ra 18/11/2026
    ("ở trên a đã chọn ngày chụp mà ở dưới lịch chụp k tự lấy theo").

    Lỗ của bản trước: ô ngày trên dòng dịch vụ chỉ nối thẳng vào lịch khi gói
    có TỪ HAI BUỔI trở lên. Gói một buổi — kể cả gói đã gắn sẵn buổi chụp như
    "GÓI ẢNH CỔNG BASIC1" — vẫn dùng ô ngày riêng, không dính gì tới dòng lịch
    bên dưới. Người lập điền ngày ở trên rồi phải bấm thêm một nút nữa mới
    thấy nó xuống lịch.

    Giờ: dịch vụ nào CÓ BUỔI GẮN SẴN thì ô ngày của nó chính là ô ngày của
    dòng lịch tương ứng, dù chỉ một buổi. Dịch vụ không gắn gì và tên cũng
    không nói nhiều ngày thì giữ ô ngày riêng như cũ — trang phục, sản phẩm
    không sinh buổi chụp nào.
  */
  /*
    Nhãn ô ngày của buổi đơn: nói rõ nó là buổi nào.

    Loại nào đã bắt đầu bằng "Ngày" thì dùng thẳng, không thì thêm chữ "Ngày"
    phía trước — nếu không sẽ ra "NGÀY NGÀY CHỤP", đúng thứ hiện lên lúc thử
    18/11.
  */
  const nhanNgay = (loai: string | undefined): string => {
    const t = (loai ?? "").trim();
    if (!t) return "Ngày chụp";
    return /^ngày\s/i.test(t) ? t : `Ngày ${t}`;
  };

  /*
    CUỘN TỚI DÒNG VỪA THÊM — anh chỉ ra 14/11/2026 ("kéo xuống dưới mới thấy
    cái đã chọn").

    Cửa sổ chọn đóng lại đã giải quyết phần lớn, nhưng hợp đồng cưới hay có
    năm bảy dòng; dòng mới luôn nằm cuối, nên vẫn khuất dưới màn hình. Đây là
    lần DUY NHẤT web tự cuộn giùm — và chỉ khi số dòng TĂNG, để bỏ một dòng
    không giật người ta đi đâu cả.
  */
  const soDongCu = useRef(0);
  const dongCuoi = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (dong.length > soDongCu.current) {
      dongCuoi.current?.scrollIntoView({ block: "nearest", behavior: "smooth" });
    }
    soDongCu.current = dong.length;
  }, [dong.length]);

  /*
    GÓI NHIỀU NGÀY TỰ SINH ĐỦ DÒNG LỊCH — anh yêu cầu 15/11/2026.

    "Gói tiệc cưới 2 ngày" là hai buổi: nhà gái một buổi, nhà trai một buổi.
    Trước đây người lập phải tự bấm "Thêm dòng lịch" hai lần rồi tự chọn loại;
    quên thì hợp đồng chỉ có một buổi, và album trên Drive cũng chỉ ra một cái
    thay vì HER và HIS.

    KHÔNG BAO GIỜ ĐỘNG VÀO DÒNG NGƯỜI TA ĐÃ ĐIỀN. Chỉ hai việc:
      · dòng nào còn trắng tinh thì điền giúp loại buổi,
      · thiếu bao nhiêu dòng thì thêm bấy nhiêu.
    Dòng đã có ngày, có ghi chú thì giữ nguyên — kể cả khi loại của nó khác
    gợi ý, vì người lập biết nhà đó chụp gì hơn bảng giá.
  */
  const sinhLichChoGoi = (dv: DichVuGon, uidDong: string, ngayLich: { ngay: string; gio: string } | null = null) => {
    /* Buổi đầu của gói nhận ngày giờ của việc trên lịch, nếu buổi đó còn trống ngày. */
    const rot = (l: DongLichForm, k: number): DongLichForm =>
      ngayLich && k === 0 && !l.ngay ? { ...l, ngay: ngayLich.ngay, gio: l.gio || ngayLich.gio } : l;
    /*
      MỖI BUỔI GHI RÕ NÓ LÀ BUỔI THỨ MẤY CỦA DÒNG NÀO (`chu`, `k`) — 21/12/2026,
      xem `DongLichForm`. Hai cách chọn loại buổi dưới đây giữ nguyên ý cũ.
    */
    /*
      BUỔI GẮN SẴN TRÊN DỊCH VỤ ĐI TRƯỚC — anh yêu cầu 18/11/2026.

      Người bán đã nói thẳng gói này gồm những buổi nào thì không việc gì phải
      đoán nữa. Phép đoán cũ (số buổi đọc từ tên "2 ngày", loại buổi dò regex
      trong phần chi tiết) chỉ giữ cho những dịch vụ CHƯA gắn — đo 18/11: nó
      đoán ra 7/95 gói, đúng với GTC2DAY nhưng chịu thua mọi gói khác.
    */
    const trangTinh = (l: DongLichForm) => !l.chu && !l.ngay && !l.gio && !l.ghiChu && l.loai === loaiDau;
    /*
      GÓI MỘT BUỔI — anh chốt 23/12/2026 (gói quay truyền thống khai mười loại
      buổi, bản cũ đẻ ra mười dòng lịch). Gói chỉ cần MỘT buổi thuộc một trong
      các loại đã khai: có sẵn buổi đúng loại mà dòng khác CÙNG GÓI chưa dùng
      thì mượn nó (thợ quay đi cùng buổi với thợ chụp); chưa có thì tạo đúng
      một dòng, loại đầu tiên trong danh sách — người lập đổi loại được.
    */
    if (dv.motBuoi && dv.buoi && dv.buoi.length > 0) {
      const dsLoai = dv.buoi;
      const dauTien = dsLoai[0];
      const goiCuaDongMot = new Map(dong.map((x) => [x.uid, x.dichVuId]));
      const cungGoi = (uid?: string) => !!uid && goiCuaDongMot.get(uid) === dv.id;
      setLich((ds) => {
        const moi = [...ds];
        /*
          Mượn theo THỨ TỰ ƯU TIÊN của gói, không theo thứ tự dòng lịch — rà
          23/12/2026: Take dâu, Flycam khai "nhà trai" trước, lịch có cả nhà gái
          lẫn nhà trai thì phải về nhà trai.
        */
        const duocMuon = (l: DongLichForm) =>
          l.chu !== uidDong && !cungGoi(l.chu) && !l.muon?.some((m) => m.chu === uidDong || cungGoi(m.chu));
        let vtMuon = -1;
        for (const t of dsLoai) {
          vtMuon = moi.findIndex((l) => chuanTenBuoi(l.loai) === chuanTenBuoi(t) && duocMuon(l));
          if (vtMuon >= 0) break;
        }
        if (vtMuon >= 0) {
          moi[vtMuon] = rot({ ...moi[vtMuon], muon: [...(moi[vtMuon].muon ?? []), { chu: uidDong, k: 0 }] }, 0);
          return moi;
        }
        const vt = moi.findIndex(trangTinh);
        if (vt >= 0) moi[vt] = rot({ ...moi[vt], loai: dauTien, chu: uidDong, k: 0 }, 0);
        else moi.push(rot({ ...dongLichTrang(dauTien), chu: uidDong, k: 0 }, 0));
        return moi;
      });
      return;
    }
    if (dv.buoi && dv.buoi.length > 0) {
      const buoiGoi = dv.buoi;
      /* Dòng dịch vụ đã có trong form → gói của nó, để biết buổi nào là của GÓI KHÁC. */
      const goiCuaDong = new Map(dong.map((x) => [x.uid, x.dichVuId]));
      const dvCuaDong = new Map(dong.map((x) => [x.uid, dichVu.find((y) => y.id === x.dichVuId)]));
      setLich((ds) => {
        const moi = [...ds];
        buoiGoi.forEach((ten, k) => {
          /*
            DÙNG CHUNG BUỔI CÙNG TÊN CỦA GÓI KHÁC — anh chốt 23/12/2026. Gói
            chụp chịu lạy khai "nhà gái": buổi nhà gái của gói chụp đã có thì
            mượn nó, không đẻ thêm một dòng "nhà gái" nữa. Cùng một gói thêm
            hai lần (CPS cho hai ngày cưới) thì vẫn tách như cũ.
          */
          const chung = moi.findIndex(
            (l) =>
              !!l.chu &&
              l.chu !== uidDong &&
              goiCuaDong.has(l.chu) &&
              goiCuaDong.get(l.chu) !== dv.id &&
              chuanTenBuoi(l.loai) === chuanTenBuoi(ten) &&
              !l.muon?.some((m) => m.chu === uidDong),
          );
          if (chung >= 0) {
            moi[chung] = rot({ ...moi[chung], muon: [...(moi[chung].muon ?? []), { chu: uidDong, k }] }, k);
            return;
          }
          /*
            NHẬN LẠI BUỔI CỦA GÓI MỘT BUỔI — rà 23/12/2026. Thêm gói quay QTT
            trước, gói tiệc 2 ngày sau thì bản cũ ra ba buổi: QTT giữ một dòng
            "Ngày chụp" (loại đầu tiên nó tự đặt), gói tiệc đẻ thêm nhà gái và
            nhà trai. Buổi của gói một buổi mà loại còn nguyên như nó tự đặt
            (người lập chưa đổi), chưa ai mượn, và loại `ten` cũng nằm trong
            danh sách nó đi được → đổi sang `ten`, gói này làm chủ, gói một
            buổi chuyển sang mượn.
          */
          const nhuong = moi.findIndex((l) => {
            const g = l.chu && l.chu !== uidDong ? dvCuaDong.get(l.chu) : undefined;
            const dsLoai = g?.motBuoi ? (g.buoi ?? []) : [];
            return (
              dsLoai.length > 0 &&
              !l.muon?.length &&
              (chuanTenBuoi(l.loai) === chuanTenBuoi(dsLoai[0]) || chuanTenBuoi(l.loai) === chuanTenBuoi(ten)) &&
              dsLoai.some((t) => chuanTenBuoi(t) === chuanTenBuoi(ten))
            );
          });
          if (nhuong >= 0) {
            const cu = moi[nhuong];
            moi[nhuong] = rot({ ...cu, loai: ten, chu: uidDong, k, muon: [{ chu: cu.chu!, k: cu.k ?? 0 }] }, k);
            return;
          }
          /* Rót vào dòng còn trắng tinh (chưa thuộc gói nào) trước, rồi mới thêm dòng mới. */
          const vt = moi.findIndex(trangTinh);
          if (vt >= 0) moi[vt] = rot({ ...moi[vt], loai: ten, chu: uidDong, k }, k);
          else moi.push(rot({ ...dongLichTrang(ten), chu: uidDong, k }, k));
        });
        return moi;
      });
      return;
    }

    const soBuoi = soBuoiCuaGoi(dv.ten);
    if (soBuoi < 2) return;
    const goiY = loaiBuoiGoiY(dv.chiTiet, soBuoi).filter(Boolean);
    setLich((ds) => {
      /*
        Rót theo LOẠI, không theo thứ tự dòng.

        Nếu rót theo thứ tự thì gặp cảnh này: người lập tự thêm hai dòng trước,
        điền ngày cho dòng đầu rồi mới chọn gói — dòng đầu giữ nguyên (đúng),
        nhưng dòng hai nhận "nhà trai" vì nó đứng thứ hai, thành ra hợp đồng có
        nhà trai mà không có nhà gái. Nhìn vào không hiểu vì sao.

        Buổi nào gói cần mà lịch đã có sẵn một dòng ĐÚNG LOẠI đó (người lập tự
        thêm, chưa thuộc gói nào) thì nhận dòng ấy làm của gói, không đụng vào
        ngày giờ đã điền; không có thì rót vào dòng trắng tinh; hết thì thêm.
      */
      const moi = [...ds];
      for (let k = 0; k < soBuoi; k++) {
        const loai = goiY[k] ?? loaiDau;
        let vt = moi.findIndex((l) => !l.chu && l.loai === loai);
        if (vt < 0) vt = moi.findIndex(trangTinh);
        if (vt >= 0) moi[vt] = rot({ ...moi[vt], loai, chu: uidDong, k }, k);
        else moi.push(rot({ ...dongLichTrang(loai), chu: uidDong, k }, k));
      }
      return moi;
    });
  };

  const themDong = (dv: DichVuGon | null) => {
    const uid = taoUid();
    /* Chỉ dòng có dịch vụ mới nhận ngày của việc trên lịch — dòng trắng thì chưa biết là gì. */
    const goiY = dv ? goiYLich.current : null;
    if (goiY) goiYLich.current = null;
    if (dv) sinhLichChoGoi(dv, uid, goiY);
    setDong((ds) => [
      ...ds,
      {
        uid,
        dichVuId: dv?.id ?? null,
        maDV: dv?.maDV ?? "",
        tenDV: dv?.ten ?? "",
        loai: dv && laLoaiDichVu(dv.loai) ? dv.loai : "",
        donGia: dv?.donGia ?? 0,
        soLuong: 1,
        ngayChup: goiY?.ngay ?? "",
        /*
          CHI TIẾT CHẢY SẴN TỪ BẢNG — anh yêu cầu 14/11/2026.

          Mô tả gói ("2 máy chụp · 1 photobook 30 trang · 50 ảnh in lụa…") là
          thứ khách đọc để biết mình mua gì, và nó đã nằm sẵn trong bảng Dịch
          vụ. Trước đây ô này để trắng, nên người lập phải mở trang Dịch vụ,
          chép tay sang. Đo 7.251 dòng chi tiết cũ: 7.244 dòng CÓ chi tiết —
          tiệm vốn luôn ghi, chỉ là web bắt gõ lại.

          Vẫn sửa được sau khi điền: mỗi hợp đồng có thể bớt hoặc thêm một
          dòng so với gói chuẩn, và bản ghi của hợp đồng phải là thứ đã thoả
          thuận với nhà đó, không phải bản sao vĩnh viễn của bảng.
        */
        chiTiet: dv?.chiTiet ?? "",
        ghiChu: "",
      },
    ]);
  };

  /*
    BỎ DÒNG DỊCH VỤ THÌ BỎ LUÔN CÁC BUỔI NÓ SINH RA — sửa 21/12/2026.

    Bản cũ chỉ xoá dòng dịch vụ, mấy buổi lịch nó sinh ra vẫn nằm lại; tệ
    hơn, ô ngày và đầu việc của các gói phía sau trượt sang những buổi mồ côi
    đó. Buổi đã điền ngày, giờ hay ghi chú thì hỏi trước khi bỏ.
  */
  const boDong = (d: DongForm) => {
    /* Buổi dòng này làm chủ mà không ai mượn — bỏ dòng là bỏ luôn. Buổi có gói
       khác mượn thì giao lại cho gói mượn, không xoá. */
    const cuaDong = lich.filter((l) => l.chu === d.uid && !l.muon?.length);
    const daDien = cuaDong.filter((l) => l.ngay || l.gio || l.ghiChu);
    if (
      daDien.length > 0 &&
      !window.confirm(
        `Dòng này có ${cuaDong.length} buổi trong lịch chụp (${daDien
          .map((l) => `${l.loai}${l.ngay ? ` ${ngayVN(l.ngay)}` : ""}`)
          .join(", ")}). Bỏ dòng thì bỏ luôn các buổi đó.\n\nVẫn bỏ?`,
      )
    )
      return;
    setLich((ds) =>
      ds.flatMap((l) => {
        const muon = l.muon?.filter((m) => m.chu !== d.uid);
        if (l.chu !== d.uid) return [{ ...l, muon }];
        if (!muon?.length) return [];
        const [dau, ...con] = muon;
        return [{ ...l, chu: dau.chu, k: dau.k, muon: con }];
      }),
    );
    setDong((ds) => ds.filter((x) => x.uid !== d.uid));
  };

  const luu = () =>
    start(async () => {
      setLoi(null);
      const kq = await lapHopDongAction({
        khachHangId: khachCu?.id ?? null,
        khachMoi: khachCu ? null : khachMoi,
        tenKhach,
        loaiDV,
        ngayDat,
        diaChi,
        ghiChu,
        khuyenMai,
        trangThai,
        dong: dongDeLuu(),
        thu,
        /* Bóc ba trường chỉ form dùng — xem `DongLichForm`. */
        lich: lich.map(boPhanForm),
        viec: [
          ...viecGoiY
            .filter((v) => !boViec.has(v.khoa))
            .map((v) => {
              /* Máy chủ nhận VỊ TRÍ trong mảng lịch gửi lên — đổi `uid` ra vị trí đúng lúc gửi. */
              const vt = viTriUid(buoiCua(v));
              return {
                dong: v.dong,
                loai: v.loai,
                donGia: v.donGia,
                soLuong: v.soLuong,
                /* Đổi buổi thì hạn đi theo buổi mới — nếu không, việc nhà trai vẫn mang ngày nhà gái. */
                thoiHan: (vt >= 0 ? lich[vt].ngay : "") || v.thoiHan,
                buoi: vt >= 0 ? vt : null,
              };
            }),
          ...viecTay
            .filter((v) => v.loai.trim())
            .map((v) => {
              const vt = viTriUid(buoiViecTay(v));
              return {
                dong: -1,
                loai: v.loai.trim(),
                donGia: docTien(v.donGia) ?? 0,
                soLuong: 1,
                thoiHan: vt >= 0 ? lich[vt].ngay : "",
                buoi: vt >= 0 ? vt : null,
              };
            }),
        ],
      }, maAlbum, tuLich?.id);
      if ("loi" in kq) {
        setLoi(kq.loi);
        return;
      }
      if (onXong) onXong(kq.id);
      else router.push(`/quan-ly/hop-dong/${kq.id}`);
    });

  return (
    <form
      className="mt-5 grid gap-5"
      /*
        ENTER KHÔNG LẬP HỢP ĐỒNG — sửa 21/12/2026 sau bản soát quy trình.

        Trình duyệt tự gửi form khi nhấn Enter trong một ô nhập một dòng (gọi
        là "implicit submission"). Form này có hơn chục ô như thế mà chỉ ô tìm
        khách chặn Enter, nên đang ở bước 2 gõ đơn giá rồi nhấn Enter là hợp
        đồng được lập luôn — chưa có lịch, chưa có đầu việc.

        Hai lớp: chặn Enter ở mọi ô một dòng, VÀ chỉ nhận lệnh gửi đến từ đúng
        nút "Lập hợp đồng" (`submitter`). Lớp thứ hai bắt cả những đường gửi
        mà lớp một không lường tới, ví dụ bàn phím ảo trên điện thoại có phím
        "Go"/"Đi" thay cho Enter.
      */
      onKeyDown={(e) => {
        const t = e.target as HTMLElement;
        if (e.key === "Enter" && t.tagName === "INPUT") e.preventDefault();
      }}
      onSubmit={(e) => {
        e.preventDefault();
        const nut = (e.nativeEvent as SubmitEvent).submitter;
        if (!nut || nut.dataset.lap !== "1") return;
        luu();
      }}
    >
      {tuLich && (
        <p className="rounded-md border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-900">
          Lập từ việc trên lịch: <b>{tuLich.tieuDe ?? "Việc của tiệm"}</b>
          {tuLich.ngay && (
            <span className="tabular-nums">
              {" "}· {tuLich.ngay.split("-").reverse().join("/")}
              {tuLich.gio ? ` ${tuLich.gio}` : ""}
            </span>
          )}
          . Ngày giờ sẽ điền vào buổi đầu tiên của gói anh chọn; lập xong, việc này tự gỡ khỏi lịch.
        </p>
      )}

      <ThanhBuoc
        buoc={buoc}
        onChon={setBuoc}
        xong={{
          1: Boolean((khachCu || khachMoi.ten.trim()) && tenKhach.trim()),
          2: dong.length > 0,
          3: lich.some((l) => l.ngay),
        }}
      />

      {/* ── Bước 1: khách và thông tin hợp đồng ───────────────────────── */}
      <div className={buoc === 1 ? "grid gap-5" : "hidden"}>
      <Khung ten="Khách hàng" sac="khach" bieuTuong="/quan-ly/khach-hang">
        {khachCu ? (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-md bg-bg-soft px-3.5 py-3 text-sm">
            <span>
              <b>{khachCu.ten}</b>
              {khachCu.soDienThoai && <span className="ml-2 tabular-nums text-fg-muted">{khachCu.soDienThoai}</span>}
              {khachCu.soHopDong > 0 && (
                <span className="ml-2 text-fg-faint">· đã có {khachCu.soHopDong} hợp đồng</span>
              )}
            </span>
            <button type="button" className="btn" onClick={() => setKhachCu(null)}>
              Chọn khách khác
            </button>
          </div>
        ) : (
          <>
            <div className="flex flex-wrap gap-2">
              <input
                value={tuKhoa}
                onChange={(e) => {
                  setTuKhoa(e.target.value);
                  timKhach(e.target.value);
                }}
                // Enter trong form lập hợp đồng KHÔNG được gửi cả form đi.
                onKeyDown={(e) => e.key === "Enter" && e.preventDefault()}
                placeholder="Tìm khách cũ theo tên hoặc SĐT"
                aria-label="Tìm khách cũ"
                className="input flex-1"
              />
            </div>
            {dangTim ? (
              <p className="mt-1.5 text-xs text-fg-muted">Đang tìm…</p>
            ) : (
              tuKhoa.trim().length > 0 &&
              tuKhoa.trim().length < 3 && <p className="mt-1.5 text-xs text-fg-muted">Gõ thêm — từ 3 ký tự mới tìm.</p>
            )}

            {ketQua && (
              <div className="mt-2 grid gap-1.5">
                {ketQua.length === 0 ? (
                  <p className="text-sm text-fg-muted">
                    Không thấy nhà nào. Nhà mới thì điền thẳng bên dưới — mã khách chính là số điện thoại.
                  </p>
                ) : (
                  ketQua.map((k) => (
                    <button
                      key={k.id}
                      type="button"
                      onClick={() => chonKhach(k)}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-line px-3 py-2 text-left text-sm transition hover:border-accent"
                    >
                      <span>
                        {k.ten}
                        {k.tinh && <span className="ml-2 text-fg-faint">{k.tinh}</span>}
                      </span>
                      <span className="tabular-nums text-fg-muted">{k.soDienThoai ?? "—"}</span>
                    </button>
                  ))
                )}
              </div>
            )}

            <div className="mt-3 grid gap-3 sm:grid-cols-2">
              <O nhan="Tên khách (nhà mới)">
                <input
                  value={khachMoi.ten}
                  onChange={(e) => {
                    setKhachMoi((k) => ({ ...k, ten: e.target.value }));
                    if (!tenTuGo) setTenKhach(e.target.value);
                  }}
                  className="input"
                />
              </O>
              <O nhan="Số điện thoại" chu="Mã khách chính là số này, đúng như bên AppSheet.">
                <input
                  value={khachMoi.soDienThoai}
                  onChange={(e) => setKhachMoi((k) => ({ ...k, soDienThoai: e.target.value }))}
                  inputMode="tel"
                  className="input tabular-nums"
                />
              </O>
              {trungSo && (
                <p
                  role="status"
                  className="rounded-md sm:col-span-2 border border-amber-300 bg-amber-50 px-3 py-2 text-sm text-amber-900"
                >
                  Số này đã có ở khách <b>{trungSo.ten}</b>
                  {trungSo.tinh ? ` · ${trungSo.tinh}` : ""} · {trungSo.soHopDong} hợp đồng.{" "}
                  {trungSo.ganVao
                    ? "Lưu là hợp đồng vào hồ sơ này, tên vừa gõ bị bỏ qua."
                    : "Lưu là tạo thêm một hồ sơ trùng số."}{" "}
                  Gõ nhầm số thì sửa lại; đúng là khách cũ thì{" "}
                  <button
                    type="button"
                    onClick={() => chonKhach(trungSo)}
                    className="font-semibold underline underline-offset-2"
                  >
                    dùng hồ sơ này
                  </button>
                  .
                </p>
              )}
              <O nhan="Tỉnh">
                <input
                  value={khachMoi.tinh}
                  onChange={(e) => setKhachMoi((k) => ({ ...k, tinh: e.target.value }))}
                  className="input"
                />
              </O>
              <O nhan="Ghi chú về khách">
                <input
                  value={khachMoi.ghiChu}
                  onChange={(e) => setKhachMoi((k) => ({ ...k, ghiChu: e.target.value }))}
                  className="input"
                />
              </O>
            </div>
          </>
        )}
      </Khung>

      {/* ── Hợp đồng ──────────────────────────────────────────────────── */}
      <Khung ten="Hợp đồng" sac="hop-dong" bieuTuong="/quan-ly/hop-dong">
        <div className="grid gap-3 sm:grid-cols-2">
          <O
            nhan="Tên ghi trên hợp đồng"
            chu={
              tenTuGo
                ? "Đang ghi riêng. Xoá trắng ô này để lấy lại tên khách."
                : "Tự lấy theo tên khách. Sửa ở đây nếu muốn ghi khác."
            }
          >
            <input
              value={tenKhach}
              onChange={(e) => {
                setTenKhach(e.target.value);
                setTenTuGo(e.target.value.trim() !== "");
              }}
              className="input"
            />
          </O>
          <O nhan="Loại hợp đồng">
            <select value={loaiDV} onChange={(e) => setLoaiDV(e.target.value)} className="input">
              {dsLoaiHD.map((l) => (
                <option key={l} value={l}>
                  {l}
                </option>
              ))}
            </select>
          </O>
          <O nhan="Ngày lập hợp đồng">
            <p className="input flex items-center bg-bg-sunken text-fg-muted tabular-nums">
              {ngayVN(ngayDat)}
            </p>
            <p className="mt-1 text-xs text-fg-faint">Tự ghi theo hôm nay, không sửa được.</p>
          </O>
          <O nhan="Trạng thái">
            <select value={trangThai} onChange={(e) => setTtTuChon(e.target.value)} className="input">
              {(moHetBuoc ? cacBuoc : BUOC_MOI_LAP).map((b) => (
                <option key={b} value={b}>
                  {b}
                </option>
              ))}
            </select>
            {!moHetBuoc && (
              <button
                type="button"
                onClick={() => setMoHetBuoc(true)}
                className="mt-1 text-xs text-fg-faint underline underline-offset-2 hover:text-accent"
              >
                hiện đủ 18 bước
              </button>
            )}
          </O>
          <O nhan="Địa chỉ">
            <input value={diaChi} onChange={(e) => setDiaChi(e.target.value)} className="input" />
          </O>
          <O nhan="Ghi chú">
            <input value={ghiChu} onChange={(e) => setGhiChu(e.target.value)} className="input" />
          </O>
        </div>
      </Khung>

      {/* ── Dịch vụ ───────────────────────────────────────────────────── */}
      </div>

      {/* ── Bước 2: dịch vụ và tiền ───────────────────────────────────── */}
      <div className={buoc === 2 ? "grid gap-5" : "hidden"}>
      <Khung ten="Dịch vụ, trang phục, sản phẩm" sac="dich-vu" bieuTuong="/quan-ly/dich-vu">
        <ChonDichVu dichVu={dichVu} luotDung={luotDung} onChon={themDong} />

        {dong.length === 0 ? (
          <p className="mt-3 text-sm text-fg-muted">
            Chưa có dòng nào. Bấm <b className="text-fg">Chọn dịch vụ, trang phục, sản phẩm</b> ở trên.
          </p>
        ) : (
          <div className="mt-3 grid gap-3">
            {dong.map((d, i) => (
              <div
                key={i}
                ref={i === dong.length - 1 ? dongCuoi : null}
                className="rounded-md border border-[var(--sac-vien)] p-3"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  {/*
                    TÊN DÒNG phải SỬA ĐƯỢC — thử trên giao diện 14/11/2026 mới lộ.

                    Trước đó tên chỉ là một dòng chữ tĩnh, trong khi máy chủ bắt
                    buộc mỗi dòng phải có tên (`kiemHopDongMoi`). Nghĩa là nút
                    "Thêm một dòng trống để gõ tay" tạo ra một dòng KHÔNG BAO
                    GIỜ lưu được: bấm Lập hợp đồng là báo "Dòng 1 chưa có tên
                    dịch vụ", mà không có chỗ nào gõ tên vào.

                    Form SỬA hợp đồng vốn đã có ô này; chỉ form lập mới thiếu —
                    hai form lệch nhau, và cái hỏng lại là cái dùng nhiều hơn.
                  */}
                  {/*
                    `flex-1`: thiếu nó thì khối co về bề rộng mặc định của ô
                    nhập (~200px) và tên gói bị cắt — đo 21/12/2026 trong cửa sổ
                    lập hợp đồng: "Gói tiệc cưới 2 ngày BASI".
                  */}
                  <div className="min-w-0 flex-1 basis-60">
                    <input
                      value={d.tenDV}
                      onChange={(e) => doiDong(i, { tenDV: e.target.value })}
                      aria-label={`Tên dòng ${i + 1}`}
                      placeholder="Tên dịch vụ, trang phục hoặc sản phẩm…"
                      className="input font-medium"
                    />
                    {/*
                      LOẠI DÒNG — đối chiếu form AppSheet 14/11/2026.

                      Bên đó mỗi dòng chi tiết bắt buộc chọn một trong ba:
                      Dịch vụ · Sản phẩm · Trang phục. Web lấy tự động theo mục
                      được chọn, nên chỉ dòng GÕ TAY là không có loại nào — đo
                      được 3 dòng thật đang để trống. Loại quyết định cả nhãn ô
                      ngày ngay bên dưới, nên để trống là mất nghĩa.

                      Nhưng chip chỉ bấm được với DÒNG GÕ TAY (anh chỉ ra cùng
                      ngày). Dòng chọn từ bảng thì loại đã do bảng Dịch vụ &
                      trang phục quyết định: "giày nam" là trang phục, bấm đổi
                      thành dịch vụ ở đây chỉ làm dòng hợp đồng nói khác bảng,
                      và kéo theo nhãn ô ngày đổi từ "Ngày thuê" sang "Ngày
                      chụp" — sai cả nghĩa. Muốn đổi thật thì sửa ở trang Dịch
                      vụ & trang phục, chỗ duy nhất giữ sự thật đó.
                    */}
                    <div className="mt-1 flex flex-wrap items-center gap-1.5">
                      {d.dichVuId && laLoaiDichVu(d.loai) ? (
                        <span className="rounded-full border border-line px-2 py-0.5 text-[11px] text-fg-muted">
                          {TEN_LOAI[d.loai]}
                        </span>
                      ) : (
                        LOAI_DICH_VU.map((l) => (
                          <button
                            key={l}
                            type="button"
                            onClick={() => doiDong(i, { loai: l })}
                            className={`rounded-full border px-2 py-0.5 text-[11px] transition ${
                              d.loai === l
                                ? "border-accent bg-accent-soft text-accent"
                                : "border-line text-fg-muted hover:border-line-strong"
                            }`}
                          >
                            {TEN_LOAI[l]}
                          </button>
                        ))
                      )}
                      <span className="text-xs text-fg-faint">{d.maDV || "gõ tay"}</span>
                    </div>
                  </div>
                  <button
                    type="button"
                    className="btn btn-danger"
                    onClick={() => boDong(d)}
                  >
                    Bỏ dòng
                  </button>
                </div>

                <div className="mt-3 grid gap-3 sm:grid-cols-4">
                  <O nhan="Đơn giá">
                    <input
                      value={d.donGia ? d.donGia.toLocaleString("vi-VN") : ""}
                      onChange={(e) => doiDong(i, { donGia: docTien(e.target.value) ?? 0 })}
                      inputMode="numeric"
                      className="input tabular-nums"
                    />
                  </O>
                  <O nhan="Số lượng">
                    <input
                      value={String(d.soLuong)}
                      onChange={(e) => doiDong(i, { soLuong: Number(e.target.value.replace(",", ".")) || 0 })}
                      inputMode="decimal"
                      className="input tabular-nums"
                    />
                  </O>
                  {/*
                    Nhãn ô ngày ĐỔI THEO LOẠI, giống AppSheet: dịch vụ thì
                    "Ngày chụp", trang phục thì "Ngày thuê", còn sản phẩm bên
                    đó KHÔNG có ô ngày (đo dữ liệu thật: 6% dòng sản phẩm có
                    ngày, so với 88% ở hai loại kia). Vẫn CÙNG MỘT CỘT
                    `ngayChup` trong database — chỉ đổi chữ, không đổi dữ liệu.
                  */}
                  {/*
                    GÓI NHIỀU NGÀY: MỘT Ô NGÀY CHO MỖI BUỔI — anh yêu cầu
                    15/11/2026 ("gói 2 ngày thì phải hiện ngày chụp 1 và ngày
                    chụp 2 để ở dưới tự lấy ngày như ở trên").

                    Mấy ô này KHÔNG giữ dữ liệu riêng: chúng đọc và ghi thẳng
                    vào đúng dòng lịch bên dưới. Nhờ vậy sửa ở trên hay ở dưới
                    đều là sửa một chỗ, không bao giờ có chuyện hai nơi ghi hai
                    ngày khác nhau rồi phải chọn tin bên nào.

                    `ngayChup` của dòng này gán lúc lưu, lấy ngày đầu — xem
                    `dongDeLuu`.
                  */}
                  {soBuoiCuaDong(d) > 0 ? (
                    Array.from({ length: soBuoiCuaDong(d) }).map((_, k) => {
                      /* Dòng lịch thật của buổi này — tìm theo căn cước, không theo vị trí. */
                      const l = lich[viTriBuoi(d.uid, k)];
                      return (
                        <O
                          key={k}
                          nhan={
                            soBuoiCuaDong(d) > 1 ? `Ngày chụp ${k + 1}` : nhanNgay(l?.loai ?? loaiBuoiCua(d, k))
                          }
                        >
                          <ONgay
                            value={l?.ngay ?? ""}
                            onChange={(v) => datNgayBuoi(d, k, v)}
                            className="input"
                          />
                        </O>
                      );
                    })
                  ) : (
                    <O nhan={d.loai === "trang-phuc" ? "Ngày thuê" : d.loai === "san-pham" ? "Ngày giao" : "Ngày chụp"}>
                      <ONgay
                        value={d.ngayChup}
                        onChange={(v) => doiDong(i, { ngayChup: v })}
                        className="input"
                      />
                    </O>
                  )}
                  <O nhan="Thành tiền">
                    <p data-sac="tien" className="input flex items-center font-medium text-[var(--sac)] tabular-nums">
                      {tien(Math.round(d.donGia * d.soLuong))}
                    </p>
                  </O>
                </div>

                <div className="mt-3 grid gap-3 sm:grid-cols-2">
                  {/*
                    Ô NHIỀU DÒNG, không phải một dòng: mô tả gói dài nhất trong
                    bảng là 478 ký tự và xuống dòng theo từng gạch đầu dòng.
                    Nhét vào ô một dòng thì người ta chỉ thấy được bảy tám chữ.
                  */}
                  <O nhan="Chi tiết">
                    <textarea
                      value={d.chiTiet}
                      onChange={(e) => doiDong(i, { chiTiet: e.target.value })}
                      rows={d.chiTiet.includes("\n") ? 5 : 2}
                      className="input resize-y leading-relaxed"
                    />
                  </O>
                  <O nhan="Ghi chú dòng">
                    <input value={d.ghiChu} onChange={(e) => doiDong(i, { ghiChu: e.target.value })} className="input" />
                  </O>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Bảng cộng tiền là TIỀN — mang sắc xanh lá dù nằm trong khung dịch vụ. */}
        <div data-sac="tien" className="mt-4 grid gap-2 rounded-md bg-[var(--sac-nhat)] p-3 text-sm sm:max-w-sm">
          <Hang ten="Tiền hàng" gia={thanhTien} />
          <div className="flex items-center justify-between gap-3">
            <span className="text-fg-muted">Khuyến mãi</span>
            <input
              value={khuyenMai ? khuyenMai.toLocaleString("vi-VN") : ""}
              onChange={(e) => setKhuyenMai(docTien(e.target.value) ?? 0)}
              inputMode="numeric"
              aria-label="Khuyến mãi"
              className="input w-40 text-right tabular-nums"
            />
          </div>
          <Hang ten="Tổng tiền" gia={tongTien} dam sac />
          <Hang ten="Đã thu" gia={daThu} />
          <Hang ten="Còn lại" gia={tongTien - daThu} dam />
        </div>
      </Khung>

      {/* ── Cọc ───────────────────────────────────────────────────────── */}
      <Khung
        ten="Tiền cọc"
        sac="tien"
        bieuTuong="/quan-ly/phieu-thu"
        chu={
          laQuanLy
            ? "Anh chị là quản lý nên phiếu ghi thẳng là đã thu."
            : "Phiếu sẽ nằm ở trạng thái “Chờ duyệt” cho tới khi quản lý duyệt, đúng như bên AppSheet."
        }
      >
        <div className="grid gap-3">
          {thu.map((t, i) => (
            <div key={i} className="grid gap-3 sm:grid-cols-5">
              <O nhan="Số tiền">
                <input
                  value={t.soTien ? t.soTien.toLocaleString("vi-VN") : ""}
                  onChange={(e) =>
                    setThu((ds) => ds.map((x, j) => (i === j ? { ...x, soTien: docTien(e.target.value) ?? 0 } : x)))
                  }
                  inputMode="numeric"
                  className="input tabular-nums"
                />
              </O>
              <O nhan="Hình thức">
                <select
                  value={t.hinhThuc}
                  onChange={(e) =>
                    setThu((ds) =>
                      ds.map((x, j) =>
                        i === j
                          ? {
                              ...x,
                              hinhThuc: e.target.value,
                              /*
                                Đổi sang tiền mặt là XOÁ LUÔN tài khoản đã chọn.
                                Để lại thì ô biến mất mà giá trị còn nằm đó, bấm
                                Lưu ra một phiếu tiền mặt mang tên tài khoản —
                                `kiemTaiKhoanThu` chặn đúng, nhưng chặn ở đây
                                thì không ai phải đọc một câu lỗi khó hiểu.
                              */
                              taiKhoan: e.target.value === "Tiền mặt" ? "" : x.taiKhoan,
                            }
                          : x,
                      ),
                    )
                  }
                  className="input"
                >
                  {dsHinhThuc.map((h) => (
                    <option key={h} value={h}>
                      {h}
                    </option>
                  ))}
                </select>
              </O>
              <O nhan="Nội dung">
                <select
                  value={t.noiDung}
                  onChange={(e) => setThu((ds) => ds.map((x, j) => (i === j ? { ...x, noiDung: e.target.value } : x)))}
                  className="input"
                >
                  {dsNoiDung.map((n) => (
                    <option key={n} value={n}>
                      {n}
                    </option>
                  ))}
                </select>
              </O>
              <O nhan="Ngày thu">
                <ONgay
                  value={t.ngayThu}
                  onChange={(v) => setThu((ds) => ds.map((x, j) => (i === j ? { ...x, ngayThu: v } : x)))}
                  className="input"
                />
              </O>
              <O nhan="Ghi chú">
                <input
                  value={t.ghiChu}
                  onChange={(e) => setThu((ds) => ds.map((x, j) => (i === j ? { ...x, ghiChu: e.target.value } : x)))}
                  className="input"
                />
              </O>
              {/*
                Ô TÀI KHOẢN CHỈ MỌC KHI CHUYỂN KHOẢN — anh yêu cầu 02/12/2026
                ("nếu chọn cọc thì hãy cho chọn cọc vào số tài khoản nào").

                Thu tiền mặt thì không có tài khoản nào để nói tới, mà để một ô
                trống nằm đó là mời người ta chọn nhầm. Tiệm chưa khai số nào
                thì ô cũng không mọc.

                Nằm CUỐI và chiếm hai cột, nên nó xuống hàng riêng dưới năm ô
                kia chứ không bóp cả hàng thành sáu cột: chuỗi tài khoản (dãy
                số kèm tên ngân hàng) dài hơn mọi ô còn lại, nhét vào một phần
                sáu bề ngang là đọc không ra.
              */}
              {/*
                Từ 21/12/2026 chuyển khoản BẮT BUỘC chọn tài khoản (anh chốt —
                xem `kiemTaiKhoanThu`). Chưa khai tài khoản nào thì nói rõ, đừng
                giấu ô rồi để máy chủ từ chối lúc bấm Lập.
              */}
              {t.hinhThuc !== "Tiền mặt" && dsTaiKhoan.length === 0 && (
                <p className="text-sm text-red-800 sm:col-span-2">Studio chưa khai số tài khoản nào — vào trang Thông tin studio thêm trước, rồi mới lưu được phiếu chuyển khoản.</p>
              )}
              {t.hinhThuc !== "Tiền mặt" && dsTaiKhoan.length > 0 && (
                <div className="sm:col-span-2">
                  <O nhan="Vào tài khoản (bắt buộc)">
                    <select
                      value={t.taiKhoan}
                      onChange={(e) =>
                        setThu((ds) => ds.map((x, j) => (i === j ? { ...x, taiKhoan: e.target.value } : x)))
                      }
                      className="input"
                    >
                      <option value="">— chưa chọn —</option>
                      {dsTaiKhoan.map((tk) => (
                        <option key={tk} value={tk}>
                          {tk}
                        </option>
                      ))}
                    </select>
                  </O>
                </div>
              )}
            </div>
          ))}
        </div>
        <button
          type="button"
          className="btn mt-3"
          onClick={() =>
            setThu((ds) => [
              ...ds,
              { soTien: 0, hinhThuc: HINH_THUC_THU[0], taiKhoan: "", noiDung: NOI_DUNG_THU[1], ngayThu: ngayDat, ghiChu: "" },
            ])
          }
        >
          Thêm phiếu thu
        </button>
        <p className="mt-2 text-xs text-fg-faint">Để trống số tiền thì không tạo phiếu nào.</p>
      </Khung>

      {/* ── Lịch ──────────────────────────────────────────────────────── */}
      </div>

      {/* ── Bước 3: lịch chụp, mã album, đầu việc ─────────────────────── */}
      <div className={buoc === 3 ? "grid gap-5" : "hidden"}>
      <KhoiLichChup
        lich={lich}
        setLich={setLich}
        dsLoai={dsLoai}
        dsLyDo={dsLyDo}
        loaiDau={loaiDau}
        ngayChupChuaCoLich={ngayChupChuaCoLich}
        soViecCuaBuoi={soViecCuaBuoi}
      />

      {/* ── Mã album ──────────────────────────────────────────────────── */}
      <KhoiMaAlbum
        boMa={boMa}
        maAlbum={maAlbum}
        maGoiY={maGoiY}
        maTuGo={maTuGo}
        tenAlbumXem={tenAlbumXem}
        doiMa={doiMa}
        veNhuWebDoan={() => setMaTuGo(null)}
      />

      {/* ── Đầu việc ──────────────────────────────────────────────────── */}
      <KhoiDauViec
        viecGoiY={viecGoiY}
        boViec={boViec}
        setBoViec={setBoViec}
        setBuoiViec={setBuoiViec}
        viecTay={viecTay}
        setViecTay={setViecTay}
        dsBuoi={dsBuoi}
        buoiCua={buoiCua}
      />

      </div>

      {loi && <p className="rounded-md border border-red-300 bg-red-50 px-4 py-3 text-sm text-red-800">{loi}</p>}

      {/*
        THANH DƯỚI DÍNH ĐÁY — anh yêu cầu 18/11/2026.

        Ba thứ phải luôn thấy dù đang ở bước nào: tổng tiền (người lập vừa gõ
        giá xong là muốn biết ngay), nút sang bước sau, và nút Lập hợp đồng.

        Nút Lập nằm ở đây chứ không nằm cuối bước 3, vì bước không phải cái
        khoá — hợp đồng một dòng dịch vụ thì lập xong ngay từ bước 2.
      */}
      {/*
        KHÔNG dùng lề âm ở đây — sửa 22/11/2026.

        Bản cũ `-mx-1 px-1` để dải nền tràn ra hai mép. Nhưng lề âm làm thanh
        rộng hơn khung cha đúng 8px, và trên màn 375px cả trang cuộn ngang theo.
        Nền vẫn phủ hết chiều ngang khung mà không cần lề âm, vì nó là một khối
        chiếm trọn hàng.
      */}
      <div className="sticky bottom-0 border-t border-line bg-bg/95 py-3 backdrop-blur">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
          {/*
            Một dòng duy nhất: thanh này dính đáy, cao thêm một dòng là che
            mất phần cuối của khối đang điền. "Người lập" nép vào đây vì nó
            chỉ để đối chiếu, không ai đọc nó mỗi lần nhìn xuống.
          */}
          <span className="text-sm">
            <span className="text-fg-muted">Tổng tiền </span>
            <b data-sac="tien" className="text-[var(--sac)] tabular-nums">{tien(tongTien)}đ</b>
            {daThu > 0 && (
              <span className="text-fg-muted">
                {" · còn lại "}
                <b className="tabular-nums text-fg">{tien(tongTien - daThu)}đ</b>
                {/*
                  THU VƯỢT TỔNG thì nói ra — 21/12/2026. Trước đó chỉ hiện "còn
                  lại -2.000.000đ" mà không ai để ý. Chỉ nhắc, KHÔNG chặn: có
                  thể người lập chưa thêm xong dòng dịch vụ.
                */}
                {daThu > tongTien && (
                  <b className="ml-1.5 rounded bg-red-50 px-1.5 py-0.5 text-xs text-red-800">
                    thu nhiều hơn tổng tiền
                  </b>
                )}
              </span>
            )}
            <span className="ml-2 hidden text-xs text-fg-faint lg:inline">· {tenNguoiLap} lập</span>
          </span>

          <span className="ml-auto flex flex-wrap items-center gap-2">
            {buoc > 1 && (
              <button type="button" className="btn" onClick={() => setBuoc(buoc - 1)} disabled={dangLuu}>
                ← Quay lại
              </button>
            )}
            {buoc < 3 && (
              <button type="button" className="btn" onClick={() => setBuoc(buoc + 1)} disabled={dangLuu}>
                {TEN_BUOC[buoc]} →
              </button>
            )}
            <button type="submit" data-lap="1" className="btn-primary" disabled={dangLuu}>
              {dangLuu ? "Đang lưu…" : "Lập hợp đồng"}
            </button>
            <button
              type="button"
              className="btn"
              onClick={() => (onThoi ? onThoi() : router.push("/quan-ly/hop-dong"))}
              disabled={dangLuu}
            >
              Thôi
            </button>
          </span>
        </div>
      </div>
    </form>
  );
}

/** Tên bước sau, hiện trên nút "… →" ở thanh dưới. */
const TEN_BUOC: Record<number, string> = { 1: "Dịch vụ", 2: "Lịch chụp" };

/* Mỗi bước mang sắc của thứ CHÍNH nó hỏi (nguyên tắc 70) — khách xanh dương, dịch vụ tím, lịch chàm. */
const BUOC = [
  { so: 1, ten: "Khách", chu: "Khách hàng & thông tin hợp đồng", sac: "khach" },
  { so: 2, ten: "Dịch vụ", chu: "Dịch vụ, trang phục & tiền cọc", sac: "dich-vu" },
  { so: 3, ten: "Lịch chụp", chu: "Lịch chụp, mã album & đầu việc", sac: "lich" },
] as const;

/**
 * Thanh ba bước ở đầu form.
 *
 * Bấm được vào bất cứ bước nào — xem chú thích ở `buoc` trong form. Dấu tích
 * chỉ để BÁO ĐÃ ĐIỀN, không phải điều kiện để đi tiếp: người lập nhìn một
 * cái là biết còn thiếu chỗ nào, mà vẫn tự quyết lập hợp đồng lúc nào.
 */
function ThanhBuoc({
  buoc,
  onChon,
  xong,
}: {
  buoc: number;
  onChon: (b: number) => void;
  xong: Record<number, boolean>;
}) {
  return (
    <div className="flex flex-wrap gap-2">
      {BUOC.map((b) => {
        const dangMo = b.so === buoc;
        return (
          <button
            key={b.so}
            type="button"
            onClick={() => onChon(b.so)}
            aria-current={dangMo ? "step" : undefined}
            title={b.chu}
            data-sac={b.sac}
            className={`flex min-w-0 flex-1 flex-col items-center gap-1 rounded-md border px-2 py-2 text-center transition sm:flex-row sm:gap-2.5 sm:px-3 sm:py-2.5 sm:text-left ${
              dangMo
                ? "border-[var(--sac)] bg-[var(--sac-nhat)]"
                : "border-line bg-bg-raised hover:border-[var(--sac-vien)]"
            }`}
          >
            {/*
              Chữ trên nền sắc đặc dùng `text-bg-raised`, không `text-white` —
              bản tối sắc là màu sáng (nguyên tắc 70).
            */}
            <span
              className={`flex size-6 shrink-0 items-center justify-center rounded-full text-xs tabular-nums ${
                dangMo
                  ? "bg-[var(--sac)] font-medium text-bg-raised"
                  : xong[b.so]
                    ? "bg-[var(--sac-nhat)] font-semibold text-[var(--sac)]"
                    : "bg-bg-soft text-fg-faint"
              }`}
            >
              {/* Đã điền thì thay số bằng dấu tích — trừ bước đang mở, ở đó số giữ chỗ cho mắt. */}
              {xong[b.so] && !dangMo ? "✓" : b.so}
            </span>
            <span className="min-w-0">
              <span className={`block text-sm whitespace-nowrap ${dangMo ? "font-medium text-[var(--sac)]" : ""}`}>
                {b.ten}
              </span>
              <span className={`hidden truncate text-xs sm:block ${dangMo ? "text-fg-muted" : "text-fg-faint"}`}>{b.chu}</span>
            </span>
          </button>
        );
      })}
    </div>
  );
}
