"use server";

import { revalidatePath } from "next/cache";
import { Prisma } from "@/generated/prisma/client";
import { getPrisma } from "@/lib/db";
import { layNguoiDung, laQuanTri, xemHopDong } from "@/lib/phienNhanVien";
import { ghiNhatKy } from "@/lib/nhatKy";
import { khoaCuaToi } from "@/lib/hopDongMayChu";
import { tinhLaiTien } from "@/lib/suaHopDong";
import { CACH_TINH, laCachTinh, phatSinhCanDuyet, quySoLuong, type CachTinh } from "@/lib/phatSinh";
import { homNayStudio, tien } from "@/lib/constants";
import { kyDaChotCuaNgay } from "@/lib/luong";

/**
 * VIỆC PHÁT SINH — anh yêu cầu 01/12/2026.
 *
 * Một tiệc cưới chạy thật luôn đẻ thêm việc ngoài gói: kéo dài giờ chụp, quay
 * thêm, makeup cho khách của nhà, tiền đi phà. Trước đây không có chỗ nào ghi
 * — đo 01/12 trên 98 tên đầu việc đang có: 0 tên nào mang nghĩa phát sinh.
 *
 * HAI TẦNG, đừng lẫn:
 *
 *   · `ViecPhatSinh` — DANH MỤC, quản lý tự thêm bớt. Chỉ là gợi ý giá.
 *   · `CongViec` có `laPhatSinh = true` — DÒNG THẬT của một buổi cụ thể.
 *
 * Thêm phát sinh vào buổi là CHÉP tên và hai mức giá sang dòng thật, không
 * trỏ về danh mục. Một tiệc đã chạy xong thì con số của nó là lịch sử, không
 * được tự nhiên đổi vì hôm nay tiệm lên giá.
 *
 * HAI SỐ TIỀN, anh chốt 01/12 ("cả hai: thu khách và trả người làm"):
 *   `thanhTien` — tiền TIỆM TRẢ NGƯỜI LÀM, chảy vào lương sản phẩm
 *   `thuKhach`  — tiền KHÁCH TRẢ TIỆM, cộng vào hợp đồng, đổi số còn nợ
 * Để 0 thì không tính khoản đó. Tiền đi phà thường chỉ có phần trả.
 *
 * Quyền kiểm Ở ĐÂY mỗi lượt gọi, không tin việc trang đã giấu nút — server
 * action là một đường mạng công khai (nguyên tắc 3).
 */

async function quanLy() {
  const nguoi = await layNguoiDung();
  return nguoi && laQuanTri(nguoi) ? nguoi : null;
}

/** Ai được ĐẶT GIÁ: cùng nhóm với người lập hợp đồng (quản lý + sale). */
async function nguoiSuaHopDong() {
  const nguoi = await layNguoiDung();
  if (!nguoi || nguoi.doiMatKhau) return null;
  return xemHopDong(nguoi) ? nguoi : null;
}

/**
 * Ai được GHI NHẬN một phát sinh — anh yêu cầu 01/12/2026 ("nhân viên có thể
 * tự thêm việc phát sinh trên đầu việc có tên mình").
 *
 * Rộng hơn `nguoiSuaHopDong` một bậc, và cố ý dừng đúng ở đó:
 *
 *   · quản lý và sale — thêm vào bất cứ việc nào, như trước
 *   · nhân viên thường — CHỈ vào đầu việc đang ghi tên chính mình
 *
 * Vì sao nới: thợ đứng ở tiệc mới là người biết hôm nay kéo dài mấy giờ, mà
 * quản lý thì không có mặt. Bắt họ nhắn tin rồi chờ người khác nhập hộ là
 * đúng cách mà một khoản tiền bị quên.
 *
 * Vì sao KHÔNG nới thêm nữa: họ ghi nhận theo BẢNG GIÁ CÓ SẴN, không đặt giá.
 * `suaPhatSinhAction` vẫn chỉ quản lý — sửa số tiền là quyết định giá, và đó
 * là chỗ duy nhất một người có thể tự nâng tiền của mình lên bao nhiêu tuỳ ý.
 *
 * Mọi lượt thêm đều vào nhật ký kèm tên người bấm, nên quản lý soát lại được.
 */
