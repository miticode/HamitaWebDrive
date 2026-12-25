import { getPrisma } from "@/lib/db";
import { docCacBuoc } from "@/lib/buocHopDong";
import {
  kiemPhieuThu,
  kiemSuaHopDong,
  trangThaiThu,
  type DuLieuPhieuThu,
  type DuLieuSuaHopDong,
} from "@/lib/hopDongChung";
import type { NguoiLap } from "@/lib/taoHopDong";
import { maNguoiLap } from "@/lib/taoHopDong";

/**
 * Sửa hợp đồng đã lập, và thêm / duyệt / xoá phiếu thu của nó.
 *
 * Anh chốt 23/09/2026 — lỗ hổng do chính đợt trước mở ra: web lập được hợp
 * đồng nhưng không sửa được, mà AppSheet thì không còn là nơi sửa nữa (nguyên
 * tắc 52). Gõ nhầm một con số là kẹt luôn.
 *
 * Mọi thay đổi đi qua đây đều KẾT THÚC bằng `tinhLaiTien`: bốn con số tiền của
 * hợp đồng (thành tiền, tổng, đã thu, còn lại) luôn được cộng LẠI từ dòng chi
 * tiết và phiếu thu thật, không bao giờ cộng dồn vào số cũ. Cộng dồn thì chỉ
 * cần một lần hỏng giữa chừng là sổ sai mãi mà không ai biết.
 */

/** Lỗi kiểm giữa chừng giao dịch — ném ra để huỷ cả giao dịch, rồi trả thành `{ loi }`. */
class LoiSua extends Error {}

type Tx = Parameters<Parameters<ReturnType<typeof getPrisma>["$transaction"]>[0]>[0];

/**
 * Cộng lại tiền của một hợp đồng từ dữ liệu thật rồi ghi xuống.
 *
 * "Đã thu" cộng MỌI phiếu thu kể cả phiếu chờ duyệt — đúng cách AppSheet tính
 * suốt mấy năm nay (kiểm 300 hợp đồng mới nhất không lệch dòng nào). Đổi cách
 * tính ở đây là số trên web lệch với số studio quen đọc.
 */
export async function tinhLaiTien(tx: Tx, hopDongId: string): Promise<void> {
  /*
    KHOÁ DÒNG HỢP ĐỒNG trước khi cộng (21/12/2026). Hai người cùng thêm phiếu
    thu cho MỘT hợp đồng cùng lúc: mỗi giao dịch chỉ thấy phiếu của chính nó,
    nên người ghi sau đè con số thiếu phiếu của người kia — "đã thu" hụt một
    phiếu mà sổ vẫn có. Khoá thì giao dịch sau phải đợi giao dịch trước xong
    rồi mới cộng, và lúc cộng thì thấy đủ cả hai phiếu.
  */
  await tx.$queryRaw`SELECT id FROM "HopDong" WHERE id = ${hopDongId} FOR UPDATE`;
  const [dong, thu, hd, phatSinh] = await Promise.all([
    tx.chiTietHopDong.findMany({
      where: { hopDongId, matBenAppSheet: null },
      select: { thanhTien: true, tenDV: true },
    }),
    tx.phieuThu.findMany({
      where: { hopDongId, matBenAppSheet: null },
      select: { soTien: true },
    }),
    tx.hopDong.findUnique({ where: { id: hopDongId }, select: { khuyenMai: true } }),
    /*
      TIỀN THU THÊM CỦA VIỆC PHÁT SINH — anh yêu cầu 01/12/2026.

      Thêm giờ chụp, makeup khách tiệc… là thứ khách trả thêm ngoài gói, nên
      nó phải nằm trong tổng tiền hợp đồng và đổi số còn nợ. Cộng ở ĐÂY chứ
      không ghi thẳng vào `thanhTien` của hợp đồng, đúng luật chung của hàm
      này: mọi con số tiền đều cộng LẠI từ dữ liệu thật, không cộng dồn.

      `thuKhach` khác hẳn `thanhTien` của chính dòng ấy: một bên khách trả
      tiệm, một bên tiệm trả người làm. Chỉ bên khách trả mới vào hợp đồng.
    */
    tx.congViec.aggregate({
      where: { hopDongId, laPhatSinh: true, matBenAppSheet: null },
      _sum: { thuKhach: true },
    }),
  ]);

  const tienDong = dong.reduce((s, d) => s + d.thanhTien, 0);
  const tienPhatSinh = phatSinh._sum.thuKhach ?? 0;
  const thanhTien = tienDong + tienPhatSinh;
  const khuyenMai = Math.min(hd?.khuyenMai ?? 0, thanhTien);
  const tongTien = thanhTien - khuyenMai;
  const daThu = thu.reduce((s, t) => s + t.soTien, 0);

  await tx.hopDong.update({
    where: { id: hopDongId },
    data: {
      thanhTien,
      khuyenMai,
      tongTien,
      daThu,
      conLai: tongTien - daThu,
      danhSachDV: dong.map((d) => d.tenDV).filter(Boolean).join(" , "),
    },
  });
}

