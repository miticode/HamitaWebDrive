"use server";

import { revalidatePath } from "next/cache";
import { getPrisma } from "@/lib/db";
import { homNayStudio } from "@/lib/constants";
import { ghiNhatKy } from "@/lib/nhatKy";
import { docCaiDatCham, ghiCongNgayNghi } from "@/lib/chamCong";
import { henGuiNhanVien, ngayTin } from "@/lib/pushNhanVien";
import { laQuanTri, layNguoiDung } from "@/lib/phienNhanVien";
import {
  DON_DA_DUYET,
  DON_DANG_TAO,
  DON_KHONG_DUYET,
  kiemDon,
  type DuLieuDon,
} from "@/lib/donTuChung";
import {
  chotKyLuong,
  luuKyLuong,
  moLaiKyLuong,
  suaLuongCung,
  suaTienTay,
  themDanhGia,
  xoaDanhGia,
} from "@/lib/luong";
import type { DuLieuDanhGia } from "@/lib/danhGiaChung";

/**
 * Đơn từ và lương — đợt 5 (`KE-HOACH-CRM.md`).
 *
 * AI LÀM GÌ:
 *   gửi đơn       mọi người có mã nhân viên
 *   huỷ đơn       chỉ người gửi, và chỉ khi đơn còn "Đang tạo"
 *   duyệt đơn     CHỈ quản lý
 *   tính / chốt lương, sửa tạm ứng   CHỈ quản lý
 *   ghi / xoá thưởng phạt, lương cứng CHỈ quản lý (21/12/2026)
 *
 * Quyền kiểm ở ĐÂY mỗi lượt gọi — server action là một đường mạng công khai
 * (nguyên tắc 3).
 */

async function nguoiGui(): Promise<{ maNV: string; ten: string; id: string | null } | null> {
  const n = await layNguoiDung();
  if (!n?.maNV) return null;
  return { maNV: n.maNV, ten: n.ten, id: n.id };
}

async function quanLy(): Promise<{ maNV: string | null; ten: string; id: string | null } | null> {
  const n = await layNguoiDung();
  if (!laQuanTri(n)) return null;
  return { maNV: n!.maNV, ten: n!.ten, id: n!.id };
}

/* ── Đơn từ ──────────────────────────────────────────────────────────── */

export async function guiDonAction(du: DuLieuDon): Promise<{ loi: string } | { ok: true }> {
  const nguoi = await nguoiGui();
  if (!nguoi) return { loi: "Tài khoản này không có mã nhân viên nên không gửi đơn được." };

  const kq = kiemDon(du);
  if ("loi" in kq) return kq;

  const d = await getPrisma().donTu.create({
    data: {
      maNV: nguoi.maNV,
      loaiDon: kq.loaiDon,
      loaiNghi: kq.loaiNghi,
      ngayYeuCau: kq.ngayYeuCau,
      lyDo: kq.lyDo,
      soTien: kq.soTien,
      trangThai: DON_DANG_TAO,
    },
    select: { id: true },
  });

  await ghiNhatKy({
    nguoi: { id: nguoi.id, ten: nguoi.ten },
    hanhDong: "gui-don-tu",
    doiTuong: "DonTu",
    doiTuongId: d.id,
    chiTiet: { loaiDon: kq.loaiDon, ngay: kq.ngayYeuCau },
  });
  revalidatePath("/quan-ly/don-tu");
  return { ok: true };
}

/**
 * Huỷ đơn của CHÍNH MÌNH khi còn đang chờ.
 *
 * Đơn đã duyệt thì không huỷ được ở đây: nó đã là căn cứ cho bảng công và
 * bảng lương rồi. Muốn bỏ thì quản lý chuyển sang "Không duyệt", để còn dấu
 * vết ai đổi ý lúc nào.
 */