async function nguoiGhiPhatSinh(viecGoc: { nguoiPhuTrachMaNV: string | null } | null) {
  const nguoi = await layNguoiDung();
  if (!nguoi || nguoi.doiMatKhau) return null;
  if (xemHopDong(nguoi)) return nguoi;
  /* Không có việc gốc thì không có gì để chứng minh đây là việc của họ. */
  const toi = khoaCuaToi(nguoi);
  if (!toi || !viecGoc?.nguoiPhuTrachMaNV) return null;
  return viecGoc.nguoiPhuTrachMaNV.trim().toLowerCase() === toi.trim().toLowerCase()
    ? nguoi
    : null;
}

function kiemTen(ten: string): { loi: string } | { ten: string } {
  const sach = ten.trim().replace(/[ \t]+/g, " ");
  if (!sach) return { loi: "Thiếu tên việc phát sinh." };
  if (sach.length > 80) return { loi: "Tên dài quá, tối đa 80 ký tự." };
  return { ten: sach };
}

/** Tiền phải là số nguyên không âm. Để trống = 0 = không tính khoản đó. */
function kiemTien(x: unknown, nhan: string): { loi: string } | { so: number } {
  const n = Math.round(Number(x ?? 0));
  if (!Number.isFinite(n) || n < 0) return { loi: nhan + " phải là số không âm." };
  if (n > 2_000_000_000) return { loi: nhan + " lớn bất thường, xem lại giúp em." };
  return { so: n };
}

/**
 * Cách tính + mốc — anh yêu cầu 01/01/2027 (đi sớm trước 6h30, đi xa quá 10 km).
 * Loại có ngưỡng thì đơn vị do cách tính quyết ("giờ", "km"), không để gõ tay:
 * đơn vị hiện cạnh ô nhập, nói sai đơn vị là người bấm gõ sai số.
 */
function kiemCachTinh(
  cachTinh: unknown,
  moc: unknown,
  donVi: string,
): { loi: string } | { cachTinh: CachTinh; moc: number | null; donVi: string | null } {
  const c = cachTinh ?? "so-luong";
  if (!laCachTinh(c)) return { loi: "Cách tính không hợp lệ." };
  if (c === "so-luong") return { cachTinh: c, moc: null, donVi: donVi.trim() || null };
  const m = Math.round(Number(moc));
  if (!Number.isFinite(m) || m < 0) return { loi: "Thiếu mốc của cách tính." };
  if (c === "gio-som" && m >= 24 * 60) return { loi: "Giờ mốc không hợp lệ." };
  if (c === "km" && m > 1000) return { loi: "Số km miễn lớn bất thường, xem lại giúp em." };
  return { cachTinh: c, moc: m, donVi: CACH_TINH.find((x) => x.ma === c)?.donVi ?? null };
}

/* ────────────────────────────────────────────────────────────────────────
   TẦNG 1 — DANH MỤC
   ──────────────────────────────────────────────────────────────────────── */

export async function themLoaiPhatSinhAction(
  ten: string,
  giaThu: number,
  giaTra: number,
  donVi: string,
  cachTinh: CachTinh = "so-luong",
  moc: number | null = null,
): Promise<{ loi?: string; ok?: true }> {
  const nguoi = await quanLy();
  if (!nguoi) return { loi: "Chỉ quản lý mới sửa được danh mục này." };

  const t = kiemTen(ten);
  if ("loi" in t) return t;
  const thu = kiemTien(giaThu, "Giá thu khách");
  if ("loi" in thu) return thu;
  const tra = kiemTien(giaTra, "Giá trả người làm");
  if ("loi" in tra) return tra;
  const ct = kiemCachTinh(cachTinh, moc, donVi);
  if ("loi" in ct) return ct;

  const prisma = getPrisma();
  /* Trùng tên khác hoa thường cũng chặn: "Thêm giờ" và "thêm giờ" nhìn là một. */
  const trung = await prisma.viecPhatSinh.findFirst({
    where: { ten: { equals: t.ten, mode: "insensitive" } },
    select: { ten: true },
  });
  if (trung) return { loi: "Đã có loại " + trung.ten + "." };

  try {
    const sau = await prisma.viecPhatSinh.aggregate({ _max: { thuTu: true } });
    const x = await prisma.viecPhatSinh.create({
      data: {
        ten: t.ten,
        giaThu: thu.so,
        giaTra: tra.so,
        donVi: ct.donVi,
        cachTinh: ct.cachTinh,
        moc: ct.moc,
        thuTu: (sau._max.thuTu ?? 0) + 1,
      },
    });
    await ghiNhatKy({
      nguoi,
      hanhDong: "them-loai-phat-sinh",
      doiTuong: "ViecPhatSinh",
      doiTuongId: x.id,
      chiTiet: {
        ten: t.ten,
        so: { "giá thu": thu.so, "giá trả": tra.so, ...(ct.moc !== null ? { mốc: ct.moc } : {}) },
        ...(ct.cachTinh !== "so-luong" ? { "cách tính": ct.cachTinh } : {}),
      },
    });
  } catch (loi) {
    if (loi instanceof Prisma.PrismaClientKnownRequestError && loi.code === "P2002") {
      return { loi: "Loại " + t.ten + " vừa có người thêm." };
    }
    throw loi;
  }
  revalidatePath("/quan-ly/dich-vu");
  return { ok: true };
}

