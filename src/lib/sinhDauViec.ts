import type { Prisma } from "@/generated/prisma/client";
import { getPrisma } from "@/lib/db";
import { soBuoiCuaGoi } from "@/lib/goiNhieuNgay";
import { homNayStudio } from "@/lib/constants";
import { chuanTenBuoi as chuanTen } from "@/lib/viecLich";

/*
  SINH ĐẦU VIỆC CHO MỘT HỢP ĐỒNG, TỪ BẢNG ĐẦU VIỆC CỦA DỊCH VỤ.

  Vì sao có tệp này — anh báo 23/11/2026: "những hợp đồng tạo sẵn bên AppSheet
  khi đồng bộ qua thì không tự động sinh đầu việc trên lịch chụp".

  Đúng vậy. Web vốn chỉ sinh đầu việc lúc LẬP hợp đồng trên web, mà phép tính
  ấy nằm trong `FormHopDongMoi` — tức chạy ở máy người dùng. Hợp đồng chép từ
  AppSheet không đi qua form nên không có gì sinh ra.

  Đo 23/11 trên 257 hợp đồng tạo từ 01/09: 133 hợp đồng KHÔNG có đầu việc nào.
  Trong đó 44 sinh được ngay (224 đầu việc), 89 còn lại vì gói chưa khai bảng.

  Tệp này chép đúng phép tính của form sang máy chủ, để cả hai đường — lập trên
  web và chép từ AppSheet — ra cùng một kết quả. KHÔNG đổi quy tắc nào:

  · mỗi dòng bảng đầu việc của dịch vụ thành một đầu việc;
  · `buoiThu` là buổi thứ mấy CỦA GÓI, còn `lichChupId` cần buổi thứ mấy TRONG
    LỊCH của cả hợp đồng — hai số chỉ bằng nhau khi hợp đồng có một dòng dịch
    vụ. `dauLich` là chỗ dời;
  · `buoiThu` để trống = việc hậu kỳ, không gắn buổi nào. Anh chốt 24/11: giữ
    đúng ô đã khai, không tự gắn giùm vào buổi duy nhất;
  · hạn của việc gắn buổi là NGÀY BUỔI ĐÓ, việc hậu kỳ thì theo ngày chụp của
    dòng dịch vụ.
*/

/** Một đầu việc sắp ghi — tách khỏi phần ghi để xem trước mà không đụng database. */
export type ViecSinh = {
  chiTietId: string;
  lichChupId: string | null;
  loai: string;
  soLuong: number;
  donGia: number;
  thanhTien: number;
  thoiHan: string | null;
};

/** Số thứ tự ở đuôi mã chi tiết ("..._12" → 12). Không có thì xếp cuối. */
function thuTuChiTiet(ma: string): number {
  const m = ma.match(/_(\d+)$/);
  return m ? Number(m[1]) : Number.MAX_SAFE_INTEGER;
}

/**
 * Tính đầu việc cho NHIỀU hợp đồng một lượt. KHÔNG ghi gì.
 *
 * Gộp chứ không gọi từng hợp đồng một: lần đồng bộ đầu phải xét chín mươi mốt
 * hợp đồng, mà hỏi riêng từng cái là ba lượt đọc database mỗi cái — Neon tính
 * tiền theo thời gian thức nên hai trăm lượt vụn đắt hơn hẳn bốn lượt gọn
 * (nguyên tắc 53).
 *
 * Trả về Map: id hợp đồng → danh sách việc. Hợp đồng không sinh được việc nào
 * thì KHÔNG có khoá trong Map.
 */
