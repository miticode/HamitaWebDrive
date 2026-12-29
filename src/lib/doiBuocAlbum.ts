import { databaseIsConfigured, getPrisma } from "@/lib/db";
import { ghiNhatKy } from "@/lib/nhatKy";
import type { HanhDong } from "@/lib/nhatKyChung";
import { docCacBuoc } from "@/lib/buocHopDong";
import { tenBuocTheoSo } from "@/lib/buocAnhGoc";
import type { NguoiDung } from "@/lib/phienNhanVien";
import { hopDongChoThaoTac, type LyDoKhongRo } from "@/lib/albumChung";
import { capNhatChuyenNhanh } from "@/lib/trangThaiBuoi";

/*
  ĐỔI BƯỚC HỢP ĐỒNG TỪ PHÍA ALBUM — gom lõi vào một chỗ, 19/11/2026.

  Hai sự kiện khác nhau cùng dẫn tới cùng một việc:

    1. NHÂN VIÊN bấm "Gửi thông báo" hoặc "Đã gửi file gốc" ở trang quản lý
       album  →  bước 2/3 sang 4, hoặc 10/11/12 sang 13.
    2. KHÁCH bấm "đã chọn xong" trên trang album của họ
       →  bước 4 sang 5, hoặc 13 sang 14.

  Hai sự kiện ở hai nơi hoàn toàn khác nhau trong mã nguồn — một cái là server
  action của trang admin, một cái là đường API công khai của khách. Nhưng phần
  việc thì y hệt: tra hợp đồng, tính bước đích, đổi, ghi nhật ký. Chép hai bản
  là sớm muộn lệch nhau một điều kiện, nên để MỘT chỗ và truyền vào phép tính
  bước khác nhau.
*/

/**
 * Người làm ghi vào nhật ký khi chính KHÁCH bấm, không phải nhân viên.
 *
 * Truyền null vào `ghiNhatKy` thì cột người làm ghi "(không rõ)" — đo thật
 * 19/11/2026 và đó là chữ nói SAI: nhân viên đọc nhật ký sẽ tưởng dữ liệu bị
 * lỗi, trong khi sự thật là khách tự báo trên trang album của họ. `id` để null
 * vì khách không có tài khoản nhân viên nào.
 */
export const NGUOI_KHACH = { id: null, ten: "Khách tự báo" } as const;

/** Kết quả đổi bước — nơi gọi dùng để nói cho người bấm biết việc đã xong. */
export type KetQuaDoiBuoc = {
  /** Đã đổi bước thật. */
  doiBuoc?: { tenKhach: string; tu: string; den: string };
  /** Album chưa gắn hợp đồng nên không có gì để đổi. */
  chuaGan?: true;
  /**
   * Album dùng chung nhiều hợp đồng mà không biết thao tác này nói về cái nào.
   *
   * Nơi gọi PHẢI nói ra chứ đừng im lặng: người bấm cần biết vì sao bước
   * không đổi, và việc cần làm là gắn thư mục cho đúng hợp đồng.
   */
  khongRoHopDong?: LyDoKhongRo;
  /** Có hợp đồng nhưng bước hiện tại không phải chỗ đáng đổi. */
  giuBuoc?: { tenKhach: string; buoc: string };
  /**
   * CÒN NHIỀU BUỔI CHƯA ĐÁNH DẤU GỬI ẢNH GỐC — anh yêu cầu 26/11/2026.
   *
   * Nút trên thẻ album không biết nó đang nói về buổi nào: album gắn với HỢP
   * ĐỒNG, không gắn buổi. Nhà một buổi thì không mơ hồ, tick luôn; nhà hai
   * ngày cưới thì đoán là có một nửa khả năng gắn nhầm nhà gái vào nhà trai.
   *
   * Nên nói thẳng còn mấy buổi và chỉ đường sang trang hợp đồng, thay vì
   * đoán hoặc im lặng không làm gì.
   */
  canTickBuoi?: { tenKhach: string; soBuoi: number; hopDongId: string };
  /**
   * Những trang cần vẽ lại, chỉ có khi bước đổi thật.
   *
   * Trả về đây chứ không tự gọi `revalidatePath`: hàm này còn được gọi từ
   * đường API của khách, và trộn việc vẽ lại trang quản lý vào lõi thì nơi
   * gọi không còn quyết định được nữa.
   */
  veLai?: string[];
};

/**
 * Đổi bước hợp đồng của một album.
 *
 * `tinhBuoc` nhận bước hiện tại, trả số bước đích hoặc null nếu đừng đổi —
 * đó là chỗ duy nhất hai sự kiện khác nhau.
 *
 * KHÔNG bao giờ ném lỗi, và đây là điều kiện bắt buộc của cả hai nơi gọi:
 *
 *   - Đường nhân viên gọi nó SAU KHI thông báo đã tới điện thoại khách. Nổ ở
 *     đây thì nhân viên thấy báo lỗi, tưởng tin chưa gửi, rồi bấm lại lần hai
 *     làm khách rung vô cớ.
 *   - Đường khách gọi nó sau khi đã ghi "đã chọn xong". Nổ ở đây thì khách
 *     thấy lỗi và tưởng việc báo của mình thất bại, trong khi studio đã nhận
 *     được — việc chính đã xong rồi, phần đổi bước chỉ là tiện thể.
 */