export async function suaLoaiPhatSinhAction(
  id: string,
  ten: string,
  giaThu: number,
  giaTra: number,
  donVi: string,
  dangDung: boolean,
  cachTinh: CachTinh = "so-luong",
  moc: number | null = null,
): Promise<{ loi?: string; ok?: true }> {
  const nguoi = await quanLy();
  if (!nguoi) return { loi: "Chỉ quản lý mới sửa được danh mục này." };

  const t = kiemTen(ten);
  if ("loi" in t) return t;
  const thu = kiemTien(giaThu, "Giá thu khách");
  if ("loi" in thu) return thu;
  const tra = kiemTien(giaTra, "Giá trả người làm");
  if ("loi" in tra) return tra;
  const ct = kiemCachTinh(cachTinh, moc, donVi);
  if ("loi" in ct) return ct;

  const prisma = getPrisma();
  const cu = await prisma.viecPhatSinh.findUnique({ where: { id } });
  if (!cu) return { loi: "Loại này không còn." };

  const trung = await prisma.viecPhatSinh.findFirst({
    where: { ten: { equals: t.ten, mode: "insensitive" }, id: { not: id } },
    select: { ten: true },
  });
  if (trung) return { loi: "Đã có loại " + trung.ten + "." };

  await prisma.viecPhatSinh.update({
    where: { id },
    data: {
      ten: t.ten,
      giaThu: thu.so,
      giaTra: tra.so,
      donVi: ct.donVi,
      cachTinh: ct.cachTinh,
      moc: ct.moc,
      dangDung,
    },
  });
  await ghiNhatKy({
    nguoi,
    hanhDong: "sua-loai-phat-sinh",
    doiTuong: "ViecPhatSinh",
    doiTuongId: id,
    chiTiet: {
      doi: {
        ...(cu.ten !== t.ten ? { tên: { truoc: cu.ten, sau: t.ten } } : {}),
        ...(cu.giaThu !== thu.so ? { "giá thu": { truoc: cu.giaThu, sau: thu.so } } : {}),
        ...(cu.giaTra !== tra.so ? { "giá trả": { truoc: cu.giaTra, sau: tra.so } } : {}),
        ...(cu.dangDung !== dangDung ? { "đang dùng": { truoc: cu.dangDung, sau: dangDung } } : {}),
        ...(cu.cachTinh !== ct.cachTinh ? { "cách tính": { truoc: cu.cachTinh, sau: ct.cachTinh } } : {}),
        ...(cu.moc !== ct.moc ? { mốc: { truoc: cu.moc, sau: ct.moc } } : {}),
      },
    },
  });
  revalidatePath("/quan-ly/dich-vu");
  return { ok: true };
}

/**
 * Xoá một loại khỏi danh mục.
 *
 * KHÔNG đụng tới những dòng phát sinh đã ghi: chúng đã chép tên và giá sang
 * dòng riêng, nên xoá ở đây chỉ là bỏ khỏi ô chọn từ nay. Một tiệc tháng
 * trước không được mất khoản tiền của nó vì hôm nay tiệm dọn danh mục.
 */