export async function tinhDauViecNhieu(hopDongIds: string[]): Promise<Map<string, ViecSinh[]>> {
  const ra = new Map<string, ViecSinh[]>();
  if (hopDongIds.length === 0) return ra;
  const prisma = getPrisma();

  const [chiTiet, lich] = await Promise.all([
    prisma.chiTietHopDong.findMany({
      where: { hopDongId: { in: hopDongIds } },
      select: {
        id: true,
        hopDongId: true,
        maAppSheet: true,
        dichVuId: true,
        tenDV: true,
        ngayChup: true,
        soLuong: true,
      },
    }),
    /*
      Thứ tự dòng lịch phải khớp thứ tự người lập gõ, vì phép dời buổi đếm theo
      đó. `taoLuc` là thứ duy nhất giữ được thứ tự ấy; hai dòng cùng lúc thì
      `id` phân giải cho ổn định giữa các lần chạy.
    */
    prisma.lichChup.findMany({
      where: { hopDongId: { in: hopDongIds } },
      select: { id: true, hopDongId: true, ngay: true, loai: true },
      orderBy: [{ taoLuc: "asc" }, { id: "asc" }],
    }),
  ]);

  const ctTheoHD = new Map<string, typeof chiTiet>();
  for (const c of chiTiet) {
    const a = ctTheoHD.get(c.hopDongId) ?? [];
    a.push(c);
    ctTheoHD.set(c.hopDongId, a);
  }
  const lichTheoHD = new Map<string, typeof lich>();
  for (const l of lich) {
    if (!l.hopDongId) continue;
    const a = lichTheoHD.get(l.hopDongId) ?? [];
    a.push(l);
    lichTheoHD.set(l.hopDongId, a);
  }

  const dvIds = [...new Set(chiTiet.map((c) => c.dichVuId).filter((x): x is string => !!x))];
  if (dvIds.length === 0) return ra;

  const [gia, buoiCuaDV, motBuoiDV] = await Promise.all([
    prisma.giaHangMuc.findMany({
      where: { dichVuId: { in: dvIds } },
      orderBy: { taoLuc: "asc" },
      select: { dichVuId: true, hangMuc: true, donGia: true, buoiThu: true },
    }),
    prisma.dichVuBuoi.findMany({
      where: { dichVuId: { in: dvIds } },
      orderBy: [{ thuTu: "asc" }, { taoLuc: "asc" }],
      select: { dichVuId: true, loaiBuoi: { select: { ten: true } } },
    }),
    prisma.dichVu.findMany({ where: { id: { in: dvIds }, motBuoi: true }, select: { id: true } }),
  ]);
  /** Gói MỘT BUỔI — danh sách buổi là các loại "một trong", xem `DichVu.motBuoi`. */
  const laMotBuoi = new Set(motBuoiDV.map((d) => d.id));
  if (gia.length === 0) return ra;

  const giaTheoDV = new Map<string, typeof gia>();
  for (const g of gia) {
    const a = giaTheoDV.get(g.dichVuId) ?? [];
    a.push(g);
    giaTheoDV.set(g.dichVuId, a);
  }
  /* Tên các buổi của gói, đúng thứ tự khai: buổi thứ k của gói là tenBuoi[k-1]. */
  const tenBuoiTheoDV = new Map<string, string[]>();
  for (const b of buoiCuaDV) {
    const a = tenBuoiTheoDV.get(b.dichVuId) ?? [];
    a.push(chuanTen(b.loaiBuoi.ten));
    tenBuoiTheoDV.set(b.dichVuId, a);
  }
  const demBuoi = new Map([...tenBuoiTheoDV].map(([k, v]) => [k, v.length]));

  /* Số dòng lịch mà một dòng dịch vụ chiếm — y như `soBuoiCuaDong` trong form. */
  const soBuoiCuaDong = (d: (typeof chiTiet)[number]): number => {
    const gan = (d.dichVuId ? demBuoi.get(d.dichVuId) : 0) ?? 0;
    if (gan > 0) return d.dichVuId && laMotBuoi.has(d.dichVuId) ? 1 : gan;
    const theoTen = soBuoiCuaGoi(d.tenDV);
    return theoTen >= 2 ? theoTen : 0;
  };

  for (const hopDongId of hopDongIds) {
    const dong = [...(ctTheoHD.get(hopDongId) ?? [])].sort(
      (a, b) => thuTuChiTiet(a.maAppSheet) - thuTuChiTiet(b.maAppSheet),
    );
    if (dong.length === 0) continue;
    const dsLich = lichTheoHD.get(hopDongId) ?? [];

    const viec: ViecSinh[] = [];
    let dauLich = 0;
    /* Dòng lịch đã có một dòng dịch vụ nhận theo tên — dòng sau không lấy lại. */
    const daNhan = new Set<number>();
    /** Gói một buổi: "gói|dòng lịch" đã có một dòng CÙNG GÓI lấy — dòng sau lấy buổi khác. */
    const daLayMotBuoi = new Set<string>();
    for (const d of dong) {
      const bang = d.dichVuId ? (giaTheoDV.get(d.dichVuId) ?? []) : [];
      /*
        GHÉP THEO TÊN LOẠI BUỔI TRƯỚC, THEO THỨ TỰ SAU — anh báo 23/12/2026:
        hợp đồng Ngọc Trinh - Huỳnh Đẩu có gói cưới khai buổi "nhà gái", mà
        việc PHOTO lại gắn vào buổi "Chụp hình cổng" 08/12.

        Phép dời `dauLich` chỉ đúng khi dòng lịch xếp ĐÚNG thứ tự các dòng dịch
        vụ — đúng với hợp đồng lập trên form, sai với hợp đồng chép từ AppSheet
        (dòng lịch bên đó tạo cùng lúc, thứ tự là ngẫu nhiên). Gói đã khai tên
        buổi thì tên ấy là căn cứ chắc hơn: tìm dòng lịch cùng tên, ưu tiên dòng
        trùng ngày chụp của dòng dịch vụ. Không khớp tên nào mới quay về thứ tự.
      */
      const tenBuoi = d.dichVuId ? (tenBuoiTheoDV.get(d.dichVuId) ?? []) : [];
      const theoTen = new Map<number, number>();
      /*
        GÓI MỘT BUỔI — anh chốt 23/12/2026 (gói quay truyền thống khai mười
        loại buổi). Buổi 1 của gói là buổi thuộc MỘT TRONG các loại đã khai,
        ưu tiên trùng ngày chụp của dòng; không trùng ngày thì lấy buổi đúng
        loại mà dòng khác CÙNG GÓI chưa lấy. Dùng chung với gói chụp, không nhận
        độc quyền — thợ quay và thợ chụp có mặt cùng một buổi.
      */
      if (d.dichVuId && laMotBuoi.has(d.dichVuId) && tenBuoi.length) {
        const hop = new Set(tenBuoi);
        const ung = dsLich.map((l, i) => ({ l, i })).filter(({ l }) => hop.has(chuanTen(l.loai)));
        const chuaLay = ung.filter(({ i }) => !daLayMotBuoi.has(`${d.dichVuId}|${i}`));
        /*
          Dòng đã có ngày chụp thì CHỈ nhận buổi trùng ngày đó. Không có thì để
          trống, đừng kéo sang buổi ngày khác — đo 23/12/2026: Khánh Huy - Mộng
          Chinh chưa xếp buổi cưới 23/01, phép "lấy buổi đúng loại đầu tiên"
          đẩy thợ quay sang buổi ảnh cổng 08/11.
        */
        const chon = d.ngayChup
          ? (chuaLay.find(({ l }) => l.ngay === d.ngayChup) ?? ung.find(({ l }) => l.ngay === d.ngayChup))
          : chuaLay[0];
        if (chon) {
          theoTen.set(1, chon.i);
          daLayMotBuoi.add(`${d.dichVuId}|${chon.i}`);
        }
      } else tenBuoi.forEach((ten, k) => {
        const ung = dsLich
          .map((l, i) => ({ l, i }))
          .filter(({ l, i }) => !daNhan.has(i) && chuanTen(l.loai) === ten);
        /*
          DÙNG CHUNG BUỔI CỦA GÓI KHÁC — anh chốt 23/12/2026: gói chụp chịu lạy
          khai buổi "nhà gái", mà buổi nhà gái đã do gói chụp phóng sự nhận.
          Hết buổi cùng tên còn trống thì nhận chung buổi cùng tên TRÙNG NGÀY
          CHỤP của dòng này. Phải trùng ngày: hai dòng CPS của đám cưới hai
          ngày vẫn tách ra như cũ, dòng thứ hai không bị kéo về buổi của dòng đầu.
        */
        const dungChung = ung.length
          ? undefined
          : dsLich
              .map((l, i) => ({ l, i }))
              .find(({ l }) => chuanTen(l.loai) === ten && !!l.ngay && l.ngay === d.ngayChup);
        const chon = ung.find(({ l }) => l.ngay && l.ngay === d.ngayChup) ?? ung[0] ?? dungChung;
        if (chon) {
          theoTen.set(k + 1, chon.i);
          daNhan.add(chon.i);
        }
      });
      /*
        ĐOÁN THEO THỨ TỰ CHỈ KHI GÓI KHÔNG KHỚP TÊN BUỔI NÀO — rà 23/12/2026.
        Thử giả lập: gói chịu lạy khai "nhà gái", hợp đồng mới có buổi nhà
        trai, bản cũ gắn thợ chịu lạy sang nhà trai; gói ba buổi thiếu buổi
        giữa thì việc buổi 2 chồng lên buổi 3. Gói đã khai buổi mà khớp được
        ít nhất một tên thì buổi nào không khớp là CHƯA XẾP — để trống. Chỉ
        hợp đồng đặt tên buổi kiểu khác hẳn (hai dòng "Ngày chụp") mới đoán
        theo thứ tự, không lấy buổi gói khác đã nhận theo tên, và buổi 1 phải
        trùng ngày chụp của dòng.
      */
      const khaiBuoi = tenBuoi.length > 0;
      /*
        Đoán theo thứ tự thì NEO VÀO BUỔI TRÙNG NGÀY CHỤP của dòng, không neo
        vào vị trí đếm — đo 23/12/2026: Anh Thư - Công Thành (AppSheet) có ba
        dòng "Ngày chụp" 29/11, 10/01, 11/01; đếm vị trí thì buổi 1 của gói
        tiệc rơi vào 29/11 (bị loại), buổi 2 rơi vào 10/01 — sai cả hai.
      */
      const neo =
        khaiBuoi && theoTen.size === 0 && d.ngayChup
          ? dsLich.findIndex((l, i) => !daNhan.has(i) && l.ngay === d.ngayChup)
          : -1;
      for (const g of bang) {
        const b = g.buoiThu === null ? null : (neo >= 0 ? neo : dauLich) + g.buoiThu - 1;
        /* Buổi trỏ ra ngoài lịch (gói khai ba buổi mà lịch mới có hai dòng) thì bỏ gắn. */
        const doanThuTu =
          /* Gói một buổi không có buổi đúng loại thì để trống, không đoán theo thứ tự. */
          !(d.dichVuId && laMotBuoi.has(d.dichVuId)) &&
          b !== null &&
          b >= 0 &&
          b < dsLich.length &&
          (!khaiBuoi ||
            (theoTen.size === 0 &&
              !daNhan.has(b) &&
              (g.buoiThu !== 1 || !d.ngayChup || !dsLich[b].ngay || dsLich[b].ngay === d.ngayChup)));
        const i = g.buoiThu !== null && theoTen.has(g.buoiThu) ? theoTen.get(g.buoiThu)! : doanThuTu ? b : null;
        viec.push({
          chiTietId: d.id,
          lichChupId: i === null ? null : dsLich[i].id,
          loai: g.hangMuc?.trim() || "Việc",
          soLuong: d.soLuong,
          donGia: g.donGia,
          thanhTien: Math.round(g.donGia * d.soLuong),
          thoiHan: (i !== null ? dsLich[i].ngay : null) || d.ngayChup || null,
        });
      }
      dauLich += soBuoiCuaDong(d);
    }
    if (viec.length) ra.set(hopDongId, viec);
  }
  return ra;
}

