import { NextRequest } from "next/server";
import { z } from "zod";
import { getPrisma, databaseIsConfigured } from "@/lib/db";
import { getGalleryBySlug } from "@/lib/store";
import { loaiMay, pushDaBat } from "@/lib/push";
import { ghiNhatKy } from "@/lib/nhatKy";

/** Người ghi nhật ký cho mọi việc khách tự làm ở đây — khách không có tài khoản. */
const KHACH = { id: null, ten: "Khách" };

export const runtime = "nodejs";

/**
 * Khách đăng ký / huỷ nhận thông báo đẩy cho một album.
 *
 * KHÔNG đòi mã của studio ở đây, khác với việc chọn ảnh. Lý do: nhận tin "có
 * ảnh mới" là việc vô hại, mà bắt nhập mã thì đúng những người cần nhắc nhất —
 * họ hàng được gửi link, người chưa từng nhập mã — lại không bao giờ đăng ký
 * được. Kẻ xấu có đăng ký cũng chỉ nhận được đúng câu "có ảnh mới", không thấy
 * gì thêm.
 */

const Dang = z.object({
  slug: z.string().min(1),
  endpoint: z.string().url().max(1000),
  p256dh: z.string().min(1).max(300),
  auth: z.string().min(1).max(300),
});

export async function POST(req: NextRequest) {
  if (!pushDaBat() || !databaseIsConfigured()) {
    return Response.json({ error: "Chưa bật thông báo" }, { status: 503 });
  }

  const parsed = Dang.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: "Dữ liệu sai" }, { status: 400 });

  const { slug, endpoint, p256dh, auth } = parsed.data;
  const gallery = await getGalleryBySlug(slug);
  if (!gallery) return Response.json({ error: "Không tìm thấy" }, { status: 404 });

  /*
    upsert theo endpoint: cùng một máy đăng ký lại (mở app lần nữa, đổi album)
    thì cập nhật chứ không sinh thêm dòng — không thì studio nhắn một lần mà
    khách nhận ba thông báo giống hệt nhau.
  */
  const prisma = getPrisma();
  /* Đọc trước để biết máy này mới, hay đang nhận tin của album KHÁC. */
  const cu = await prisma.pushSub.findUnique({ where: { endpoint }, select: { galleryId: true } });

  await prisma.pushSub.upsert({
    where: { endpoint },
    create: { galleryId: gallery.id, endpoint, p256dh, auth },
    update: { galleryId: gallery.id, p256dh, auth },
  });

  /*
    NHẬT KÝ — anh yêu cầu 21/12/2026. Chỉ ghi khi có gì ĐỔI THẬT (máy mới,
    hoặc máy chuyển album): cùng một máy đăng ký lại cùng album thì im, không
    thì nhật ký đầy những dòng lặp.

    Máy chuyển album thì ghi CẢ HAI phía. Một máy chỉ nhận tin được cho một
    album (khoá theo endpoint), nên bật ở album mới là album cũ mất máy — phía
    album cũ phải có dòng giải thích, không thì studio thấy số máy tụt mà không
    biết vì sao.
  */
  if (cu?.galleryId !== gallery.id) {
    const may = loaiMay(endpoint);
    const tenMoi = gallery.clientName ?? gallery.title;
    let chuyenTu: string | undefined;
    if (cu) {
      const gCu = await prisma.gallery.findUnique({
        where: { id: cu.galleryId },
        select: { title: true, clientName: true },
      });
      chuyenTu = gCu ? (gCu.clientName ?? gCu.title) : undefined;
      await ghiNhatKy({
        nguoi: KHACH,
        hanhDong: "khach-chuyen-thong-bao",
        doiTuong: "album",
        doiTuongId: cu.galleryId,
        chiTiet: { may, sang: tenMoi },
      });
    }
    await ghiNhatKy({
      nguoi: KHACH,
      hanhDong: "khach-bat-thong-bao",
      doiTuong: "album",
      doiTuongId: gallery.id,
      chiTiet: { may, ten: tenMoi, ...(chuyenTu ? { chuyenTu } : {}) },
    });
  }

  return Response.json({ ok: true });
}

const Huy = z.object({ endpoint: z.string().url().max(1000) });

export async function DELETE(req: NextRequest) {
  if (!databaseIsConfigured()) return Response.json({ ok: true });

  const parsed = Huy.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: "Dữ liệu sai" }, { status: 400 });

  /*
    Trang khách đã bỏ nút "tắt" (anh yêu cầu 21/12/2026) — đường này còn lại
    cho trang khách mở từ trước, chưa tải lại. Vẫn ghi nhật ký nếu nó xoá được.
  */
  const prisma = getPrisma();
  const { endpoint } = parsed.data;
  const cu = await prisma.pushSub.findUnique({ where: { endpoint }, select: { galleryId: true } });
  await prisma.pushSub.deleteMany({ where: { endpoint } });
  if (cu) {
    await ghiNhatKy({
      nguoi: KHACH,
      hanhDong: "khach-tat-thong-bao",
      doiTuong: "album",
      doiTuongId: cu.galleryId,
      chiTiet: { may: loaiMay(endpoint) },
    });
  }
  return Response.json({ ok: true });
}