export async function xoaLoaiPhatSinhAction(id: string): Promise<{ loi?: string; ok?: true }> {
  const nguoi = await quanLy();
  if (!nguoi) return { loi: "Chỉ quản lý mới sửa được danh mục này." };

  const prisma = getPrisma();
  const cu = await prisma.viecPhatSinh.findUnique({ where: { id }, select: { ten: true } });
  if (!cu) return { loi: "Loại này không còn." };

  await prisma.viecPhatSinh.delete({ where: { id } });
  await ghiNhatKy({
    nguoi,
    hanhDong: "xoa-loai-phat-sinh",
    doiTuong: "ViecPhatSinh",
    doiTuongId: id,
    chiTiet: { ten: cu.ten },
  });
  revalidatePath("/quan-ly/dich-vu");
  return { ok: true };
}

/* ────────────────────────────────────────────────────────────────────────
   TẦNG 2 — DÒNG PHÁT SINH THẬT CỦA MỘT BUỔI
   ──────────────────────────────────────────────────────────────────────── */

export async function themPhatSinhAction(
  hopDongId: string,
  lichChupId: string | null,
  loaiId: string,
  /**
   * THỨ NGƯỜI BẤM GÕ, nghĩa tuỳ cách tính của loại (xem `src/lib/phatSinh.ts`):
   * số lượng · phút trong ngày lúc có mặt (đi sớm) · tổng số km (đi xa).
   * Máy chủ tự quy ra số lượng tính tiền, không nhận số lượng từ trình duyệt.
   */
  nhap: number,
  /**
   * Đầu việc đã đẻ ra phát sinh này — anh yêu cầu 01/12/2026.
   *
   * Có thì phát sinh thuộc về đúng việc ấy, và LẤY LUÔN người đang làm nó:
   * thợ chụp kéo dài giờ thì chính thợ ấy nhận tiền, không ai phải chọn lại.
   * null = phát sinh của cả buổi (tiền phà, tiền xe), không của riêng ai.
   */
  viecGocId?: string | null,
  /**
   * THỢ GHI TAY MẤY GIỜ TỚI MẤY GIỜ — anh yêu cầu 02/12/2026.
   *
   * Danh mục chỉ nói LOẠI việc ("Thêm giờ chụp") và số lượng ("2"), còn
   * khoảng giờ thật thì không cột nào giữ. Mà lúc đối chiếu với khách thì
   * đúng khoảng giờ ấy mới là thứ cãi nhau: "2 giờ" không chứng minh được
   * gì, "18:00 → 20:30" thì có.
   *
   * Chữ tự do chứ không phải hai ô giờ: phát sinh còn có thứ không đo bằng
   * giờ (makeup thêm ba khách, tiền phà hai lượt), mà ép ô giờ thì những
   * dòng đó để trống trong khi vẫn cần một câu giải thích.
   */
  ghiChu?: string | null,
): Promise<{ loi?: string; ok?: true }> {
  /* Cắt khoảng trắng thừa rồi mới đo: gõ toàn dấu cách là không có ghi chú. */
  const gc = (ghiChu ?? "").trim();
  if (gc.length > 200) return { loi: "Ghi chú dài quá 200 chữ, rút gọn giúp em." };

  const prisma = getPrisma();
  const [hd, loai, buoi] = await Promise.all([
    prisma.hopDong.findUnique({ where: { id: hopDongId }, select: { id: true, tenKhach: true } }),
    prisma.viecPhatSinh.findUnique({ where: { id: loaiId } }),
    lichChupId
      ? prisma.lichChup.findUnique({
          where: { id: lichChupId },
          select: { id: true, hopDongId: true, ngay: true, loai: true },
        })
      : Promise.resolve(null),
  ]);

  /*
    Việc gốc phải thuộc ĐÚNG hợp đồng đang mở — cùng lẽ với phép kiểm buổi
    ngay dưới. Không kiểm thì gửi một id việc của nhà khác là tiền chạy nhầm
    sang hợp đồng ấy.
  */
  const viecGoc = viecGocId
    ? await prisma.congViec.findUnique({
        where: { id: viecGocId },
        select: { id: true, hopDongId: true, lichChupId: true, nguoiPhuTrachMaNV: true, laPhatSinh: true, loai: true },
      })
    : null;
  if (viecGocId && (!viecGoc || viecGoc.hopDongId !== hopDongId)) {
    return { loi: "Đầu việc này không thuộc hợp đồng đang mở." };
  }
  /* Không cho phát sinh đẻ ra phát sinh: một tầng là đủ để đọc, hai tầng thì
     không ai nhìn ra tiền của ai nữa. */
  if (viecGoc?.laPhatSinh) return { loi: "Không thêm phát sinh vào một việc phát sinh." };

  /*
    QUYỀN KIỂM Ở ĐÂY, không ở đầu hàm: nhân viên thường chỉ được thêm vào đầu
    việc ghi tên mình, mà muốn biết việc ấy của ai thì phải đọc nó trước đã.

    Thứ tự này cũng an toàn hơn chứ không chỉ tiện: phép kiểm hợp đồng và phép
    chặn phát sinh-lồng-phát-sinh chạy TRƯỚC, nên dù có nới quyền thì vẫn không
    ai gửi được một id việc của nhà khác để lách vào.
  */
  const nguoi = await nguoiGhiPhatSinh(viecGoc);
  if (!nguoi) {
    return {
      loi: viecGoc
        ? "Chỉ thêm được việc phát sinh vào đầu việc đang ghi tên anh chị."
        : "Anh chị không có quyền thêm việc phát sinh cho cả buổi.",
    };
  }
  if (!hd) return { loi: "Hợp đồng này không còn." };
  if (!loai) return { loi: "Loại việc phát sinh này không còn." };
  const quy = quySoLuong(loai, Number(nhap));
  if ("loi" in quy) return quy;
  const sl = quy.soLuong;
  if (sl > 1000) return { loi: "Số lượng lớn bất thường, xem lại giúp em." };
  /* Câu tự sinh ("Có mặt 5:10, sớm 1 giờ 20 phút…") đứng trước lời thợ ghi. */
  const ghiChuDu = [quy.moTa, gc].filter(Boolean).join(" · ");
  /* Buổi phải thuộc ĐÚNG hợp đồng đang mở — không thì tiền rơi sang nhà khác. */
  if (lichChupId && (!buoi || buoi.hopDongId !== hopDongId)) {
    return { loi: "Buổi này không thuộc hợp đồng đang mở." };
  }

  const thanhTien = Math.round(loai.giaTra * sl);
  const thuKhach = Math.round(loai.giaThu * sl);

  await prisma.$transaction(async (tx) => {
    await tx.congViec.create({
      data: {
        hopDongId,
        /* Theo buổi của việc gốc nếu có — hai thứ không được nói khác nhau. */
        lichChupId: viecGoc?.lichChupId ?? lichChupId ?? null,
        viecGocId: viecGoc?.id ?? null,
        /* Người làm việc gốc nhận luôn phần phát sinh của nó. */
        nguoiPhuTrachMaNV: viecGoc?.nguoiPhuTrachMaNV ?? null,
        /* Không gắn dòng dịch vụ nào: phát sinh vốn là thứ ngoài gói. */
        chiTietId: null,
        laPhatSinh: true,
        loai: loai.ten,
        soLuong: sl,
        donGia: loai.giaTra,
        thanhTien,
        thuKhach,
        /* Hạn theo ngày của buổi — phát sinh của tiệc nào thì xong trong ngày ấy. */
        thoiHan: buoi?.ngay ?? null,
        trangThai: "Chưa làm",
        ghiChu: ghiChuDu || null,
      },
    });
    /* Có thu khách thì số còn nợ của hợp đồng phải đổi theo ngay. */
    if (thuKhach > 0) await tinhLaiTien(tx, hopDongId);
  });

  await ghiNhatKy({
    nguoi,
    hanhDong: "them-phat-sinh",
    doiTuong: "HopDong",
    doiTuongId: hopDongId,
    chiTiet: {
      ten: hd.tenKhach ?? "",
      viec: loai.ten,
      so: { "số lượng": sl, "trả người làm": thanhTien, "thu khách": thuKhach },
      ...(ghiChuDu ? { "ghi chú": ghiChuDu } : {}),
      ...(viecGoc?.loai ? { "của việc": viecGoc.loai } : {}),
      ...(buoi?.loai ? { thuMuc: buoi.loai } : {}),
    },
  });
  revalidatePath("/quan-ly/hop-dong/" + hopDongId);
  revalidatePath("/quan-ly/cong-viec");
  return { ok: true };
}

