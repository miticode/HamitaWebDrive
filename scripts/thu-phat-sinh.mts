/**
 * VIỆC PHÁT SINH — anh yêu cầu 01/12/2026.
 *
 *   npx tsx scripts/thu-phat-sinh.mts
 *
 * Chỗ nguy hiểm nhất của tính năng này là TIỀN: mỗi dòng phát sinh mang hai số
 * đi hai hướng ngược nhau — `thuKhach` cộng vào hợp đồng (khách nợ thêm),
 * `thanhTien` cộng vào lương sản phẩm (tiệm trả thêm). Lẫn hai số là hoặc đòi
 * khách sai, hoặc trả thợ sai.
 *
 * Dựng cảnh thật trên database rồi kiểm từng lối, và TỰ DỌN SẠCH. Mọi thứ
 * mang tiền tố `THU-PS-`.
 */
import { config as loadEnv } from "dotenv";
loadEnv({ path: ".env.local", quiet: true });

const { getPrisma } = await import("../src/lib/db");
const { tinhLaiTien } = await import("../src/lib/suaHopDong");
const { tienTheoNgay } = await import("../src/lib/luong");
const p = getPrisma();

const DAU = "THU-PS-";
let truot = 0;
const kiem = (ten: string, duoc: unknown, mong: unknown) => {
  const ok = JSON.stringify(duoc) === JSON.stringify(mong);
  if (!ok) truot++;
  console.log(`${ok ? "  ok " : "TRUOT"} ${ten} → ${JSON.stringify(duoc)} (mong ${JSON.stringify(mong)})`);
};

const donSach = async () => {
  const hd = await p.hopDong.findMany({ where: { maHD: { startsWith: DAU } }, select: { id: true } });
  const ids = hd.map((x) => x.id);
  if (ids.length) {
    await p.congViec.deleteMany({ where: { hopDongId: { in: ids } } });
    await p.lichChup.deleteMany({ where: { hopDongId: { in: ids } } });
    await p.chiTietHopDong.deleteMany({ where: { hopDongId: { in: ids } } });
    await p.hopDong.deleteMany({ where: { id: { in: ids } } });
  }
  await p.viecPhatSinh.deleteMany({ where: { ten: { startsWith: DAU } } });
  return ids.length;
};
await donSach();

const stamp = Date.now();
const NGAY = "2026-12-20";

/* ── Dựng cảnh: một hợp đồng cưới, một buổi, một dòng dịch vụ 5 triệu ── */
const hd = await p.hopDong.create({
  data: { maHD: `${DAU}${stamp}`, tenKhach: "Nhà thử phát sinh", loaiDV: "CƯỚI", buoc: 10 },
  select: { id: true },
});
await p.chiTietHopDong.create({
  data: {
    maAppSheet: `${DAU}ct-${stamp}`,
    hopDongId: hd.id,
    tenDV: "Gói tiệc thử",
    soLuong: 1,
    donGia: 5_000_000,
    thanhTien: 5_000_000,
  },
});
const buoi = await p.lichChup.create({
  data: { hopDongId: hd.id, ngay: NGAY, gio: "07:00", loai: "nhà gái" },
  select: { id: true },
});
const buoiLa = await p.lichChup.create({
  data: { ngay: NGAY, loai: "nhà trai" },
  select: { id: true },
});
await p.$transaction(async (tx) => tinhLaiTien(tx, hd.id));

const doc = async () =>
  (await p.hopDong.findUnique({
    where: { id: hd.id },
    select: { thanhTien: true, tongTien: true, conLai: true },
  }))!;

