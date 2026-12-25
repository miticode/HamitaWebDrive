import { getPrisma } from "@/lib/db";
import { laMucHoanThien } from "@/lib/constants";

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
};

/**
 * Ảnh khách chọn và gói ảnh của MỖI hợp đồng, một lượt cho cả danh sách.
 *
 * Album của hợp đồng gồm: album chính (`Gallery.hopDongId`) và album chung
 * (`AlbumHopDong`, chỉ lấy đúng các thư mục đã gán cho hợp đồng này). Album
 * chính mà có thư mục đã gán cho hợp đồng KHÁC thì bỏ thư mục ấy ra — không
 * thì một ảnh vào tiền công của hai hợp đồng.
 */
export async function anhTheoHopDong(hopDongIds: string[]): Promise<Map<string, AnhCuaHopDong>> {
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
      select: { id: true, soAnhTrongGoi: true, goiMuc: { select: { tenMuc: true, soAnh: true } } },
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

  for (const [hd, ds] of phan) {
    const theoMuc: { tenMuc: string; so: number }[] = [];
    let soAnhGoi: number | null = null;
    for (const p of ds) {
      const muc = anh.get(p.galleryId) ?? new Map<string, Set<string>>();
      for (const [ten, tap] of muc) {
        if (p.tru.has(ten) || (p.chi && !p.chi.includes(ten))) continue;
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
      if (g) {
        const rieng = g.goiMuc.filter((m) => !p.tru.has(m.tenMuc) && (!p.chi || p.chi.includes(m.tenMuc)));
        const chung = p.chi ? null : g.soAnhTrongGoi;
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
    ra.set(hd, { coAlbum: true, anhChon: theoMuc.reduce((s, m) => s + m.so, 0), theoMuc, soAnhGoi });
  }
  return ra;
}
