import { getPrisma } from "@/lib/db";
import { laMucHoanThien } from "@/lib/constants";
import { tinhVuotAlbum, type NhomVuot } from "@/lib/anhIn";
import { kieuMucAnh, type KieuMuc } from "@/lib/tienTheoTam";

export { DON_GIA_THEO_TAM_TOI_DA, laViecTheoTam } from "@/lib/tienTheoTam";

export type AnhCuaHopDong = {
  /** Có ít nhất một album nối với hợp đồng. */
  coAlbum: boolean;
  /** Số ảnh khách thả tim — mỗi ảnh đếm một lần dù nhiều máy cùng chọn. */
  anhChon: number;
  /** Tách theo thư mục, để người làm biết việc mình ứng với thư mục nào. */
  theoMuc: { tenMuc: string; so: number }[];
  /** Số ảnh in có sẵn trong gói (cộng các thư mục có gói riêng). null = album không đặt gói. */
  soAnhGoi: number | null;
  /**
   * Tấm khách thả tim VƯỢT GÓI và tiền phải thu thêm khách, sau khi bù qua
   * lại trong cùng loại và trừ ảnh studio tặng — `tinhVuotAlbum`, đúng phép
   * tính của tờ đơn giao in và thông báo "khách đã báo xong". null = không
   * thư mục nào có gói để so.
   */
  vuotGoi: number | null;
  thuThem: number | null;
  /** Từng nhóm gói đã so (để nói con số đến từ đâu) và phần tặng đã trừ. */
  nhomVuot: NhomVuot[];
  tangDung: number;
  /** Có thư mục thuộc gói CHỈ CHỈNH SỬA, không in (25/12/2026). */
  coChinh: boolean;
};

/**
 * Ảnh khách chọn và gói ảnh của MỖI hợp đồng, một lượt cho cả danh sách.
 *
 * Album của hợp đồng gồm: album chính (`Gallery.hopDongId`) và album chung
 * (`AlbumHopDong`, chỉ lấy đúng các thư mục đã gán cho hợp đồng này). Album
 * chính mà có thư mục đã gán cho hợp đồng KHÁC thì bỏ thư mục ấy ra — không
 * thì một ảnh vào tiền công của hai hợp đồng.
 */