/** Một hợp đồng. Mảng rỗng = không gói nào trong đó đã khai bảng đầu việc. */
export async function tinhDauViec(hopDongId: string): Promise<ViecSinh[]> {
  return (await tinhDauViecNhieu([hopDongId])).get(hopDongId) ?? [];
}

/**
 * VIỆC CŨ BAO NHIÊU NGÀY THÌ THÔI KHÔNG SINH NỮA.
 *
 * Đo 24/11/2026: 1.481 hợp đồng chép từ AppSheet chưa có đầu việc nào, nhưng
 * phần lớn đã giao xong từ lâu — 1.049 dòng đứng ở bước 12 và 348 dòng ở bước
 * 18. Sinh việc cho chúng chỉ làm bảng đầu việc đầy những dòng không ai làm.
 *
 * Lọc theo NGÀY CHỤP chứ không theo bước: bước bên AppSheet nhiều hợp đồng
 * không ai cập nhật tiếp nên không nói được gì. Lấy mốc 30 ngày thì còn 91
 * hợp đồng — đúng khoảng studio còn đang làm dở.
 */
const NGAY_CON_LAM = 30;

/** Ngày studio, lùi `n` ngày, dạng "YYYY-MM-DD" (nguyên tắc 35). */
function ngayLui(n: number): string {
  const [y, m, d] = homNayStudio().split("-").map(Number);
  const t = new Date(Date.UTC(y, m - 1, d));
  t.setUTCDate(t.getUTCDate() - n);
  return t.toISOString().slice(0, 10);
}

