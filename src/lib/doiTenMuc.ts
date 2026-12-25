import { databaseIsConfigured, getPrisma } from "@/lib/db";
import { ghiNhatKy } from "@/lib/nhatKy";

/**
 * Theo kịp thư mục Drive bị ĐỔI TÊN (hoặc ảnh bị dời sang thư mục khác) sau
 * khi khách đã thả tim — anh yêu cầu 25/12/2026, sau vụ Phong Vũ: anh sửa
 * "file hoaàn thiện nhà trai" cho đúng chính tả, nhưng 2 tim và dấu "đã báo
 * xong" vẫn mang tên cũ, nên đơn giao in tính 2 tấm đó như file gốc.
 *
 * Tim (`Selection.albumName`), dấu báo xong (`MucXong`), dấu đã mở (`MoMuc`)
 * và gói riêng (`GoiMuc`) đều nhóm theo TÊN thư mục — đơn giao in không được
 * gọi Drive để tra mã ra tên (nguyên tắc 9). Nên mỗi lần đọc lại Drive, chép
 * tên MỚI vào các dòng đó, dò bằng thứ không đổi khi đổi tên:
 *
 *   - MucXong / MoMuc / GoiMuc giữ MÃ thư mục Drive → cùng mã, khác tên là
 *     thư mục đã đổi tên.
 *   - Tim giữ MÃ TỆP ảnh → tệp đó nay nằm ở thư mục nào thì tim theo về đó.
 *     Ảnh nằm ở hai thư mục cùng lúc (lối tắt) mà tim đang đúng một trong hai
 *     thì để yên. Ảnh đã bị xoá khỏi Drive thì cũng để yên — không có chỗ để
 *     chuyển, và tim cũ vẫn là dấu vết khách đã chọn.
 *
 * Chỉ ĐỔI TÊN, không xoá dòng nào. `AnhGioiThieu.tenMuc` cố ý giữ tên lúc
 * thêm (xem schema), nên không đụng tới.
 *
 * Có đổi thì ghi một dòng nhật ký, người làm là "Tự động (đọc lại Drive)".
 */
export async function theoTenMucMoi(
  galleryId: string,
  albums: { id: string; name: string; photos: { id: string }[] }[],
): Promise<{ cu: string; moi: string }[]> {
  if (!databaseIsConfigured() || albums.length === 0) return [];
  const p = getPrisma();

  const tenTheoMa = new Map(albums.map((a) => [a.id, a.name]));
  const mucCuaTep = new Map<string, Set<string>>();
  for (const a of albums)
    for (const f of a.photos) {
      const s = mucCuaTep.get(f.id) ?? new Set<string>();
      s.add(a.name);
      mucCuaTep.set(f.id, s);
    }

  const [xong, mo, goi, tim] = await Promise.all([
    p.mucXong.findMany({ where: { galleryId }, select: { id: true, albumId: true, tenMuc: true } }),
    p.moMuc.findMany({ where: { galleryId }, select: { id: true, albumId: true, tenMuc: true } }),
    p.goiMuc.findMany({ where: { galleryId }, select: { id: true, albumId: true, tenMuc: true } }),
    p.selection.findMany({
      where: { list: { galleryId } },
      select: { id: true, driveFileId: true, albumName: true },
    }),
  ]);

  const doi = new Map<string, { cu: string; moi: string; tim: number }>();
  const ghiDoi = (cu: string, moi: string, laTim: boolean) => {
    const k = `${cu}\u0000${moi}`;
    const d = doi.get(k) ?? { cu, moi, tim: 0 };
    if (laTim) d.tim += 1;
    doi.set(k, d);
  };

  const suaMuc = (ds: { id: string; albumId: string; tenMuc: string }[]) =>
    ds.flatMap((r) => {
      const moi = tenTheoMa.get(r.albumId);
      if (moi === undefined || moi === r.tenMuc) return [];
      ghiDoi(r.tenMuc, moi, false);
      return [{ id: r.id, moi }];
    });
  const xongDoi = suaMuc(xong);
  const moDoi = suaMuc(mo);
  const goiDoi = suaMuc(goi);

  /* Gom tim theo tên đích để mỗi tên một lệnh cập nhật. */
  const timTheoDich = new Map<string, string[]>();
  for (const s of tim) {
    const noi = mucCuaTep.get(s.driveFileId);
    if (!noi || noi.has(s.albumName) || noi.size !== 1) continue;
    const moi = [...noi][0];
    ghiDoi(s.albumName, moi, true);
    timTheoDich.set(moi, [...(timTheoDich.get(moi) ?? []), s.id]);
  }

  if (doi.size === 0) return [];

  await p.$transaction([
    ...[...timTheoDich].map(([moi, ids]) =>
      p.selection.updateMany({ where: { id: { in: ids } }, data: { albumName: moi } }),
    ),
    ...xongDoi.map((r) => p.mucXong.update({ where: { id: r.id }, data: { tenMuc: r.moi } })),
    ...moDoi.map((r) => p.moMuc.update({ where: { id: r.id }, data: { tenMuc: r.moi } })),
    ...goiDoi.map((r) => p.goiMuc.update({ where: { id: r.id }, data: { tenMuc: r.moi } })),
  ]);

  const ds = [...doi.values()];
  await ghiNhatKy({
    nguoi: { id: null, ten: "Tự động (đọc lại Drive)" },
    hanhDong: "sua-album",
    doiTuong: "album",
    doiTuongId: galleryId,
    chiTiet: {
      doi: "tên thư mục theo Drive",
      thuMuc: ds.map((d) => `${d.cu} → ${d.moi}${d.tim ? ` (${d.tim} tim)` : ""}`),
    },
  });
  return ds.map(({ cu, moi }) => ({ cu, moi }));
}