export async function anhTheoHopDong(
  hopDongIds: string[],
  /**
   * Chỉ đếm thư mục của MỘT phần gói — anh chốt 25/12/2026. Hợp đồng có cả
   * hình cổng lẫn album thì việc Photoshop hình cổng không được ăn tim của
   * thư mục album, và ngược lại. Đo 25/12: Thúy An & Kiến An thả tim 283 ảnh
   * ở ba thư mục, mà riêng "file gốc ab" chỉ 33.
   *
   * Không có thư mục nào mang đúng tên phần ấy thì lấy các thư mục chưa rõ
   * phần nào ("file gốc" trơn) — album một phần duy nhất hay đặt tên vậy.
   * Thư mục ngày cưới (nhà trai, nhà gái…) không tính vào album hay hình cổng.
   * "NGAY" = thư mục ngày cưới (nhà trai, nhà gái…), cho Photoshop trọn bộ.
   * null = đếm cả hợp đồng, như trước.
   */
  kieu: KieuMuc | null = null,
): Promise<Map<string, AnhCuaHopDong>> {
  const ra = new Map<string, AnhCuaHopDong>();
  const ids = [...new Set(hopDongIds.filter(Boolean))];
  if (!ids.length) return ra;
  const prisma = getPrisma();

  const [chinh, chung] = await Promise.all([
    prisma.gallery.findMany({ where: { hopDongId: { in: ids } }, select: { id: true, hopDongId: true } }),
    prisma.albumHopDong.findMany({ where: { hopDongId: { in: ids } }, select: { galleryId: true, hopDongId: true, thuMuc: true } }),
  ]);
  const galleryIds = [...new Set([...chinh.map((g) => g.id), ...chung.map((c) => c.galleryId)])];
  if (!galleryIds.length) return ra;

  const [tim, goi, ganKhac] = await Promise.all([
    prisma.selection.findMany({
      where: { list: { galleryId: { in: galleryIds }, icon: "heart" } },
      select: { driveFileId: true, albumName: true, list: { select: { galleryId: true } } },
    }),
    prisma.gallery.findMany({
      where: { id: { in: galleryIds } },
      select: {
        id: true,
        soAnhTrongGoi: true,
        giaAnhThem: true,
        anhTang: true,
        chiChinh: true,
        goiMuc: { select: { tenMuc: true, soAnh: true, chiChinh: true } },
      },
    }),
    /* Thư mục của album chính đã gán cho hợp đồng khác — kể cả hợp đồng ngoài danh sách. */
    prisma.albumHopDong.findMany({
      where: { galleryId: { in: chinh.map((g) => g.id) } },
      select: { galleryId: true, hopDongId: true, thuMuc: true },
    }),
  ]);

  /* galleryId → thư mục → tập ảnh (đếm không trùng). */
  const anh = new Map<string, Map<string, Set<string>>>();
  for (const s of tim) {
    const g = anh.get(s.list.galleryId) ?? new Map<string, Set<string>>();
    const m = g.get(s.albumName) ?? new Set<string>();
    m.add(s.driveFileId);
    g.set(s.albumName, m);
    anh.set(s.list.galleryId, g);
  }
  const goiTheoAlbum = new Map(goi.map((g) => [g.id, g]));

  /* hopDongId → [galleryId, thư mục được tính (null = cả album), thư mục loại ra] */
  const phan = new Map<string, { galleryId: string; chi: string[] | null; tru: Set<string> }[]>();
  for (const g of chinh) {
    const tru = new Set(ganKhac.filter((c) => c.galleryId === g.id && c.hopDongId !== g.hopDongId).flatMap((c) => c.thuMuc));
    phan.set(g.hopDongId!, [...(phan.get(g.hopDongId!) ?? []), { galleryId: g.id, chi: null, tru }]);
  }
  for (const c of chung) {
    /* Album chung chưa gán thư mục nào: không biết phần nào của hợp đồng này, nên không đếm — đừng đoán. */
    if (!c.thuMuc.length || chinh.some((g) => g.id === c.galleryId && g.hopDongId === c.hopDongId)) continue;
    phan.set(c.hopDongId, [...(phan.get(c.hopDongId) ?? []), { galleryId: c.galleryId, chi: c.thuMuc, tru: new Set() }]);
  }

  /* Thư mục này có thuộc phần đang đếm không — `lui` là lượt thứ hai, lấy thư mục chưa rõ phần. */
  const hopKieu = (ten: string, lui: boolean) => !kieu || kieuMucAnh(ten) === (lui ? null : kieu);

  for (const [hd, ds] of phan) {
    const coDungKieu =
      !kieu ||
      ds.some(
        (p) =>
          [...(anh.get(p.galleryId)?.keys() ?? [])].some((t) => !laMucHoanThien(t) && kieuMucAnh(t) === kieu) ||
          (goiTheoAlbum.get(p.galleryId)?.goiMuc ?? []).some((m) => kieuMucAnh(m.tenMuc) === kieu),
      );
    const lui = !coDungKieu;
    const theoMuc: { tenMuc: string; so: number; goi?: number | null }[] = [];
    let soAnhGoi: number | null = null;
    let vuotGoi: number | null = null;
    let thuThem: number | null = null;
    const nhomVuot: NhomVuot[] = [];
    let tangDung = 0;
    let coChinh = false;
    for (const p of ds) {
      const muc = anh.get(p.galleryId) ?? new Map<string, Set<string>>();
      const demTu = theoMuc.length;
      for (const [ten, tap] of muc) {
        if (p.tru.has(ten) || (p.chi && !p.chi.includes(ten))) continue;
        if (!hopKieu(ten, lui)) continue;
        /*
          Thư mục ẢNH ĐÃ CHỈNH không tính: tim ở đó là khách duyệt ảnh đã làm
          xong (nguyên tắc 49, 65), không phải ảnh mới cần chỉnh. Đo 25/12:
          Xuân Nghi "file gốc AB" 30 + "file hoàn thiện" 10 — đếm cả thì 40,
          thợ nhận tiền 10 tấm hai lần.
        */
        if (laMucHoanThien(ten)) continue;
        theoMuc.push({ tenMuc: ten, so: tap.size });
      }
      const g = goiTheoAlbum.get(p.galleryId);
      if (g && !kieu) {
        /*
          Tiền thu thêm khách — chỉ ở lượt đếm cả hợp đồng. Album chung: gói
          chung và ảnh tặng có thể là của hợp đồng khác, nên chỉ tin gói riêng
          của đúng thư mục đã gán.
        */
        const v = tinhVuotAlbum(
          theoMuc.slice(demTu).map((m) => ({ tenMuc: m.tenMuc, soTam: m.so })),
          g.goiMuc.filter((m) => !p.tru.has(m.tenMuc) && (!p.chi || p.chi.includes(m.tenMuc))),
          p.chi ? null : g.soAnhTrongGoi,
          g.giaAnhThem,
          p.chi ? 0 : (g.anhTang ?? 0),
          p.chi ? false : g.chiChinh,
        );
        if (v) {
          vuotGoi = (vuotGoi ?? 0) + v.vuot;
          thuThem = (thuThem ?? 0) + v.thanhTien;
          nhomVuot.push(...v.nhom);
          tangDung += v.tangDung;
          coChinh ||= v.coChinh;
        }
      }
      if (g) {
        const rieng = g.goiMuc.filter(
          (m) => !p.tru.has(m.tenMuc) && (!p.chi || p.chi.includes(m.tenMuc)) && hopKieu(m.tenMuc, lui),
        );
        /*
          Đếm theo phần thì gói chung chỉ tính khi album này có thư mục được
          đếm mà không mang gói riêng — không thì album chỉ có thư mục ngày
          cưới cũng cộng gói chung vào gói của album.
        */
        const conThieuGoi = theoMuc.slice(demTu).some((m) => !g.goiMuc.some((r) => r.tenMuc === m.tenMuc));
        /*
          Album chưa ai thả tim và không thư mục nào có gói riêng thì web chưa
          biết tên thư mục nào — lượt lấy thư mục chưa rõ phần thì nhận gói
          chung của album, kẻo album mới tinh cũng bắt người làm gõ gói.
        */
        const chuaBietMuc = lui && muc.size === 0 && !g.goiMuc.length;
        const chung = p.chi || (kieu && !conThieuGoi && !chuaBietMuc) ? null : g.soAnhTrongGoi;
        /*
          Gói chung tính MỘT lần cho mọi thư mục không có gói riêng (các đợt
          sau dùng chung gói đợt đầu — xem chú thích model GoiMuc), cộng thêm
          gói riêng từng thư mục. Album chung thì gói chung có thể của hợp
          đồng khác, nên chỉ lấy gói riêng của đúng thư mục đã gán.
        */
        if (rieng.length || chung !== null) {
          soAnhGoi = (soAnhGoi ?? 0) + rieng.reduce((s, m) => s + m.soAnh, 0) + (chung ?? 0);
        }
      }
    }
    theoMuc.sort((a, b) => b.so - a.so);
    /* Đếm theo phần mà không ra thư mục nào: coi như chưa nối album phần ấy — người làm phải gõ. */
    if (kieu && !theoMuc.length && soAnhGoi === null) continue;
    ra.set(hd, { coAlbum: true, anhChon: theoMuc.reduce((s, m) => s + m.so, 0), theoMuc, soAnhGoi, vuotGoi, thuThem, nhomVuot, tangDung, coChinh });
  }
  return ra;
}
