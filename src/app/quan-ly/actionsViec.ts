"use server";

import { revalidatePath } from "next/cache";
import { getPrisma } from "@/lib/db";
import { layNguoiDung, laQuanTri } from "@/lib/phienNhanVien";
import { ghiNhatKy } from "@/lib/nhatKy";
import { khoaCuaToi } from "@/lib/hopDongMayChu";
import { MUI_GIO, tien } from "@/lib/constants";
import { kyDaChotCuaNgay } from "@/lib/luong";
import { phatSinhCanDuyet } from "@/lib/phatSinh";
import { TRANG_THAI_VIEC } from "@/lib/hopDongChung";
import { capNhatTrangThaiBuoi } from "@/lib/trangThaiBuoi";
import { chiaViec, tachViec } from "@/lib/tachViec";
import { anhTheoHopDong, laViecTheoTam } from "@/lib/soTamHauKy";
import {
  DON_GIA_TAM_VUOT_GOI_AB,
  TEN_VIEC_VUOT_GOI,
  kieuGoiDichVu,
  laViecAlbumTronGoi,
} from "@/lib/tienTheoTam";
import { henGuiNhanVien, ngayTin } from "@/lib/pushNhanVien";

/**
 * Giao đầu việc cho người, và đổi trạng thái việc — anh chốt 23/09/2026.
 *
 * Trước đó web chỉ XEM được đầu việc (bản chép từ AppSheet), nên từ lúc hợp
 * đồng lập thẳng trên web thì mọi đầu việc sinh ra đều nằm mãi ở "Chưa giao
 * việc": không ai giao được cho ai.
 *
 * AI ĐƯỢC LÀM GÌ (theo đúng bảng quyền anh chốt 21/09 ở nguyên tắc 52):
 * - Quản lý: giao việc cho bất kỳ ai, đổi trạng thái mọi việc.
 * - Người khác: **tự nhận** việc CHƯA GIAO cho ai (anh muốn ai rảnh thì nhận),
 *   và đổi trạng thái việc đang ghi tên mình. Không đụng được việc của người
 *   khác — kiểm ở máy chủ chứ không chỉ giấu nút (nguyên tắc 3).
 */

/** Hôm nay theo giờ studio, dạng "YYYY-MM-DD". */
function homNay(): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: MUI_GIO,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
}

async function nguoiDangDung() {
  const nguoi = await layNguoiDung();
  // Người đang cầm mật khẩu tạm chưa được làm gì ngoài đổi mật khẩu.
  return nguoi && !nguoi.doiMatKhau ? nguoi : null;
}

/**
 * Việc này người đang đăng nhập có được đụng vào không.
 *
 * `khoa` là mã nhân viên, hoặc tên đăng nhập với người chưa có mã (học viên) —
 * xem `khoaNguoi` trong `hopDongMayChu.ts`.
 */
function duocDung(
  viec: { nguoiPhuTrachMaNV: string | null },
  khoa: string | null,
  quanTri: boolean,
): boolean {
  if (quanTri) return true;
  if (!viec.nguoiPhuTrachMaNV) return true; // Việc chưa giao: ai rảnh thì nhận.
  return !!khoa && viec.nguoiPhuTrachMaNV.toLowerCase() === khoa.toLowerCase();
}

/**
 * ĐÃ ĐÁNH DẤU XONG THÌ NGƯỜI THƯỜNG KHÔNG ĐỤNG VÀO NỮA — anh chốt 24/11/2026.
 *
 * Lý do là TIỀN, không phải kỷ luật. Đánh dấu "Đã làm" là lúc web ghi ngày
 * hoàn thành, mà lương sản phẩm chính là tổng tiền công những việc có ngày
 * hoàn thành trong tháng (xem `tinhThuKyLuong`). Mở lại việc thì ngày ấy bị
 * xoá, tức tiền rút khỏi lương tháng đó — và đổi qua đổi lại vài lần thì
 * không còn ai biết con số nào là con số thật.
 *
 * Quản lý vẫn mở lại được: tick nhầm là chuyện có thật, chặn cứng cả hai phía
 * thì lối thoát duy nhất là xoá đầu việc rồi tạo lại, tệ hơn nhiều. Mọi lượt
 * mở lại đều vào nhật ký như trước.
 */
