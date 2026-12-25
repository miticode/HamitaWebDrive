import { getPrisma } from "@/lib/db";
import { laMucHoanThien, ngayStudio, ngayVietTat, soNgayToiHan } from "@/lib/constants";
import { tinhVuotAlbum } from "@/lib/anhIn";
import { hanLayDaXong } from "@/lib/buocAnhGoc";
import { docKhachDoi } from "@/lib/khachDoiSauXong";

/**
 * Những việc STUDIO phải tự làm, gom vào một chỗ trên trang quản lý album
 * (nguyên tắc 39). Không ai gọi điện làm thay được những việc này — phải tự mở
 * ra làm.
 *
 * KHÔNG GỌI DRIVE (nguyên tắc 9): khung này không biết Media vừa đổ thêm ảnh vào
 * thư mục cũ hay chưa — thứ đó chỉ lộ ra khi đọc lại Drive, đừng thêm vào đây.
 *
 * Làm lại 24/12/2026 (anh: "kiểm tra thật kĩ… lấy thêm thông báo quan trọng…
 * câu từ dễ hiểu hơn"). Đo trước khi sửa, trên dữ liệu thật:
 * - Nhà "Nhã Hân & Tân Lộc" nhờ chỉnh lại ảnh đã 33 NGÀY mà khung trống trơn —
 *   có người bấm "đã đọc" một lần là thông báo biến mất vĩnh viễn, dù việc vẫn
 *   còn nguyên. Nay việc còn dở thì HIỆN LẠI khi để lâu hơn (xem `bacCho`).
 * - 25 thư mục khách hẹn NGÀY LẤY HÌNH (nguyên tắc 66), 3 cái rơi đúng hôm nay
 *   và ngày mai, mà khung không hề nhắc. Nay có loại "hạn lấy hình".
 * - Thư mục ẢNH ĐÃ CHỈNH khách bấm "Đã ok" cũng bị báo "làm đơn giao in" —
 *   sai việc: ảnh đó đã duyệt, việc tiếp theo là gửi in.
 * - "Đã chọn 110 tấm in" đếm cả thư mục khách CHƯA chọn xong. Nay chỉ đếm thư
 *   mục đã báo xong, kèm số tấm vượt gói và tiền phải thu thêm.
 */

export type MucDo = "gap" | "nen";

/** Loại thông báo — quyết định biểu tượng và sắc (nguyên tắc 70) ở giao diện. */
export type LoaiThongBao = "xong" | "duyet" | "sua" | "han" | "them" | "goi" | "ma";

export type ThongBao = {
  /** Khoá để React phân biệt các dòng, đồng thời là khoá của dấu "đã đọc". */
  id: string;
  loai: LoaiThongBao;
  mucDo: MucDo;
  /** Việc cần làm, viết ngắn. */
  tieuDe: string;
  /** Vì sao đáng để ý và phải làm gì — nói rõ HẬU QUẢ, đừng chỉ tả hiện trạng. */
  chiTiet: string;
  /** Nhãn trạng thái nhỏ: "Chờ 33 ngày", "Hôm nay"… `nguy` đỏ, `canh-bao` vàng. */
  nhan?: { chu: string; kieu: "nguy" | "canh-bao" };
  /** "3 giờ trước" — tính ở MÁY CHỦ, để trình duyệt không vẽ lệch giờ (hydration). */
  khi?: string;
  slug?: string;
  tenAlbum?: string;
  /**
   * Id ĐỜI CŨ của cùng thông báo — dấu "đã đọc" đặt trên id cũ vẫn có hiệu lực.
   * Đổi cách đặt id 24/12/2026 mà không có cái này thì 490 dấu đã đọc mất tác
   * dụng và mọi việc anh đã dẹp hiện lại cùng lúc (đo: 109 thông báo).
   */
  idCu?: string | string[];
  /**
   * Mốc của LẦN XẢY RA MỚI NHẤT (ms). Có mốc thì dấu "đã đọc" đặt trên `idCu`
   * chỉ còn hiệu lực nếu được bấm SAU mốc này.
   *
   * Thêm 25/12/2026: id cũ chỉ mang SỐ thư mục, nên khách báo xong → studio
   * đọc → khách bấm "chọn thêm", đổi ảnh, báo xong LẠI thì số thư mục y như
   * cũ, id y như cũ, và thông báo không bao giờ hiện lại. Đo trên dữ liệu
   * thật: 13 nhà rơi đúng cảnh này. Nay id mang mốc giờ (`moc`), và dấu đọc
   * kiểu cũ chỉ được tính khi nó mới hơn lần báo gần nhất.
   *
   * Chỉ áp cho lần báo trong 30 ngày qua: báo lại từ hơn một tháng trước thì
   * studio chắc chắn đã xử lý, hiện lại chỉ là nhiễu (đo 25/12: có nhà báo lại
   * từ 106 ngày trước).
   */
  tuLuc?: number;
};