/** Sửa số lượng và hai mức tiền của một dòng phát sinh đã ghi. */
export async function suaPhatSinhAction(
  id: string,
  soLuong: number,
  donGia: number,
  thuKhach: number,
): Promise<{ loi?: string; ok?: true }> {
  const nguoi = await nguoiSuaHopDong();
  if (!nguoi) return { loi: "Anh chị không có quyền sửa việc phát sinh." };

  const sl = Number(soLuong);
  if (!Number.isFinite(sl) || sl <= 0) return { loi: "Số lượng phải lớn hơn 0." };
  const dg = kiemTien(donGia, "Đơn giá trả người làm");
  if ("loi" in dg) return dg;
  const tk = kiemTien(thuKhach, "Tiền thu khách");
  if ("loi" in tk) return tk;

  const prisma = getPrisma();
  const cu = await prisma.congViec.findUnique({
    where: { id },
    select: {
      id: true,
      hopDongId: true,
      laPhatSinh: true,
      loai: true,
      soLuong: true,
      donGia: true,
      thuKhach: true,
    },
  });
  if (!cu) return { loi: "Dòng này không còn." };
  /* Chỉ sửa dòng phát sinh: việc sinh từ gói thuộc bảng giá, không sửa ở đây. */
  if (!cu.laPhatSinh) return { loi: "Dòng này không phải việc phát sinh." };

  const thanhTien = Math.round(dg.so * sl);
  await prisma.$transaction(async (tx) => {
    await tx.congViec.update({
      where: { id },
      data: { soLuong: sl, donGia: dg.so, thanhTien, thuKhach: tk.so },
    });
    if (cu.hopDongId) await tinhLaiTien(tx, cu.hopDongId);
  });

  await ghiNhatKy({
    nguoi,
    hanhDong: "sua-phat-sinh",
    doiTuong: "HopDong",
    doiTuongId: cu.hopDongId ?? undefined,
    chiTiet: {
      viec: cu.loai ?? "",
      doi: {
        ...(cu.soLuong !== sl ? { "số lượng": { truoc: cu.soLuong, sau: sl } } : {}),
        ...(cu.donGia !== dg.so ? { "đơn giá": { truoc: cu.donGia, sau: dg.so } } : {}),
        ...(cu.thuKhach !== tk.so ? { "thu khách": { truoc: cu.thuKhach, sau: tk.so } } : {}),
      },
    },
  });
  if (cu.hopDongId) revalidatePath("/quan-ly/hop-dong/" + cu.hopDongId);
  return { ok: true };
}