export type SoSinhViec = {
  hopDong: number;
  them: number;
  don: number;
  /** Việc web sinh mà ĐÃ có người đụng (giao, làm, phát sinh) — giữ lại, không dọn. */
  giu: number;
  /**
   * Việc web sinh đã có người, mà CHÍNH người ấy cũng đang giữ việc AppSheet
   * trên cùng dòng dịch vụ — bản trùng, đã bỏ (xem `boViecTrungNguoi`).
   */
  trung: { id: string; tenKhach: string | null; loai: string | null; nguoi: string; trangThai: string | null; thanhTien: number }[];
  /**
   * Việc web đã giao người được GỘP vào việc AppSheet chưa ai nhận cùng dòng,
   * cùng tiền — người và trạng thái chuyển sang, bản web bỏ (`gopViecSangAppSheet`).
   */
  gop: { tenKhach: string | null; tu: string | null; sang: string | null; nguoi: string; thanhTien: number }[];
};

/**
 * Việc web tự sinh mà CHƯA AI ĐỤNG — chỉ những việc này mới được dọn.
 *
 * Thêm 16/12/2026. Bản cũ dọn MỌI việc không mã AppSheet trên hợp đồng chép
 * từ AppSheet, dựa vào quy ước "web chưa có đường thêm việc tay". Quy ước ấy
 * gãy từ khi có nút thêm VIỆC PHÁT SINH (`actionsPhatSinh.ts` — việc ngoài
 * gói, có tiền thu khách) và từ khi web giao việc cho người: bấm "Đồng bộ
 * ngay" là xoá luôn việc đã giao, việc đang làm dở, việc phát sinh.
 *
 * Giờ chỉ dọn việc còn nguyên như lúc web sinh ra: chưa giao ai, chưa đổi
 * trạng thái, không phải phát sinh. Việc đã đụng thì giữ, chấp nhận hợp đồng
 * đó mang hai bộ việc — thừa một dòng thì xoá tay được, mất một dòng đã giao
 * thì không ai biết mà tìm lại.
 */
const CHUA_AI_DUNG = {
  laPhatSinh: false,
  trangThai: "Chưa giao việc",
  nguoiPhuTrachMaNV: null,
  ngayXuLy: null,
  ngayHoanThanh: null,
} as const;