/** Một hợp đồng vừa được cộng lại tiền — số TRƯỚC và SAU, để ghi nhật ký. */
export type TienCongLai = {
  maHD: string;
  truoc: { tongTien: number; daThu: number; conLai: number };
  sau: { tongTien: number; daThu: number; conLai: number };
};

/**
 * Tìm mọi hợp đồng có con số tiền LỆCH với dòng chi tiết + phiếu thu thật của
 * nó, rồi cộng lại bằng `tinhLaiTien`. Thêm 21/12/2026.
 *
 * VÌ SAO CẦN — đo ngày 21/12/2026, ngay sau một lượt "Thêm + cập nhật": 18 hợp
 * đồng hiện SAI số còn nợ, tổng nợ trên web 726,1 triệu trong khi cộng thật
 * là 708,5 triệu; 9 nhà đã trả đủ mà web vẫn báo nợ (STT_26.0700-37 báo nợ
 * 17,68 triệu, thật ra đã thu đủ).
 *
 * Nguyên nhân: web tự đổi bước hợp đồng (trangThaiBuoi.ts, doiBuocAlbum.ts) nên
 * đồng bộ coi dòng hợp đồng là "web đã sửa" và GIỮ bản web (nguyên tắc 68) —
 * đúng — nhưng dòng dịch vụ và phiếu thu mới của chính hợp đồng ấy nằm ở bảng
 * khác nên VẪN được chép vào. Không ai cộng lại, tổng đứng yên ở số cũ.
 *
 * Cộng lại theo dòng thật không trái nguyên tắc 68: tiền hợp đồng chưa bao giờ
 * là thứ người ta gõ tay, nó luôn là tổng các dòng (kiểm 2.528 hợp đồng
 * AppSheet còn lại: con số bên đó đúng bằng tổng các dòng, không lệch cái nào).
 *
 * So bằng SQL cả bảng trong một lượt, chỉ gọi `tinhLaiTien` cho đúng những cái
 * lệch — thường là vài cái hoặc không cái nào.
 */
export async function congLaiTienHopDongLech(): Promise<TienCongLai[]> {
  const prisma = getPrisma();
  const lech = await prisma.$queryRaw<{ id: string }[]>`
    WITH ct AS (SELECT "hopDongId", SUM("thanhTien")::bigint s FROM "ChiTietHopDong" WHERE "matBenAppSheet" IS NULL GROUP BY 1),
    ps AS (SELECT "hopDongId", SUM("thuKhach")::bigint s FROM "CongViec" WHERE "laPhatSinh" AND "matBenAppSheet" IS NULL GROUP BY 1),
    th AS (SELECT "hopDongId", SUM("soTien")::bigint s FROM "PhieuThu" WHERE "matBenAppSheet" IS NULL GROUP BY 1),
    x AS (
      SELECT h.id, h."thanhTien", h."khuyenMai", h."tongTien", h."daThu", h."conLai",
        COALESCE(ct.s, 0) + COALESCE(ps.s, 0) AS tt, COALESCE(th.s, 0) AS thu
      FROM "HopDong" h
      LEFT JOIN ct ON ct."hopDongId" = h.id
      LEFT JOIN ps ON ps."hopDongId" = h.id
      LEFT JOIN th ON th."hopDongId" = h.id
      WHERE h."matBenAppSheet" IS NULL
    )
    SELECT id FROM x
    WHERE "thanhTien" <> tt
       OR "khuyenMai" > tt
       OR "tongTien" <> "thanhTien" - "khuyenMai"
       OR "daThu" <> thu
       OR "conLai" <> "tongTien" - "daThu"`;

  const ketQua: TienCongLai[] = [];
  for (const { id } of lech) {
    await prisma.$transaction(async (tx) => {
      const chon = { maHD: true, tongTien: true, daThu: true, conLai: true } as const;
      const truoc = await tx.hopDong.findUnique({ where: { id }, select: chon });
      await tinhLaiTien(tx, id);
      const sau = await tx.hopDong.findUnique({ where: { id }, select: chon });
      if (!truoc || !sau) return;
      ketQua.push({
        maHD: truoc.maHD,
        truoc: { tongTien: truoc.tongTien, daThu: truoc.daThu, conLai: truoc.conLai },
        sau: { tongTien: sau.tongTien, daThu: sau.daThu, conLai: sau.conLai },
      });
    });
  }
  return ketQua;
}