export async function huyDonAction(id: string): Promise<{ loi: string } | { ok: true }> {
  const nguoi = await nguoiGui();
  if (!nguoi) return { loi: "Phiên đăng nhập đã hết." };

  const prisma = getPrisma();
  const d = await prisma.donTu.findUnique({ where: { id }, select: { maNV: true, trangThai: true, bamAppSheet: true } });
  if (!d) return { loi: "Đơn này không còn." };
  if ((d.maNV ?? "").toLowerCase() !== nguoi.maNV.toLowerCase()) return { loi: "Đây không phải đơn của anh/chị." };
  if (d.trangThai !== DON_DANG_TAO) return { loi: "Đơn đã được xử lý rồi, không huỷ được." };
  if (d.bamAppSheet) return { loi: "Đơn này chép từ AppSheet, phải xử bên đó." };

  await prisma.donTu.delete({ where: { id } });
  revalidatePath("/quan-ly/don-tu");
  return { ok: true };
}

export async function duyetDonAction(
  id: string,
  dongY: boolean,
  ghiChu: string,
): Promise<{ loi: string } | { ok: true; boQuaCong?: string }> {
  const nguoi = await quanLy();
  if (!nguoi) return { loi: "Chỉ quản lý mới duyệt được đơn." };

  const prisma = getPrisma();
  const d = await prisma.donTu.findUnique({
    where: { id },
    select: { trangThai: true, maNV: true, loaiDon: true, loaiNghi: true, ngayYeuCau: true },
  });
  if (!d) return { loi: "Đơn này không còn." };
  if (d.trangThai !== DON_DANG_TAO) return { loi: "Đơn này đã được xử lý rồi." };

  /*
    DUYỆT ĐƠN XIN NGHỈ THÌ GHI LUÔN CÔNG NGÀY ĐÓ — anh yêu cầu 30/12/2026,
    làm giống AppSheet. Xem `ghiCongNgayNghi` trong chamCong.ts.

    Đổi trạng thái đơn và ghi công trong MỘT giao dịch: hỏng giữa chừng thì
    cả hai cùng không có, chứ không để lại đơn "đã duyệt" mà bảng công thiếu
    ngày. Đổi trạng thái kèm điều kiện "còn Đang tạo" — hai quản lý cùng bấm
    thì chỉ một lượt ghi được.
  */
  const caiDat = dongY && d.loaiDon === "Xin nghỉ" ? await docCaiDatCham() : null;
  const kq = await prisma.$transaction(async (tx) => {
    const doi = await tx.donTu.updateMany({
      where: { id, trangThai: DON_DANG_TAO },
      data: {
        trangThai: dongY ? DON_DA_DUYET : DON_KHONG_DUYET,
        nguoiDuyetMaNV: nguoi.maNV,
        ngayDuyet: homNayStudio(),
        ghiChu: ghiChu.trim() || null,
      },
    });
    if (doi.count === 0) return null;
    if (!caiDat || !d.maNV || !d.ngayYeuCau) return { khong: true as const };
    return ghiCongNgayNghi(d.maNV, d.ngayYeuCau, d.loaiNghi === "Hưởng lương", nguoi.ten, caiDat, tx);
  });
  if (kq === null) return { loi: "Đơn này vừa được người khác xử lý rồi." };
  const cong = "ghi" in kq ? kq.ghi : "boQua" in kq ? kq.boQua : null;

  await ghiNhatKy({
    nguoi: { id: nguoi.id, ten: nguoi.ten },
    hanhDong: dongY ? "duyet-don-tu" : "tu-choi-don-tu",
    doiTuong: "DonTu",
    doiTuongId: id,
    ...(cong ? { chiTiet: { maNV: d.maNV ?? "", ngay: d.ngayYeuCau ?? "", bangCong: cong } } : {}),
  });

  /* Báo người làm đơn — anh yêu cầu 24/12/2026. Kèm lời quản lý ghi, nếu có. */
  const ngay = ngayTin(d.ngayYeuCau);
  const loi = ghiChu.trim();
  henGuiNhanVien(d.maNV, {
    tieuDe: `Đơn ${(d.loaiDon ?? "từ").toLowerCase()} ${dongY ? "đã được duyệt" : "không được duyệt"}`,
    loi:
      [ngay ? `Ngày ${ngay}` : null, loi || null, "ghi" in kq ? kq.ghi : null].filter(Boolean).join(" — ") ||
      `${nguoi.ten} vừa xét đơn của anh chị.`,
    duongDan: "/quan-ly/don-tu",
  });
  revalidatePath("/quan-ly/don-tu");
  if (cong) {
    revalidatePath("/quan-ly/cham-cong");
    revalidatePath("/quan-ly/luong");
  }
  return "boQua" in kq ? { ok: true, boQuaCong: String(kq.boQua) } : { ok: true };
}