export async function doiBuocAlbum(
  galleryId: string,
  tinhBuoc: (buoc: number | null) => number | null,
  /**
   * Tên hành động ghi vào nhật ký — hoặc một hàm tính nó theo bước CŨ.
   *
   * Nhận cả hàm vì một nút có thể làm hai việc khác tên: nút gửi tin ở bước 2
   * là "đã gửi ảnh gốc", cùng nút ấy ở bước 5 là "đã gửi ảnh hoàn thiện" (anh
   * báo 26/11/2026). Ghi chung một tên thì người đọc nhật ký thấy "đã gửi ảnh
   * gốc" ở một hợp đồng đã qua khâu gốc từ lâu — sai sự thật.
   */
  hanhDong: HanhDong | ((buocCu: number | null) => HanhDong),
  nguoi: Pick<NguoiDung, "id" | "ten"> | null,
  /**
   * Thư mục khách vừa thao tác — chỉ cần khi album DÙNG CHUNG nhiều hợp đồng.
   *
   * Anh chốt 27/11/2026 cho khách book lần sau dùng chung album cũ. Từ lúc ấy
   * một album có thể chứa thư mục của mấy hợp đồng, nên "album này" không còn
   * đủ để biết đang nói về hợp đồng nào: khách bấm "đã chọn xong" ở mục ảnh bé
   * mà web đẩy bước hợp đồng cưới là sai hẳn.
   *
   * Bỏ trống thì chỉ trả lời được khi album có đúng một hợp đồng — xem
   * `hopDongChoThaoTac`.
   */
  tenMuc?: string | null,
): Promise<KetQuaDoiBuoc> {
  try {
    /* Chạy ở máy bằng kho JSON thì không có bảng hợp đồng — im lặng bỏ qua. */
    if (!databaseIsConfigured()) return {};

    const prisma = getPrisma();
    const album = await prisma.gallery.findUnique({
      where: { id: galleryId },
      select: { slug: true },
    });
    if (!album) return { chuaGan: true };

    /*
      HỎI MỘT CỬA DUY NHẤT xem thao tác này nói về hợp đồng nào — không đọc
      thẳng `Gallery.hopDongId` nữa. Album dùng chung có thể mang thư mục của
      mấy hợp đồng, và cột ấy chỉ trỏ tới cái ĐẦU TIÊN.
    */
    const chon = await hopDongChoThaoTac(galleryId, tenMuc);
    if ("lyDo" in chon) {
      return chon.lyDo === "chua-gan" ? { chuaGan: true } : { khongRoHopDong: chon.lyDo };
    }

    const hd = await prisma.hopDong.findUnique({
      where: { id: chon.hopDongId },
      select: { id: true, tenKhach: true, maHD: true, trangThai: true, buoc: true },
    });
    if (!hd) return { chuaGan: true };
    const cu = hd.trangThai ?? "chưa gõ bước";
    const so = tinhBuoc(hd.buoc);
    if (so === null) return { giuBuoc: { tenKhach: hd.tenKhach, buoc: cu } };

    /* Tên bước lấy từ bảng đang dùng, không viết cứng — xem `tenBuocTheoSo`. */
    const ten = tenBuocTheoSo(await docCacBuoc(), so);
    if (!ten) return { giuBuoc: { tenKhach: hd.tenKhach, buoc: cu } };

    await prisma.hopDong.update({ where: { id: hd.id }, data: { trangThai: ten, buoc: so } });

    /*
      GHI NHẬT KÝ, khác nút "Làm mới" (nút đó cố ý không ghi).

      Đây là đổi tiến độ của cả một nhà khách, và từ nay nó xảy ra ở NGOÀI
      trang hợp đồng. Người mở hợp đồng ra thấy bước đã nhảy mà không ai gõ
      thì phải tra được là ai, lúc nào, từ đâu.

      Khách bấm thì nơi gọi truyền `NGUOI_KHACH` — xem chú thích ở đó.
    */
    await ghiNhatKy({
      nguoi,
      hanhDong: typeof hanhDong === "function" ? hanhDong(hd.buoc) : hanhDong,
      doiTuong: "HopDong",
      doiTuongId: hd.id,
      chiTiet: { ten: `${hd.tenKhach} (${hd.maHD})`, doi: { "trạng thái": { truoc: cu, sau: ten } } },
    });

    /*
      Vừa lên bước 9 (xong nhánh chụp) mà ngày cưới còn phía trước thì đi
      tiếp sang nhánh tiệc ngay — 29/12/2026, xem `buocChuyenNhanh`. Không
      làm thì hợp đồng đứng ở "Hoàn thành" và thẻ album mất mọi nút của
      nhánh tiệc. Ghi riêng một dòng nhật ký "doi-buoc-sang-tiec".
    */
    const sangTiec = so === 9 ? await capNhatChuyenNhanh(hd.id, nguoi) : null;

    return {
      doiBuoc: { tenKhach: hd.tenKhach, tu: cu, den: sangTiec ?? ten },
      veLai: [`/admin/${album.slug}`, "/quan-ly/hop-dong", `/quan-ly/hop-dong/${hd.id}`],
    };
  } catch {
    /* Nuốt lỗi có chủ ý — xem chú thích trên. */
    return {};
  }
}