/**
 * Chạy ngay sau mỗi lần chép từ AppSheet — anh chốt 24/11/2026.
 *
 * HAI VIỆC, theo đúng thứ tự:
 *
 * 1. DỌN TRÙNG trước. Hợp đồng nào web đã sinh việc giùm mà nay bên AppSheet
 *    đã có đầu việc thật thì bỏ phần web sinh đi — người làm bên kia mới là
 *    bản chính. CHỈ dọn việc chưa ai đụng (`CHUA_AI_DUNG`, sửa 16/12/2026).
 *
 * 2. SINH cho hợp đồng còn trống.
 *
 * CÁCH NHẬN RA VIỆC DO WEB SINH: không có `maAppSheet`, mà hợp đồng chứa nó
 * thì CÓ. Hợp đồng lập thẳng trên web cũng có việc không mã, nhưng hợp đồng
 * ấy tự nó không mã nên không lọt vào phép lọc này.
 *
 * `xemTruoc` (16/12/2026): chỉ ĐẾM, không xoá không thêm — cho bảng xem trước
 * của nút "Đồng bộ ngay". Lúc xem trước, đầu việc AppSheet của lượt này chưa
 * nằm trong database, nên người gọi đưa sẵn danh sách DÒNG DỊCH VỤ sẽ có việc
 * AppSheet (`ctSeCoViec`) để phép đếm khớp với lúc ghi thật.
 *
 * THEO TỪNG DÒNG DỊCH VỤ, KHÔNG THEO CẢ HỢP ĐỒNG — sửa 23/12/2026.
 *
 * Bản cũ chỉ sinh cho hợp đồng CHƯA CÓ VIỆC NÀO. Anh báo lịch cưới Xuân Nghi
 * - Thanh Tú 26–27/12 chỉ hiện việc buổi chụp album đã xong: hợp đồng ấy có
 * năm việc AppSheet của gói album (19/11), rồi 18/11 thêm bốn gói cưới — mà
 * vì hợp đồng "đã có việc" nên bốn gói đó không được sinh gì. Đo 23/12: 25
 * hợp đồng sắp chụp, 40 dòng, 158 việc rơi đúng vào kẽ hở này.
 *
 * Nay đơn vị là DÒNG: dòng nào chưa có việc thì sinh cho dòng đó; dòng nào
 * AppSheet đã có việc thật thì dọn phần web sinh trên DÒNG đó. Việc AppSheet
 * mang sẵn `chiTietId` (cột "Hợp đồng CT") nên tách được — đo 23/12 chỉ 18/5.897
 * việc AppSheet không ghép được dòng, và hợp đồng nào có loại việc ấy thì
 * vẫn đứng ngoài (không biết nó thuộc dòng nào, sinh thêm dễ thành hai bộ).
 */
export async function sinhDauViecKhiDongBo(
  xemTruoc?: { ctSeCoViec: string[] },
): Promise<SoSinhViec> {
  const prisma = getPrisma();

  /* 1. Dọn: việc web sinh trên DÒNG đã có việc thật từ AppSheet. */
  const coViecAS = {
    OR: [
      { chiTiet: { congViec: { some: { bamAppSheet: { not: null } } } } },
      ...(xemTruoc ? [{ chiTietId: { in: xemTruoc.ctSeCoViec } }] : []),
    ],
  };
  const tatCa = { bamAppSheet: null, hopDong: { bamAppSheet: { not: null } }, ...coViecAS };
  const nenDon = { ...tatCa, ...CHUA_AI_DUNG };
  const giuThoi = (await prisma.congViec.count({ where: tatCa })) - (await prisma.congViec.count({ where: nenDon }));
  const don = xemTruoc
    ? await prisma.congViec.count({ where: nenDon })
    : (await prisma.congViec.deleteMany({ where: nenDon })).count;
  const trung = await boViecTrungNguoi(tatCa, !!xemTruoc);
  const gop = await gopViecSangAppSheet(tatCa, !!xemTruoc);
  const giu = giuThoi - trung.length - gop.length;

  /*
    2. Sinh cho DÒNG còn trống và còn trong tầm làm việc.

    Dòng có ngày chụp thì xét ngày của chính nó. Dòng không ngày (sản phẩm:
    ảnh in, lens) thì đi theo hợp đồng — hợp đồng còn buổi nào trong tầm thì
    sinh, như bản cũ vẫn sinh cho mọi dòng của hợp đồng trống.

    HAI MỐC: hợp đồng trống giữ mốc 30 ngày như cũ. Hợp đồng ĐÃ CÓ VIỆC thì
    chỉ dòng SẮP CHỤP (từ hôm nay) — ở đó người bên AppSheet đã chia việc cho
    các buổi đã qua; buổi đã qua mà không có việc thì nhiều khả năng là cố ý,
    sinh thêm chỉ đẻ việc "quá hạn" không ai làm. Đo 23/12: mốc 30 ngày cho
    cả hai loại ra 196 việc / 44 hợp đồng, phần dư là buổi đã chụp xong.
  */
  const moc = ngayLui(NGAY_CON_LAM);
  const homNay = homNayStudio();
  const trongTam = (m: string) => ({
    OR: [
      { ngayChup: { gte: m } },
      { ngayChup: null, hopDong: { chiTiet: { some: { ngayChup: { gte: m } } } } },
    ],
  });
  const dongTrong = await prisma.chiTietHopDong.findMany({
    where: {
      matBenAppSheet: null,
      congViec: { none: {} },
      OR: [
        { hopDong: { congViec: { none: {} } }, ...trongTam(moc) },
        { hopDong: { congViec: { some: {} } }, AND: [trongTam(homNay)] },
      ],
      hopDong: {
        bamAppSheet: { not: null },
        congViec: { none: { bamAppSheet: { not: null }, chiTietId: null } },
      },
      ...(xemTruoc ? { id: { notIn: xemTruoc.ctSeCoViec } } : {}),
    },
    select: { id: true, hopDongId: true },
  });
  const idTrong = new Set(dongTrong.map((d) => d.id));
  /*
    Tính trên CẢ hợp đồng rồi mới lọc dòng: buổi của một dòng là buổi thứ mấy
    TRONG LỊCH CẢ HỢP ĐỒNG (`dauLich`), bỏ các dòng khác ra là gắn lệch buổi.
  */
  const tinhCa = await tinhDauViecNhieu([...new Set(dongTrong.map((d) => d.hopDongId))]);
  const tinh = new Map<string, ViecSinh[]>();
  for (const [hd, ds] of tinhCa) {
    const loc = ds.filter((v) => idTrong.has(v.chiTietId));
    if (loc.length) tinh.set(hd, loc);
  }

  let them = 0;
  for (const [hopDongId, ds] of tinh) {
    if (!xemTruoc) {
      await prisma.congViec.createMany({
        data: ds.map((v) => ({
          hopDongId,
          chiTietId: v.chiTietId,
          lichChupId: v.lichChupId,
          loai: v.loai,
          soLuong: v.soLuong,
          donGia: v.donGia,
          thanhTien: v.thanhTien,
          thoiHan: v.thoiHan,
          trangThai: "Chưa giao việc",
        })),
      });
    }
    them += ds.length;
  }
  return { hopDong: tinh.size, them, don, giu, trung, gop };
}

