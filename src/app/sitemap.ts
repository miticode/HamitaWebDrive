import type { MetadataRoute } from "next";
import { siteUrl } from "@/lib/constants";
import { databaseIsConfigured, getPrisma } from "@/lib/db";
import { docNhomCoMuc } from "@/lib/mucDichVu";

/*
  Bản dựng sẵn, dựng lại khi studio đổi thư mục ở /admin/gioi-thieu (`lamMoi`
  trong actionsGioiThieu.ts gọi revalidatePath tới đây) — bot đọc sitemap bao
  nhiêu lần cũng không đánh thức database (nguyên tắc 53).
*/
export const revalidate = 86400;

/**
 * Sinh /sitemap.xml tu dong.
 *
 * Chi co cac trang quang ba cong khai. Album khach (/g/[slug]) khong dua vao
 * day: chung da tu khai bao "khong index" nen dua vao sitemap — noi chuyen de
 * bao Google "hay index nhung trang nay" — la mau thuan voi chinh chi thi cua
 * trang do.
 *
 * TỪ 22/12/2026 liệt kê ĐỦ các trang mục đang có ảnh, đọc từ database. Trước
 * đó danh sách viết tay chỉ có ba địa chỉ — trang chủ, Hamita Garden và
 * `/dich-vu/anh-cuoi` — mà cái thứ ba lại là địa chỉ CHUYỂN HƯỚNG (sang mục
 * đầu tiên có ảnh), còn Bé & gia đình, Váy cưới, Tiệm ảnh nhà Su với hơn chục
 * trang mục thì Google không được báo trang nào.
 *
 * Trang ảnh của từng thư mục (/dich-vu/<nhóm>/anh/<id>) KHÔNG vào đây: chúng tự
 * khai `noindex` (mỗi trang chỉ là một chuỗi ảnh, không có chữ để tìm).
 */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const goc = siteUrl().origin;
  const trang: MetadataRoute.Sitemap = [{ url: goc, lastModified: new Date(), changeFrequency: "monthly", priority: 1 }];
  if (!databaseIsConfigured()) return trang;

  /*
    KHÔNG bắt lỗi database ở đây: bắt rồi trả bản thiếu thì bản thiếu ấy được
    giữ 24 giờ như một bản tốt. Để lỗi ném ra thì Next phục vụ tiếp bản tốt
    lần trước và thử lại lượt sau (cùng lý do với trang ảnh /dich-vu/…/anh).
  */
  const [nhomDs, dangCo] = await Promise.all([
    docNhomCoMuc(),
    getPrisma().anhGioiThieu.findMany({ select: { nhom: true, muc: true }, distinct: ["nhom", "muc"] }),
  ]);
  const co = new Set(dangCo.map((d) => `${d.nhom}/${d.muc}`));
  for (const nhom of nhomDs) {
    const mucCo = nhom.muc.filter((m) => co.has(`${nhom.key}/${m.key}`));
    // Cùng luật với trang: nhóm một mục chỉ có địa chỉ nhóm; nhóm nhiều mục thì
    // địa chỉ nhóm là chuyển hướng, nên liệt kê từng mục.
    const duong =
      nhom.muc.length === 1
        ? mucCo.map(() => `/dich-vu/${nhom.key}`)
        : mucCo.map((m) => `/dich-vu/${nhom.key}/${m.key}`);
    for (const d of duong) {
      trang.push({ url: `${goc}${d}`, lastModified: new Date(), changeFrequency: "weekly", priority: 0.8 });
    }
  }
  return trang;
}