export async function xoaPhatSinhAction(id: string): Promise<{ loi?: string; ok?: true }> {
  const prisma = getPrisma();
  const cu = await prisma.congViec.findUnique({
    where: { id },
    select: {
      id: true,
      hopDongId: true,
      laPhatSinh: true,
      loai: true,
      thanhTien: true,
      thuKhach: true,
      nguoiPhuTrachMaNV: true,
      trangThai: true,
    },
  });
  if (!cu) return { loi: "Dòng này không còn." };
  if (!cu.laPhatSinh) return { loi: "Dòng này không phải việc phát sinh." };
  /* Đã duyệt là tiền đã vào lương — chỉ quản lý gỡ được (02/01/2027). */
  if (phatSinhCanDuyet(cu) && cu.trangThai === "Đã làm" && !(await quanLy())) {
    return { loi: "Phát sinh này đã được duyệt — nhờ quản lý gỡ giúp." };
  }

  /*
    Nhân viên gỡ được dòng CHÍNH MÌNH đang giữ — thêm nhầm thì tự sửa, không
    phải đi nhờ. Xét theo người của chính dòng phát sinh chứ không theo việc
    gốc: việc gốc có thể đã bị xoá (SetNull), lúc ấy dòng này vẫn phải gỡ được.
  */
  const nguoi = await nguoiGhiPhatSinh(cu);
  if (!nguoi) return { loi: "Chỉ xoá được việc phát sinh đang ghi tên anh chị." };

  await prisma.$transaction(async (tx) => {
    await tx.congViec.delete({ where: { id } });
    if (cu.hopDongId) await tinhLaiTien(tx, cu.hopDongId);
  });

  await ghiNhatKy({
    nguoi,
    hanhDong: "xoa-phat-sinh",
    doiTuong: "HopDong",
    doiTuongId: cu.hopDongId ?? undefined,
    chiTiet: { viec: cu.loai ?? "", so: { "trả người làm": cu.thanhTien, "thu khách": cu.thuKhach } },
  });
  if (cu.hopDongId) revalidatePath("/quan-ly/hop-dong/" + cu.hopDongId);
  revalidatePath("/quan-ly/cong-viec");
  return { ok: true };
}