function daDanhDauXong(trangThai: string | null): boolean {
  return trangThai === "Đã làm";
}

/** Câu từ chối dùng chung cho cả hai action, để hai nơi không nói hai kiểu. */
const LOI_DA_XONG =
  "Việc này đã đánh dấu xong rồi nên không tự sửa lại được — nhờ quản lý mở giúp.";

export async function giaoViecAction(
  id: string,
  /** Mã nhân viên, hoặc tên đăng nhập với người chưa có mã. Rỗng = gỡ người. */
  khoaNhan: string,
): Promise<{ loi: string } | { ok: true }> {
  const nguoi = await nguoiDangDung();
  if (!nguoi) return { loi: "Phiên đăng nhập đã hết, anh chị đăng nhập lại giúp em." };
  const quanTri = laQuanTri(nguoi);

  const prisma = getPrisma();
  const viec = await prisma.congViec.findUnique({
    where: { id },
    select: {
      nguoiPhuTrachMaNV: true,
      trangThai: true,
      loai: true,
      /* Hai ô dưới chỉ để viết thông báo đẩy cho người được giao. */
      thoiHan: true,
      hopDong: { select: { tenKhach: true } },
    },
  });
  if (!viec) return { loi: "Đầu việc này không còn." };
  const khoaToi = khoaCuaToi(nguoi);
  if (!duocDung(viec, khoaToi, quanTri)) {
    return { loi: "Việc này đang của người khác — nhờ quản lý chuyển giúp." };
  }
  if (!quanTri && daDanhDauXong(viec.trangThai)) return { loi: LOI_DA_XONG };

  const ma = khoaNhan.trim();
  // Người thường chỉ được nhận về mình, không được đẩy sang người khác.
  if (!quanTri && ma && ma.toLowerCase() !== (khoaToi ?? "").toLowerCase()) {
    return { loi: "Anh chị chỉ nhận việc về mình được thôi." };
  }
  if (!quanTri && !ma) return { loi: "Chỉ quản lý mới gỡ người khỏi việc được." };
  /*
    Việc ĐÃ XONG thì không gỡ người — anh duyệt 21/12/2026. Lương sản phẩm
    cộng tiền công theo người làm; gỡ tên khỏi một việc đã xong là tiền công
    ấy không còn chảy vào lương của ai. Muốn đổi thì mở lại việc trước.
  */
  if (!ma && daDanhDauXong(viec.trangThai)) {
    return { loi: "Việc này đã xong — gỡ người thì không ai được tính tiền công. Mở lại việc trước rồi hãy gỡ." };
  }
  /*
    Nhận ra người theo MÃ hoặc TÊN ĐĂNG NHẬP — học viên chưa có mã vẫn nhận
    được việc (anh chốt 14/11). Vẫn phải là người CÒN LÀM: giao việc cho người
    đã nghỉ là việc treo mãi không ai làm.
  */
  if (
    ma &&
    !(await prisma.nhanVien.findFirst({
      where: { dangLam: true, OR: [{ maNV: ma }, { tenDangNhap: ma }] },
      select: { id: true },
    }))
  ) {
    return { loi: "Không tìm thấy nhân viên đang làm nào khớp." };
  }

  /*
    GHI CÓ ĐIỀU KIỆN cho người thường — 21/12/2026. Hai người cùng thấy một
    việc chưa giao, cùng bấm nhận: bản cũ đọc rồi ghi, nên người bấm sau đè
    tên người bấm trước mà không ai hay. Nay chỉ ghi nếu người phụ trách VẪN
    là người lúc nãy đọc được; có ai chen vào thì báo lại.
  */
  const daGhi = await prisma.congViec.updateMany({
    where: { id, ...(quanTri ? {} : { nguoiPhuTrachMaNV: viec.nguoiPhuTrachMaNV }) },
    data: {
      nguoiPhuTrachMaNV: ma || null,
      /*
        Giao việc mà trạng thái còn "Chưa giao việc" thì đẩy luôn sang "Đang
        làm": để nguyên thì bảng nói một đằng (có tên người) mà cột trạng thái
        nói một nẻo (chưa giao).
      */
      /*
        Gỡ người khỏi việc đang làm thì trả về "Chưa giao việc" — việc không
        tên ai mà vẫn "Đang làm" là chính cái lệch vừa sửa (xem dưới).
      */
      trangThai:
        ma && viec.trangThai === "Chưa giao việc"
          ? "Đang làm"
          : !ma && viec.trangThai === "Đang làm"
            ? "Chưa giao việc"
            : viec.trangThai,
    },
  });
  if (daGhi.count === 0) return { loi: "Vừa có người khác nhận việc này trước — tải lại trang để xem." };
  /* Dòng tấm vượt gói của Photoshop album đi theo người làm việc gốc — hai tiền của cùng một bộ ảnh. */
  await prisma.congViec.updateMany({
    where: { viecGocId: id, loai: TEN_VIEC_VUOT_GOI, laPhatSinh: true },
    data: { nguoiPhuTrachMaNV: ma || null },
  });

  await ghiNhatKy({
    nguoi: { id: nguoi.id, ten: nguoi.ten },
    hanhDong: "giao-dau-viec",
    doiTuong: "CongViec",
    doiTuongId: id,
    chiTiet: { viec: viec.loai ?? "", giaoCho: ma || "(gỡ người)" },
  });

  /*
    BÁO LÊN ĐIỆN THOẠI NGƯỜI ĐƯỢC GIAO — anh yêu cầu 24/12/2026.

    Chỉ báo khi có người MỚI nhận việc từ tay NGƯỜI KHÁC: tự nhận việc về mình
    thì không báo cho chính mình; giao lại cho đúng người đang giữ việc (bấm
    lại ô chọn) cũng không báo lần nữa.
  */
  const k = ma.toLowerCase();
  if (ma && k !== (khoaToi ?? "").toLowerCase() && k !== (viec.nguoiPhuTrachMaNV ?? "").toLowerCase()) {
    const han = ngayTin(viec.thoiHan);
    henGuiNhanVien(ma, {
      tieuDe: `${nguoi.ten} giao việc cho anh chị`,
      loi: [viec.loai?.trim() || "Đầu việc", viec.hopDong?.tenKhach?.trim()].filter(Boolean).join(" · ") +
        (han ? ` — hạn ${han}` : ""),
      duongDan: `/quan-ly/cong-viec?viec=1&nguoi=${encodeURIComponent(ma)}`,
    });
  }

  revalidatePath("/quan-ly/cong-viec");
  return { ok: true };
}

