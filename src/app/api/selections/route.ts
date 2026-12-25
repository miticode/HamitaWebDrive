import { NextRequest } from "next/server";
import { z } from "zod";
import { daMoKhoa } from "@/lib/access";
import {
  getGalleryBySlug,
  getLists,
  getSelections,
  setSelectionNote,
  toggleSelection,
} from "@/lib/store";
import { databaseIsConfigured, getPrisma } from "@/lib/db";
import { ghiKhachDoi, mucDangXong } from "@/lib/khachDoiSauXong";

export const runtime = "nodejs";

/*
  Ca nha dung chung mot ma nen cung chung mot danh sach chon.
  Truoc day moi may khach mot ma rieng, dan toi hai chuyen do: co dau chon tren
  dien thoai roi mo laptop la mat sach, va hai nguoi cung tim mot tam thi bi dem
  thanh hai. Dung mot moc chung xu ly ca hai cung luc.
*/
const CHUNG = "chung";

/**
 * Doc lai cac anh da chon cua album.
 *
 * PHAI hoi ma giong het luc ghi. Truoc day duong nay mo tu do, nen bat ky ai
 * co link album — thu chuyen ra khoi tay khach rat de, mot lan chuyen tiep
 * Zalo la du — deu doc duoc ca danh sach khach da chon lan ghi chu rieng cua
 * ho (vi du "in cỡ 40x60"). Ghi thi khong ghi duoc, nhung rieng viec doc da
 * la thu khach khong dinh cho ai xem ngoai studio.
 */
export async function GET(req: NextRequest) {
  const slug = req.nextUrl.searchParams.get("slug") ?? "";
  const gallery = await getGalleryBySlug(slug);
  if (!gallery) return Response.json({ error: "Không tìm thấy" }, { status: 404 });

  if (!(await daMoKhoa(gallery.id, gallery.accessCode))) {
    return Response.json({ error: "Cần mã của studio để xem danh sách" }, { status: 403 });
  }

  const all = await getSelections(gallery.id);
  return Response.json({
    selections: all.map((s) => ({
      listId: s.listId,
      driveFileId: s.driveFileId,
      note: s.note,
    })),
  });
}

const ToggleBody = z.object({
  slug: z.string().min(1),
  listId: z.string().min(1),
  driveFileId: z.string().min(10),
  fileName: z.string().min(1).max(300),
  albumName: z.string().max(300),

  /*
    Trang thai khach muon dat, thay vi de may chu tu lat nguoc.
    KHONG bat buoc co: may khach dang mo san trang voi ban JavaScript cu van
    gui thieu truong nay, va van phai chay dung nhu truoc.
  */
  muon: z.boolean().optional(),
});

export async function POST(req: NextRequest) {
  const parsed = ToggleBody.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: "Dữ liệu sai" }, { status: 400 });

  const body = parsed.data;
  const gallery = await getGalleryBySlug(body.slug);
  if (!gallery) return Response.json({ error: "Không tìm thấy" }, { status: 404 });

  /*
    Kiem tra ma o phia may chu, khong tin phia trinh duyet.
    Neu chi giau nut chon o giao dien thi ai cung goi thang duong nay duoc.
  */
  if (!(await daMoKhoa(gallery.id, gallery.accessCode))) {
    return Response.json({ error: "Cần mã của studio để chọn ảnh" }, { status: 403 });
  }

  // Chan viec gui listId cua gallery khac vao.
  const lists = await getLists(gallery.id);
  if (!lists.some((l) => l.id === body.listId)) {
    return Response.json({ error: "Danh sách không thuộc gallery này" }, { status: 400 });
  }

  /*
    BỎ TIM Ở THƯ MỤC ĐÃ BÁO XONG → ghi lại cho khung Thông báo (25/12/2026,
    xem khachDoiSauXong.ts). Dòng tim bị xoá hẳn nên phải nhìn TRƯỚC khi xoá.
    Chỉ danh sách tim — đơn giao in chỉ đọc danh sách đó (nguyên tắc 28).
  */
  const laTim = lists.find((l) => l.id === body.listId)?.icon === "heart";
  const coTheBo = laTim && body.muon !== true && databaseIsConfigured();
  const daXong = coTheBo && (await mucDangXong(gallery.id, body.albumName).catch(() => false));
  const coSan =
    daXong &&
    (await getPrisma()
      .selection.findUnique({
        where: {
          listId_driveFileId_visitorId: { listId: body.listId, driveFileId: body.driveFileId, visitorId: CHUNG },
        },
        select: { id: true },
      })
      .catch(() => null)) !== null;

  const result = await toggleSelection({
    listId: body.listId,
    driveFileId: body.driveFileId,
    fileName: body.fileName,
    albumName: body.albumName,
    visitorId: CHUNG,
    muon: body.muon,
  });

  if (coSan && !result.selected) {
    await ghiKhachDoi(gallery.id, "khach-bo-tim", { thuMuc: body.albumName, tep: body.fileName });
  }

  return Response.json(result);
}

const NoteBody = z.object({
  slug: z.string().min(1),
  listId: z.string().min(1),
  driveFileId: z.string().min(10),
  note: z.string().max(300),
});

/** Ghi chu rieng cho mot anh da chon, vi du "in co 40x60". */
export async function PATCH(req: NextRequest) {
  const parsed = NoteBody.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: "Dữ liệu sai" }, { status: 400 });

  const body = parsed.data;
  const gallery = await getGalleryBySlug(body.slug);
  if (!gallery) return Response.json({ error: "Không tìm thấy" }, { status: 404 });

  // Cung mot dieu kien voi chon anh — ghi chu la mot phan cua viec chon.
  if (!(await daMoKhoa(gallery.id, gallery.accessCode))) {
    return Response.json({ error: "Cần mã của studio để ghi chú" }, { status: 403 });
  }

  const lists = await getLists(gallery.id);
  if (!lists.some((l) => l.id === body.listId)) {
    return Response.json({ error: "Danh sách không thuộc gallery này" }, { status: 400 });
  }

  /*
    SỬA LỜI DẶN Ở THƯ MỤC ĐÃ BÁO XONG → ghi lại (25/12/2026). Lời dặn bị ghi
    đè, nên đọc lời cũ TRƯỚC — Media có thể đang chỉnh theo lời cũ.
  */
  const moi = body.note.trim() || null;
  const cu =
    lists.find((l) => l.id === body.listId)?.icon === "heart" && databaseIsConfigured()
      ? await getPrisma()
          .selection.findUnique({
            where: {
              listId_driveFileId_visitorId: { listId: body.listId, driveFileId: body.driveFileId, visitorId: CHUNG },
            },
            select: { note: true, albumName: true, fileName: true },
          })
          .catch(() => null)
      : null;

  await setSelectionNote(body.listId, body.driveFileId, CHUNG, moi);

  if (cu && (cu.note ?? null) !== moi && (await mucDangXong(gallery.id, cu.albumName).catch(() => false))) {
    await ghiKhachDoi(gallery.id, "khach-sua-dan", {
      thuMuc: cu.albumName,
      tep: cu.fileName,
      truoc: cu.note,
      sau: moi,
    });
  }
  return Response.json({ ok: true });
}