/**
 * Thứ tự hiện, nhỏ đứng trước. Việc có HẠN và việc có người đang ĐỢI lên đầu;
 * nhắc nhở cấu hình (gói ảnh, mã) xuống cuối.
 */
const UU_TIEN: Record<LoaiThongBao, number> = {
  han: 0, sua: 1, them: 2, xong: 3, duyet: 3, ma: 4, goi: 5,
};

const TIEN_TO_DA_DOC = "da-doc-tb:";

export function khoaDaDoc(id: string): string {
  return TIEN_TO_DA_DOC + id;
}

const MOT_NGAY = 86_400_000;

/** Mốc giờ gọn để nhét vào id: giây, cơ số 36. */
const moc = (t: number) => Math.floor(t / 1000).toString(36);

/** "vừa xong", "25 phút trước", "3 giờ trước", "hôm qua", "12 ngày trước". */
function khiNao(luc: Date, nay: number): string {
  const phut = Math.max(0, Math.round((nay - luc.getTime()) / 60_000));
  if (phut < 2) return "vừa xong";
  if (phut < 60) return `${phut} phút trước`;
  const gio = Math.round(phut / 60);
  if (gio < 24) return `${gio} giờ trước`;
  const ngay = Math.round(phut / 1440);
  return ngay === 1 ? "hôm qua" : `${ngay} ngày trước`;
}

/**
 * Bậc thời gian chờ — để việc CÒN DỞ hiện lại sau khi đã bấm "đã đọc".
 *
 * Bậc nằm trong id: chờ thêm qua một mốc thì id đổi, dấu tích cũ không còn
 * khớp và thông báo trở lại, kèm số ngày đã chờ. Mốc thưa dần: ngày đầu dễ có
 * lý do, tuần thứ hai thì thật sự có người bị bỏ quên.
 */
function bacCho(ngay: number): number {
  return [30, 14, 7, 3].find((m) => ngay >= m) ?? 0;
}

const tien = (n: number) => n.toLocaleString("vi-VN");
const nhayKep = (ds: string[]) => ds.map((t) => `“${t}”`).join(", ");