/** Máy chủ cần số tấm trước khi ghi "Đã làm" — xem `laViecTheoTam`. */
export type CanSoTam = {
  donGia: number;
  coAlbum: boolean;
  /** Ảnh khách thả tim ở các thư mục file gốc của hợp đồng — số điền sẵn. */
  anhChon: number;
  theoMuc: { tenMuc: string; so: number }[];
  /**
   * Có = Photoshop ALBUM trọn gói: số tấm nhập vào để tính phần vượt gói,
   * không nhân với đơn giá. `goi` null = album chưa đặt gói, người làm gõ.
   */
  album?: { goi: number | null; donGiaVuot: number };
};

export async function doiTrangThaiViecAction(
  id: string,
  trangThai: string,
  /** Số tấm đã chỉnh — chỉ dùng cho việc hậu kỳ tính theo tấm, khi chuyển sang "Đã làm". */
  soTam?: number,
  /** Số tấm trong gói album, người làm gõ — CHỈ dùng khi album chưa đặt gói. */
  goiTay?: number,
): Promise<{ loi: string } | { ok: true; canhBao?: string } | { canSoTam: CanSoTam }> {
  const nguoi = await nguoiDangDung();
  if (!nguoi) return { loi: "Phiên đăng nhập đã hết, anh chị đăng nhập lại giúp em." };
  if (!(TRANG_THAI_VIEC as readonly string[]).includes(trangThai)) {
    return { loi: "Trạng thái không có trong bảng." };
  }

  const prisma = getPrisma();
  const viec = await prisma.congViec.findUnique({
    where: { id },
    select: {
      nguoiPhuTrachMaNV: true,
      loai: true,
      ngayHoanThanh: true,
      trangThai: true,
      lichChupId: true,
      hopDongId: true,
      donGia: true,
      soLuong: true,
      thanhTien: true,
      laPhatSinh: true,
      chiTiet: { select: { dichVu: { select: { maDV: true, ten: true, maAlbum: true } } } },
    },
  });
  if (!viec) return { loi: "Đầu việc này không còn." };
  /*
    Phát sinh ghi tay KHÔNG đổi trạng thái ở đây — anh chốt 02/01/2027: "cần
    quản lý duyệt thì mới tính lương". "Đã làm" của nó nghĩa là đã duyệt, và
    chỉ đi qua `duyetPhatSinhAction` (chỉ quản lý). Để ngỏ đường này thì người
    giữ việc tự bấm "Đã làm" là tự duyệt tiền của chính mình.
  */
  if (phatSinhCanDuyet(viec)) return { loi: "Việc phát sinh do quản lý duyệt — không đổi trạng thái ở đây." };
  const kieu = kieuGoiDichVu(viec.chiTiet?.dichVu);
  const albumTronGoi = laViecAlbumTronGoi(viec, kieu);
  const quanTri = laQuanTri(nguoi);
  if (!duocDung(viec, khoaCuaToi(nguoi), quanTri)) {
    return { loi: "Việc này đang của người khác — nhờ quản lý đổi giúp." };
  }
  if (!quanTri && daDanhDauXong(viec.trangThai)) return { loi: LOI_DA_XONG };

  /*
    VIỆC CHƯA CÓ NGƯỜI THÌ KHÔNG "ĐANG LÀM" HAY "ĐÃ LÀM" ĐƯỢC — anh duyệt
    21/12/2026 sau bản soát quy trình.

    Lỗ cũ: ô trạng thái mở cho cả việc chưa giao, nên bấm thẳng "Đã làm" là
    ra một việc xong mà không tên ai — tiền công không vào lương người nào,
    còn người thường bấm nhầm thì bị khoá luôn (xem `daDanhDauXong`).

    Người thường bấm trạng thái trên việc chưa giao thì hiểu là NHẬN VIỆC VỀ
    MÌNH — đúng ý "ai rảnh thì nhận" — nên ghi tên họ vào luôn. Quản lý thì
    phải chọn người trước: họ hay đổi trạng thái hộ người khác, tự ghi tên
    quản lý vào là sai người nhận tiền.
  */
  const chuaCoNguoi = !viec.nguoiPhuTrachMaNV;
  let nhanVe: string | null = null;
  if (chuaCoNguoi && trangThai !== "Chưa giao việc") {
    if (quanTri) return { loi: "Việc này chưa có người làm — chọn người ở ô bên trái trước." };
    nhanVe = khoaCuaToi(nguoi);
    if (!nhanVe) return { loi: "Tài khoản này chưa có mã nhân viên nên chưa nhận việc được — nhờ quản lý giao giúp." };
  }

  /*
    VIỆC HẬU KỲ THEO TẤM: "ĐÃ LÀM" PHẢI KÈM SỐ TẤM — anh chốt 25/12/2026.

    Không có số tấm thì thành tiền là một tấm (3.000đ) và lương tính đúng
    chừng đó. Lần bấm đầu chưa có số → trả gợi ý (ảnh khách thả tim) về để ô
    trạng thái hỏi; lần sau mang số tấm lên mới ghi. Chặn ở MÁY CHỦ, không chỉ
    ở ô bấm: ai gọi thẳng action mà không có số tấm thì cũng không ghi được.
  */
  /*
    PHOTOSHOP ALBUM TRỌN GÓI — anh chốt 25/12/2026: 100.000đ một lần, khách
    chọn vượt số tấm của gói thì mỗi tấm vượt thêm 3.000đ (xem tienTheoTam.ts).
    Cũng hỏi số tấm như việc theo tấm, nhưng số ấy KHÔNG nhân với đơn giá của
    việc gốc — nó chỉ để ra số tấm vượt gói.

    Đếm ảnh theo PHẦN của gói (`kieu`): việc hình cổng chỉ đếm thư mục hình
    cổng, việc album chỉ đếm thư mục album.
  */
  let tam: number | null = null;
  let anhChon: number | null = null;
  let vuot: { tam: number; goi: number; so: number; tuGoGoi: boolean } | null = null;
  if (trangThai === "Đã làm" && (laViecTheoTam(viec) || albumTronGoi)) {
    const anh = viec.hopDongId ? (await anhTheoHopDong([viec.hopDongId], kieu)).get(viec.hopDongId) : undefined;
    const goiAlbum = albumTronGoi && anh?.soAnhGoi ? anh.soAnhGoi : null;
    if (soTam === undefined) {
      return {
        canSoTam: {
          donGia: viec.donGia,
          coAlbum: !!anh,
          anhChon: anh?.anhChon ?? 0,
          theoMuc: anh?.theoMuc ?? [],
          ...(albumTronGoi ? { album: { goi: goiAlbum, donGiaVuot: DON_GIA_TAM_VUOT_GOI_AB } } : {}),
        },
      };
    }
    if (!Number.isInteger(soTam) || soTam < 1 || soTam > 5000) {
      return { loi: "Số tấm phải là số nguyên từ 1 tới 5.000." };
    }
    anhChon = anh ? anh.anhChon : null;
    if (albumTronGoi) {
      /* Gói đọc từ album thì lấy của album — không tin số máy gửi lên, kẻo gõ gói nhỏ đi để ra nhiều tấm vượt. */
      const goi = goiAlbum ?? goiTay;
      if (goi === undefined || !Number.isInteger(goi) || goi < 1 || goi > 5000) {
        return { loi: "Album chưa đặt gói — gõ số tấm có trong gói album (số nguyên từ 1 tới 5.000)." };
      }
      vuot = { tam: soTam, goi, so: Math.max(0, soTam - goi), tuGoGoi: goiAlbum === null };
    } else {
      tam = soTam;
    }
  }

  /*
    NGÀY HOÀN THÀNH TÍNH THEO LOẠI VIỆC — anh chốt 21/12/2026.

      · Việc PHẢI CÓ MẶT (gắn vào một buổi chụp có ngày) → ngày của buổi đó.
        Thợ chụp 30/11 mà 02/12 mới bấm xong thì tiền công vẫn thuộc tháng 11
        — lương sản phẩm cộng theo cột này (`luong.ts`).
      · Việc HẬU KỲ (không gắn buổi, hoặc buổi chưa có ngày) → ngày bấm xong.

    Ngày buổi đọc NGAY LÚC BẤM, không tin `viec.ngayHoanThanh` cũ: việc gắn
    buổi thì ngày đúng luôn là ngày buổi, kể cả khi trước đó đã ghi khác.
  */
  let ngayXong: string | null = null;
  if (trangThai === "Đã làm") {
    const buoi = viec.lichChupId
      ? await prisma.lichChup.findUnique({ where: { id: viec.lichChupId }, select: { ngay: true } })
      : null;
    ngayXong = buoi?.ngay || viec.ngayHoanThanh || homNay();
  }

  /* Có điều kiện như ở `giaoViecAction` — hai người cùng nhận một việc chưa giao. */
  let vuotCu = 0;
  const daGhi = await prisma.$transaction(async (tx) => {
    const ghi = await tx.congViec.updateMany({
      where: { id, ...(quanTri ? {} : { nguoiPhuTrachMaNV: viec.nguoiPhuTrachMaNV }) },
      data: {
        ...(nhanVe ? { nguoiPhuTrachMaNV: nhanVe } : {}),
        trangThai,
        /*
          Ngày hoàn thành ghi khi chuyển sang "Đã làm", và XOÁ khi mở lại việc —
          để lại ngày cũ trên một việc đang làm dở là con số nói dối.
        */
        ngayHoanThanh: ngayXong,
        ...(tam !== null ? { soLuong: tam, thanhTien: tam * viec.donGia } : {}),
      },
    });
    /*
      Dòng tấm vượt gói SINH LẠI mỗi lần đổi trạng thái việc album: mở lại thì
      gỡ (việc chưa xong thì chưa có tấm vượt nào), bấm xong thì ghi theo số
      vừa nhập. Chỉ đụng dòng do chính chỗ này sinh — cùng tên, cùng việc gốc.
    */
    if (ghi.count > 0 && albumTronGoi) {
      const cu = await tx.congViec.findMany({
        where: { viecGocId: id, loai: TEN_VIEC_VUOT_GOI, laPhatSinh: true },
        select: { thanhTien: true },
      });
      vuotCu = cu.reduce((s, v) => s + v.thanhTien, 0);
      if (cu.length) await tx.congViec.deleteMany({ where: { viecGocId: id, loai: TEN_VIEC_VUOT_GOI, laPhatSinh: true } });
      if (vuot && vuot.so > 0) {
        await tx.congViec.create({
          data: {
            hopDongId: viec.hopDongId,
            viecGocId: id,
            nguoiPhuTrachMaNV: nhanVe ?? viec.nguoiPhuTrachMaNV,
            chiTietId: null,
            laPhatSinh: true,
            loai: TEN_VIEC_VUOT_GOI,
            soLuong: vuot.so,
            donGia: DON_GIA_TAM_VUOT_GOI_AB,
            thanhTien: vuot.so * DON_GIA_TAM_VUOT_GOI_AB,
            /* Tiền này tiệm trả người làm, không thu thêm khách — khách trả ảnh vượt gói ở dòng dịch vụ riêng. */
            thuKhach: 0,
            trangThai: "Đã làm",
            ngayHoanThanh: ngayXong,
            ghiChu: `Khách chọn ${vuot.tam} tấm, gói ${vuot.goi} tấm${vuot.tuGoGoi ? " (gói do người làm gõ)" : ""}`,
          },
        });
      }
    }
    return ghi;
  });
  if (daGhi.count === 0) return { loi: "Vừa có người khác nhận việc này trước — tải lại trang để xem." };

  /*
    Kéo trạng thái BUỔI CHỤP theo — anh báo 25/11/2026: bốn thợ đều bấm xong
    việc của mình mà buổi vẫn nằm ở "Chưa làm", vì không ai nghĩ tới chuyện
    phải đổi thêm một ô nữa. Chỉ nâng, không hạ — xem `trangThaiBuoi.ts`.
  */
  /* Tính theo cả việc AppSheet không gắn buổi — sửa 24/12/2026, xem `capNhatTrangThaiBuoi`. */
  const buoiMoi = await capNhatTrangThaiBuoi(id, { id: nguoi.id, ten: nguoi.ten });

  await ghiNhatKy({
    nguoi: { id: nguoi.id, ten: nguoi.ten },
    hanhDong: "doi-trang-thai-viec",
    doiTuong: "CongViec",
    doiTuongId: id,
    /* Ghi cả chữ buổi vừa nhảy sang, để sau này lần ra ai làm nó đổi. */
    chiTiet: {
      viec: viec.loai ?? "",
      trangThai,
      ...(nhanVe ? { tuNhan: nhanVe } : {}),
      ...(buoiMoi ? { buoiChup: buoiMoi } : {}),
      /*
        Số tấm là thứ quyết định tiền — ghi kèm số ảnh khách chọn lúc ấy để
        trang Soát việc so được (null = hợp đồng chưa nối album, tự gõ).
      */
      ...(tam !== null
        ? {
            soTam: tam,
            anhKhachChon: anhChon ?? "chưa nối album",
            doi: { "tiền công": { truoc: viec.thanhTien, sau: tam * viec.donGia } },
          }
        : {}),
      ...(vuot
        ? {
            soTam: vuot.tam,
            goiAlbum: vuot.tuGoGoi ? `${vuot.goi} (tự gõ)` : vuot.goi,
            anhKhachChon: anhChon ?? "chưa nối album",
            doi: { "tiền tấm vượt gói": { truoc: vuotCu, sau: vuot.so * DON_GIA_TAM_VUOT_GOI_AB } },
          }
        : albumTronGoi && vuotCu > 0
          ? { doi: { "tiền tấm vượt gói": { truoc: vuotCu, sau: 0 } } }
          : {}),
    },
  });
  revalidatePath("/quan-ly/cong-viec");
  if (albumTronGoi && viec.hopDongId) revalidatePath("/quan-ly/hop-dong/" + viec.hopDongId);
  if (buoiMoi) {
    revalidatePath("/quan-ly/lich");
    revalidatePath("/quan-ly/hop-dong", "layout");
  }

  /*
    KỲ LƯƠNG CỦA NGÀY NÀY ĐÃ CHỐT? — anh chọn 30/12/2026: giữ cách tính theo
    ngày buổi, chỉ cảnh báo rõ. Xem `docViecSauChot` trong luong.ts.

    Ghi một dòng nhật ký riêng (không nhét vào dòng `doi-trang-thai-viec` ở
    trên): trang Lương và Tổng quan lọc đúng loại này, khỏi phải lục hết mọi
    lần đổi trạng thái. Tiền 0đ thì thôi — không có gì để trả mà báo.
  */
  if (trangThai === "Đã làm" && ngayXong) {
    const kyChot = await kyDaChotCuaNgay(ngayXong);
    const tienViec = (tam !== null ? tam * viec.donGia : viec.thanhTien) + (vuot ? vuot.so * DON_GIA_TAM_VUOT_GOI_AB : 0);
    if (kyChot && tienViec > 0) {
      await ghiNhatKy({
        nguoi: { id: nguoi.id, ten: nguoi.ten },
        hanhDong: "viec-vao-ky-da-chot",
        doiTuong: "CongViec",
        doiTuongId: id,
        chiTiet: {
          ky: kyChot,
          maNV: nhanVe ?? viec.nguoiPhuTrachMaNV,
          viec: viec.loai ?? "Việc",
          ngay: ngayXong,
          tien: tienViec,
        },
      });
      revalidatePath("/quan-ly/luong");
      revalidatePath("/quan-ly");
      return {
        ok: true,
        canhBao: `Việc này tính vào lương tháng ${kyChot} — kỳ đó đã chốt, nên ${tien(tienViec)}đ chưa nằm trong phiếu lương. Web đã báo quản lý.`,
      };
    }
  }
  return { ok: true };
}