/**
 * DUYỆT / BỎ DUYỆT MỘT PHÁT SINH — anh chốt 02/01/2027: "cần quản lý duyệt
 * thì mới tính lương".
 *
 * Phát sinh do thợ tự ghi (đi sớm, đi xa…) là tiền họ tự khai. Trước đây dòng
 * ấy có ô "Chưa làm / Đã làm" như mọi việc, và người giữ việc bấm được — tức
 * tự duyệt tiền của mình. Nay "Đã làm" của phát sinh nghĩa là ĐÃ DUYỆT, và chỉ
 * quản lý bấm được. Lương sản phẩm vẫn cộng theo `ngayHoanThanh` như cũ nên
 * không phải sửa gì bên lương.
 *
 * Ngày tính lương = ngày của buổi (cùng luật "việc phải có mặt" ở
 * `doiTrangThaiViecAction`): đi sớm tiệc 31/12 duyệt ngày 03/01 vẫn thuộc
 * lương tháng 12. Kỳ ấy đã chốt thì báo, như khi tích xong một việc muộn.
 */
export async function duyetPhatSinhAction(
  id: string,
  duyet: boolean,
): Promise<{ loi: string } | { ok: true; canhBao?: string }> {
  const nguoi = await quanLy();
  if (!nguoi) return { loi: "Chỉ quản lý duyệt được việc phát sinh." };

  const prisma = getPrisma();
  const cu = await prisma.congViec.findUnique({
    where: { id },
    select: {
      id: true, hopDongId: true, laPhatSinh: true, loai: true, trangThai: true,
      nguoiPhuTrachMaNV: true, thanhTien: true, thoiHan: true,
      lichChup: { select: { ngay: true } },
    },
  });
  if (!cu) return { loi: "Dòng này không còn." };
  if (!phatSinhCanDuyet(cu)) return { loi: "Dòng này không phải việc phát sinh cần duyệt." };
  if (duyet && !cu.nguoiPhuTrachMaNV) return { loi: "Phát sinh này chưa có người làm — chọn người trước rồi mới duyệt." };

  const ngay = duyet ? cu.lichChup?.ngay || cu.thoiHan || homNayStudio() : null;
  const ghi = await prisma.congViec.updateMany({
    /* Có điều kiện: hai quản lý cùng bấm thì chỉ một lượt ghi, không ghi nhật ký đôi. */
    where: { id, trangThai: duyet ? { not: "Đã làm" } : "Đã làm" },
    data: { trangThai: duyet ? "Đã làm" : "Chưa làm", ngayHoanThanh: ngay },
  });
  if (ghi.count === 0) return { ok: true };

  await ghiNhatKy({
    nguoi,
    hanhDong: duyet ? "duyet-phat-sinh" : "bo-duyet-phat-sinh",
    doiTuong: "HopDong",
    doiTuongId: cu.hopDongId ?? undefined,
    chiTiet: { viec: cu.loai ?? "", maNV: cu.nguoiPhuTrachMaNV ?? "", tien: cu.thanhTien, ...(ngay ? { ngay } : {}) },
  });
  if (cu.hopDongId) revalidatePath("/quan-ly/hop-dong/" + cu.hopDongId);
  revalidatePath("/quan-ly/lich");
  revalidatePath("/quan-ly/cong-viec");
  revalidatePath("/quan-ly/luong");

  if (duyet && ngay && cu.thanhTien > 0) {
    const kyChot = await kyDaChotCuaNgay(ngay);
    if (kyChot) {
      await ghiNhatKy({
        nguoi,
        hanhDong: "viec-vao-ky-da-chot",
        doiTuong: "CongViec",
        doiTuongId: id,
        chiTiet: { ky: kyChot, maNV: cu.nguoiPhuTrachMaNV, viec: cu.loai ?? "Phát sinh", ngay, tien: cu.thanhTien },
      });
      revalidatePath("/quan-ly");
      return {
        ok: true,
        canhBao: `Phát sinh này tính vào lương tháng ${kyChot} — kỳ đó đã chốt, nên ${tien(cu.thanhTien)}đ chưa nằm trong phiếu lương.`,
      };
    }
  }
  return { ok: true };
}
