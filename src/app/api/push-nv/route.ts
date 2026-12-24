import { NextRequest } from "next/server";
import { z } from "zod";
import { getPrisma, databaseIsConfigured } from "@/lib/db";
import { loaiMay, pushDaBat } from "@/lib/push";
import { guiChoNhanVien } from "@/lib/pushNhanVien";
import { layNguoiDung } from "@/lib/phienNhanVien";
import { khoaCuaToi } from "@/lib/hopDongMayChu";
import { ghiNhatKy } from "@/lib/nhatKy";

export const runtime = "nodejs";

/*
  Nhân viên bật / tắt / gửi thử thông báo đẩy trên MÁY ĐANG DÙNG (24/12/2026).

  KHÁC hẳn `/api/push` của khách: ở đây BẮT BUỘC đăng nhập, và phiếu luôn gắn
  với người đang đăng nhập — id lấy từ phiên, KHÔNG nhận id từ máy khách (cùng
  lẽ với ảnh nhân viên, nguyên tắc 54). Không thì ai cũng tự gắn máy mình vào
  tên người khác để đọc việc được giao của họ.

  Đăng nhập bằng mật khẩu quản lý chung (`id` null) thì không có người nào để
  gắn — từ chối.
*/

const Dang = z.object({
  endpoint: z.string().url().max(1000),
  p256dh: z.string().min(1).max(300),
  auth: z.string().min(1).max(300),
});

async function nguoiCoTen() {
  const nguoi = await layNguoiDung();
  return nguoi?.id && !nguoi.doiMatKhau ? nguoi : null;
}

export async function POST(req: NextRequest) {
  if (!pushDaBat() || !databaseIsConfigured()) {
    return Response.json({ error: "Web chưa bật thông báo đẩy" }, { status: 503 });
  }
  const nguoi = await nguoiCoTen();
  if (!nguoi) return Response.json({ error: "Cần đăng nhập bằng tài khoản nhân viên" }, { status: 401 });

  /* `?thu=1`: gửi thử một tin về chính các máy của mình — để biết chắc đã thông. */
  if (req.nextUrl.searchParams.get("thu") === "1") {
    const khoa = khoaCuaToi(nguoi);
    const kq = khoa
      ? await guiChoNhanVien(khoa, {
          tieuDe: "Hamita · thử thông báo",
          loi: "Máy này đã nhận được thông báo của studio.",
          duongDan: "/quan-ly",
        })
      : { daGui: 0, daXoa: 0 };
    return Response.json({ ok: true, ...kq });
  }

  const parsed = Dang.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: "Dữ liệu sai" }, { status: 400 });
  const { endpoint, p256dh, auth } = parsed.data;

  const prisma = getPrisma();
  const cu = await prisma.pushNhanVien.findUnique({ where: { endpoint }, select: { nhanVienId: true } });
  /*
    upsert theo endpoint: một máy chỉ thuộc MỘT người. Máy dùng chung (máy
    tính ở quầy) mà người sau đăng nhập rồi bật thì máy chuyển sang người sau
    — đúng ý: tin nên tới người đang ngồi máy đó.
  */
  await prisma.pushNhanVien.upsert({
    where: { endpoint },
    create: { nhanVienId: nguoi.id!, endpoint, p256dh, auth },
    update: { nhanVienId: nguoi.id!, p256dh, auth },
  });
  if (cu?.nhanVienId !== nguoi.id) {
    await ghiNhatKy({
      nguoi: { id: nguoi.id, ten: nguoi.ten },
      hanhDong: "nv-bat-thong-bao",
      doiTuong: "NhanVien",
      doiTuongId: nguoi.id!,
      chiTiet: { may: loaiMay(endpoint) },
    });
  }
  return Response.json({ ok: true });
}

const Huy = z.object({ endpoint: z.string().url().max(1000) });

export async function DELETE(req: NextRequest) {
  if (!databaseIsConfigured()) return Response.json({ ok: true });
  const nguoi = await nguoiCoTen();
  if (!nguoi) return Response.json({ error: "Cần đăng nhập bằng tài khoản nhân viên" }, { status: 401 });

  const parsed = Huy.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: "Dữ liệu sai" }, { status: 400 });

  /* Chỉ xoá được máy CỦA MÌNH. */
  const xoa = await getPrisma().pushNhanVien.deleteMany({
    where: { endpoint: parsed.data.endpoint, nhanVienId: nguoi.id! },
  });
  if (xoa.count) {
    await ghiNhatKy({
      nguoi: { id: nguoi.id, ten: nguoi.ten },
      hanhDong: "nv-tat-thong-bao",
      doiTuong: "NhanVien",
      doiTuongId: nguoi.id!,
      chiTiet: { may: loaiMay(parsed.data.endpoint) },
    });
  }
  return Response.json({ ok: true });
}