/* ── Lương ───────────────────────────────────────────────────────────── */

export async function tinhLuongAction(
  nam: number,
  thang: number,
): Promise<{ loi: string } | { ok: true; soDong: number }> {
  const nguoi = await quanLy();
  if (!nguoi) return { loi: "Chỉ quản lý mới tính được lương." };

  const kq = await luuKyLuong(nam, thang, nguoi.maNV);
  if ("loi" in kq) return kq;

  await ghiNhatKy({
    nguoi: { id: nguoi.id, ten: nguoi.ten },
    hanhDong: "tinh-luong",
    doiTuong: "KyLuong",
    chiTiet: { ky: `${thang}/${nam}`, soDong: kq.soDong },
  });
  revalidatePath("/quan-ly/luong");
  return kq;
}

export async function chotLuongAction(nam: number, thang: number): Promise<{ loi: string } | { ok: true }> {
  const nguoi = await quanLy();
  if (!nguoi) return { loi: "Chỉ quản lý mới chốt được kỳ lương." };

  const kq = await chotKyLuong(nam, thang);
  if ("loi" in kq) return kq;

  await ghiNhatKy({
    nguoi: { id: nguoi.id, ten: nguoi.ten },
    hanhDong: "chot-ky-luong",
    doiTuong: "KyLuong",
    chiTiet: { ky: `${thang}/${nam}` },
  });
  revalidatePath("/quan-ly/luong");
  return { ok: true };
}

export async function moLaiLuongAction(nam: number, thang: number): Promise<{ loi: string } | { ok: true }> {
  const nguoi = await quanLy();
  if (!nguoi) return { loi: "Chỉ quản lý mới mở lại được kỳ lương." };

  const kq = await moLaiKyLuong(nam, thang);
  if ("loi" in kq) return kq;

  /* Mở lại kỳ đã chốt là việc hiếm và nhạy cảm — ghi nhật ký cho bằng được. */
  await ghiNhatKy({
    nguoi: { id: nguoi.id, ten: nguoi.ten },
    hanhDong: "mo-lai-ky-luong",
    doiTuong: "KyLuong",
    chiTiet: { ky: `${thang}/${nam}` },
  });
  revalidatePath("/quan-ly/luong");
  return { ok: true };
}

export async function suaTienLuongAction(
  id: string,
  tamUng: number,
  daThanhToan: number,
): Promise<{ loi: string } | { ok: true }> {
  const nguoi = await quanLy();
  if (!nguoi) return { loi: "Chỉ quản lý mới sửa được." };

  const kq = await suaTienTay(id, tamUng, daThanhToan);
  if ("loi" in kq) return kq;

  await ghiNhatKy({
    nguoi: { id: nguoi.id, ten: nguoi.ten },
    hanhDong: "sua-tien-luong",
    doiTuong: "LuongNhanVien",
    doiTuongId: id,
  });
  revalidatePath("/quan-ly/luong");
  return { ok: true };
}

/* ── Thưởng / phạt và lương cứng (21/12/2026) ─────────────────────────── */