/**
 * Ghi phần sửa của hợp đồng.
 *
 * Các dòng dịch vụ xử lý theo kiểu "thay cả cụm": dòng nào form không gửi lên
 * nữa thì xoá, dòng cũ còn thì cập nhật, dòng mới thì thêm. Mã dòng (`_1`,
 * `_2`…) của dòng cũ GIỮ NGUYÊN — mã đó đã in trên đơn giao in và có thể đã
 * gửi cho khách, đánh số lại là hai tờ giấy nói hai chuyện khác nhau.
 *
 * Xoá một dòng thì đầu việc sinh từ dòng đó cũng đi theo: đầu việc "Makeup của
 * gói Album Hamita Garden" mà gói ấy không còn trong hợp đồng thì nó là việc
 * không ai phải làm. Chỉ xoá đầu việc CHƯA AI LÀM — việc đã giao hoặc đã xong
 * thì giữ lại, vì người ta đã bỏ công thật.
 */
export async function suaHopDong(
  id: string,
  du: DuLieuSuaHopDong,
  nguoi: NguoiLap,
): Promise<{ loi: string } | { ok: true }> {
  const kq = kiemSuaHopDong(du, await docCacBuoc());
  if ("loi" in kq) return kq;

  const prisma = getPrisma();
  const hd = await prisma.hopDong.findUnique({ where: { id }, select: { id: true, maHD: true } });
  if (!hd) return { loi: "Hợp đồng này không còn." };

  const maNV = maNguoiLap(nguoi);

  try {
    await prisma.$transaction(async (tx) => {
      await tx.hopDong.update({
        where: { id },
        data: {
          tenKhach: kq.tenKhach,
          loaiDV: kq.loaiDV,
          diaChi: kq.diaChi,
          ghiChu: kq.ghiChu,
          trangThai: kq.trangThai,
          buoc: kq.buoc,
          khuyenMai: kq.khuyenMai,
        },
      });

      const cu = await tx.chiTietHopDong.findMany({
        where: { hopDongId: id },
        select: { id: true, maAppSheet: true },
      });
      const giuLai = new Set(du.dong.map((d) => d.id).filter(Boolean) as string[]);
      /*
        Dòng mang id phải là dòng CỦA CHÍNH hợp đồng này (21/12/2026). Không kiểm
        thì một id lạc (tab cũ, gửi tay) sửa dòng của hợp đồng KHÁC — mà hợp đồng
        kia không được cộng lại tiền, tổng của nó sai luôn từ đó.
      */
      const cuaHopDong = new Set(cu.map((c) => c.id));
      if ([...giuLai].some((x) => !cuaHopDong.has(x))) {
        throw new LoiSua("Có dòng dịch vụ không thuộc hợp đồng này — anh chị tải lại trang rồi sửa lại giúp.");
      }
      const boDi = cu.filter((c) => !giuLai.has(c.id));

      if (boDi.length) {
        const idBo = boDi.map((c) => c.id);
        await tx.congViec.deleteMany({
          where: {
            chiTietId: { in: idBo },
            OR: [{ trangThai: "Chưa giao việc" }, { trangThai: null }],
          },
        });
        // Việc đã giao hay đã xong thì chỉ cắt dây, không xoá công của người ta.
        await tx.congViec.updateMany({ where: { chiTietId: { in: idBo } }, data: { chiTietId: null } });
        await tx.chiTietHopDong.deleteMany({ where: { id: { in: idBo } } });
      }

      /*
        Số thứ tự cho dòng MỚI tiếp tục từ số lớn nhất đang có, không đếm lại từ
        đầu: đếm lại là đụng mã của dòng vừa xoá, mà mã dòng phải unique.
      */
      let keTiep = 0;
      for (const c of cu) {
        const n = Number(c.maAppSheet.split("_").pop());
        if (Number.isFinite(n) && n > keTiep) keTiep = n;
      }

      for (const d of kq.dong) {
        const data = {
          loai: d.loai || null,
          ngayChup: d.ngayChup || null,
          maDV: d.maDV || null,
          dichVuId: d.dichVuId,
          tenDV: d.tenDV,
          chiTiet: d.chiTiet || null,
          donGia: d.donGia,
          soLuong: d.soLuong,
          thanhTien: d.thanhTien,
          ghiChu: d.ghiChu || null,
        };
        if (d.id) {
          await tx.chiTietHopDong.update({ where: { id: d.id }, data });
        } else {
          keTiep++;
          await tx.chiTietHopDong.create({
            data: { ...data, hopDongId: id, maAppSheet: `${hd.maHD}_${keTiep}`, nguoiLapMaNV: maNV },
          });
        }
      }

      await tinhLaiTien(tx, id);
    });
  } catch (e) {
    if (e instanceof LoiSua) return { loi: e.message };
    throw e;
  }

  return { ok: true };
}

