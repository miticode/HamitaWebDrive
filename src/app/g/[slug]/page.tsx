import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { after } from "next/server";
import { headers } from "next/headers";
import { ROOT_ALBUM, STUDIO_NAME, laBot } from "@/lib/constants";
import { loadTree } from "@/lib/gallery";
import type { GalleryTree } from "@/lib/drive";
import {
  getBiaMuc,
  getGalleryBySlug,
  getGoiMuc,
  ghiLuotXem,
} from "@/lib/store";
import { Logo } from "@/components/Logo";
import { DriveLoi } from "@/components/DriveLoi";
import { LoiChuc } from "@/components/LoiChuc";
import { DemNguoc } from "./DemNguoc";
import { NutLuuApp } from "./NutLuuApp";
import { NutThongBao } from "./NutThongBao";
import { TuLamMoi } from "./TuLamMoi";
import { DauMoi, GhiNhoDaXem } from "./DauMoi";
import { NutTaiFolder } from "./NutTaiFolder";
import { HopHoiDap } from "./HopHoiDap";
import { ngayGon } from "@/lib/hoiDap";
import { chinhCuaMuc, goiCuaMuc } from "@/lib/anhIn";
import { duongDanAnh } from "@/lib/anhXem";

export const dynamic = "force-dynamic";

type Props = { params: Promise<{ slug: string }> };

/**
 * Chọn tấm làm ảnh bìa cho trang khách xem.
 *
 * Ưu tiên tấm studio đã chọn ở trang quản lý (`coverFileId`). Trước đây trang
 * này lấy cứng tấm đầu tiên của thư mục đầu tiên, nên anh đổi bìa trong trang
 * quản lý thì thẻ album ở đó đổi mà trang khách mở ra vẫn y nguyên tấm cũ.
 *
 * Vẫn phải đối chiếu tấm đó có thật trong thư mục hay không rồi mới dùng:
 * ảnh nằm trên Drive, studio có thể đã xoá hoặc dời tấm đó đi mà số liệu lưu
 * trong database chưa kịp cập nhật — lúc đó lùi về tấm đầu tiên còn hơn để
 * khách mở ra thấy một ô ảnh vỡ ngay đầu trang.
 */
function chonAnhBia(coverFileId: string | null, tree: GalleryTree) {
  const tatCa = tree.albums.flatMap((a) => a.photos);
  const daChon = coverFileId ? tatCa.find((p) => p.id === coverFileId) : undefined;
  return daChon ?? tree.albums[0]?.photos[0];
}

/**
 * Thẻ xem trước khi gửi link qua Zalo/Facebook: lấy luôn tấm ảnh đầu tiên của
 * album làm ảnh bìa, thay vì để link hiện ra trơ trọi không có gì.
 */
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const gallery = await getGalleryBySlug(slug);
  if (!gallery) return { title: STUDIO_NAME };

  const title = gallery.clientName ?? gallery.title;

  let cover: string | null = null;
  let total = 0;
  try {
    const tree = await loadTree(gallery.driveFolderId, gallery.treeMoc ? new Date(gallery.treeMoc) : null);
    // Cùng tấm bìa với trang album, để thẻ xem trước lúc khách gửi link qua
    // Zalo/Facebook khớp với thứ họ thấy khi bấm vào.
    cover = chonAnhBia(gallery.coverFileId, tree)?.id ?? null;
    total = tree.totalPhotos;
  } catch {
    // Drive lỗi thì vẫn trả về thẻ xem trước dạng chữ, không để trang chết theo.
  }

  const description = total > 0 ? `${total} tấm ảnh · ${STUDIO_NAME}` : STUDIO_NAME;

  return {
    title: `${title} — ${STUDIO_NAME}`,
    description,
    openGraph: {
      title,
      description,
      type: "website",
      images: cover ? [{ url: duongDanAnh(cover, 1440), width: 1440 }] : undefined,
    },
    // Khách hay gửi link cho nhau, không cần Google lập chỉ mục album riêng tư.
    robots: { index: false, follow: false },

    /*
      Bản khai báo để khách đặt album lên màn hình chính, mở ra như một app.
      Mỗi album một bản riêng (xem manifest.webmanifest/route.ts) — có vậy lối
      tắt mới vào thẳng ảnh nhà khách chứ không rơi về trang giới thiệu.
    */
    manifest: `/g/${slug}/manifest.webmanifest`,

    /*
      iPhone không đọc "icons" trong bản khai báo, phải khai riêng bằng thẻ
      apple-touch-icon; thiếu nó thì lối tắt trên iPhone hiện ra một ô xám chụp
      màn hình trang, rất xấu. Cũng là logo studio như trong bản khai báo.
    */
    icons: { apple: [{ url: "/icon-app-192.png", sizes: "192x192" }] },

    appleWebApp: {
      capable: true,
      title,
      // Thanh trạng thái hoà vào nền kem của trang thay vì một dải đen.
      statusBarStyle: "default",
    },

    /*
      Next chỉ sinh thẻ chuẩn mới `mobile-web-app-capable`. iPhone từ iOS 16.4
      (2023) đọc được bản khai báo nên không sao, nhưng máy cũ hơn vẫn chỉ hiểu
      thẻ `apple-mobile-web-app-capable` — thiếu nó thì lối tắt mở ra trong
      Safari kèm thanh địa chỉ, không thành app. Khai thêm tay cho chắc; hai thẻ
      cùng tồn tại không xung đột.
    */
    other: { "apple-mobile-web-app-capable": "yes" },
  };
}

