import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { quyenAlbum } from "@/lib/quyenAlbum";
import { STUDIO_NAME, tien } from "@/lib/constants";
import { goiCuaMucTheoTen, maSoFile, tinhVuotAlbum, type NhomVuot } from "@/lib/anhIn";
import {
  getGalleryBySlug,
  getGoiMuc,
  getLists,
  getSelections,
  type Selection,
} from "@/lib/store";
import { NutDonIn } from "./NutDonIn";

export const dynamic = "force-dynamic";

type Props = { params: Promise<{ slug: string }> };

/**
 * Đơn giao in — tờ giấy đưa cho bên in ảnh, hoặc chép gửi đội Media.
 *
 * Khác trang "Ảnh khách chọn" ở chỗ nào: trang kia để studio NGỒI XEM, có ảnh
 * thu nhỏ và lời dặn trên từng tấm. Trang này để ĐƯA CHO NGƯỜI KHÁC LÀM — không
 * ảnh, chỉ mã số và ghi chú, và chỉ những tấm thật sự phải in.
 *
 * Xem `src/lib/anhIn.ts` để biết vì sao chỉ tính danh sách "Ảnh in".
 */

/**
 * Ngày hôm nay, dạng dd/mm/yyyy.
 *
 * Để ngoài thân component: `new Date()` là hàm bất thuần, viết thẳng trong
 * component thì ESLint của React 19 chặn (bẫy đã ghi trong CLAUDE.md).
 */
function ngayHomNay(): string {
  return new Date().toLocaleDateString("vi-VN", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  });
}

function gomTheoThuMuc(anh: Selection[]): [string, Selection[]][] {
  const nhom = new Map<string, Selection[]>();
  for (const a of anh) {
    const ten = a.albumName || "(thư mục gốc)";
    const co = nhom.get(ten);
    if (co) co.push(a);
    else nhom.set(ten, [a]);
  }
  return [...nhom.entries()];
}