export async function docThongBao(): Promise<ThongBao[]> {
  const prisma = getPrisma();
  const nay = Date.now();

  const [galleries, lists, selections, mucXong, goiMuc, guiIn, daDoc] = await Promise.all([
    prisma.gallery.findMany({
      orderBy: { createdAt: "desc" },
      /* Bước hợp đồng — để thôi nhắc hạn lấy hình khi hình in đã về (`hanLayDaXong`). */
      include: { hopDong: { select: { buoc: true } } },
    }),
    prisma.selectionList.findMany(),
    prisma.selection.findMany({
      /* `albumName` là TÊN THƯ MỤC chứa tấm ảnh — cần để tính theo từng thư mục. */
      select: { listId: true, driveFileId: true, createdAt: true, albumName: true },
    }),
    prisma.mucXong.findMany(),
    prisma.goiMuc.findMany({ select: { galleryId: true, tenMuc: true, soAnh: true, chiChinh: true } }),
    prisma.guiIn.findMany({ select: { galleryId: true, luc: true } }),
    /*
      Đọc một lượt mọi dấu đã đọc rồi lọc trong bộ nhớ. Nuốt lỗi: bảng Moc có
      sau nên bản deploy cũ có thể chưa có — coi như chưa đọc cái nào còn hơn
      cả khung chết.
    */
    prisma.moc
      .findMany({ where: { ten: { startsWith: TIEN_TO_DA_DOC } }, select: { ten: true, luc: true } })
      .catch(() => [] as { ten: string; luc: Date }[]),
  ]);
  /* Khách đổi lựa chọn sau khi đã báo xong — 60 ngày gần nhất là đủ, cũ hơn đã xử lý từ lâu. */
  const khachDoi = await docKhachDoi(new Date(nay - 60 * MOT_NGAY)).catch(() => []);

  const docLuc = new Map(daDoc.map((m) => [m.ten.slice(TIEN_TO_DA_DOC.length), m.luc.getTime()]));
  const galleryCuaList = new Map(lists.map((l) => [l.id, l.galleryId]));
  const listTim = new Set(lists.filter((l) => l.icon === "heart").map((l) => l.id));

  const ra: ThongBao[] = [];

  for (const g of galleries) {
    const ten = g.clientName ?? g.title;
    const chung = { slug: g.slug, tenAlbum: ten };
    // Chỉ lượt tim — tick đã bỏ 15/09/2026, dòng tick cũ không còn tính.
    const cuaNo = selections.filter(
      (s) => galleryCuaList.get(s.listId) === g.id && listTim.has(s.listId),
    );
    const timTheoMuc = new Map<string, Set<string>>();
    for (const s of cuaNo) {
      const set = timTheoMuc.get(s.albumName) ?? new Set<string>();
      set.add(s.driveFileId);
      timTheoMuc.set(s.albumName, set);
    }
    const soTim = new Set(cuaNo.map((s) => s.driveFileId)).size;
    const goiCuaNo = goiMuc.filter((x) => x.galleryId === g.id);
    const lanGuiIn = guiIn.filter((x) => x.galleryId === g.id).map((x) => x.luc.getTime());

    /*
      1. CHƯA ĐẶT GÓI ẢNH — hai mức, đừng gộp: đã có khách thả tim thì GẤP (đơn
      giao in không tính được tiền vượt gói, tới ngày giao mới lộ ra); chưa ai
      thả tim thì chỉ là lời nhắc.
    */
    if (g.soAnhTrongGoi === null) {
      ra.push(
        soTim > 0
          ? {
              id: `goi-${g.id}`,
              loai: "goi",
              mucDo: "gap",
              tieuDe: `Chưa đặt gói ảnh — khách đã thả tim ${soTim} tấm`,
              chiTiet:
                "Chưa có gói thì đơn giao in không tính được số tấm vượt gói và tiền thu thêm. Đặt gói trong “Cài đặt album”.",
              ...chung,
            }
          : {
              id: `goi-${g.id}`,
              loai: "goi",
              mucDo: "nen",
              tieuDe: "Chưa đặt gói ảnh",
              chiTiet:
                "Khách mở album sẽ không thấy mình được in bao nhiêu tấm. Nên đặt trước khi gửi link cho khách.",
              ...chung,
            },
      );
    }

    const moiBao = mucXong.filter((m) => m.galleryId === g.id);
    /*
      TÁCH HAI LOẠI BÁO (08/10/2026): "xong" là việc đã xong, "can-sua" là việc
      VỪA CHUYỂN SANG TAY MEDIA. Gộp chung thì sẽ báo "khách đã chọn xong" cho
      một nhà đang chờ sửa lại — studio đọc xong đem đi in.
    */
    const canSua = moiBao.filter((m) => m.loai === "can-sua");
    const xongCuaNo = moiBao.filter((m) => m.loai !== "can-sua");

    /*
      2. KHÁCH NHỜ CHỈNH LẠI — việc của Media, luôn GẤP: có người đang đợi.
      TÊN thư mục nằm trong chi tiết: Media mở Drive phải biết vào đâu. Số thư
      mục và BẬC CHỜ nằm trong id — xem `bacCho`.
    */
    if (canSua.length > 0) {
      const somNhat = Math.min(...canSua.map((m) => m.xongLuc.getTime()));
      const ngayCho = Math.floor((nay - somNhat) / MOT_NGAY);
      const moiNhatSua = Math.max(...canSua.map((m) => m.xongLuc.getTime()));
      ra.push({
        /* Mốc lần nhờ MỚI NHẤT: khách nhờ sửa lại lần nữa thì hiện lại (xem `tuLuc`). */
        id: `sua-${g.id}-${canSua.length}-${bacCho(ngayCho)}-${moc(moiNhatSua)}`,
        /* Id đời trước: bậc 0 không mang bậc. */
        idCu: bacCho(ngayCho) === 0 ? `sua-${g.id}-${canSua.length}` : `sua-${g.id}-${canSua.length}-${bacCho(ngayCho)}`,
        tuLuc: moiNhatSua,
        loai: "sua",
        mucDo: "gap",
        tieuDe:
          canSua.length > 1
            ? `Khách nhờ chỉnh lại ${canSua.length} thư mục ảnh`
            : "Khách nhờ chỉnh lại ảnh",
        chiTiet: `${nhayKep(canSua.map((m) => m.tenMuc))}. Mở album đọc lời dặn của khách rồi giao Media sửa. Sửa xong bấm “Đã sửa xong” trong menu “…” của thẻ album để gỡ nhãn.`,
        nhan:
          ngayCho >= 3
            ? { chu: `Chờ ${ngayCho} ngày`, kieu: ngayCho >= 7 ? "nguy" : "canh-bao" }
            : undefined,
        /* Đã có nhãn "Chờ N ngày" thì thôi ghi giờ — cùng một con số hai lần. */
        khi: ngayCho >= 3 ? undefined : khiNao(new Date(somNhat), nay),
        ...chung,
      });
    }

    if (xongCuaNo.length > 0) {
      /*
        3. KHÁCH ĐÃ BÁO XONG — tín hiệu chuyển việc từ khách sang studio, luôn GẤP.

        Tách hai việc khác hẳn nhau theo tên thư mục (`laMucHoanThien`):
        - Thư mục FILE GỐC: khách CHỌN xong → làm đơn giao in.
        - Thư mục ẢNH ĐÃ CHỈNH: khách DUYỆT ("Đã ok") → gửi in, không chọn gì nữa.

        Số tấm, số vượt gói và tiền chỉ tính trên thư mục ĐÃ BÁO XONG, mỗi thư
        mục theo `tinhVuotAlbum` — bù trong cùng loại, trừ ảnh tặng, như tờ đơn giao in.

        SỐ THƯ MỤC XONG nằm trong id: báo xong thêm thư mục nữa thì hiện lại.
      */
      const mucGoc = xongCuaNo.filter((m) => !laMucHoanThien(m.tenMuc));
      const mucDuyet = xongCuaNo.filter((m) => laMucHoanThien(m.tenMuc));
      const moiNhat = new Date(Math.max(...xongCuaNo.map((m) => m.xongLuc.getTime())));
      const xongHet = g.albumCount > 0 && xongCuaNo.length >= g.albumCount;
      const conMuc = xongHet ? "" : ` Còn ${g.albumCount - xongCuaNo.length} thư mục khách chưa báo.`;

      if (mucGoc.length > 0) {
        const demMuc = mucGoc.map((m) => ({ tenMuc: m.tenMuc, soTam: timTheoMuc.get(m.tenMuc)?.size ?? 0 }));
        const soTam = demMuc.reduce((t, m) => t + m.soTam, 0);
        /* Bù trong cùng loại, trừ ảnh tặng — cùng phép tính với đơn giao in (`tinhVuotAlbum`). */
        const tinh = tinhVuotAlbum(demMuc, goiCuaNo, g.soAnhTrongGoi, g.giaAnhThem, g.anhTang ?? 0, g.chiChinh);
        /*
          GÓI CHỈ CHỈNH SỬA, KHÔNG IN (25/12/2026): tim là ảnh cần chỉnh, việc
          tiếp theo là giao Media chỉnh rồi gửi file — không có đơn đi xưởng.
          Album trộn cả hai kiểu thì nói cả hai.
        */
        const chiChinhHet = tinh ? !tinh.coIn : g.chiChinh;
        const coChinh = tinh ? tinh.coChinh : g.chiChinh;
        const coGoi = tinh !== null;
        const vuot = tinh?.vuot ?? 0;
        const thuThem = tinh?.thanhTien ?? 0;
        /*
          Hẹn ngày lấy hình (nếu khách khai) nói luôn ở đây — đó là mốc phải
          chạy theo. Lấy hạn SỚM NHẤT.
        */
        const han = mucGoc
          .map((m) => (m.hanLay ? ngayStudio(m.hanLay) : null))
          .filter((x): x is string => !!x)
          .sort()[0];
        const phan: string[] = [];
        /*
          KHÔNG thả tim tấm nào thì đừng mời đi làm đơn giao in — đơn sẽ trống
          trơn (nhà "baby- Châu" báo xong mà chỉ tick giữ riêng 7 tấm).
        */
        if (soTam === 0) {
          phan.push("Khách báo xong mà chưa thả tim tấm nào — gọi hỏi lại xem có tấm nào cần in không.");
        } else {
          phan.push(chiChinhHet ? `Khách chọn ${soTam} tấm cần chỉnh.` : `Khách thả tim ${soTam} tấm in.`);
          if (coGoi && vuot > 0)
            phan.push(`Vượt gói ${vuot} tấm — thu thêm ${tien(thuThem)}đ${chiChinhHet ? " (phí chỉnh thêm)" : ""}.`);
          else if (coGoi) phan.push("Nằm trong gói, không phát sinh tiền.");
          phan.push(
            chiChinhHet
              ? "Gói chỉ chỉnh sửa, không in: mở album làm đơn chỉnh sửa, giao Media chỉnh rồi gửi file cho khách."
              : coChinh
                ? "Mở album làm đơn — có thư mục gói chỉ chỉnh sửa, không gửi xưởng phần đó."
                : "Mở album làm đơn giao in.",
          );
        }
        if (han) phan.push(`Khách hẹn lấy hình ${ngayVietTat(han)}.`);
        const moiNhatGoc = Math.max(...mucGoc.map((m) => m.xongLuc.getTime()));
        ra.push({
          /* Mốc lần báo MỚI NHẤT — khách báo xong lại thì hiện lại (xem `tuLuc`). */
          id: `xong-${g.id}-${xongCuaNo.length}-${moc(moiNhatGoc)}`,
          idCu: `xong-${g.id}-${xongCuaNo.length}`,
          tuLuc: moiNhatGoc,
          loai: "xong",
          mucDo: "gap",
          tieuDe: xongHet
            ? "Khách đã chọn ảnh xong"
            : `Khách chọn xong ${nhayKep(mucGoc.map((m) => m.tenMuc))}`,
          chiTiet: phan.join(" ") + conMuc,
          khi: khiNao(moiNhat, nay),
          ...chung,
        });
      }

      if (mucDuyet.length > 0) {
        const moiNhatDuyet = Math.max(...mucDuyet.map((m) => m.xongLuc.getTime()));
        ra.push({
          /*
            Tiền tố riêng để hai loại không đè dấu "đã đọc" của nhau. Mốc lần
            duyệt mới nhất: khách nhờ sửa → Media sửa → khách "Đã ok" lần nữa
            thì số thư mục y như cũ, không có mốc là lần duyệt thứ hai câm.
          */
          id: `duyet-${g.id}-${mucDuyet.length}-${moc(moiNhatDuyet)}`,
          /* Hai đời id cũ: `duyet-…` (24/12/2026) và `xong-…` chung với file gốc (trước đó). */
          idCu: [`duyet-${g.id}-${mucDuyet.length}`, `xong-${g.id}-${xongCuaNo.length}`],
          tuLuc: moiNhatDuyet,
          loai: "duyet",
          mucDo: "gap",
          tieuDe: "Khách đã duyệt ảnh chỉnh",
          chiTiet: `${nhayKep(mucDuyet.map((m) => m.tenMuc))} — khách bấm “Đã ok”, ${
            /*
              Gói chỉ chỉnh: không có gì để in — gửi file chỉnh cho khách. Khách
              muốn in thì sale thêm dòng in lẻ (Hình lụa) vào hợp đồng trước
              (anh chốt 25/12/2026), rồi mới gửi xưởng như thường.
            */
            g.chiChinh
              ? "gửi file chỉnh cho khách (gói không in). Khách muốn in thì sale thêm dòng Hình lụa vào hợp đồng rồi mới gửi xưởng."
              : "gửi in được rồi."
          }${mucGoc.length === 0 ? conMuc : ""}`,
          khi: khiNao(new Date(Math.max(...mucDuyet.map((m) => m.xongLuc.getTime()))), nay),
          ...chung,
        });
      }

      /*
        4. KHÁCH CHỌN THÊM SAU KHI ĐÃ BÁO XONG — kiểu lỗi im lặng nhất: studio
        đem danh sách đi in, khách còn thêm mấy tấm nữa, tới ngày giao mới biết.

        SO THEO TỪNG THƯ MỤC (anh bắt lỗi 23/09/2026, nhà "Nhã Linh & Văn
        Chiêu"): xong thư mục này rồi sang thư mục khác chọn tiếp là bình thường.
        SỐ TẤM nằm trong id: chọn thêm nữa thì báo lại.
      */
      const mocXongCuaMuc = new Map<string, number>();
      for (const m of xongCuaNo) {
        const cu = mocXongCuaMuc.get(m.tenMuc);
        const t = m.xongLuc.getTime();
        if (cu === undefined || t > cu) mocXongCuaMuc.set(m.tenMuc, t);
      }
      const themSau = cuaNo.filter((s) => {
        const moc = mocXongCuaMuc.get(s.albumName);
        return moc !== undefined && s.createdAt.getTime() > moc;
      });
      if (themSau.length > 0) {
        const mucThem = [...new Set(themSau.map((s) => s.albumName))];
        const moiNhatThem = Math.max(...themSau.map((s) => s.createdAt.getTime()));
        ra.push({
          /* Mốc tấm thả MỚI NHẤT: bỏ một tấm, thả tấm khác thì số đếm y cũ mà vẫn phải báo. */
          id: `them-${g.id}-${themSau.length}-${moc(moiNhatThem)}`,
          idCu: `them-${g.id}-${themSau.length}`,
          tuLuc: moiNhatThem,
          loai: "them",
          mucDo: "gap",
          tieuDe: `Khách thả tim thêm ${themSau.length} tấm sau khi đã báo xong`,
          chiTiet: `Ở ${nhayKep(mucThem)}. Đối chiếu lại đơn giao in trước khi in — nếu đã gửi xưởng thì gửi bổ sung.`,
          khi: khiNao(new Date(Math.max(...themSau.map((s) => s.createdAt.getTime()))), nay),
          ...chung,
        });
      }
    }

    /*
      4b. KHÁCH ĐỔI LỰA CHỌN SAU KHI ĐÃ BÁO XONG (thêm 25/12/2026) — ba việc
      trước đó không để lại dấu vết gì, xem khachDoiSauXong.ts.

      - Mở lại thư mục ("chọn thêm"): báo khi thư mục VẪN CHƯA báo xong lại.
        Báo xong lại thì thông báo "khách chọn xong" mới tự hiện (id có mốc
        giờ), cái này thôi.
      - Bỏ tim / sửa lời dặn: chỉ tính dòng xảy ra SAU lần báo xong hiện tại
        của đúng thư mục ấy. Trước đó thì lần báo xong mới đã bao trùm rồi.
    */
    const doiCuaNo = khachDoi.filter((d) => d.galleryId === g.id);
    if (doiCuaNo.length > 0) {
      const xongLucCua = new Map<string, number>();
      for (const m of moiBao) if (m.loai === "xong") xongLucCua.set(m.tenMuc, m.xongLuc.getTime());

      const moLai = new Map<string, number>();
      for (const d of doiCuaNo)
        if (d.hanhDong === "khach-mo-lai-muc" && !xongLucCua.has(d.thuMuc))
          moLai.set(d.thuMuc, Math.max(moLai.get(d.thuMuc) ?? 0, d.luc.getTime()));
      if (moLai.size > 0) {
        const moiNhat = Math.max(...moLai.values());
        ra.push({
          id: `molai-${g.id}-${moc(moiNhat)}`,
          loai: "them",
          mucDo: "gap",
          tieuDe:
            moLai.size > 1
              ? `Khách mở lại ${moLai.size} thư mục đã báo xong để chọn thêm`
              : "Khách mở lại thư mục đã báo xong để chọn thêm",
          chiTiet: `${nhayKep([...moLai.keys()])}. Danh sách in có thể còn đổi — nếu đã làm đơn giao in hay giao Media chỉnh thì tạm dừng, đợi khách báo xong lại.`,
          khi: khiNao(new Date(moiNhat), nay),
          ...chung,
        });
      }

      for (const [loaiDoi, tieu, viec] of [
        ["khach-bo-tim", "bỏ tim", "Đơn giao in đã tự bớt các tấm này — nếu đã gửi xưởng hay giao Media thì báo bỏ."],
        ["khach-sua-dan", "sửa lời dặn", "Mở album đọc lại lời dặn mới — Media có thể đang chỉnh theo lời cũ."],
      ] as const) {
        const ds = doiCuaNo.filter((d) => {
          if (d.hanhDong !== loaiDoi) return false;
          const t = xongLucCua.get(d.thuMuc);
          return t !== undefined && d.luc.getTime() > t;
        });
        if (ds.length === 0) continue;
        const tep = [...new Set(ds.map((d) => d.tep ?? "").filter(Boolean))];
        const moiNhat = Math.max(...ds.map((d) => d.luc.getTime()));
        const so = tep.length || ds.length;
        ra.push({
          id: `${loaiDoi === "khach-bo-tim" ? "botim" : "suadan"}-${g.id}-${moc(moiNhat)}`,
          loai: "them",
          mucDo: "gap",
          tieuDe: `Khách ${tieu} ${so} tấm sau khi đã báo xong`,
          chiTiet: `Ở ${nhayKep([...new Set(ds.map((d) => d.thuMuc))])}${tep.length ? ` — ${tep.slice(0, 6).join(", ")}${tep.length > 6 ? "…" : ""}` : ""}. ${viec}`,
          khi: khiNao(new Date(moiNhat), nay),
          ...chung,
        });
      }
    }

    /*
      5. HẠN LẤY HÌNH (thêm 24/12/2026) — ngày khách tự hẹn lúc báo xong thư mục
      file gốc hình cổng / album (nguyên tắc 66). Thẻ album đã tô đỏ hạn trễ,
      nhưng đó là thứ phải tự nhìn; đây là lời nhắc chủ động.

      Chỉ báo từ 2 ngày trước tới 3 ngày sau hạn. Web KHÔNG biết nhà nào đã giao
      xong (đo 24/12: bảng "Đã gửi in" có 0 dòng, phần lớn album chưa ghép hợp
      đồng), nên hạn trễ lâu hơn gần như chắc là đã giao mà không ghi — báo ra
      chỉ là nhiễu. Đã bấm "Đã gửi in" sau lúc khách báo xong thì thôi báo.

      GIAI ĐOẠN nằm trong id (còn 2 ngày / ngày mai / hôm nay / trễ): mỗi bước
      hiện một lần, đã đọc thì đợi tới bước sau.
    */
    for (const m of xongCuaNo) {
      if (!m.hanLay) continue;
      if (hanLayDaXong(g.hopDong?.buoc, m.tenMuc)) continue;
      if (lanGuiIn.some((t) => t > m.xongLuc.getTime())) continue;
      const ngayHan = ngayStudio(m.hanLay);
      const n = soNgayToiHan(ngayHan);
      if (n > 2 || n < -3) continue;
      const giaiDoan = n < 0 ? "tre" : String(n);
      ra.push({
        id: `han-${m.id}-${giaiDoan}`,
        loai: "han",
        mucDo: "gap",
        tieuDe:
          n < 0
            ? "Đã quá hạn lấy hình"
            : n === 0
              ? "Hôm nay khách lấy hình"
              : n === 1
                ? "Ngày mai khách lấy hình"
                : "Còn 2 ngày tới hạn lấy hình",
        chiTiet: `Thư mục “${m.tenMuc}”, khách hẹn ${ngayVietTat(ngayHan)}. Kiểm tra ảnh đã in xong và sẵn sàng giao chưa.`,
        nhan:
          n < 0
            ? { chu: `Trễ ${-n} ngày`, kieu: "nguy" }
            : { chu: n === 0 ? "Hôm nay" : n === 1 ? "Ngày mai" : "Còn 2 ngày", kieu: n === 0 ? "nguy" : "canh-bao" },
        ...chung,
      });
    }

    /*
      6. ALBUM MẤT MÃ BẢO VỆ — `daMoKhoa()` trả true khi không có mã: ai cầm
      link cũng chọn được. Giao diện chặn mã dưới 4 ký tự, nhưng xảy ra bằng
      đường khác thì phải thấy ngay.
    */
    const ma = g.accessCode?.trim() ?? "";
    if (ma.length < 4) {
      ra.push({
        id: `ma-${g.id}`,
        loai: "ma",
        mucDo: "gap",
        tieuDe: "Album không có mã bảo vệ",
        chiTiet:
          "Ai có link cũng thả tim, ghi chú và báo xong được thay khách. Đặt lại mã trong “Cài đặt album”.",
        ...chung,
      });
    }
  }

  /*
    Bỏ cái đã đánh dấu đọc ở BƯỚC CUỐI — loại thông báo mới tự được lọc theo,
    không phải nhớ gì. Sắp: gấp trước, rồi theo loại (`UU_TIEN`).
  */
  /* Dấu đọc trên id cũ chỉ tính khi bấm SAU lần xảy ra mới nhất (`tuLuc`). */
  const daDocCu = (t: ThongBao) => {
    if (!t.idCu) return false;
    const xet = t.tuLuc !== undefined && nay - t.tuLuc < 30 * MOT_NGAY;
    return (Array.isArray(t.idCu) ? t.idCu : [t.idCu]).some((id) => {
      const luc = docLuc.get(id);
      return luc !== undefined && (!xet || luc >= t.tuLuc!);
    });
  };
  return ra
    .filter((t) => !docLuc.has(t.id) && !daDocCu(t))
    .sort(
      (a, b) =>
        (a.mucDo === "gap" ? 0 : 1) - (b.mucDo === "gap" ? 0 : 1) ||
        UU_TIEN[a.loai] - UU_TIEN[b.loai],
    );
}
