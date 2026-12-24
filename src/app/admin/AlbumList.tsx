"use client";

import { useDeferredValue, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { boDau as bo_dau, soNgayToiHan } from "@/lib/constants";
import { hanLayDaXong } from "@/lib/buocAnhGoc";
import { MA_ALBUM, type MaAlbum } from "@/lib/maAlbum";
import { bienMa } from "@/lib/sacMaAlbum";
import type { BiaMuc, Gallery, GoiMuc, ListCount, MucXong } from "@/lib/store";
import { GalleryCard } from "./GalleryCard";
import { LocTheoThang, hopMoc, type MocLoc } from "./LocTheoThang";

/*
  Bo ma nhan lay tu MOT nguon dung chung voi o tao link (src/lib/maAlbum.ts).

  Truoc day o day co bang rieng, gõ tay. Them ma moi thi phai nho sua ca hai
  cho — quen mot cho la nhan vien dat ten bang ma moi ma loc lai khong ra.
*/
/*
  Bộ mã dùng cho hàng nút lọc. Từ 19/11/2026 nó đến từ bảng `MaAlbum` qua
  prop `boMa`; dòng dưới chỉ còn là mặc định khi bảng rỗng.
*/
const NHAN_MAC_DINH = MA_ALBUM.map((m) => m.ma);

/*
  Lọc theo tiến độ chọn ảnh (anh yêu cầu 17/09/2026). HAI nhóm: bản đầu có
  thêm nút "Xong một phần", anh bảo bỏ cùng ngày. Khách báo xong DÙ CHỈ MỘT
  thư mục là album tính "Đã chọn xong" (anh chốt 17/09) — khớp với nhãn xanh
  trên thẻ: thẻ có nhãn nào thì nằm ở nút đó. Muốn biết còn thư mục nào chưa
  xong thì đọc nhãn trên thẻ. Đo lúc làm: 12/49 album mới xong một phần.

  Tính theo bảng MucXong (khách bấm báo xong), không theo số tim: thả tim rồi
  chưa báo thì khách vẫn đang chọn.
*/
/*
  "CẦN CHỈNH LẠI" — nút thứ ba, anh yêu cầu 21/12/2026. Là thư mục khách xem
  ảnh đã chỉnh rồi bấm nhờ Media sửa (MucXong.loai "can-sua"), cùng màu cam
  với nhãn "Cần chỉnh lại" trên thẻ.

  Sửa kèm một chỗ lệch: trước đó MỌI dòng MucXong đều tính "Đã chọn xong",
  kể cả dòng "can-sua" — trong khi thẻ vẽ dòng đó thành nhãn cam, không phải
  nhãn xanh. Nay "xong" chỉ đếm dòng xong thật. Đo 21/12: 3 album cần chỉnh
  lại, cả 3 đều còn thư mục khác đã xong, nên số 183 không đổi.

  Một album có thể nằm ở CẢ "Đã chọn xong" lẫn "Cần chỉnh lại" (thư mục này
  xong, thư mục kia nhờ sửa) — đúng như hai nhãn cùng nằm trên thẻ.
*/
type TienDo = "chua" | "xong" | "can-sua";
const TIEN_DO: { key: TienDo; ten: string; cham: string }[] = [
  { key: "chua", ten: "Chưa chọn xong", cham: "bg-fg-faint" },
  { key: "xong", ten: "Đã chọn xong", cham: "bg-emerald-500" },
  { key: "can-sua", ten: "Cần chỉnh lại", cham: "bg-amber-500" },
];

function coXong(g: Gallery, mucXong: MucXong[]): boolean {
  return mucXong.some((m) => m.galleryId === g.id && m.loai !== "can-sua");
}

function coCanSua(g: Gallery, mucXong: MucXong[]): boolean {
  return mucXong.some((m) => m.galleryId === g.id && m.loai === "can-sua");
}

function hopTienDo(m: { xong: boolean; canSua: boolean }, td: TienDo): boolean {
  return td === "chua" ? !m.xong : td === "xong" ? m.xong : m.canSua;
}

/*
  THƯ MỤC NÀY THUỘC MÃ NÀO — anh báo 21/12/2026: album "HIS - HER - Nhã hân &
  Tân Lộc" nhờ chỉnh lại "file hoàn thiện nhà trai" mà hàng "Cần chỉnh lại"
  lại đếm vào cả HER (nhà gái). Lý do: trước đó đếm theo MÃ CỦA CẢ ALBUM, album
  hai mã thì thư mục nào cũng tính cho cả hai.

  Giờ đọc tên thư mục:
    • "nhà trai" → HIS, "nhà gái" → HER ("nhà gái, trai" → cả hai)
    • "hình cổng" → HC, "album" → AB
    • tên thư mục mang sẵn mã ("file gốc HC", "file hoàn thiện AB") → mã đó
  CHỈ giữ mã mà album thật sự mang — "file hoàn thiện album" trong album
  "HC - HER" không tự sinh ra AB. Đọc không ra mã nào ("file gốc", "pts")
  thì thư mục tính cho mọi mã của album, đúng như trước.

  Album một mã thì kết quả không đổi gì. Đo 21/12: 13 kiểu album nhiều mã,
  tên thư mục đều theo mấy nếp trên (kể cả gõ sai "File góc nhà trai",
  "hoàng thiện" — không ảnh hưởng vì chỉ dò "trai"/"gái").
*/
function maCuaThuMuc(tenMuc: string, maAlbum: readonly string[]): string[] {
  const chu = bo_dau(tenMuc);
  const tu = chu.split(/[^a-z0-9]+/).filter(Boolean);
  const thay = new Set<string>(maAlbum.filter((k) => tu.some((t) => t.startsWith(k))));
  if (tu.includes("trai")) thay.add("his");
  if (tu.includes("gai")) thay.add("her");
  if (/hinh cong/.test(chu)) thay.add("hc");
  if (tu.includes("album")) thay.add("ab");
  const co = maAlbum.filter((k) => thay.has(k));
  return co.length > 0 ? co : [...maAlbum];
}

/*
  LỌC THEO HẠN TRẢ ẢNH KHÁCH HẸN — anh yêu cầu 14/12/2026.

  Nguồn là `MucXong.hanLay`: ngày khách tự khai lúc bấm "đã chọn xong" ở thư
  mục file gốc hình cổng / album (nguyên tắc 66). Đây là thứ KHÁCH hẹn, khác
  hẳn `Gallery.expiresAt` ("Hạn giữ ảnh") vốn là mốc studio định dọn Drive —
  hai cái đó trước giờ hay bị gọi lẫn, nên ghi rõ ở đây.

  Nhà nào chưa báo xong thì chưa được hỏi ngày, nên không có hạn và không rơi
  vào nút nào cả. Đó không phải thiếu sót: chưa chọn xong thì chưa có gì để
  trả, nhóm "Chưa chọn xong" bên trái mới là chỗ nhìn mấy nhà đó.

  Ba nút chứ không nhiều hơn: hàng này đã mang 2 nút tiến độ và hơn chục mã
  album, nhồi thêm "trong 7 ngày", "tháng này"… là hàng lọc dài hơn cả lưới
  thẻ. Ngưỡng 3 ngày lấy đúng ngưỡng vàng của trang Hậu kỳ, để hai trang nói
  cùng một thứ tiếng.
*/
type HanLoc = "tre" | "gap" | "co";
const HAN_LOC: { key: HanLoc; ten: string; cham: string }[] = [
  { key: "tre", ten: "Trễ hạn", cham: "bg-red-500" },
  { key: "gap", ten: "Trong 3 ngày", cham: "bg-amber-500" },
  { key: "co", ten: "Có hẹn hạn", cham: "bg-fg-faint" },
];

/**
 * Hạn SỚM NHẤT trong các thư mục nhà này đã hẹn; null = chưa hẹn ngày nào.
 *
 * Một album nhiều thư mục có thể mang nhiều hạn — lấy cái gần nhất, vì đó là
 * mốc phải chạy theo. Bày mốc xa hơn ra là tự ru ngủ (cùng lẽ với trang Hậu kỳ).
 */
/* Hợp đồng đã nhận hình in / đã giao thì hạn coi như xong — không rơi vào nút "Trễ hạn". */
function hanCua(
  g: Gallery,
  mucXong: MucXong[],
  buoc: number | null | undefined,
  ngayCuoi: string | null | undefined,
): string | null {
  const ds = mucXong
    .filter((m) => m.galleryId === g.id && m.hanLay && !hanLayDaXong(buoc, m.xongLuc, ngayCuoi))
    .map((m) => m.hanLay as string)
    .sort();
  return ds[0] ?? null;
}

function hopHan(han: string | null, loc: HanLoc): boolean {
  if (!han) return false;
  if (loc === "co") return true;
  const n = soNgayToiHan(han);
  return loc === "tre" ? n < 0 : n >= 0 && n <= 3;
}

/** Hien bao nhieu the truoc khi phai bam "xem them". */
const TRANG = 24;

/** Chuoi de doi chieu cho mot album: ten khach, ten thu muc goc, duong dan, ten cac thu muc con. */
function kho_chu(g: Gallery): string {
  return bo_dau(
    [g.clientName ?? "", g.title, g.slug, ...g.subfolders].join(" "),
  );
}

/**
 * Cac tu roi trong TEN album — chi dung cho viec loc theo ma nhan.
 *
 * Co tinh khong lay ten thu muc con: nhieu album co thu muc "file hoàn thiện HC",
 * neu tinh ca do thi bam ma "HC" se ra ca nhung album khong he mang ma do.
 * Rieng o go chu van tim ca trong ten thu muc con, vi do la tim tu do.
 */
function cac_tu(g: Gallery): string[] {
  return bo_dau([g.clientName ?? "", g.title].join(" "))
    .split(/[^a-z0-9]+/)
    .filter(Boolean);
}

export function AlbumList({
  galleries,
  counts,
  mucXong,
  biaMuc,
  goiMuc,
  soMayChoTin,
  baoTinLuc,
  buocHopDong,
  ngayCuoiHopDong,
  thongBao,
  boMa,
  duocXoa,
  heThong,
}: {
  galleries: Gallery[];
  counts: ListCount[];
  /** Các thư mục khách đã báo chọn xong, của mọi album. */
  mucXong: MucXong[];
  /** Ảnh bìa riêng của từng thư mục, của mọi album. */
  biaMuc: BiaMuc[];
  goiMuc: GoiMuc[];
  /** So may dang cho nhan thong bao, tra theo id album. */
  soMayChoTin: Record<string, number>;
  /**
   * Lan cuoi bam "Gui thong bao" cua tung album (chuoi ISO), tra theo id.
   * Khong co khoa nghia la chua ghi duoc lan gui nao — xem GalleryCard de biet
   * vi sao khong the doc thang do la "chua gui bao gio".
   */
  baoTinLuc: Record<string, string>;
  /**
   * galleryId → bước hợp đồng của album đó. Thiếu khoá = album chưa gắn hợp
   * đồng, hoặc hợp đồng chưa gõ bước. Dùng để quyết có hiện nút "Đã gửi in".
   */
  buocHopDong?: Record<string, number>;
  /** Ngày buổi chụp cuối của hợp đồng từng album — xem `hanLayDaXong`. */
  ngayCuoiHopDong?: Record<string, string>;
  /**
   * Bộ mã album cho hàng nút lọc, đọc từ bảng `MaAlbum` (19/11/2026).
   * Thiếu thì dùng bộ cứng — hàng lọc không bao giờ được phép rỗng.
   */
  boMa?: readonly MaAlbum[];
  duocXoa: boolean;
  /**
   * Khung "Thông báo", dựng sẵn ở máy chủ rồi truyền xuống.
   *
   * Nhận thành phần đã dựng chứ không nhận dữ liệu thô: nó đọc thẳng database,
   * mà file này chạy ở máy khách — nhập vào đây là kéo Prisma sang phía khách
   * và Turbopack đổ ngay lúc build (nguyên tắc 43).
   */
  thongBao: ReactNode;
  /** Drive, sao lưu, kho ảnh — chỉ dựng ở màn từ 1536px (xem ChiManLon ở page.tsx). */
  heThong: ReactNode;
}) {
  const [tuKhoa, setTuKhoa] = useState("");
  const [nhan, setNhan] = useState<string | null>(null);
  const [moc, setMoc] = useState<MocLoc>(null);
  const [tienDo, setTienDo] = useState<TienDo | null>(null);
  const [hanLoc, setHanLoc] = useState<HanLoc | null>(null);
  const [hienBaoNhieu, setHienBaoNhieu] = useState(TRANG);

  // Go nhanh tren danh sach dai thi de giat; deferred cho phan go muot truoc,
  // danh sach cap nhat sau mot nhip.
  const tuKhoaCho = useDeferredValue(tuKhoa);

  /* Khoá (bỏ dấu) của bộ mã — "ĐH" thành "dh", khớp với `cac_tu`. */
  const khoaMa = useMemo(() => (boMa ? boMa.map((m) => m.ma) : NHAN_MAC_DINH).map(bo_dau), [boMa]);

  const chiMuc = useMemo(
    () =>
      galleries.map((g) => {
        const tu = cac_tu(g);
        const maAlbum = khoaMa.filter((k) => tu.some((t) => t.startsWith(k)));
        /* Mã nào có thư mục đã xong / đang nhờ sửa — xem `maCuaThuMuc` —
           kèm LẦN BÁO MỚI NHẤT của mã đó (để xếp, xem `ketQua`). Khoá "" là
           mốc mới nhất của cả album, không kể mã. */
        const maXong = new Map<string, string>();
        const maCanSua = new Map<string, string>();
        const ghi = (dich: Map<string, string>, k: string, luc: string) => {
          if ((dich.get(k) ?? "") < luc) dich.set(k, luc);
        };
        for (const m of mucXong) {
          if (m.galleryId !== g.id) continue;
          const dich = m.loai === "can-sua" ? maCanSua : maXong;
          ghi(dich, "", m.xongLuc);
          for (const k of maCuaThuMuc(m.tenMuc, maAlbum)) ghi(dich, k, m.xongLuc);
        }
        return {
          g,
          chu: kho_chu(g),
          tu,
          xong: coXong(g, mucXong),
          canSua: coCanSua(g, mucXong),
          maXong,
          maCanSua,
          han: hanCua(g, mucXong, buocHopDong?.[g.id], ngayCuoiHopDong?.[g.id]),
        };
      }),
    [galleries, mucXong, khoaMa, buocHopDong, ngayCuoiHopDong],
  );

  /*
    Lọc theo mã khi đang bật "Đã chọn xong" / "Cần chỉnh lại": phải là THƯ MỤC
    của mã đó xong / nhờ sửa, không chỉ là album có mã đó. "HER + Cần chỉnh
    lại" là "phần nhà gái cần chỉnh lại". Nút "Chưa chọn xong" vẫn theo cả
    album — chưa có thư mục nào báo thì chẳng có gì để tách.
  */
  const hopMaTheoTienDo = (
    m: { tu: string[]; maXong: Map<string, string>; maCanSua: Map<string, string> },
    k: string,
    td: TienDo | null,
  ) =>
    td === "xong" ? m.maXong.has(k) : td === "can-sua" ? m.maCanSua.has(k) : m.tu.some((t) => t.startsWith(k));

  const ngayTao = useMemo(() => galleries.map((g) => g.createdAt), [galleries]);

  // Chi hien nhung ma nhan that su co album, kem so luong.
  const nhanCoDung = useMemo(
    () =>
      (boMa ? boMa.map((m) => m.ma) : NHAN_MAC_DINH).map((ma) => {
        const key = bo_dau(ma);
        return {
          ma,
          key,
          so: chiMuc.filter((m) => m.tu.some((t) => t.startsWith(key))).length,
        };
      }).filter((n) => n.so > 0),
    /* `boMa` nằm trong danh sách phụ thuộc: thêm một mã ở trang Quản lý dịch
       vụ mà quên nó thì hàng lọc không hiện mã mới cho tới lần tải lại sau. */
    [chiMuc, boMa],
  );

  /*
    "ĐÃ CHỌN XONG" TÁCH THEO MÃ ALBUM — anh yêu cầu 21/12/2026: một con số
    183 chung chung không nói nhà nào xong cái gì.

    Đếm theo MÃ ĐẦU TÊN album, cùng luật với hàng mã bên trên (khớp đầu từ),
    nên album "HIS - HER - …" nằm ở cả HIS lẫn HER — đúng như bấm từng mã ở
    hàng trên rồi bấm "Đã chọn xong". Vì thế cộng các ô lại sẽ LỚN HƠN tổng.
    Thứ tự theo bộ mã (giống hàng mã), không theo số: mã nào cũng đứng một
    chỗ cố định, mắt quen chỗ là tìm ra.
  */
  /* Cùng cách đếm cho hàng "Cần chỉnh lại" (21/12/2026). */
  const tachTheoMa = useMemo(
    () =>
      (["xong", "can-sua"] as const).map((td) => ({
        td,
        o: nhanCoDung
          .map((n) => ({
            ...n,
            so: chiMuc.filter((m) => hopMaTheoTienDo(m, n.key, td)).length,
          }))
          .filter((n) => n.so > 0),
      })),
    [chiMuc, nhanCoDung],
  );

  const ketQua = useMemo(() => {
    let ds = chiMuc;

    if (moc) ds = ds.filter((m) => hopMoc(m.g.createdAt, moc));

    if (tienDo) ds = ds.filter((m) => hopTienDo(m, tienDo));

    /*
      Bật "Đã chọn xong" / "Cần chỉnh lại" thì XẾP THEO LẦN KHÁCH BÁO MỚI
      NHẤT, giảm dần — anh yêu cầu 21/12/2026. Thứ tự ngày tạo link không nói
      nhà nào vừa báo: nhà tạo link từ tháng trước mà sáng nay mới báo xong thì
      bị chìm tận dưới. Đang chọn một mã thì lấy mốc của thư mục thuộc mã đó
      (HIS → lần báo mới nhất của phần nhà trai). Mốc là `xongLuc`, đổi mỗi
      lần khách bấm lại, nên nhà vừa nhờ chỉnh lại sẽ nhảy lên đầu.
      "Chưa chọn xong" không có mốc báo nào — giữ thứ tự link mới nhất trước.
      Lọc hạn trả ảnh (bên dưới) vẫn được ưu tiên xếp theo hạn.
    */
    if (tienDo === "xong" || tienDo === "can-sua") {
      const lanBao = (m: (typeof ds)[number]) =>
        (tienDo === "xong" ? m.maXong : m.maCanSua).get(nhan ?? "") ?? "";
      ds = [...ds].sort((a, b) => lanBao(b).localeCompare(lanBao(a)));
    }

    if (hanLoc) {
      ds = ds.filter((m) => hopHan(m.han, hanLoc));
      /*
        Bật lọc hạn thì XẾP THEO HẠN GẦN NHẤT, không giữ thứ tự ngày tạo link.
        Lọc ra hai chục nhà rồi bày theo ngày tạo thì vẫn phải dò từng thẻ xem
        nhà nào gấp — đúng câu hỏi vừa bấm nút để hỏi. Chỉ đổi thứ tự khi nút
        này đang bật; bỏ nút ra là về đúng thứ tự cũ.
      */
      ds = [...ds].sort((a, b) => (a.han ?? "").localeCompare(b.han ?? ""));
    }

    if (nhan) {
      // So khop theo dau tu, khong phai chuoi con: "hc" khop "hc Ngọc Thơ"
      // nhung khong khop "thach" — tranh ket qua thua.
      ds = ds.filter((m) => hopMaTheoTienDo(m, nhan, tienDo));
    }

    const q = bo_dau(tuKhoaCho.trim());
    if (q) {
      // Moi tu trong o tim deu phai co mat, khong cần đúng thứ tự.
      const phan = q.split(/\s+/).filter(Boolean);
      ds = ds.filter((m) => phan.every((p) => m.chu.includes(p)));
    }

    return ds.map((m) => m.g);
  }, [chiMuc, moc, nhan, tienDo, hanLoc, tuKhoaCho]);

  /* Số trên từng nút hạn — đếm trên cả kho, không đếm sau các bộ lọc khác, để
     con số không nhảy mỗi lần bấm một mã album. Giống hệt hàng tiến độ. */
  const soTheoHan = useMemo(
    () =>
      Object.fromEntries(
        HAN_LOC.map((h) => [h.key, chiMuc.filter((m) => hopHan(m.han, h.key)).length]),
      ) as Record<HanLoc, number>,
    [chiMuc],
  );

  /*
    DẢI MỜ Ở MÉP TRÊN Ô CUỘN — anh yêu cầu 15/12/2026.

    Thẻ album cuộn lên bị mép ô cuộn chặt phẳng ngang giữa ảnh bìa, nhìn như
    thẻ bị cắt cụt. Cho nó mờ dần vào mép thì mắt hiểu ngay là "còn nữa ở
    trên", không phải thẻ hỏng.

    BẬT THEO TRẠNG THÁI CUỘN, không bật sẵn: để sẵn thì lúc chưa cuộn hàng
    thẻ đầu tiên cũng bị mờ mép trên — mờ một thứ không hề bị che.

    Ghi vào `data-da-cuon` qua ref chứ không qua `useState`: đặt state ở đây
    là mỗi lần vượt mốc lại dựng lại cả 24 thẻ `GalleryCard`.

    Dải mờ khoá sau `2xl:` vì dưới 1536px ô này KHÔNG cuộn — cả trang cuộn,
    hàng nút trôi theo, không có gì bị che nên không có gì phải làm mờ. Thiếu
    `2xl:` thì cuộn ở màn rộng rồi thu nhỏ cửa sổ là dải mờ dính lại trên một
    lưới đứng yên.
  */
  const oCuon = useRef<HTMLDivElement>(null);
  const doCuon = () => {
    const d = oCuon.current;
    if (d) d.dataset.daCuon = d.scrollTop > 4 ? "1" : "";
  };
  /*
    Lọc lại làm danh sách ngắn đi thì trình duyệt tự kéo `scrollTop` xuống,
    nhưng không phải lúc nào cũng bắn `scroll` — đo lại cho chắc, không thì
    dải mờ kẹt lại trên một lưới đang ở đầu.
  */
  useEffect(() => {
    const d = oCuon.current;
    if (d) d.dataset.daCuon = d.scrollTop > 4 ? "1" : "";
  }, [ketQua]);

  const countsOf = (galleryId: string) =>
    counts.filter((c) => c.galleryId === galleryId);
  const dangLoc =
    Boolean(nhan) ||
    Boolean(moc) ||
    Boolean(tienDo) ||
    Boolean(hanLoc) ||
    tuKhoa.trim().length > 0;

  const boHetLoc = () => {
    setNhan(null);
    setTienDo(null);
    setHanLoc(null);
    setTuKhoa("");
    doiMoc(null);
  };

  const doiMoc = (m: MocLoc) => {
    setMoc(m);
    setHienBaoNhieu(TRANG);
  };

  /*
    Cây lọc theo tháng VÀ khung thông báo đứng chung MỘT CỘT RIÊNG bên trái.

    Trang này vốn chia hai cột: danh sách album bên trái, ô "Tạo link mới" bên
    phải. Trên màn hình rộng, hai cột đó dồn về giữa và chừa một dải trống dài
    dọc mép trái — đúng chỗ anh chỉ. Khung thông báo dọn sang đây ngày
    07/09/2026 theo yêu cầu studio; trước đó nó nằm dưới ô "Tạo link mới".

    CHỈ thành cột riêng từ 1536px trở lên, không phải 1024px. Cột rộng 17rem,
    cộng khoảng cách là 292px lấy thẳng từ phần dành cho thẻ album. Đo trên màn
    1024px: mỗi thẻ tụt từ 306px xuống còn 182px — chật tới mức mã chọn ảnh và
    mấy hàng "Hạn giữ ảnh", "Gói ảnh" tràn dòng hết. Từ 1536px thì thẻ vẫn còn
    trên 290px, gần như không đổi, nên đó mới là chỗ đặt được.

    Dưới mốc đó cột này nằm NGANG phía trên danh sách, cây lọc và khung thông
    báo chia đôi hàng, và cả dải tự cuộn khi cao quá 18rem — không thì một hôm
    có mười thông báo là thẻ album bị đẩy khuất hết. Dưới 1536px trang vẫn cuộn
    bình thường như cũ, chỉ từ 1536px mới khoá chiều cao lại.
  */
  return (
    <div className="grid items-start gap-5 2xl:h-full 2xl:min-h-0 2xl:grid-cols-[19rem_minmax(0,1fr)] 2xl:items-stretch">
      <aside className="grid max-h-72 content-start gap-4 overflow-y-auto sm:grid-cols-2 2xl:h-full 2xl:max-h-none 2xl:min-h-0 2xl:grid-cols-1">
        <div className="hidden min-w-0 2xl:block">{heThong}</div>
        <LocTheoThang ngayTao={ngayTao} moc={moc} doiMoc={doiMoc} />
        {/*
          Bọc trong một thẻ chứ không thả `{thongBao}` trần: hai thẻ con tĩnh
          của `<aside>` biên dịch thành một MẢNG, mà phần tử dựng sẵn từ trang
          cha rơi vào vị trí mảng thì React đòi `key` — cảnh báo hiện thật trong
          console lúc chạy thử.
        */}
        <div className="min-w-0">{thongBao}</div>
      </aside>

      <div className="min-w-0 2xl:flex 2xl:min-h-0 2xl:flex-col">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="eyebrow">
            Album đã tạo ·{" "}
            {dangLoc
              ? `${ketQua.length}/${galleries.length}`
              : galleries.length}
          </h2>
        </div>

        <div className="relative mt-3">
          <svg
            viewBox="0 0 24 24"
            aria-hidden
            className="pointer-events-none absolute top-1/2 left-3 size-[18px] -translate-y-1/2 text-fg-faint"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
          >
            <circle cx="11" cy="11" r="7" />
            <path d="m20 20-3.5-3.5" />
          </svg>
          <input
            value={tuKhoa}
            onChange={(e) => {
              setTuKhoa(e.target.value);
              setHienBaoNhieu(TRANG);
            }}
            placeholder="Tìm tên cô dâu chú rể, mã HC, ĐH…"
            aria-label="Tìm album"
            className="input pl-10"
          />
          {tuKhoa && (
            <button
              type="button"
              onClick={() => setTuKhoa("")}
              aria-label="Xoá ô tìm"
              className="absolute top-1/2 right-2 grid size-8 -translate-y-1/2 place-items-center rounded-full text-fg-faint transition hover:bg-bg-soft hover:text-fg"
            >
              ✕
            </button>
          )}
        </div>

        <div className="mt-3 flex flex-wrap items-center gap-2">
          {TIEN_DO.map((t) => {
            const dang = tienDo === t.key;
            const so = chiMuc.filter((m) => hopTienDo(m, t.key)).length;
            /* "Cần chỉnh lại" = 0 là tin tốt — không chiếm chỗ (như nút hạn). */
            if (t.key === "can-sua" && so === 0 && !dang) return null;
            return (
              <button
                key={t.key}
                type="button"
                aria-pressed={dang}
                onClick={() => {
                  setTienDo(dang ? null : t.key);
                  setHienBaoNhieu(TRANG);
                }}
                className={`flex min-h-8 items-center gap-1.5 rounded-full border px-3 text-xs tracking-wide transition ${
                  dang
                    ? "border-transparent bg-fg text-bg"
                    : "border-line-strong bg-bg-raised text-fg-muted hover:border-accent hover:text-fg"
                }`}
              >
                <span aria-hidden className={`size-1.5 rounded-full ${t.cham}`} />
                {t.ten} <span className="opacity-60">{so}</span>
              </button>
            );
          })}
          {/*
            Nút nào đếm ra 0 thì KHÔNG dựng — hàng lọc này vốn đã dài. Không
            nhà nào trễ hạn là tin tốt, đừng chiếm một ô để nói điều đó; và
            tiệm chưa có nhà nào hẹn ngày thì cả ba nút biến mất, hàng lọc y
            như trước khi có tính năng này. Cùng cách hàng mã album đang làm.
          */}
          {/* Vạch ngăn nhóm chỉ hiện từ 640px: trên điện thoại hàng tự xuống
              dòng, vạch rơi lẻ loi ở đầu/cuối dòng (đo 21/12/2026 ở 320 và 375px). */}
          {soTheoHan.co > 0 && (
            <span aria-hidden className="mx-1 hidden h-5 w-px bg-line-strong sm:block" />
          )}
          {HAN_LOC.filter((h) => soTheoHan[h.key] > 0).map((h) => {
            const dang = hanLoc === h.key;
            return (
              <button
                key={h.key}
                type="button"
                aria-pressed={dang}
                title={
                  h.key === "co"
                    ? "Nhà đã hẹn ngày cần lấy hình"
                    : h.key === "tre"
                      ? "Đã qua ngày khách hẹn lấy hình"
                      : "Khách hẹn lấy hình trong 3 ngày tới"
                }
                onClick={() => {
                  setHanLoc(dang ? null : h.key);
                  setHienBaoNhieu(TRANG);
                }}
                className={`flex min-h-8 items-center gap-1.5 rounded-full border px-3 text-xs tracking-wide transition ${
                  dang
                    ? "border-transparent bg-fg text-bg"
                    : "border-line-strong bg-bg-raised text-fg-muted hover:border-accent hover:text-fg"
                }`}
              >
                <span aria-hidden className={`size-1.5 rounded-full ${h.cham}`} />
                {h.ten} <span className="opacity-60">{soTheoHan[h.key]}</span>
              </button>
            );
          })}
          {nhanCoDung.length > 0 && (
            <span aria-hidden className="mx-1 hidden h-5 w-px bg-line-strong sm:block" />
          )}
          {nhanCoDung.map((n) => {
            const dang = nhan === n.key;
            return (
              <button
                key={n.ma}
                type="button"
                aria-pressed={dang}
                onClick={() => {
                  setNhan(dang ? null : n.key);
                  setHienBaoNhieu(TRANG);
                }}
                /* Mỗi mã mang màu của nó (sacMaAlbum.ts) — cùng màu viên mã
                   trên thẻ, nên bấm "Baby" là thấy lưới toàn viên xanh trời. */
                style={bienMa(n.ma)}
                className={`mau-ma flex min-h-8 items-center gap-1.5 rounded-full border px-3 text-xs font-medium tracking-wide transition ${
                  dang
                    ? "border-[var(--ma)] bg-[var(--ma-nhat)] text-[var(--ma)]"
                    : "border-line-strong bg-bg-raised text-[var(--ma)] hover:border-[var(--ma)]"
                }`}
              >
                <span aria-hidden className="size-1.5 rounded-full bg-[var(--ma-cham)]" />
                {n.ma} <span className="opacity-70">{n.so}</span>
              </button>
            );
          })}
          {dangLoc && (
            <button
              type="button"
              onClick={boHetLoc}
              className="min-h-8 px-2 text-xs text-fg-faint underline underline-offset-2 hover:text-accent"
            >
              bỏ lọc
            </button>
          )}
        </div>

        {/*
          Hàng "Đã chọn xong" tách theo mã (21/12/2026). Mỗi ô là MỘT cú bấm
          thay cho hai (nút "Đã chọn xong" + nút mã): bật cả hai bộ lọc một
          lượt, bấm lại thì tắt cả hai.

          Màu theo nguyên tắc 70: SẮC của mã nói "loại gì" (HC/AB vàng, HIS/
          HER/ĐH/DN xanh lá, Baby/GD/Bầu hồng, TET/NS xanh dương — lấy từ
          `bienMa`, cùng nguồn với viên mã trên thẻ), còn CHẤM XANH LÁ ở nhãn
          đầu hàng nói "ổn" — đã chọn xong. Không tô cả ô màu xanh lá: thế là
          mã nào cũng thành màu của HIS/HER.
        */}
        {tachTheoMa.map(({ td, o }) => {
          if (o.length === 0) return null;
          const loai = TIEN_DO.find((t) => t.key === td)!;
          return (
            <div key={td} className="mt-2 flex flex-wrap items-center gap-1.5">
              <span className="flex items-center gap-1.5 pr-1 text-xs text-fg-muted">
                <span aria-hidden className={`size-1.5 rounded-full ${loai.cham}`} />
                {loai.ten}
              </span>
              {o.map((n) => {
                const dang = tienDo === td && nhan === n.key;
                return (
                  <button
                    key={n.ma}
                    type="button"
                    aria-pressed={dang}
                    title={
                      td === "xong"
                        ? `Album có thư mục phần ${n.ma} khách đã báo chọn xong`
                        : `Album có thư mục phần ${n.ma} khách nhờ chỉnh lại`
                    }
                    onClick={() => {
                      setTienDo(dang ? null : td);
                      setNhan(dang ? null : n.key);
                      setHienBaoNhieu(TRANG);
                    }}
                    style={bienMa(n.ma)}
                    className={`mau-ma flex min-h-8 items-center gap-1 rounded-full border px-2.5 text-xs font-medium tracking-wide transition ${
                      dang
                        ? "border-[var(--ma)] bg-[var(--ma-nhat)] text-[var(--ma)]"
                        : "border-line-strong bg-bg-raised text-[var(--ma)] hover:border-[var(--ma)]"
                    }`}
                  >
                    {n.ma} <span className="opacity-70 tabular-nums">{n.so}</span>
                  </button>
                );
              })}
            </div>
          );
        })}

        {/*
          ĐÂY là ô cuộn duy nhất của trang từ 1536px trở lên.

          Ô tìm và hàng mã lọc nằm NGOÀI nó: chúng là công cụ để lọc lưới bên
          dưới, cuộn mất công cụ đi trong lúc đang xem kết quả thì phải cuộn
          ngược lên mới sửa được từ khoá.

          `pr-1` chừa chỗ cho thanh cuộn khỏi đè lên mép thẻ; `pb-2` để hàng
          thẻ cuối không dính sát đáy.

          KHOẢNG CÁCH VỚI HÀNG NÚT nằm Ở ĐÂY, ngoài ô cuộn — anh báo 15/12/2026.
          Trước nó là `mt-5` của chính lưới thẻ, tức NẰM TRONG vùng cuộn: cuộn
          xuống một cái là nó trôi lên mất, thẻ dính thẳng vào hàng nút và bị
          cắt ngang ảnh bìa ngay dưới chữ. Đặt ngoài thì khoảng trống đứng yên
          dù cuộn tới đâu.
        */}
        <div
          ref={oCuon}
          onScroll={doCuon}
          className="group mt-5 2xl:min-h-0 2xl:flex-1 2xl:overflow-y-auto 2xl:pr-1 2xl:pb-2"
        >
          {/*
            DẢI MỜ = MỘT LỚP MÀU NỀN NỔI LÊN TRÊN, KHÔNG DÙNG `mask-image`.

            Bản 15/12 dùng `mask-image` trên chính ô cuộn. Anh báo 18/12: mở
            "Chọn ảnh bìa" sau khi đã cuộn thì hộp thoại mất nửa trên, mất luôn
            hàng chọn thư mục. Lý do: mask cắt MỌI THỨ vẽ bên trong ô — kể cả
            hộp thoại `fixed inset-0` nằm trong thẻ album — theo khung của ô,
            rồi làm mờ 28px đầu. Đã dựng trang thử đo: có mask thì lớp phủ toàn
            màn chỉ hiện trong khung ô; dùng lớp nổi này thì phủ đủ màn hình.
            Dính cả CaiDatDialog, XoaAlbumDialog, LogKhach, NutGuiIn,
            NutGuiThongBao, không riêng CoverPicker.

            `sticky top-0` + `-mb-7`: bám mép trên ô khi cuộn mà không chiếm
            chỗ. `from-bg` lấy biến nền nên tông tối cũng đúng màu.
            `pointer-events-none`: bấm xuyên qua được vào thẻ bên dưới.
          */}
          <div
            aria-hidden
            className="pointer-events-none sticky top-0 z-10 -mb-7 hidden h-7 bg-gradient-to-b from-bg to-transparent 2xl:group-data-[da-cuon=1]:block"
          />
          {ketQua.length === 0 ? (
            <div className="mt-5 text-center">
              <p className="font-display text-2xl">Không tìm thấy album nào</p>
              <p className="mt-2 text-sm text-fg-muted">
                Thử gõ ít chữ hơn, bỏ mã lọc, nút tiến độ hay nút hạn trả ảnh,
                hoặc chọn tháng khác. Ô tìm không cần gõ dấu.
              </p>
              {dangLoc && (
                <button type="button" onClick={boHetLoc} className="btn mt-5">
                  Bỏ hết bộ lọc
                </button>
              )}
            </div>
          ) : (
            <>
              <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 xl:grid-cols-3">
                {ketQua.slice(0, hienBaoNhieu).map((g) => (
                  <GalleryCard
                    key={g.id}
                    gallery={g}
                    counts={countsOf(g.id)}
                    mucXong={mucXong.filter((m) => m.galleryId === g.id)}
                    biaMuc={biaMuc.filter((b) => b.galleryId === g.id)}
                    goiMuc={goiMuc.filter((x) => x.galleryId === g.id)}
                    soMayChoTin={soMayChoTin[g.id] ?? 0}
                    baoTinLuc={baoTinLuc[g.id] ?? null}
                    buocHopDong={buocHopDong?.[g.id] ?? null}
                    ngayCuoiHopDong={ngayCuoiHopDong?.[g.id] ?? null}
                    duocXoa={duocXoa}
                    boMa={boMa}
                  />
                ))}
              </div>

              {ketQua.length > hienBaoNhieu && (
                <div className="mt-6 text-center">
                  <button
                    type="button"
                    onClick={() => setHienBaoNhieu((n) => n + TRANG)}
                    className="btn"
                  >
                    Xem thêm {ketQua.length - hienBaoNhieu} album
                  </button>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