export async function themDanhGiaAction(
  nam: number,
  thang: number,
  du: DuLieuDanhGia,
): Promise<{ loi: string } | { ok: true; canTinhLai: boolean }> {
  const nguoi = await quanLy();
  if (!nguoi) return { loi: "Chỉ quản lý mới ghi được thưởng/phạt." };

  const kq = await themDanhGia(nam, thang, du);
  if ("loi" in kq) return kq;

  await ghiNhatKy({
    nguoi: { id: nguoi.id, ten: nguoi.ten },
    hanhDong: "ghi-thuong-phat",
    doiTuong: "DanhGia",
    doiTuongId: kq.id,
    chiTiet: { ky: `${thang}/${nam}`, maNV: du.maNV, loai: du.loai, soTien: Math.round(du.mucTien * du.soLan), lyDo: du.dienGiai },
  });
  /*
    BÁO NGAY CHO NGƯỜI ĐƯỢC THƯỞNG / BỊ PHẠT — anh yêu cầu 01/01/2027.

    Trước đó khoản phạt chỉ hiện ở Tổng quan khi người ta tự mở web, nên phần
    lớn chỉ biết lúc cuối tháng nhìn phiếu lương. Bấm vào tin mở thẳng trang
    chi tiết lương kỳ đó của chính họ: khoản vừa ghi nằm trong mục Thưởng /
    phạt, cạnh các con số đã cộng trừ.

    Dùng số đã KIỂM (`kq.tin`), không dùng `du` trình duyệt gửi lên.
  */
  const mm = String(thang).padStart(2, "0");
  const ngay = ngayTin(kq.tin.ngay);
  henGuiNhanVien(kq.maNV, {
    tieuDe: `${kq.tin.loai === "Phạt" ? "Bị phạt" : "Được thưởng"} ${kq.tin.soTien.toLocaleString("vi-VN")}đ`,
    loi: [ngay ? `Ngày ${ngay}` : null, kq.tin.dienGiai, `Tính vào lương tháng ${mm}/${nam}.`]
      .filter(Boolean)
      .join(" — "),
    duongDan: `/quan-ly/luong/nhan-vien/${encodeURIComponent(kq.maNV)}?ky=${nam}-${mm}`,
  });
  revalidatePath("/quan-ly/luong");
  revalidatePath("/quan-ly");
  return { ok: true, canTinhLai: kq.canTinhLai };
}

export async function xoaDanhGiaAction(id: string): Promise<{ loi: string } | { ok: true; canTinhLai: boolean }> {
  const nguoi = await quanLy();
  if (!nguoi) return { loi: "Chỉ quản lý mới xoá được thưởng/phạt." };

  const kq = await xoaDanhGia(id);
  if ("loi" in kq) return kq;

  await ghiNhatKy({
    nguoi: { id: nguoi.id, ten: nguoi.ten },
    hanhDong: "xoa-thuong-phat",
    doiTuong: "DanhGia",
    doiTuongId: id,
    chiTiet: { ky: kq.ky, maNV: kq.maNV, soTien: kq.soTien },
  });
  revalidatePath("/quan-ly/luong");
  return { ok: true, canTinhLai: kq.canTinhLai };
}

export async function suaLuongCungAction(
  nhanVienId: string,
  luongCung: number | null,
): Promise<{ loi: string } | { ok: true }> {
  const nguoi = await quanLy();
  if (!nguoi) return { loi: "Chỉ quản lý mới sửa được lương cứng." };

  const kq = await suaLuongCung(nhanVienId, luongCung);
  if ("loi" in kq) return kq;

  /* Lương là số nhạy cảm — ghi cả số cũ lẫn số mới để tra ngược được. */
  await ghiNhatKy({
    nguoi: { id: nguoi.id, ten: nguoi.ten },
    hanhDong: "sua-luong-cung",
    doiTuong: "NhanVien",
    doiTuongId: nhanVienId,
    chiTiet: { ten: kq.ten, truoc: kq.truoc, sau: kq.sau },
  });
  revalidatePath("/quan-ly/luong");
  return { ok: true };
}
