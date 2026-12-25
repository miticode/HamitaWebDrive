import { getPrisma } from "@/lib/db";
import { laMucHoanThien } from "@/lib/constants";
import { buocSauKhiKhachChonXong } from "@/lib/buocAnhGoc";
import { doiBuocAlbum } from "@/lib/doiBuocAlbum";
import { nhanhCuaMuc } from "@/lib/nhanhBuoi";
import { mucGocConThieu } from "@/lib/mucGocDaChon";
import type { NguoiDung } from "@/lib/phienNhanVien";

/**
 * "Khách chọn xong file gốc" → đẩy bước hợp đồng 4 → 5 / 13 → 14, khi MỌI thư
 * mục file gốc CÙNG NHÁNH của album đã báo xong (lý do từng điều kiện: xem
 * chú thích ở `src/app/api/gallery-done/route.ts`).
 *
 * Tách ra 25/12/2026 để dùng ở HAI cửa:
 *   - khách bấm "đã chọn xong" (gallery-done);
 *   - nhân viên GẮN album vào hợp đồng SAU khi khách đã báo xong. Đo 25/12:
 *     nhà "Ti Trần" báo xong 12:36 ngày 24/12, tới 23:36 mới gắn hợp đồng →
 *     hợp đồng kẹt ở bước 4 "chờ khách chọn" dù khách chọn xong từ sáng.
 *     45 ngày qua có 64/90 album khách báo xong mà chưa gắn hợp đồng, nên
 *     gắn muộn là chuyện thường chứ không hiếm.
 *
 * `tenMuc` = thư mục vừa báo; bỏ trống = xét mọi nhánh có thư mục đã báo xong
 * (cửa gắn hợp đồng). Trả về các đường dẫn cần `revalidatePath`.
 */
export async function doiBuocNeuChonXongHet(
  galleryId: string,
  nguoi: Pick<NguoiDung, "id" | "ten"> | null,
  tenMuc?: string,
): Promise<string[]> {
  const p = getPrisma();
  const [g, mx] = await Promise.all([
    p.gallery.findUnique({ where: { id: galleryId }, select: { subfolders: true } }),
    p.mucXong.findMany({ where: { galleryId, loai: "xong" }, select: { tenMuc: true } }),
  ]);
  if (!g) return [];
  const daXong = new Set(mx.map((m) => m.tenMuc));
  /* Mỗi nhánh một thư mục đại diện — `doiBuocAlbum` dùng nó để chọn đúng hợp đồng ở album chung. */
  const daiDien = new Map<string, string>();
  for (const t of tenMuc ? [tenMuc] : [...daXong]) {
    if (laMucHoanThien(t) || !daXong.has(t)) continue;
    const nhanh = nhanhCuaMuc(t);
    if (!daiDien.has(nhanh)) daiDien.set(nhanh, t);
  }
  const veLai: string[] = [];
  for (const [nhanh, t] of daiDien) {
    if (mucGocConThieu(g.subfolders, daXong, nhanh as ReturnType<typeof nhanhCuaMuc>).length > 0) continue;
    const kq = await doiBuocAlbum(galleryId, buocSauKhiKhachChonXong, "doi-buoc-khach-chon", nguoi, t);
    veLai.push(...(kq.veLai ?? []));
  }
  return veLai;
}