async function gopViecSangAppSheet(
  tatCa: Prisma.CongViecWhereInput,
  xemTruoc: boolean,
): Promise<SoSinhViec["gop"]> {
  /*
    MỖI VIỆC DƯ RA MỘT CÁI — anh báo 25/12/2026 ở lịch 26/12: Kim Ngân, Toàn
    Mỹ, Minh Dậu… mỗi buổi có "Chụp" (web sinh 24/11, anh đã giao người) và
    "Chụp nhà gái" (AppSheet tạo 23/12, chưa ai nhận) — cùng dòng dịch vụ, cùng
    300.000đ. Bước dọn chỉ bỏ việc web CHƯA ai đụng, nên việc đã giao ở lại
    cạnh bản AppSheet. Để vậy thì ai nhận nốt việc AppSheet là trả công hai lần.

    GỘP thay vì bỏ: bỏ bản web là mất người anh đã giao (lịch hôm sau thành
    "chưa giao"). Nên chuyển người, trạng thái, ngày làm, buổi và phát sinh
    sang việc AppSheet rồi mới bỏ bản web. AppSheet giữ tên việc (tên thật
    của studio) và mã để lần đồng bộ sau còn ghép được.

    CHỈ khi khớp CHẮC: cùng dòng dịch vụ, cùng thành tiền, việc AppSheet chưa
    ai nhận, và ghép đúng MỘT đối MỘT. Hai việc web cùng nhắm một việc
    AppSheet, hoặc một việc web khớp hai việc AppSheet → không đoán, để trang
    Soát lương đánh dấu "Có thể trùng" cho quản lý xem. Việc AppSheet ĐÃ có
    người khác thì cũng để yên — có thể hai người làm thật.
  */
  const prisma = getPrisma();
  const web = await prisma.congViec.findMany({
    where: { ...tatCa, laPhatSinh: false, nguoiPhuTrachMaNV: { not: null } },
    select: {
      id: true,
      chiTietId: true,
      loai: true,
      thanhTien: true,
      nguoiPhuTrachMaNV: true,
      trangThai: true,
      ngayXuLy: true,
      ngayHoanThanh: true,
      lichChupId: true,
      hopDong: { select: { tenKhach: true } },
    },
  });
  if (web.length === 0) return [];
  const as = await prisma.congViec.findMany({
    where: {
      chiTietId: { in: [...new Set(web.map((w) => w.chiTietId).filter((x): x is string => !!x))] },
      bamAppSheet: { not: null },
      matBenAppSheet: null,
      laPhatSinh: false,
      nguoiPhuTrachMaNV: null,
    },
    select: { id: true, chiTietId: true, loai: true, thanhTien: true, lichChupId: true },
  });
  const ungVien = (w: (typeof web)[number]) =>
    as.filter((a) => a.chiTietId === w.chiTietId && a.thanhTien === w.thanhTien);
  const cap = web.flatMap((w) => {
    const u = ungVien(w);
    return u.length === 1 ? [{ w, a: u[0] }] : [];
  });
  /* Một việc AppSheet chỉ nhận MỘT việc web. */
  const demA = new Map<string, number>();
  for (const c of cap) demA.set(c.a.id, (demA.get(c.a.id) ?? 0) + 1);
  const chac = cap.filter((c) => demA.get(c.a.id) === 1);

  if (!xemTruoc) {
    for (const { w, a } of chac) {
      await prisma.$transaction([
        prisma.congViec.update({
          where: { id: a.id },
          data: {
            nguoiPhuTrachMaNV: w.nguoiPhuTrachMaNV,
            trangThai: w.trangThai,
            ngayXuLy: w.ngayXuLy,
            ngayHoanThanh: w.ngayHoanThanh,
            lichChupId: a.lichChupId ?? w.lichChupId,
          },
        }),
        prisma.congViec.updateMany({ where: { viecGocId: w.id }, data: { viecGocId: a.id } }),
        prisma.congViec.delete({ where: { id: w.id } }),
      ]);
    }
  }
  return chac.map(({ w, a }) => ({
    tenKhach: w.hopDong?.tenKhach ?? null,
    tu: w.loai,
    sang: a.loai,
    nguoi: w.nguoiPhuTrachMaNV as string,
    thanhTien: w.thanhTien,
  }));
}