/**
 * TÁCH MỘT PHẦN CỦA ĐẦU VIỆC RA THÀNH VIỆC RIÊNG — anh chọn 01/01/2027.
 *
 * Dòng dịch vụ số lượng 2 trở lên (gói chụp Tết cho con và mẹ, makeup khách
 * tiệc ba người…) sinh MỘT việc mang tiền gấp số lượng: "Chụp 2 × 100.000đ".
 * Con chụp trước, mẹ chụp sau, hai thợ khác nhau thì không giao được — một
 * việc chỉ có một người.
 *
 * Mỗi lần bấm tách đúng 1 phần: việc gốc còn (số lượng − 1), việc mới số
 * lượng 1, cùng tên, cùng đơn giá, cùng buổi, CHƯA GIAO AI. Tổng tiền không
 * đổi. Không tự tách lúc sinh việc vì phần lớn dòng như vậy một thợ làm hết
 * (đo 2026: 156/1.550 dòng dịch vụ có số lượng ≥ 2) — tự tách là bảng việc dài
 * gấp mấy lần cho không ai cần.
 *
 * Chặn: chỉ quản lý; không phải phát sinh; chưa "Đã làm" (tiền đã vào lương
 * theo người làm); không phải việc tính theo tấm (số lượng ở đó là số tấm,
 * tách ra vô nghĩa); số lượng phải là số nguyên ≥ 2.
 */