/** Thêm một phiếu thu cho hợp đồng đã có (thu lần hai, thu đủ…). */
export async function themPhieuThu(
  hopDongId: string,
  du: DuLieuPhieuThu,
  nguoi: NguoiLap,
): Promise<{ loi: string } | { ok: true }> {
  const kq = kiemPhieuThu(du);
  if ("loi" in kq) return kq;

  const prisma = getPrisma();
  const hd = await prisma.hopDong.findUnique({ where: { id: hopDongId }, select: { id: true } });
  if (!hd) return { loi: "Hợp đồng này không còn." };

  const maNV = maNguoiLap(nguoi);
  await prisma.$transaction(async (tx) => {
    await tx.phieuThu.create({
      data: {
        hopDongId,
        hinhThuc: kq.hinhThuc,
        taiKhoan: kq.taiKhoan || null,
        noiDung: kq.noiDung,
        ngayThu: kq.ngayThu,
        soTien: kq.soTien,
        trangThai: trangThaiThu(kq.hinhThuc, nguoi.laQuanLy),
        ghiChu: kq.ghiChu || null,
        nguoiTaoMaNV: maNV,
        nguoiDuyetMaNV: nguoi.laQuanLy ? maNV : null,
      },
    });
    await tinhLaiTien(tx, hopDongId);
  });

  return { ok: true };
}

/**
 * Quản lý duyệt một phiếu đang chờ.
 *
 * Duyệt KHÔNG làm đổi tiền của hợp đồng — "đã thu" vốn đã cộng cả phiếu chờ
 * duyệt. Nó chỉ trả lời câu hỏi "tiền này đã vào két chưa", và ghi tên người
 * chịu trách nhiệm cho câu trả lời đó.
 */
export async function duyetPhieuThu(
  id: string,
  nguoi: NguoiLap,
): Promise<{ loi: string } | { ok: true }> {
  const prisma = getPrisma();
  const p = await prisma.phieuThu.findUnique({
    where: { id },
    select: { trangThai: true, hinhThuc: true },
  });
  if (!p) return { loi: "Phiếu thu này không còn." };
  if (p.trangThai !== "Chờ duyệt") return { loi: "Phiếu này đã được duyệt rồi." };

  await prisma.phieuThu.update({
    where: { id },
    data: {
      trangThai: trangThaiThu(p.hinhThuc ?? "Tiền mặt", true),
      nguoiDuyetMaNV: maNguoiLap(nguoi),
    },
  });
  return { ok: true };
}