async function boViecTrungNguoi(
  tatCa: Prisma.CongViecWhereInput,
  xemTruoc: boolean,
): Promise<SoSinhViec["trung"]> {
  /*
    TRẢ CÔNG HAI LẦN — Tris tìm ra khi rà gian lận 24/12/2026, anh duyệt sửa.

    Bước dọn ở trên chỉ bỏ việc web sinh CHƯA AI ĐỤNG (`CHUA_AI_DUNG`, 16/12).
    Việc đã giao người thì giữ — đúng, để không mất việc đã giao — nhưng hệ quả
    là dòng dịch vụ mang HAI bộ việc: bộ web và bộ AppSheet, cả hai cùng vào
    lương. Đo 24/12: buổi cổng Cẩm Tiên - Quang Huy 25/11 có 4 người "Đã làm"
    ở cả hai bên (lương tháng 11 dư 350.000đ), Thùy Như có 2 cặp chờ bấm xong.

    Dấu hiệu trùng CHẮC CHẮN: cùng một người giữ việc ở cả hai bên trên CÙNG
    dòng dịch vụ. Bên AppSheet là bản gốc (người làm vẫn chấm ở đó trong giai
    đoạn chạy song song), nên bỏ bản web. KHÔNG ghép theo tên việc: Cẩm Tiên
    web ghi "Makeup" cho DTKB0406 còn AppSheet ghi "HAIR" — tên lệch, người
    mới là căn cứ. Khác người thì để yên: có thể hai người làm thật, trang
    Soát lương đánh dấu cho quản lý xem (xem `soatLuong.ts`).

    Phát sinh gắn vào việc bị bỏ không mất: cột `viecGocId` tự về null, dòng
    phát sinh vẫn giữ người và tiền của nó.
  */
  const prisma = getPrisma();
  const web = await prisma.congViec.findMany({
    where: { ...tatCa, laPhatSinh: false, nguoiPhuTrachMaNV: { not: null } },
    select: {
      id: true,
      chiTietId: true,
      nguoiPhuTrachMaNV: true,
      loai: true,
      trangThai: true,
      thanhTien: true,
      hopDong: { select: { tenKhach: true } },
    },
  });
  if (web.length === 0) return [];
  const asTheoDong = new Map<string, Set<string>>();
  for (const a of await prisma.congViec.findMany({
    where: {
      chiTietId: { in: [...new Set(web.map((w) => w.chiTietId).filter((x): x is string => !!x))] },
      bamAppSheet: { not: null },
      matBenAppSheet: null,
      nguoiPhuTrachMaNV: { not: null },
    },
    select: { chiTietId: true, nguoiPhuTrachMaNV: true },
  })) {
    const k = a.chiTietId as string;
    asTheoDong.set(k, (asTheoDong.get(k) ?? new Set()).add((a.nguoiPhuTrachMaNV as string).trim().toLowerCase()));
  }
  const bo = web.filter(
    (w) => w.chiTietId && asTheoDong.get(w.chiTietId)?.has((w.nguoiPhuTrachMaNV as string).trim().toLowerCase()),
  );
  if (bo.length && !xemTruoc) await prisma.congViec.deleteMany({ where: { id: { in: bo.map((b) => b.id) } } });
  return bo.map((b) => ({
    id: b.id,
    tenKhach: b.hopDong?.tenKhach ?? null,
    loai: b.loai,
    nguoi: b.nguoiPhuTrachMaNV as string,
    trangThai: b.trangThai,
    thanhTien: b.thanhTien,
  }));
}

/**
 * BUỔI MÀ BẢNG ĐẦU VIỆC CỦA GÓI ĐANG CHỈ CHO TỪNG VIỆC CHƯA LÀM XONG — anh báo
 * 23/12/2026: hợp đồng Văn Thương & Thúy Vy đã khai buổi ở gói GTC2DAY 22TR mà
 * mười việc vẫn nằm "Không thuộc buổi nào".
 *
 * Việc được sinh lúc hạng mục còn "Làm sau", rồi anh khai buổi trong bảng —
 * việc đã sinh không đi theo. Giống chuyện đổi tên PHOTO → PHOTO CHỊU LẠY,
 * chỉ khác là lần ấy mới cho TÊN đi theo, quên BUỔI.
 *
 * Trả về: id việc → { buổi bảng đang chỉ, hạn tương ứng, buổi việc đang gắn }.
 * Chỉ việc web của gói này, không phải phát sinh, chưa "Đã làm", và ghép được
 * đúng một dòng bảng (cùng dòng dịch vụ, cùng tên hạng mục). Không ghi gì.
 *
 * Nơi gọi chụp HAI LẦN — trước và sau khi lưu bảng — rồi chỉ dời việc nào
 * đang nằm ĐÚNG chỗ bảng cũ chỉ. Việc người lập đã tự dời sang buổi khác lúc
 * lập hợp đồng (ô buổi của từng việc trong form) thì để yên: đó là ý người.
 */