export async function tachViecAction(id: string): Promise<{ loi: string } | { ok: true }> {
  const nguoi = await nguoiDangDung();
  if (!nguoi) return { loi: "Phiên đăng nhập đã hết, anh chị đăng nhập lại giúp em." };
  if (!laQuanTri(nguoi)) return { loi: "Chỉ quản lý mới tách việc được." };

  const kq = await tachViec(id);
  if ("loi" in kq) return kq;
  const v = kq.viec;

  await ghiNhatKy({
    nguoi: { id: nguoi.id, ten: nguoi.ten },
    hanhDong: "tach-viec",
    doiTuong: "CongViec",
    doiTuongId: id,
    chiTiet: { viec: v.loai ?? "", khach: v.tenKhach ?? "", tu: v.soLuong, con: v.soLuong - 1, donGia: v.donGia },
  });
  if (v.hopDongId) revalidatePath(`/quan-ly/hop-dong/${v.hopDongId}`);
  revalidatePath("/quan-ly/cong-viec");
  revalidatePath("/quan-ly/lich");
  return { ok: true };
}

/**
 * CHIA ĐỀU MỘT ĐẦU VIỆC CHO NHIỀU NGƯỜI — anh chọn 02/01/2027: gói 2 cảnh,
 * Ngân stylist cảnh 1, Mi tự stylist cảnh 2 → chia việc stylist làm 2 phần,
 * mỗi phần nửa tiền, giao mỗi người một phần. Cách lưu và phép chặn: xem
 * `chiaViec` trong `src/lib/tachViec.ts`. Chỉ quản lý, như Tách.
 */
export async function chiaViecAction(id: string, soPhan: number): Promise<{ loi: string } | { ok: true }> {
  const nguoi = await nguoiDangDung();
  if (!nguoi) return { loi: "Phiên đăng nhập đã hết, anh chị đăng nhập lại giúp em." };
  if (!laQuanTri(nguoi)) return { loi: "Chỉ quản lý mới chia việc được." };

  const kq = await chiaViec(id, soPhan);
  if ("loi" in kq) return kq;
  const v = kq.viec;

  await ghiNhatKy({
    nguoi: { id: nguoi.id, ten: nguoi.ten },
    hanhDong: "chia-viec",
    doiTuong: "CongViec",
    doiTuongId: id,
    chiTiet: { viec: v.loai ?? "", khach: v.tenKhach ?? "", soPhan, donGia: v.donGia },
  });
  if (v.hopDongId) revalidatePath(`/quan-ly/hop-dong/${v.hopDongId}`);
  revalidatePath("/quan-ly/cong-viec");
  revalidatePath("/quan-ly/lich");
  return { ok: true };
}