export default async function GalleryPage({ params }: Props) {
  const { slug } = await params;
  const gallery = await getGalleryBySlug(slug);
  if (!gallery) notFound();

  const title = gallery.clientName ?? gallery.title;

  /*
    Đếm một lượt khách mở album.

    `after()` nên phép ghi chạy SAU khi trang đã trả về — khách không phải đợi
    một lần ghi database chỉ để studio có số liệu. Nuốt lỗi vì lý do tương tự:
    không đếm được thì cùng lắm là thiếu một con số thống kê, tuyệt đối không
    được làm hỏng trang xem ảnh của khách.

    Bỏ qua bot xem trước link (Facebook, Zalo, Google): chúng gọi trang này mỗi
    lần ai đó dán link vào khung chat, đếm cả vào thì con số "khách đã mở chưa"
    thành vô nghĩa — mà đó mới là câu hỏi cần trả lời.
  */
  if (!laBot((await headers()).get("user-agent"))) {
    after(() => ghiLuotXem(gallery.id).catch(() => {}));
  }

  /*
    Drive tro chung thi hien man hinh giai thich, khong de trang nem loi.
    Truoc day mot nhip Drive khong phan hoi la khach thay trang "Trang gap truc
    trac" mau do — vua kho hieu vua de tuong studio da xoa mat anh cua ho.

    Chi bat loi cua rieng loadTree; cac buoc khac van de nem nhu cu.
  */
  let tree;
  try {
    tree = await loadTree(gallery.driveFolderId, gallery.treeMoc ? new Date(gallery.treeMoc) : null);
  } catch {
    return <DriveLoi tenKhach={title} thuLaiHref={`/g/${slug}`} />;
  }

  /*
    Album chi co MOT thu muc van hien trang bia nay, khong nhay thang vao luoi
    anh nua.

    Truoc day co nhay thang, voi ly do "bat khach bam qua mot tam bia duy nhat
    chang de lam gi". Nhung nhay thang la bo mat ca trang bia: anh bia lon
    studio da chon, ten khach dat giua, so bo anh va so tam. Do moi la thu
    khach nhin thay dau tien khi mo link — an tuong dau tien ve studio.
  */
  const cover = chonAnhBia(gallery.coverFileId, tree);

  /*
    Anh bia rieng cho tung thu muc, do studio chon.

    Doc mot lan roi tra cuu bang Map, khong goi database trong vong lap: album
    8 thu muc ma moi thu muc mot lan goi thi trang bia cham them tam nhip.

    Khong co dong nao cho mot thu muc thi rot ve tam DAU TIEN nhu truoc — dung
    cach anh bia album van lam. Nho vay bat ky thu muc nao cung co bia, ke ca
    thu muc studio chua bao gio dung toi.
  */
  const biaTheoMuc = new Map(
    (await getBiaMuc(gallery.id)).map((b) => [b.albumId, b.fileId])
  );
  const biaCuaMuc = (album: { id: string; photos: { id: string }[] }) =>
    biaTheoMuc.get(album.id) ?? album.photos[0].id;

  /*
    Goi anh cua tung thu muc — chi de tra loi trong khung hoi dap.

    Trang bia trai tren MOI thu muc, ma tu 10/09/2026 moi thu muc co the mang
    mot goi khac nhau (nha chup nhieu dot). Dua mot con so duy nhat cho khung
    hoi dap thi no tra loi sai cho nhung thu muc con lai.

    Chi dung toi khi CO thu muc dat rieng — album mot goi duy nhat (phan lon)
    van tra loi bang mot cau ngan gon nhu cu.

    Liet ke DU moi thu muc chu khong chi nhung thu muc dat rieng: thu muc theo
    goi chung ma vang mat khoi danh sach thi khach doc xong tuong thu muc do
    khong duoc chon tam nao.

    Duyet theo cay Drive chu khong duyet theo dong da luu, vi hai le: dong cu
    cua thu muc da xoa khoi Drive van nam trong database (khong co rang buoc
    nao don theo), va TEN phai lay tu Drive — ten trong dong la ten luc studio
    dat goi, thu muc doi ten sau do thi hai cho noi hai kieu.

    Bo qua thu muc khong co goi nao (goiCuaMuc tra null): album do khong tinh
    theo goi, ma khung hoi dap da co nhanh rieng cho truong hop ay.
  */
  const goiDaDat = await getGoiMuc(gallery.id);
  const goiTungMuc =
    goiDaDat.length === 0
      ? undefined
      : tree.albums
          .map((a) => ({
            tenMuc: a.name,
            soAnh: goiCuaMuc(goiDaDat, a.id, gallery.soAnhTrongGoi),
            chiChinh: chinhCuaMuc(goiDaDat, a.id, gallery.chiChinh ?? false),
          }))
          .filter((g): g is { tenMuc: string; soAnh: number; chiChinh: boolean } => g.soAnh !== null);

  return (
    <main>
      {/*
        Lấy lại nội dung mới khi khách quay lại app. Không có nó thì lối tắt mở
        ra vẫn là bộ ảnh của lần xem trước — xem TuLamMoi.tsx.
      */}
      <TuLamMoi />

      <header className="relative flex min-h-[70svh] items-center justify-center overflow-hidden">
        {cover && (
          <>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={duongDanAnh(cover.id, 2048)}
              alt=""
              aria-hidden
              className="absolute inset-0 size-full object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-b from-black/30 via-black/45 to-black/55" />
          </>
        )}

        <div className="relative w-full px-6 py-24 text-center">
          <Logo size="lg" huyHieu className="mx-auto" />
          <h1
            className="rule mt-7 font-display text-[2.4rem] leading-[1.08] font-light tracking-[-0.03em] sm:text-[3.5rem] lg:text-[4rem]"
            style={cover ? { color: "#fff" } : undefined}
          >
            {title}
          </h1>
          <p
            className="mt-7 text-xs tracking-[0.22em] uppercase"
            style={{ color: cover ? "rgba(255,255,255,0.7)" : "var(--fg-muted)" }}
          >
            {tree.albums.length} bộ ảnh · {tree.totalPhotos} tấm
          </p>
        </div>

        {cover && (
          <span
            aria-hidden
            className="absolute bottom-7 left-1/2 -translate-x-1/2 text-2xl text-white/50"
          >
            ↓
          </span>
        )}
      </header>

      {/*
        space-y thay vi div rong co dinh lam khoang cach: DemNguoc va LoiChuc
        co the tu tra ve null (chua/khong dat han, chua tinh xong gio o phia
        khach) — div rong co dinh se de lai mot khoang trong vo nghia truoc
        khoi ke tiep. space-y chi ap margin giua NHUNG PHAN TU THAT SU CO MAT
        trong DOM, tu dong dung neu mot khoi phia truoc khong render gi.
      */}
      <div className="mx-auto max-w-6xl space-y-14 px-5 py-16 sm:space-y-20 sm:px-6 sm:py-24">
        <DemNguoc
          expiresAt={gallery.expiresAt}
          allowDownload={gallery.allowDownload}
        />

        <LoiChuc noiDung={gallery.message} />

        {/*
          Nút đặt album lên màn hình chính. Đặt ở trang bìa chứ không phải trong
          từng thư mục: lối tắt luôn mở về trang bìa, nên mời khách lưu ngay ở
          chính trang mà lối tắt sẽ dẫn tới là đúng chỗ nhất.
        */}
        <NutLuuApp tenKhach={title} />

        {/*
          Nút nhận thông báo khi có ảnh mới. Đặt ngay dưới nút lưu app vì trên
          iPhone hai việc này nối nhau: phải cài app ra màn hình chính trước thì
          Apple mới cho xin quyền thông báo. Máy nào chưa làm được thì nút tự
          giấu đi, không hiện một nút bấm mãi không ăn thua.
        */}
        <NutThongBao slug={slug} />

        {/*
          Ít mục thì thu hẹp lưới lại và đặt giữa, thay vì để một thẻ đơn độc
          nằm dạt về góc trái với hai phần ba trang bỏ trống bên phải. Album một
          thư mục là chuyện thường gặp — phần lớn buổi chụp chỉ có một bộ.
        */}
        {/*
          Ghi nhớ khách đã thấy những thư mục nào, để lần sau chỉ thư mục thật
          sự mới mới mang chấm. Ghi trong máy khách, không đụng database.
        */}
        <GhiNhoDaXem
          slug={slug}
          albumIds={tree.albums.map((a) => a.id || ROOT_ALBUM)}
        />

        {tree.albums.length === 0 ? (
          <p className="text-center text-sm text-fg-muted">Thư mục này chưa có ảnh nào.</p>
        ) : (
          /*
            Tu BA thu muc tro len thi dien thoai xep HAI COT, khong phai mot.

            Do that tren album 8 thu muc, man hinh 375px: moi khoi mot cot cao
            573px (rieng anh bia da 447px), ca trang 6.453px — gan TAM man hinh
            chi de xem co nhung thu muc nao. Khach khong the nhin tong quan, phai
            cuon tam lan va tu nho.

            Hai cot ha moi khoi xuong con khoang mot nua chieu cao, tuc ca trang
            gon lai gan mot nua. Anh bia nho di nhung van du nhan ra — no chi
            can tra loi "thu muc nay chup gi", khong phai de ngam.

            MOT hoac HAI thu muc thi giu mot cot: luc do khong co gi de so sanh,
            anh bia lon la thu dang tien.
          */
          <div
            className={`grid gap-x-4 sm:gap-x-7 ${
              tree.albums.length === 1
                ? "mx-auto max-w-sm grid-cols-1 gap-y-12"
                : tree.albums.length === 2
                  ? "mx-auto max-w-3xl grid-cols-1 gap-y-12 sm:grid-cols-2"
                  : "grid-cols-2 gap-y-8 sm:gap-y-12 lg:grid-cols-3"
            }`}
          >
            {tree.albums.map((album) => (
              <div key={album.id || ROOT_ALBUM} className="text-center">
                {/* Nút tải nằm NGOÀI thẻ Link: để bên trong thì bấm tải sẽ nhảy
                    luôn sang trang xem ảnh. */}
                <Link
                  href={`/g/${slug}/${album.id || ROOT_ALBUM}`}
                  className="group block"
                >
                  <div className="skeleton aspect-[3/4] overflow-hidden rounded-sm">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={duongDanAnh(biaCuaMuc(album), 960)}
                      alt={album.name}
                      loading="lazy"
                      className="size-full object-cover transition duration-[900ms] ease-out group-hover:scale-[1.04]"
                    />
                  </div>
                  {/*
                    Co chu theo so thu muc, cung ly do voi so cot: ten dai nhu
                    "File gốc nhà gái" trong o hai cot rong 160px ma de 24px thi
                    tran ba dong. Mot hai thu muc van giu chu to.
                  */}
                  <h2
                    className={`mt-3 font-display font-normal transition group-hover:text-accent sm:mt-5 sm:text-3xl ${
                      tree.albums.length >= 3 ? "text-lg" : "text-2xl"
                    }`}
                  >
                    {album.name}
                    {/* Chấm "Mới" cho thư mục khách chưa từng thấy — xem DauMoi.tsx. */}
                    <DauMoi slug={slug} albumId={album.id || ROOT_ALBUM} />
                  </h2>
                </Link>
                <p className="eyebrow mt-2">{album.photos.length} tấm</p>
                {gallery.allowDownload && (
                  <NutTaiFolder
                    slug={slug}
                    ten={album.name}
                    anh={album.photos.map((p) => ({
                      id: p.id,
                      name: p.name,
                      section: p.section,
                    }))}
                    tongByte={album.photos.reduce((tong, p) => tong + p.size, 0)}
                  />
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      <footer className="border-t border-line py-12 text-center">
        <Logo size="sm" className="mx-auto opacity-60" />
        <p className="eyebrow mt-4">{STUDIO_NAME}</p>
      </footer>

      {/*
        Khung hỏi đáp — cùng một khung với trong thư mục con, để khách bấm ở
        đâu cũng ra đúng bấy nhiêu câu trả lời.
      */}
      <HopHoiDap
        soAnhTrongGoi={gallery.soAnhTrongGoi}
        giaAnhThem={gallery.giaAnhThem}
        choTaiAnh={gallery.allowDownload}
        hanGiuAnh={ngayGon(gallery.expiresAt)}
        goiTungMuc={goiTungMuc}
        anhTang={gallery.anhTang ?? 0}
        chiChinh={gallery.chiChinh ?? false}
      />
    </main>
  );
}