/** Xoá hẳn một phiếu thu (lập nhầm) rồi cộng lại tiền của hợp đồng. */
export async function xoaPhieuThu(id: string): Promise<{ loi: string } | { ok: true; hopDongId: string | null }> {
  const prisma = getPrisma();
  const p = await prisma.phieuThu.findUnique({ where: { id }, select: { hopDongId: true } });
  if (!p) return { loi: "Phiếu thu này không còn." };

  await prisma.$transaction(async (tx) => {
    await tx.phieuThu.delete({ where: { id } });
    if (p.hopDongId) await tinhLaiTien(tx, p.hopDongId);
  });
  return { ok: true, hopDongId: p.hopDongId };
}

/**
 * Xoá hẳn một hợp đồng cùng mọi thứ treo dưới nó.
 *
 * Người xoá phải GÕ LẠI ĐÚNG MÃ hợp đồng — đây là thao tác không lấy lại được
 * và nó kéo theo cả phiếu thu lẫn đầu việc, nên một cú bấm nhầm không được
 * phép đủ để xoá. Cùng tinh thần với hộp xoá album bên trang ảnh.
 *
 * Dòng chi tiết tự đi theo (`onDelete: Cascade`), còn phiếu thu, lịch và đầu
 * việc thì KHÔNG — chúng để `SetNull` nên sẽ thành mồ côi, tiền lơ lửng trong
 * sổ mà không thuộc hợp đồng nào. Vì vậy phải xoá tay ở đây.
 */
export async function xoaHopDong(
  id: string,
  maGoLai: string,
): Promise<{ loi: string } | { ok: true; maHD: string }> {
  const prisma = getPrisma();
  const hd = await prisma.hopDong.findUnique({ where: { id }, select: { maHD: true } });
  if (!hd) return { loi: "Hợp đồng này không còn." };
  if (maGoLai.trim() !== hd.maHD) return { loi: "Mã gõ lại chưa khớp với mã hợp đồng." };

  /*
    KHÔNG XOÁ HỢP ĐỒNG ĐÃ CÓ TIỀN HAY CÔNG THẬT — anh chốt 25/12/2026 sau đợt
    rà soát hợp đồng. Xoá hợp đồng kéo theo phiếu thu (tiền trong sổ) và đầu
    việc "Đã làm" (lương sản phẩm của thợ), mà cả hai đều không lấy lại được.

    Phiếu thu 0đ không tính — nó không mang đồng nào. Phiếu thu thì quản lý xoá
    từng phiếu được (có nhật ký riêng), xoá hết rồi mới xoá hợp đồng. Việc đã
    làm thì không có đường tắt: đó là công người ta đã bỏ ra.
  */
  const [soPhieu, tienPhieu, viecDaLam] = await Promise.all([
    prisma.phieuThu.count({ where: { hopDongId: id, matBenAppSheet: null, soTien: { gt: 0 } } }),
    prisma.phieuThu.aggregate({ where: { hopDongId: id, matBenAppSheet: null, soTien: { gt: 0 } }, _sum: { soTien: true } }),
    prisma.congViec.count({ where: { hopDongId: id, matBenAppSheet: null, trangThai: "Đã làm" } }),
  ]);
  if (soPhieu || viecDaLam) {
    const vuong = [
      soPhieu ? `${soPhieu} phiếu thu (${(tienPhieu._sum.soTien ?? 0).toLocaleString("vi-VN")}đ)` : "",
      viecDaLam ? `${viecDaLam} đầu việc đã làm` : "",
    ].filter(Boolean);
    return {
      loi:
        `Không xoá được: hợp đồng đã có ${vuong.join(" và ")}. Xoá là mất tiền trong sổ` +
        (viecDaLam ? " và lương của thợ." : ".") +
        (soPhieu && !viecDaLam ? " Muốn xoá thì xoá từng phiếu thu trước." : ""),
    };
  }

  await prisma.$transaction(async (tx) => {
    await tx.congViec.deleteMany({ where: { hopDongId: id } });
    await tx.lichChup.deleteMany({ where: { hopDongId: id } });
    await tx.phieuThu.deleteMany({ where: { hopDongId: id } });
    await tx.hopDong.delete({ where: { id } });
  });

  return { ok: true, maHD: hd.maHD };
}
