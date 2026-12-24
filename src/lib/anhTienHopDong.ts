import { getPrisma } from "@/lib/db";
import { tien } from "@/lib/constants";

/*
  ẢNH CHỤP TIỀN CỦA MỘT HỢP ĐỒNG — để nhật ký ghi được TIỀN TRƯỚC / SAU mỗi
  lần sửa. Anh duyệt 24/12/2026 sau bản rà gian lận.

  Trước đó dòng nhật ký "sửa hợp đồng" chỉ ghi tên khách và số dòng. Sale sửa
  được đơn giá, số lượng, khuyến mãi, bỏ dòng — kể cả khi khách đã trả tiền —
  nên một lần hạ giá để bù khoản tiền mặt đã cầm thì không để lại dấu vết nào.
  Nay mỗi lần sửa ghi đúng những con số đã đổi.

  Chỉ ĐỌC, không đổi cách ai làm việc.
*/

type DongTien = { ten: string; sl: number; gia: number; tien: number };
export type AnhTien = { tong: number; khuyenMai: number; dong: Map<string, DongTien> };

export async function chupTien(hopDongId: string): Promise<AnhTien | null> {
  const hd = await getPrisma().hopDong.findUnique({
    where: { id: hopDongId },
    select: {
      tongTien: true,
      khuyenMai: true,
      chiTiet: {
        where: { matBenAppSheet: null },
        select: { id: true, tenDV: true, maDV: true, soLuong: true, donGia: true, thanhTien: true },
      },
    },
  });
  if (!hd) return null;
  return {
    tong: hd.tongTien,
    khuyenMai: hd.khuyenMai,
    dong: new Map(
      hd.chiTiet.map((c) => [
        c.id,
        { ten: c.tenDV ?? c.maDV ?? "dòng không tên", sl: c.soLuong, gia: c.donGia, tien: c.thanhTien },
      ]),
    ),
  };
}

const viet = (d: DongTien) => `${d.sl} × ${tien(d.gia)}đ = ${tien(d.tien)}đ`;

/**
 * Những con số đã đổi giữa hai lần chụp, theo dạng `doi` mà trang Nhật ký đọc
 * được (`{ "tên cột": { truoc, sau } }`). Không đổi gì thì trả object rỗng.
 */
export function soSanhTien(truoc: AnhTien | null, sau: AnhTien | null): Record<string, { truoc: string; sau: string }> {
  const doi: Record<string, { truoc: string; sau: string }> = {};
  if (!truoc || !sau) return doi;
  if (truoc.tong !== sau.tong) doi["tổng tiền"] = { truoc: `${tien(truoc.tong)}đ`, sau: `${tien(sau.tong)}đ` };
  if (truoc.khuyenMai !== sau.khuyenMai) {
    doi["khuyến mãi"] = { truoc: `${tien(truoc.khuyenMai)}đ`, sau: `${tien(sau.khuyenMai)}đ` };
  }
  /* Hai dòng cùng tên thì đánh số, không thì dòng sau đè dòng trước trong nhật ký. */
  const nhan = (ten: string) => {
    let k = `dòng “${ten}”`;
    for (let i = 2; k in doi; i++) k = `dòng “${ten}” (${i})`;
    return k;
  };
  for (const [id, a] of truoc.dong) {
    const b = sau.dong.get(id);
    if (!b) doi[nhan(a.ten)] = { truoc: viet(a), sau: "bỏ dòng" };
    else if (a.sl !== b.sl || a.gia !== b.gia || a.tien !== b.tien || a.ten !== b.ten) {
      doi[nhan(b.ten)] = { truoc: viet(a), sau: viet(b) };
    }
  }
  for (const [id, b] of sau.dong) {
    if (!truoc.dong.has(id)) doi[nhan(b.ten)] = { truoc: "thêm dòng", sau: viet(b) };
  }
  return doi;
}