export async function buoiTheoBang(
  dichVuId: string,
): Promise<Map<string, { lichChupId: string | null; thoiHan: string | null; hienTai: string | null }>> {
  const prisma = getPrisma();
  const viec = await prisma.congViec.findMany({
    where: {
      chiTiet: { dichVuId },
      hopDongId: { not: null },
      maAppSheet: null,
      laPhatSinh: false,
      matBenAppSheet: null,
      OR: [{ trangThai: null }, { trangThai: { not: "Đã làm" } }],
    },
    select: { id: true, hopDongId: true, chiTietId: true, loai: true, lichChupId: true },
  });
  const ra = new Map<string, { lichChupId: string | null; thoiHan: string | null; hienTai: string | null }>();
  if (viec.length === 0) return ra;
  const tinh = await tinhDauViecNhieu([...new Set(viec.map((v) => v.hopDongId as string))]);
  for (const v of viec) {
    const ung = (tinh.get(v.hopDongId as string) ?? []).filter(
      /* Không phân biệt hoa thường: bảng ghi "Photo", việc sinh từ bản cũ ghi "PHOTO". */
      (x) => x.chiTietId === v.chiTietId && chuanTen(x.loai) === chuanTen(v.loai),
    );
    if (ung.length !== 1) continue;
    ra.set(v.id, { lichChupId: ung[0].lichChupId, thoiHan: ung[0].thoiHan, hienTai: v.lichChupId });
  }
  return ra;
}

/**
 * GẮN BUỔI CHO VIỆC WEB CÒN NẰM NGOÀI BUỔI — anh báo 31/12/2026: hợp đồng
 * Sông Tứ - Ngọc Diệu, bốn việc của gói ảnh cổng (Chụp hình cổng, Hair,
 * Makeup, Stylist) nằm "Không thuộc buổi nào", còn buổi "Chụp hình cổng"
 * 01/01 thì "chưa có đầu việc nào".
 *
 * Nguyên nhân: web chỉ gắn buổi MỘT LẦN, lúc sinh việc (đồng bộ 28/12). Lúc
 * đó buổi đầu của hợp đồng chưa ghép được với tên "Chụp hình cổng" của gói,
 * nên việc sinh ra không buổi. Sau đó buổi được sửa (đồng bộ 23:09 có "lịch
 * sửa", anh sửa lịch 23:26) — việc đã sinh không đi theo, và trang hợp đồng
 * coi việc web không buổi là hậu kỳ.
 *
 * Nay chạy lại phép gắn sau mỗi lần LƯU LỊCH và mỗi lần ĐỒNG BỘ, nhưng chỉ
 * đụng đúng chỗ an toàn:
 *  · chỉ việc web sinh (không mã AppSheet), không phải phát sinh, chưa "Đã làm";
 *  · chỉ việc ĐANG KHÔNG CÓ BUỔI — việc đã gắn buổi (kể cả do người tự dời)
 *    thì để yên;
 *  · ghép đúng MỘT việc tính lại (cùng dòng dịch vụ, cùng tên) mà việc đó có
 *    buổi. Việc hậu kỳ (bảng khai "làm sau") tính ra không buổi nên không đụng.
 *
 * `tuNgay`: chỉ gắn vào buổi từ ngày này trở đi (đồng bộ dùng hôm nay, để
 * không lật lại việc của những buổi đã qua). Đo 31/12: cả web có 5 việc ghép
 * được, 4 của Sông Tứ và 1 của buổi 19/12 đã qua.
 */
export async function ganBuoiChoViecChuaGan(
  hopDongIds: string[] | null,
  tuNgay?: string,
): Promise<{ id: string; loai: string | null; lichChupId: string; thoiHan: string | null }[]> {
  const prisma = getPrisma();
  const viec = await prisma.congViec.findMany({
    where: {
      ...(hopDongIds ? { hopDongId: { in: hopDongIds } } : { hopDongId: { not: null } }),
      maAppSheet: null,
      laPhatSinh: false,
      matBenAppSheet: null,
      lichChupId: null,
      OR: [{ trangThai: null }, { trangThai: { not: "Đã làm" } }],
    },
    select: { id: true, hopDongId: true, chiTietId: true, loai: true },
  });
  if (viec.length === 0) return [];
  const tinh = await tinhDauViecNhieu([...new Set(viec.map((v) => v.hopDongId as string))]);
  const gan: { id: string; loai: string | null; lichChupId: string; thoiHan: string | null }[] = [];
  for (const v of viec) {
    const ung = (tinh.get(v.hopDongId as string) ?? []).filter(
      (x) => x.chiTietId === v.chiTietId && chuanTen(x.loai) === chuanTen(v.loai),
    );
    if (ung.length !== 1 || !ung[0].lichChupId) continue;
    if (tuNgay && (!ung[0].thoiHan || ung[0].thoiHan < tuNgay)) continue;
    gan.push({ id: v.id, loai: v.loai, lichChupId: ung[0].lichChupId, thoiHan: ung[0].thoiHan });
  }
  for (const g of gan) {
    await prisma.congViec.update({
      where: { id: g.id },
      data: { lichChupId: g.lichChupId, ...(g.thoiHan ? { thoiHan: g.thoiHan } : {}) },
    });
  }
  return gan;
}