try {
  console.log("Hợp đồng thử: một gói 5.000.000đ, chưa thu đồng nào\n");
  kiem("tiền ban đầu", (await doc()).conLai, 5_000_000);

  /* ── 1. Danh mục ───────────────────────────────────────────────── */
  console.log("— Danh mục việc phát sinh —");
  const themGio = await p.viecPhatSinh.create({
    data: { ten: `${DAU}Thêm giờ chụp`, giaThu: 500_000, giaTra: 200_000, donVi: "giờ" },
  });
  const tienPha = await p.viecPhatSinh.create({
    /* Chỉ có phần trả: tiệm hoàn tiền phà cho thợ, không đòi khách. */
    data: { ten: `${DAU}Tiền đi phà`, giaThu: 0, giaTra: 120_000, donVi: "lượt" },
  });
  kiem("thêm được hai loại", await p.viecPhatSinh.count({ where: { ten: { startsWith: DAU } } }), 2);

  /* ── 2. Thêm phát sinh CÓ thu khách ────────────────────────────── */
  console.log("\n— Thêm 2 giờ chụp: thu khách 1.000.000, trả thợ 400.000 —");
  const ps1 = await p.congViec.create({
    data: {
      hopDongId: hd.id,
      lichChupId: buoi.id,
      laPhatSinh: true,
      loai: themGio.ten,
      soLuong: 2,
      donGia: themGio.giaTra,
      thanhTien: themGio.giaTra * 2,
      thuKhach: themGio.giaThu * 2,
      thoiHan: NGAY,
      trangThai: "Chưa làm",
    },
    select: { id: true },
  });
  await p.$transaction(async (tx) => tinhLaiTien(tx, hd.id));

  let t = await doc();
  kiem("thành tiền hợp đồng 5tr → 6tr", t.thanhTien, 6_000_000);
  kiem("còn nợ theo đó", t.conLai, 6_000_000);

  /* ── 3. Thêm phát sinh KHÔNG thu khách ─────────────────────────── */
  console.log("\n— Thêm tiền đi phà: trả thợ 120.000, không thu khách —");
  const ps2 = await p.congViec.create({
    data: {
      hopDongId: hd.id,
      lichChupId: buoi.id,
      laPhatSinh: true,
      loai: tienPha.ten,
      soLuong: 1,
      donGia: tienPha.giaTra,
      thanhTien: tienPha.giaTra,
      thuKhach: 0,
      thoiHan: NGAY,
      trangThai: "Chưa làm",
    },
    select: { id: true },
  });
  await p.$transaction(async (tx) => tinhLaiTien(tx, hd.id));

  t = await doc();
  kiem("hợp đồng KHÔNG đổi — khách không phải trả tiền phà", t.thanhTien, 6_000_000);
  kiem("còn nợ cũng không đổi", t.conLai, 6_000_000);

  /* ── 4. Tiền trả thợ chảy vào lương sản phẩm ───────────────────── */
  console.log("\n— Giao cả hai việc cho một người rồi đánh dấu xong —");
  const nv = await p.nhanVien.findFirst({
    where: { dangLam: true, maNV: { not: null } },
    select: { maNV: true },
  });
  if (!nv?.maNV) throw new Error("không có nhân viên nào để thử");

  await p.congViec.updateMany({
    where: { id: { in: [ps1.id, ps2.id] } },
    data: { nguoiPhuTrachMaNV: nv.maNV, trangThai: "Đã làm", ngayHoanThanh: NGAY },
  });

  const ngay = await tienTheoNgay(nv.maNV, 2026, 12);
  const dongNgay = ngay.dong.find((d) => d.ngay === NGAY);
  kiem("ngày 20/12 có trong bảng tiền của người ấy", !!dongNgay, true);
  kiem("tiền việc của ngày ấy = 400.000 + 120.000", dongNgay?.tienViec, 520_000);
  kiem("đếm đúng 2 việc", dongNgay?.soViec, 2);
  /*
    Tiền THU KHÁCH tuyệt đối KHÔNG được lẫn vào lương: đó là tiền khách trả
    tiệm, không phải tiệm trả thợ. Nếu lẫn thì người này được trả 1.520.000
    thay vì 520.000.
  */
  kiem("thu khách KHÔNG lẫn vào lương", dongNgay?.tienViec !== 1_520_000, true);

  /* ── 5. Sửa số lượng thì hợp đồng đổi theo ─────────────────────── */
  console.log("\n— Sửa thêm giờ từ 2 xuống 1 —");
  await p.congViec.update({
    where: { id: ps1.id },
    data: { soLuong: 1, thanhTien: themGio.giaTra, thuKhach: themGio.giaThu },
  });
  await p.$transaction(async (tx) => tinhLaiTien(tx, hd.id));
  t = await doc();
  kiem("hợp đồng về 5.500.000", t.thanhTien, 5_500_000);

  /* ── 6. Xoá phát sinh thì tiền trả lại như cũ ──────────────────── */
  console.log("\n— Xoá cả hai dòng phát sinh —");
  await p.congViec.deleteMany({ where: { id: { in: [ps1.id, ps2.id] } } });
  await p.$transaction(async (tx) => tinhLaiTien(tx, hd.id));
  t = await doc();
  kiem("hợp đồng về đúng 5.000.000 ban đầu", t.thanhTien, 5_000_000);
  kiem("còn nợ cũng về như cũ", t.conLai, 5_000_000);

  /* ── 7. Buổi của nhà khác thì không nhận ───────────────────────── */
  console.log("\n— Buổi KHÔNG thuộc hợp đồng này —");
  const buoiKhac = await p.lichChup.findUnique({
    where: { id: buoiLa.id },
    select: { hopDongId: true },
  });
  kiem("buổi lạ không mang hợp đồng nào", buoiKhac?.hopDongId, null);
  kiem(
    "phép kiểm của action sẽ chặn (buoi.hopDongId !== hopDongId)",
    buoiKhac?.hopDongId !== hd.id,
    true,
  );

  /* ── 8. Việc trong gói không bị coi là phát sinh ───────────────── */
  const thuong = await p.congViec.create({
    data: { hopDongId: hd.id, lichChupId: buoi.id, loai: "Photo", soLuong: 1, donGia: 300_000, thanhTien: 300_000 },
    select: { id: true, laPhatSinh: true, thuKhach: true },
  });
  kiem("việc thường mặc định laPhatSinh = false", thuong.laPhatSinh, false);
  kiem("và thuKhach = 0", thuong.thuKhach, 0);
  await p.$transaction(async (tx) => tinhLaiTien(tx, hd.id));
  kiem("việc thường KHÔNG cộng tiền vào hợp đồng", (await doc()).thanhTien, 5_000_000);

  /* ── 9. Phát sinh GẮN VÀO MỘT ĐẦU VIỆC — anh yêu cầu 01/12/2026 ── */
  console.log("\n— Phát sinh gắn vào đầu việc 'Photo' —");
  const nvGoc = nv.maNV;
  await p.congViec.update({ where: { id: thuong.id }, data: { nguoiPhuTrachMaNV: nvGoc } });

  const psCon = await p.congViec.create({
    data: {
      hopDongId: hd.id,
      lichChupId: buoi.id,
      viecGocId: thuong.id,
      laPhatSinh: true,
      loai: themGio.ten,
      soLuong: 1,
      donGia: themGio.giaTra,
      thanhTien: themGio.giaTra,
      thuKhach: themGio.giaThu,
      /* Lấy người của việc gốc, đúng điều action làm. */
      nguoiPhuTrachMaNV: nvGoc,
      trangThai: "Chưa làm",
    },
    select: { id: true, viecGocId: true, nguoiPhuTrachMaNV: true },
  });
  kiem("phát sinh trỏ đúng việc gốc", psCon.viecGocId, thuong.id);
  kiem("và lấy luôn người của việc gốc", psCon.nguoiPhuTrachMaNV, nvGoc);

  const coCon = await p.congViec.findUnique({
    where: { id: thuong.id },
    select: { phatSinh: { select: { id: true } } },
  });
  kiem("đọc ngược từ việc gốc ra phát sinh của nó", coCon?.phatSinh.length, 1);

  await p.$transaction(async (tx) => tinhLaiTien(tx, hd.id));
  kiem("hợp đồng cộng thêm tiền thu khách", (await doc()).thanhTien, 5_500_000);

  /* ── 10. Xoá việc gốc: phát sinh PHẢI còn, tiền KHÔNG mất ─────── */
  console.log("\n— Xoá đầu việc gốc —");
  await p.congViec.delete({ where: { id: thuong.id } });
  const conLai2 = await p.congViec.findUnique({
    where: { id: psCon.id },
    select: { id: true, viecGocId: true, lichChupId: true, thuKhach: true },
  });
  kiem("phát sinh VẪN CÒN sau khi xoá việc gốc", !!conLai2, true);
  kiem("viecGocId về null (SetNull, không Cascade)", conLai2?.viecGocId, null);
  kiem("vẫn còn gắn buổi nên không mồ côi", conLai2?.lichChupId, buoi.id);
  kiem("tiền thu khách không mất", conLai2?.thuKhach, themGio.giaThu);

  await p.$transaction(async (tx) => tinhLaiTien(tx, hd.id));
  kiem("hợp đồng GIỮ NGUYÊN tiền phát sinh", (await doc()).thanhTien, 5_500_000);

  /* ── 11. Phát sinh không được đẻ ra phát sinh ─────────────────── */
  const laPS = await p.congViec.findUnique({ where: { id: psCon.id }, select: { laPhatSinh: true } });
  kiem("action sẽ chặn vì việc gốc là phát sinh", laPS?.laPhatSinh, true);

} finally {
  console.log("\n— Dọn —");
  await p.lichChup.deleteMany({ where: { id: buoiLa.id } });
  const con = await donSach();
  kiem("đã xoá hợp đồng thử", con > 0, true);
  kiem("không còn hợp đồng thử", await p.hopDong.count({ where: { maHD: { startsWith: DAU } } }), 0);
  kiem("không còn loại phát sinh thử", await p.viecPhatSinh.count({ where: { ten: { startsWith: DAU } } }), 0);
  kiem("không còn buổi thử", await p.lichChup.count({ where: { id: buoiLa.id } }), 0);
  kiem("không còn dòng phát sinh nào trong cả database", await p.congViec.count({ where: { laPhatSinh: true } }), 0);
}

console.log(truot === 0 ? "\nTẤT CẢ ĐỀU ĐÚNG" : `\nCÓ ${truot} PHÉP TRƯỢT`);
await p.$disconnect();
process.exit(truot === 0 ? 0 : 1);