export default async function DonInPage({ params }: Props) {
  const { slug } = await params;
  if (!(await quyenAlbum())) {
    redirect(`/quan-ly/dang-nhap?tiep=${encodeURIComponent(`/admin/${slug}/don-in`)}`);
  }
  const gallery = await getGalleryBySlug(slug);
  if (!gallery) notFound();

  const [lists, selections, goiMuc] = await Promise.all([
    getLists(gallery.id),
    getSelections(gallery.id),
    getGoiMuc(gallery.id),
  ]);

  /*
    Danh sách để IN là danh sách mang biểu tượng trái tim, không phải danh sách
    đầu tiên: thứ tự có thể đổi, còn biểu tượng thì gắn với ý nghĩa. Khách được
    dặn "bấm trái tim để Hamita in ra".
  */
  const dsIn = lists.find((l) => l.icon === "heart");

  /*
    Đếm theo TẤM RIÊNG BIỆT. Một tấm chỉ có thể nằm một lần trong cùng một danh
    sách (ràng buộc unique trong database), nên ở đây lọc theo listId là đủ —
    nhưng vẫn lọc trùng driveFileId cho chắc, phòng khi sau này có thêm cách
    ghi khác.
  */
  const daThay = new Set<string>();
  const anhIn = selections
    .filter((s) => s.listId === dsIn?.id)
    .filter((s) => {
      if (daThay.has(s.driveFileId)) return false;
      daThay.add(s.driveFileId);
      return true;
    })
    .sort(
      (a, b) =>
        a.albumName.localeCompare(b.albumName, "vi") ||
        a.fileName.localeCompare(b.fileName, "vi"),
    );

  const tenKhach = gallery.clientName ?? gallery.title;
  const ngay = ngayHomNay();
  const nhom = gomTheoThuMuc(anhIn);

  /*
    TÍNH TIỀN THEO TỪNG THƯ MỤC, không phải một lần cho cả album.

    Từ 10/09/2026 mỗi thư mục có thể mang một gói riêng — nhà khách chụp làm
    nhiều đợt, chụp cổng trước rồi ít lâu sau mới chụp cưới, mỗi đợt một gói.
    Cách cũ đem TOÀN BỘ số tấm khách thả tim so với DUY NHẤT con số chung của
    album, nên sai ở cả hai chiều tuỳ gói của nhà đó — đo thử một nhà có gói
    chung 21 và một thư mục đặt riêng 30: khách thả 10 tấm ở thư mục này và 40
    tấm ở thư mục kia, tính đúng là 120.000đ, tính gộp ra 348.000đ. Chiều
    ngược lại cũng xảy ra, và thu thiếu thì studio chịu.

    Thư mục không đặt riêng thì `goiCuaMucTheoTen` trả về con số chung của
    album, nên album một gói duy nhất ra đúng kết quả như trước.

    Ghép theo TÊN thư mục vì `Selection.albumName` chỉ lưu tên — xem chú thích
    ở goiCuaMucTheoTen để biết điểm yếu của cách ghép này.
  */
  const theoMuc = nhom.map(([thuMuc, ds]) => ({
    thuMuc,
    ds,
    goi: goiCuaMucTheoTen(goiMuc, thuMuc, gallery.soAnhTrongGoi),
  }));

  /*
    TIỀN PHÁT SINH — `tinhVuotAlbum`, một phép tính chung với thông báo "khách
    đã báo xong" và dòng nhắc sale ở trang hợp đồng (anh chốt 25/12/2026):

    · thư mục không có gói riêng dùng CHUNG gói của album;
    · thư mục có gói riêng bù qua lại TRONG CÙNG LOẠI — nhà gái 97 + nhà trai
      103 với hai gói 100 là vừa đủ, không vượt;
    · ảnh studio tặng thêm trừ vào tổng số tấm vượt;
    · thư mục ảnh đã chỉnh không tính tiền (khách duyệt lại ảnh đã tính).

    Album chưa đặt gói nào thì null — đơn không tự nghĩ ra một con số tiền nào
    (xem đầu tệp anhIn.ts).
  */
  const tinh = tinhVuotAlbum(
    theoMuc.map((m) => ({ tenMuc: m.thuMuc, soTam: m.ds.length })),
    goiMuc,
    gallery.soAnhTrongGoi,
    gallery.giaAnhThem,
    gallery.anhTang ?? 0,
    gallery.chiChinh,
  );
  const coGoiRieng = goiMuc.length > 0;
  /*
    GÓI CHỈ CHỈNH SỬA, KHÔNG IN (anh yêu cầu 25/12/2026). Cả album chỉ chỉnh
    thì tờ này là ĐƠN CHỈNH SỬA cho Media, không đi xưởng: đổi tên đơn và chữ
    "tấm in" cho khỏi có người cầm đi in. Album trộn cả hai kiểu thì vẫn là
    đơn giao in, nhóm chỉ chỉnh được ghi rõ "chỉ chỉnh, không in".
  */
  const chiChinhHet = tinh ? !tinh.coIn : gallery.chiChinh;
  const tenDon = chiChinhHet ? "Đơn chỉnh sửa" : "Đơn giao in";
  const chuTam = chiChinhHet ? "tấm chỉnh" : "tấm in";
  /* Tên một nhóm gói cho người đọc: nhóm nhiều thư mục thì kèm tên các thư mục. */
  const tenNhom = (n: NhomVuot) =>
    n.muc.length > 1 ? `${n.ten} (${n.muc.join(" + ")})` : n.ten === "gói chung" ? n.muc[0] : n.ten;
  const dongNhom = (n: NhomVuot) =>
    (n.chiChinh && !chiChinhHet ? "chỉ chỉnh, không in · " : "") +
    (n.goi === 0
      ? n.chiChinh
        ? `${n.soTam} tấm · gói không kèm tấm chỉnh nào · chỉnh thêm ${n.vuot} tấm`
        : `${n.soTam} tấm · gói chỉ lấy file · in ${n.vuot} tấm`
      : `${n.soTam}/${n.goi} tấm${n.vuot > 0 ? ` · vượt ${n.vuot}` : ""}`);

  /* Bản chữ để dán vào Zalo — cùng nội dung với tờ in, chỉ bỏ phần trình bày. */
  const banChu = [
    `${tenDon.toUpperCase()} — ${tenKhach}`,
    `${STUDIO_NAME} · ${ngay}`,
    ...(chiChinhHet ? ["Gói chỉ chỉnh sửa, gửi file — KHÔNG gửi xưởng in."] : []),
    "",
    `Tổng số ${chuTam}: ${anhIn.length}`,
    /* Gói 0 tấm ("chỉ lấy file") nói thẳng bản chất thay vì "0/0" — xem `dongNhom`. */
    ...(tinh === null
      ? []
      : [
          ...tinh.nhom.map((n) => `${tenNhom(n)}: ${dongNhom(n)}`),
          ...(tinh.tangDung > 0
            ? [`Hamita tặng: −${tinh.tangDung} tấm${gallery.lyDoTang ? ` (${gallery.lyDoTang})` : ""}`]
            : []),
          `Tính tiền: ${tinh.vuot} tấm × ${tien(gallery.giaAnhThem)}đ = ${tien(tinh.thanhTien)}đ`,
        ]),
    "",
    ...nhom.flatMap(([thuMuc, ds]) => [
      `--- ${thuMuc} (${ds.length} tấm) ---`,
      ...ds.map(
        (a) =>
          `${maSoFile(a.fileName)}  ${a.fileName}${a.note ? `  [${a.note}]` : ""}`,
      ),
      "",
    ]),
  ].join("\n");

  return (
    <main className="trang-don-in mx-auto w-full max-w-3xl px-5 py-10 sm:px-6 sm:py-12">
      <div className="khong-in flex flex-wrap items-center justify-between gap-3">
        <Link
          href={`/admin/${slug}`}
          className="eyebrow transition hover:text-accent"
        >
          ← Ảnh khách chọn
        </Link>
        <NutDonIn chu={banChu} />
      </div>

      <header className="mt-6 border-b border-line pb-5">
        <p className="eyebrow">{tenDon}</p>
        <h1 className="mt-2 font-display text-[1.75rem] font-medium">{tenKhach}</h1>
        <p className="mt-2 text-sm text-fg-muted">
          {STUDIO_NAME} · {ngay} · <code>{slug}</code>
        </p>
        {chiChinhHet && (
          <p className="mt-2 text-sm font-medium">
            Gói chỉ chỉnh sửa, gửi file — không gửi xưởng in. Khách muốn in thì sale thêm dòng Hình lụa vào hợp đồng
            trước.
          </p>
        )}
      </header>

      {anhIn.length === 0 ? (
        <p className="mt-10 text-sm text-fg-muted">
          Khách chưa thả tim tấm nào, chưa có gì để {chiChinhHet ? "chỉnh" : "in"}.
        </p>
      ) : (
        <>
          {/*
            Bảng tính tiền đặt NGAY ĐẦU, trước danh sách ảnh: người cầm tờ này
            cần biết con số tổng trước, còn danh sách là để dò khi làm.
          */}
          <section className="mt-6 rounded-md border border-line-strong">
            <dl className="divide-y divide-line text-sm">
              <div className="flex items-baseline justify-between px-4 py-2.5">
                <dt className="text-fg-muted">Tổng số {chuTam}</dt>
                <dd className="font-medium tabular-nums">{anhIn.length} tấm</dd>
              </div>

              {tinh === null ? (
                <div className="px-4 py-2.5 text-xs text-fg-muted">
                  Album này chưa đặt số ảnh trong gói, nên đơn không tính tiền
                  phát sinh. Đặt ở trang quản lý, dòng “Gói ảnh”.
                </div>
              ) : (
                /*
                  Mỗi NHÓM GÓI một dòng: gói chung, hoặc các thư mục cùng loại
                  có gói riêng (ngày cưới, album, hình cổng) — chúng bù qua lại
                  cho nhau nên phải đọc chung một mẫu số. Người ngồi thu tiền
                  thấy đúng con số đã so, không phải tự cộng lại.
                */
                <>
                  {tinh.nhom.map((n) => (
                    <div key={n.ten + n.muc.join("|")} className="flex items-baseline justify-between gap-3 px-4 py-2.5">
                      <dt className="min-w-0 break-words text-fg-muted">{tenNhom(n)}</dt>
                      <dd className="shrink-0 tabular-nums">{dongNhom(n)}</dd>
                    </div>
                  ))}
                  {tinh.tangDung > 0 && (
                    <div className="flex items-baseline justify-between gap-3 px-4 py-2.5">
                      <dt className="min-w-0 break-words text-fg-muted">
                        Hamita tặng{gallery.lyDoTang ? ` · ${gallery.lyDoTang}` : ""}
                      </dt>
                      <dd className="shrink-0 tabular-nums">−{tinh.tangDung} tấm</dd>
                    </div>
                  )}
                  <div className="flex items-baseline justify-between px-4 py-2.5">
                    <dt className="text-fg-muted">Tính tiền · {tien(gallery.giaAnhThem)}đ mỗi tấm</dt>
                    <dd className="tabular-nums">{tinh.vuot} tấm</dd>
                  </div>
                  <div className="flex items-baseline justify-between bg-bg-soft px-4 py-3">
                    <dt className="font-medium">Khách trả thêm</dt>
                    <dd className="font-display text-2xl tabular-nums">{tien(tinh.thanhTien)}đ</dd>
                  </div>
                </>
              )}
            </dl>
          </section>

          {theoMuc.map(({ thuMuc, ds, goi }) => (
            <section key={thuMuc} className="khoi-thu-muc mt-8">
              {/*
                Gói của thư mục ghi ngay trên đầu danh sách ảnh của nó, chỉ khi
                album có gói riêng. Người ngồi làm đơn nhìn thẳng vào khối ảnh
                đang làm, không phải cuộn ngược lên bảng tính tiền để nhớ đợt
                này được bao nhiêu tấm.
              */}
              <h2 className="eyebrow border-b border-line pb-2">
                {thuMuc} · {ds.length} tấm
                {coGoiRieng && goi !== null && (
                  <> · gói {goi === 0 ? "chỉ lấy file" : `${goi} tấm`}</>
                )}
              </h2>
              <table className="mt-1 w-full text-sm">
                <thead>
                  <tr className="text-left text-xs text-fg-faint">
                    <th className="w-10 py-2 font-normal">#</th>
                    <th className="w-24 py-2 font-normal">Mã số</th>
                    <th className="py-2 font-normal">Tên file</th>
                    <th className="py-2 font-normal">Khách dặn</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {ds.map((a, i) => (
                    <tr key={a.id}>
                      <td className="py-2 align-top text-fg-faint tabular-nums">
                        {i + 1}
                      </td>
                      <td className="py-2 align-top font-medium tabular-nums">
                        {maSoFile(a.fileName)}
                      </td>
                      <td className="py-2 align-top text-fg-muted">
                        {a.fileName}
                      </td>
                      <td className="py-2 align-top">{a.note ?? ""}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </section>
          ))}
        </>
      )}

    </main>
  );
}
