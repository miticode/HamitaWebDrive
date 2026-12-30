"use client";

import { memo, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useSelection, type ClientList } from "./Selection";
import { useNutBack } from "./nutBack";
import { duongDanAnh } from "@/lib/anhXem";
import {
  coKhayChiaSe,
  laIOS,
  luuQuaThe,
  moKhayChiaSe,
  taiTep,
  taiThang,
} from "./taiAnh";

export type ClientPhoto = {
  id: string;
  name: string;
  width: number | null;
  height: number | null;
};

/** So anh hien them moi lan cuon toi cuoi — bo 765 anh thi dung ve het mot luc. */
const PAGE = 60;

/**
 * Kich thuoc anh khi xem to, tinh theo canh dai.
 *
 * Dien thoai chi hien anh trong khung khoang 400x800 diem anh CSS nen 1440 la
 * du sac net, ma nhe hon 2048 gan mot nua — quan trong khi khach xem bang 4G.
 */
function useViewerSize(): number {
  const [size] = useState(() => {
    if (typeof window === "undefined") return 1440;
    return Math.max(window.innerWidth, window.innerHeight) > 900 ? 2048 : 1440;
  });
  return size;
}

/**
 * Trái tim của nút chọn ảnh — nét rỗng khi chưa chọn, tô đặc khi đã chọn.
 * Hình dạng không đổi giữa hai trạng thái, chỉ độ đậm và màu nền nút đổi.
 *
 * Trước 15/09/2026 bên cạnh còn nút dấu tick ("giữ riêng"); studio bỏ hẳn,
 * chỉ giữ trái tim.
 */
function Icon({ filled }: { filled: boolean }) {
  return (
    <svg
      viewBox="0 0 24 24"
      className="size-[19px]"
      fill={filled ? "currentColor" : "none"}
      stroke="currentColor"
      strokeWidth={filled ? 1 : 1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z" />
    </svg>
  );
}

/** Bao lau thi chu "Da luu" tu mo di. */
const GIU_DA_LUU_MS = 2000;

/**
 * O ghi chu rieng cho mot tam anh trong mot danh sach da chon, vi du
 * "in cỡ 40x60". Chi hien khi anh dang nam trong danh sach do — ghi chu la
 * mot phan cua lua chon, khong co lua chon thi khong co gi de ghi chu vao.
 *
 * Van luu luc roi khoi o nhap (blur) hoac bam Enter — khong luu tren tung
 * phim go, tranh goi may chu lien tuc trong luc khach dang viet.
 *
 * NHUNG PHAI CO NUT XAC NHAN NHIN THAY DUOC. Anh phat hien ngay 27/08/2026:
 * o ghi chu truoc day khong co nut nao ca, ma ngay duoi no la ba nut tron —
 * tim, TICK, tai ve. Khach go xong "Bóp eo", nhin xuong thay dau tick thi hieu
 * do la nut xac nhan ghi chu, bam vao. Hau qua: tam anh bi them vao danh sach
 * "Anh chon" (giu rieng) — mot viec ho khong he dinh lam — trong khi cau hoi
 * that su cua ho ("ghi chu cua minh luu chua?") van khong duoc tra loi.
 *
 * Nut o day luon co mat chu khong hien ra khi go: hien ra moi go thi o nhap
 * bi co lai giua chung, chu dang viet nhay mot cai. Ba trang thai:
 * chua doi (mo, khong bam duoc) · dang doi (sang, moi bam) · vua luu ("Đã lưu").
 */
function OGhiChu({
  photo,
  album,
  list,
}: {
  photo: ClientPhoto;
  album: string;
  list: ClientList;
}) {
  const { noteOf, guiGhiChu, unlocked } = useSelection();
  const banDau = noteOf(list.id, photo.id) ?? "";
  const [nhap, setNhap] = useState(banDau);
  const [daLuu, setDaLuu] = useState(banDau);
  const [vuaLuu, setVuaLuu] = useState(false);
  const hen = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Don hen gio khi khach dong anh to, khong thi setState chay vao com ma.
  useEffect(() => () => {
    if (hen.current) clearTimeout(hen.current);
  }, []);

  /*
    Ô bị gỡ khỏi màn hình lúc lời dặn CHƯA LƯU — khách vuốt sang tấm khác
    (hay đóng khung) khi bàn phím còn mở. Ô biến mất mà không có `blur`, nên
    trước 31/12/2026 lời đang gõ mất trắng. Nay gửi nốt lúc gỡ.
  */
  const conLai = useRef({ nhap, daLuu, unlocked });
  useEffect(() => {
    conLai.current = { nhap, daLuu, unlocked };
  }, [nhap, daLuu, unlocked]);
  const guiRef = useRef(guiGhiChu);
  useEffect(() => {
    guiRef.current = guiGhiChu;
  }, [guiGhiChu]);
  useEffect(
    () => () => {
      const c = conLai.current;
      if (c.unlocked && c.nhap.trim() !== c.daLuu.trim()) {
        guiRef.current(list.id, { id: photo.id, name: photo.name, album }, c.nhap);
      }
    },
    [list.id, photo.id, photo.name, album]
  );

  const coThayDoi = nhap.trim() !== daLuu.trim();

  const luu = () => {
    if (!coThayDoi) return;
    guiGhiChu(list.id, { id: photo.id, name: photo.name, album }, nhap);

    /*
      Chua mo khoa thi guiGhiChu KHONG gui gi ca — no mo hop nhap ma va treo
      thao tac lai cho tới khi khách nhập xong. Bao "Đã lưu" luc do la noi doi
      khach, ma noi doi o day con te hon la khong co nut nao: ho yen tam dong
      may, den ngay in moi biet loi dan khong toi noi.

      Con truong hop gui di roi ma mang hong thi thanh do "Co tam chua luu kip"
      o dau trang tu hien — de cho no lo, khong nhan doi mot loi bao nua.
    */
    if (!unlocked) return;

    setDaLuu(nhap);
    setVuaLuu(true);
    if (hen.current) clearTimeout(hen.current);
    hen.current = setTimeout(() => setVuaLuu(false), GIU_DA_LUU_MS);
  };

  return (
    <div className="flex items-center gap-2">
      <span className="w-14 shrink-0 truncate text-[11px] text-white/45">{list.name}</span>
      <input
        value={nhap}
        onChange={(e) => setNhap(e.target.value)}
        onBlur={luu}
        onKeyDown={(e) => {
          if (e.key !== "Enter") return;
          luu();
          (e.target as HTMLInputElement).blur();
        }}
        onClick={(e) => e.stopPropagation()}
        placeholder="Dặn Hamita điều gì không ạ? Ví dụ: in cỡ 40x60"
        maxLength={300}
        className="min-h-11 min-w-0 flex-1 rounded-full border border-white/20 bg-white/10 px-3.5 text-xs text-white outline-none transition placeholder:text-white/40 focus:border-sky-300 focus:bg-white/15"
      />
      {/*
        onPointerDown chu khong phai onClick: o nhap dang co con tro, bam vao
        nut se lam no mat con tro (blur) TRUOC khi click kip chay — luc do luu()
        da chay o blur roi, nut coi nhu khong con gi de luu va cu bam roi vao
        khoang khong. Bat o pointerdown thi chay truoc blur.
      */}
      <button
        type="button"
        onPointerDown={(e) => {
          e.preventDefault();
          e.stopPropagation();
          luu();
        }}
        onClick={(e) => e.stopPropagation()}
        disabled={!coThayDoi && !vuaLuu}
        aria-label={`Lưu lời dặn cho ${photo.name}`}
        className={`inline-flex min-h-11 shrink-0 items-center gap-1 rounded-full px-3.5 text-xs font-medium transition ${
          vuaLuu
            ? "bg-emerald-500/90 text-white"
            : coThayDoi
              ? "bg-white text-black"
              : "bg-white/10 text-white/35"
        }`}
      >
        {vuaLuu ? (
          <>
            <svg
              viewBox="0 0 24 24"
              aria-hidden
              className="size-3.5"
              fill="none"
              stroke="currentColor"
              strokeWidth="3"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M20 6.5 9.2 17.3 4 12.1" />
            </svg>
            Đã lưu
          </>
        ) : (
          "Lưu"
        )}
      </button>
    </div>
  );
}

function GhiChuAnh({ photo, album }: { photo: ClientPhoto; album: string }) {
  const { lists, isSelected } = useSelection();
  const coChon = lists.filter((l) => isSelected(l.id, photo.id));

  if (coChon.length === 0) return null;

  return (
    /*
      max-w-sm chu khong phai max-w-xs: hang nay gio phai chua them nut "Luu"
      (~49px) ben canh o nhap. Giu nguyen be rong cu thi o nhap co lai con
      chua day 200px — khach go loi dan dai mot chut la khong doc lai duoc
      minh vua viet gi.
    */
    <div className="mb-3 flex w-full max-w-sm flex-col gap-1.5 thap:mb-0" onClick={(e) => e.stopPropagation()}>
      {coChon.map((list) => (
        <OGhiChu key={`${photo.id}:${list.id}`} photo={photo} album={album} list={list} />
      ))}
    </div>
  );
}

function SelectButtons({
  photo,
  album,
  size = "sm",
}: {
  photo: ClientPhoto;
  album: string;
  size?: "sm" | "lg";
}) {
  const { lists, isSelected, toggle } = useSelection();

  return (
    /*
      Nut 44px la muc toi thieu cua ca Apple lan Google cho mot nut cham — do
      that ngay 27/08/2026 tren man hinh 375px, dau ngon tay nguoi lon rong
      45-57px. Truoc 15/09/2026 canh nut tim con nut tick ("giu rieng"), hai y
      nghia nguoc nhau nen phai dat cach xa; studio da bo tick, chi con tim.
    */
    <div className={size === "lg" ? "flex gap-4" : "flex gap-3"}>
      {lists.map((list) => {
        const on = isSelected(list.id, photo.id);
        return (
          <button
            key={list.id}
            type="button"
            title={list.name}
            aria-label={`${list.name}: ${photo.name}`}
            aria-pressed={on}
            onClick={(e) => {
              e.stopPropagation();
              toggle(list.id, { id: photo.id, name: photo.name, album });
            }}
            className={[
              "grid place-items-center rounded-full backdrop-blur-sm transition duration-200 active:scale-90",
              size === "lg" ? "size-14" : "size-11",
              on
                ? "bg-rose-500 text-white shadow-lg"
                : "bg-black/35 text-white/90 hover:bg-black/65 hover:text-white",
            ].join(" ")}
          >
            <Icon filled={on} />
          </button>
        );
      })}
    </div>
  );
}

/**
 * Mot o anh trong luoi.
 * Tach rieng va boc memo de khi mo/dong anh to hay cuon them, ca tram o con lai
 * khong phai ve lai.
 */
const GridPhoto = memo(function GridPhoto({
  photo,
  album,
  chosen,
  onOpen,
}: {
  photo: ClientPhoto;
  album: string;
  chosen: boolean;
  onOpen: (photo: ClientPhoto) => void;
}) {
  const [loaded, setLoaded] = useState(false);
  /*
    Tỉ lệ ngang/dọc của tấm, kẹp trong [0,5; 2,2]: ảnh toàn cảnh siêu dài mà để
    nguyên thì chiếm trọn một hàng và bị ép thấp tè. Thiếu kích thước thì coi là
    ảnh dọc 3:4 — loại phổ biến nhất trong album cưới.
  */
  const tiLe =
    photo.width && photo.height ? Math.min(2.2, Math.max(0.5, photo.width / photo.height)) : 0.75;

  return (
    <figure
      data-anh={photo.id}
      className={`group relative overflow-hidden rounded-sm ${loaded ? "" : "skeleton"}`}
      /*
        Hàng đều kiểu Gump / Google Photos: mỗi tấm giãn theo tỉ lệ của nó
        (flex-grow = tỉ lệ) quanh một chiều cao chuẩn --h, nên mọi tấm trong một
        hàng cao bằng nhau và không tấm nào bị xén.
      */
      style={{ flexGrow: tiLe, flexBasis: `calc(var(--h) * ${tiLe})`, aspectRatio: String(tiLe) }}
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={duongDanAnh(photo.id, 640)}
        alt={photo.name}
        loading="lazy"
        decoding="async"
        onLoad={() => setLoaded(true)}
        onClick={() => onOpen(photo)}
        className={`size-full cursor-zoom-in object-cover transition-opacity duration-500 ${
          loaded ? "opacity-100" : "opacity-0"
        }`}
      />

      {/* Vien danh dau anh da chon — luot qua luoi la biet ngay da tim tam nao. */}
      {chosen && (
        <span
          aria-hidden
          className="pointer-events-none absolute inset-0 rounded-sm ring-2 ring-accent ring-inset"
        />
      )}

      {/* Phu mo dan tu duoi len de nut nut noi ro tren anh sang mau. */}
      <div className="pointer-events-none absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-black/35 to-transparent opacity-0 transition-opacity duration-200 group-hover:opacity-100 max-sm:opacity-100" />

      <div className="absolute right-2 bottom-2 transition-opacity duration-200 sm:opacity-0 sm:group-hover:opacity-100 sm:group-focus-within:opacity-100">
        <SelectButtons photo={photo} album={album} />
      </div>
    </figure>
  );
});

export function PhotoGrid({ photos, album }: { photos: ClientPhoto[]; album: string }) {
  const { filter, selectedIdsOf, lists, isSelected } = useSelection();

  const visible = useMemo(() => {
    if (!filter) return photos;
    const ids = selectedIdsOf(filter);
    return photos.filter((p) => ids.has(p.id));
  }, [photos, filter, selectedIdsOf]);

  const [shown, setShown] = useState(PAGE);
  const sentinel = useRef<HTMLDivElement>(null);
  const [openPhoto, setOpenPhoto] = useState<ClientPhoto | null>(null);

  /*
    Doi bo loc thi dem lai tu dau, khong thi dang loc 12 anh ma van bao "tai them".

    Chinh thang trong luot ve chu khong qua useEffect: lam bang effect thi khach
    thay mot nhip luoi cu (so anh cua bo loc truoc) roi moi nhay ve dung, va
    React phai ve lai hai lan cho mot cu bam. So voi lan ve truoc la cach React
    khuyen dung cho viec "dat lai state khi mot gia tri dau vao doi".
  */
  const [locTruoc, setLocTruoc] = useState(filter);
  if (filter !== locTruoc) {
    setLocTruoc(filter);
    setShown(PAGE);
  }

  useEffect(() => {
    const node = sentinel.current;
    if (!node) return;
    const io = new IntersectionObserver(
      (entries) => {
        if (entries[0].isIntersecting) setShown((n) => n + PAGE);
      },
      { rootMargin: "600px" } // tai truoc khi khach cuon toi, cho lien mach
    );
    io.observe(node);
    return () => io.disconnect();
  }, [visible.length]);

  const openIndex = openPhoto ? visible.findIndex((p) => p.id === openPhoto.id) : -1;
  const onOpen = useCallback((photo: ClientPhoto) => setOpenPhoto(photo), []);

  /*
    ĐÓNG KHUNG XEM THÌ VỀ ĐÚNG TẤM VỪA XEM — anh báo 31/12/2026: khách mở một
    tấm, lướt qua rất nhiều tấm khác rồi bấm ✕, lưới vẫn đứng ở chỗ tấm ĐẦU
    TIÊN họ mở, phải tự cuộn đi tìm.

    Tấm cuối có thể chưa được vẽ (lưới chỉ vẽ dần mỗi lượt 60 tấm, khung xem
    thì lướt được cả bộ) — nên nới số tấm đã vẽ cho tới nó trước, rồi cuộn
    sau khi khung đã đóng hẳn. Tấm đó đã nằm trong màn hình thì để yên.
  */
  const cuonVe = useRef<string | null>(null);
  const dong = useCallback(() => {
    if (openPhoto) {
      cuonVe.current = openPhoto.id;
      const i = visible.findIndex((p) => p.id === openPhoto.id);
      if (i >= 0) setShown((n) => Math.max(n, (Math.floor(i / PAGE) + 1) * PAGE));
    }
    setOpenPhoto(null);
  }, [openPhoto, visible]);
  useEffect(() => {
    if (openPhoto || !cuonVe.current) return;
    const id = cuonVe.current;
    const el = document.querySelector<HTMLElement>(`[data-anh="${CSS.escape(id)}"]`);
    if (!el) return;
    cuonVe.current = null;
    const r = el.getBoundingClientRect();
    if (r.top >= 70 && r.bottom <= window.innerHeight - 20) return;
    el.scrollIntoView({ block: "center" });
  }, [openPhoto, shown]);

  /*
    BẤM TẢI LẠI THÌ VỀ ĐÚNG CHỖ CŨ — anh báo 31/12/2026: đang xem (lưới cuộn
    sâu, hoặc đang mở một tấm) mà bấm tải lại thì về đầu trang.

    Trình duyệt tự cuộn về vị trí cũ không được: sau khi tải lại lưới mới vẽ
    60 tấm đầu, chỗ cũ chưa tồn tại. Nên tự ghi tấm đang xem vào
    `sessionStorage` (chỉ sống trong tab đó — đóng tab mở link mới thì vẫn
    bắt đầu từ đầu như thường), lúc mở lại thì vẽ lưới tới tấm đó, cuộn nó về
    đúng độ cao cũ, và nếu lúc ấy đang mở khung xem thì mở lại đúng tấm.
  */
  const khoaNho = useRef("");
  const veCho = useRef<{ id: string; top: number } | null>(null);
  const [daKhoiPhuc, setDaKhoiPhuc] = useState(false);
  useEffect(() => {
    if (daKhoiPhuc) return;
    const khoa = `hamita-xem:${location.pathname}`;
    khoaNho.current = khoa;
    let nho: { id?: string; mo?: boolean; top?: number } | null = null;
    try {
      nho = JSON.parse(sessionStorage.getItem(khoa) ?? "null");
    } catch {}
    const i = nho?.id ? visible.findIndex((p) => p.id === nho.id) : -1;
    /* eslint-disable react-hooks/set-state-in-effect -- đọc sessionStorage chỉ làm được sau khi lên máy khách, một lần */
    setDaKhoiPhuc(true);
    if (i < 0 || !nho) return;
    setShown((n) => Math.max(n, (Math.floor(i / PAGE) + 1) * PAGE));
    if (nho.mo) {
      cuonVe.current = visible[i].id;
      setOpenPhoto(visible[i]);
    } else {
      veCho.current = { id: visible[i].id, top: nho.top ?? 120 };
    }
    /* eslint-enable react-hooks/set-state-in-effect */
  }, [daKhoiPhuc, visible]);
  useEffect(() => {
    const cho = veCho.current;
    if (!cho) return;
    const el = document.querySelector<HTMLElement>(`[data-anh="${CSS.escape(cho.id)}"]`);
    if (!el) return;
    veCho.current = null;
    window.scrollTo(0, el.getBoundingClientRect().top + window.scrollY - cho.top);
  }, [shown, daKhoiPhuc]);

  /* Ghi lại: đang mở khung thì nhớ tấm đang xem; đang lướt lưới thì nhớ tấm ở đầu màn hình. */
  useEffect(() => {
    if (!daKhoiPhuc || !khoaNho.current) return;
    const ghi = (v: { id: string; mo: boolean; top?: number }) => {
      try {
        sessionStorage.setItem(khoaNho.current, JSON.stringify(v));
      } catch {}
    };
    if (openPhoto) {
      ghi({ id: openPhoto.id, mo: true });
      return;
    }
    let hen: ReturnType<typeof setTimeout> | undefined;
    const doc = () => {
      const fig = document
        .elementFromPoint(window.innerWidth / 2, 140)
        ?.closest<HTMLElement>("figure[data-anh]");
      if (fig?.dataset.anh) ghi({ id: fig.dataset.anh, mo: false, top: Math.round(fig.getBoundingClientRect().top) });
      else if (window.scrollY < 200) {
        try {
          sessionStorage.removeItem(khoaNho.current);
        } catch {}
      }
    };
    const khiCuon = () => {
      clearTimeout(hen);
      hen = setTimeout(doc, 250);
    };
    /* Vừa đóng khung: chờ lưới cuộn về tấm vừa xem rồi mới ghi. */
    hen = setTimeout(doc, 400);
    window.addEventListener("scroll", khiCuon, { passive: true });
    return () => {
      clearTimeout(hen);
      window.removeEventListener("scroll", khiCuon);
    };
  }, [openPhoto, daKhoiPhuc]);

  if (visible.length === 0) {
    return (
      <div className="py-24 text-center">
        <p className="font-display text-2xl">Ở đây chưa có tấm nào ạ</p>
        <p className="mt-2 text-sm text-fg-muted">
          {filter
            ? "Anh chị bỏ bộ lọc ở trên để xem lại trọn bộ nhé."
            : "Hamita sẽ thả ảnh vào đây sớm thôi ạ."}
        </p>
      </div>
    );
  }

  return (
    <>
      {/*
        XẾP THEO HÀNG, không theo cột báo (sửa 19/09/2026, anh báo "ảnh sắp xếp
        lộn xộn, lướt tới ảnh mới thì bị reload mất ảnh").

        Bản cũ dùng `columns-*`: ảnh chảy DỌC hết cột một rồi mới sang cột hai,
        nên đọc từ trái sang phải thấy thứ tự nhảy lung tung — đo 6 tấm đầu nằm
        chồng cả trong cột trái. Tệ hơn, mỗi lần cuộn tới đáy và tải thêm 60 tấm,
        trình duyệt CHIA LẠI toàn bộ cột: đo tấm thứ 30 đang xem ở (334, 4372)
        bị đẩy sang (24, 8409) — biến khỏi màn hình, khách tưởng trang tải lại.

        Hàng flex-wrap thì thứ tự đúng tên file, trái→phải rồi xuống dòng, và
        ảnh tải thêm chỉ NỐI THÊM hàng bên dưới; hàng đã có không xê dịch. Phần
        tử giả cuối cùng (flex-grow rất lớn) nuốt chỗ trống của hàng lẻ cuối,
        không để 1–2 tấm cuối bị kéo to bè ra.
      */}
      <div className="flex flex-wrap gap-2 [--h:170px] after:grow-[999] after:content-[''] sm:gap-3 sm:[--h:220px] lg:[--h:260px]">
        {visible.slice(0, shown).map((p) => (
          <GridPhoto
            key={p.id}
            photo={p}
            album={album}
            chosen={lists.some((l) => isSelected(l.id, p.id))}
            onOpen={onOpen}
          />
        ))}
      </div>

      {shown < visible.length && (
        <div ref={sentinel} className="eyebrow py-12 text-center">
          Đang tải thêm… {shown}/{visible.length}
        </div>
      )}

      <ScrollTop />

      {openIndex >= 0 && (
        <Lightbox
          photos={visible}
          album={album}
          index={openIndex}
          onIndex={(i) => setOpenPhoto(visible[i] ?? null)}
          onClose={dong}
        />
      )}
    </>
  );
}

/** Nut ve dau trang — bo 700 anh cuon xuong sau thi vuot len rat met. */
function ScrollTop() {
  const [hien, setHien] = useState(false);

  useEffect(() => {
    const onScroll = () => setHien(window.scrollY > 1600);
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  if (!hien) return null;

  return (
    <button
      type="button"
      onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
      aria-label="Về đầu trang"
      className="fixed right-4 bottom-4 z-20 grid size-11 place-items-center rounded-full border border-line-strong bg-bg-raised/90 text-fg-muted shadow-[var(--shadow-soft)] backdrop-blur transition hover:text-accent sm:right-6 sm:bottom-6"
    >
      <svg viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
        <path d="M12 19V5m0 0-6 6m6-6 6 6" />
      </svg>
    </button>
  );
}

/*
  PHÓNG TO ẢNH TRONG KHUNG XEM — anh báo 31/12/2026 sau khi tự xem trên điện
  thoại: "zoom vào nhiều thì bị nhảy sang tấm tiếp theo và ngược lại", và
  "zoom lên thấy mờ, mặc dù ảnh tải về máy thì nét".

  Gốc của lỗi nhảy tấm: khung xem KHÔNG có chức năng phóng to nào — khách chụm
  hai ngón là trình duyệt phóng to CẢ TRANG, còn khung thì vẫn nghe vuốt bằng
  đúng một phép so: ngón đầu tiên đặt xuống và nhấc lên lệch nhau quá 45px là
  chuyển tấm. Chụm hai ngón, hay kéo một ngón để xem góc ảnh đã phóng, đều
  thoả phép so đó.

  Nay khung tự lo phóng to (`touch-action: none` + chặn cử chỉ của trình
  duyệt), và luật vuốt chặt lại:
    - chỉ VUỐT khi ảnh đang ở cỡ vừa khung, cả cú chạm chỉ một ngón, và đi
      ngang rõ rệt (ngang > 1,5 lần dọc);
    - ảnh đang phóng to thì một ngón là KÉO ảnh, không bao giờ chuyển tấm;
    - đã có lúc hai ngón trong cú chạm thì nhấc tay ra cũng không chuyển tấm.
  Chạm hai lần: phóng 2,5 lần ngay chỗ chạm, chạm hai lần nữa là về.

  Mờ: điện thoại xem bản 1440px (nhẹ, 132KB) — phóng 2–3 lần là thiếu điểm
  ảnh. Phóng to thì khung xin thêm một bản lớn và đè lên khi về tới:
    - 4096px (~700KB) nếu cạnh dài ảnh gốc LỚN HƠN 4096 — anh duyệt thêm cỡ
      này 31/12/2026 ("khách xem thấy không nét bị vỡ sẽ ảnh hưởng tới tiệm");
    - còn lại 2048px. Xin bằng/lớn hơn gốc thì Google trả nguyên file gốc
      nặng hàng chục MB (nguyên tắc 6), nên không xin 4096 cho ảnh nhỏ hơn.
*/
const PHONG_TOI_DA = 4;
const PHONG_CHAM_DOI = 2.5;

function coKhiPhong(photo: ClientPhoto): number {
  const canhDai = Math.max(photo.width ?? 0, photo.height ?? 0);
  return canhDai > 4096 ? 4096 : 2048;
}

function KhungAnh({ photo, size, go }: { photo: ClientPhoto; size: number; go: (d: number) => void }) {
  const goc = useRef<HTMLDivElement>(null);
  const lop = useRef<HTMLDivElement>(null);
  const [ready, setReady] = useState(false);
  const [phongTo, setPhongTo] = useState(false);
  const [xinTo, setXinTo] = useState(false);
  const [toOk, setToOk] = useState(false);
  const goRef = useRef(go);
  useEffect(() => {
    goRef.current = go;
  }, [go]);
  const tiLe = photo.width && photo.height ? photo.width / photo.height : null;

  useEffect(() => {
    const el = goc.current;
    if (!el) return;
    /* Vị trí hiện tại của ảnh: cỡ phóng và độ dời so với giữa khung. */
    const st = { s: 1, x: 0, y: 0 };
    /*
      Vị trí đã CHỐT vào kích thước thật của lớp ảnh (xem `chot`).

      VÌ SAO PHẢI CHỐT (anh báo 31/12: tải bản 4096 về rồi mà phóng to vẫn
      mờ): `transform: scale()` không vẽ lại ảnh — trình duyệt vẽ lớp ảnh MỘT
      lần ở cỡ vừa màn hình (~1125 điểm ảnh ngang trên iPhone) rồi kéo giãn
      chính bức đã vẽ đó. Safari còn giải mã ảnh lớn theo cỡ được vẽ, nên bản
      4096 cũng bị thu về ~1125 trước khi bị giãn. Nguồn nét mấy cũng mờ.

      Nên chỉ dùng `scale` LÚC NGÓN TAY ĐANG CỬ ĐỘNG (cho mượt); nhấc tay là
      đặt thẳng width/height/left/top của lớp ảnh theo cỡ đang xem, bỏ
      transform — trình duyệt vẽ lại ảnh ở đúng cỡ, hết mờ. Cử động kế tiếp
      dùng transform TƯƠNG ĐỐI so với vị trí đã chốt, nên không giật.
    */
    const c = { s: 1, x: 0, y: 0 };
    let hen: ReturnType<typeof setTimeout> | undefined;
    type CheDo = "khong" | "vuot" | "keo" | "chum";
    let cheDo: CheDo = "khong";
    let haiNgon = false;
    let diXa = false;
    let bd = { x: 0, y: 0, t: 0 };
    let mx0 = 0;
    let my0 = 0;
    let d0 = 1;
    let s0 = 1;
    let x0 = 0;
    let y0 = 0;
    let chamTruoc = { t: 0, x: 0, y: 0 };

    const khung = () => {
      const r = el.getBoundingClientRect();
      return { cx: r.left + r.width / 2, cy: r.top + r.height / 2, w: r.width, h: r.height };
    };
    /* Không cho kéo ảnh trôi khỏi khung: mép ảnh dừng ở mép khung. */
    const gioiHan = (s: number, x: number, y: number) => {
      const { w, h } = khung();
      const tl = tiLe ?? w / h;
      const aw = Math.min(w, h * tl);
      const ah = Math.min(h, w / tl);
      const bx = Math.max(0, (aw * s - w) / 2);
      const by = Math.max(0, (ah * s - h) / 2);
      return { x: Math.max(-bx, Math.min(bx, x)), y: Math.max(-by, Math.min(by, y)) };
    };
    const chot = () => {
      clearTimeout(hen);
      hen = undefined;
      const l = lop.current;
      if (!l) return;
      l.style.transition = "none";
      l.style.transform = "";
      if (st.s === 1 && st.x === 0 && st.y === 0) {
        l.style.width = l.style.height = l.style.left = l.style.top = "";
      } else {
        const { w, h } = khung();
        l.style.width = `${w * st.s}px`;
        l.style.height = `${h * st.s}px`;
        l.style.left = `${(w - w * st.s) / 2 + st.x}px`;
        l.style.top = `${(h - h * st.s) / 2 + st.y}px`;
      }
      c.s = st.s;
      c.x = st.x;
      c.y = st.y;
    };
    /* muot = nhả tay: trượt êm tới chỗ, rồi chốt vào kích thước thật. */
    const ve = (muot: boolean) => {
      const l = lop.current;
      if (!l) return;
      const k = st.s / c.s;
      const tx = st.x - c.x;
      const ty = st.y - c.y;
      l.style.transition = muot ? "transform 220ms ease-out" : "none";
      l.style.transform = k === 1 && tx === 0 && ty === 0 ? "" : `translate3d(${tx}px, ${ty}px, 0) scale(${k})`;
      clearTimeout(hen);
      if (muot) hen = setTimeout(chot, 240);
      const to = st.s > 1.05;
      setPhongTo(to);
      if (to) setXinTo(true);
    };
    /* Xoay máy: khung đổi cỡ, số đã chốt theo khung cũ — đưa về vừa khung. */
    const doiCo = () => {
      st.s = 1;
      st.x = 0;
      st.y = 0;
      chot();
      setPhongTo(false);
    };
    const mocMoi = (t: Touch) => {
      bd = { x: t.clientX, y: t.clientY, t: Date.now() };
      x0 = st.x;
      y0 = st.y;
    };

    const batDau = (e: TouchEvent) => {
      /* Ngón mới đặt xuống giữa lúc ảnh đang trượt về chỗ: chốt ngay cho khớp. */
      if (hen) chot();
      if (e.touches.length >= 2) {
        e.preventDefault();
        haiNgon = true;
        cheDo = "chum";
        const [a, b] = [e.touches[0], e.touches[1]];
        const { cx, cy } = khung();
        d0 = Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY) || 1;
        mx0 = (a.clientX + b.clientX) / 2 - cx;
        my0 = (a.clientY + b.clientY) / 2 - cy;
        s0 = st.s;
        x0 = st.x;
        y0 = st.y;
        return;
      }
      if (e.touches.length === 1 && cheDo !== "chum") {
        diXa = false;
        mocMoi(e.touches[0]);
        cheDo = st.s > 1.01 ? "keo" : "vuot";
      }
    };

    const di = (e: TouchEvent) => {
      /* Mọi cử động trong khung là của khung — không để trình duyệt cuộn hay phóng cả trang. */
      e.preventDefault();
      if (cheDo === "chum" && e.touches.length >= 2) {
        const [a, b] = [e.touches[0], e.touches[1]];
        const { cx, cy } = khung();
        const d = Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY);
        const s = Math.max(0.8, Math.min(PHONG_TOI_DA, (s0 * d) / d0));
        const k = s / s0;
        /* Điểm ảnh nằm giữa hai ngón lúc đặt xuống thì luôn nằm giữa hai ngón. */
        st.s = s;
        st.x = (a.clientX + b.clientX) / 2 - cx - (mx0 - x0) * k;
        st.y = (a.clientY + b.clientY) / 2 - cy - (my0 - y0) * k;
        ve(false);
        return;
      }
      if (e.touches.length !== 1) return;
      const t = e.touches[0];
      const dx = t.clientX - bd.x;
      const dy = t.clientY - bd.y;
      if (Math.abs(dx) > 8 || Math.abs(dy) > 8) diXa = true;
      if (cheDo === "keo") {
        const g = gioiHan(st.s, x0 + dx, y0 + dy);
        st.x = g.x;
        st.y = g.y;
        ve(false);
      }
    };

    const xong = (e: TouchEvent) => {
      if (cheDo === "chum") {
        if (e.touches.length >= 2) return;
        if (e.touches.length === 1) {
          /* Nhấc một ngón, còn một ngón: đi tiếp bằng kéo, lấy ngón còn lại làm mốc. */
          mocMoi(e.touches[0]);
          cheDo = "keo";
          diXa = true;
          return;
        }
      }
      if (e.touches.length > 0) return;
      const t = e.changedTouches[0];
      const bayGio = Date.now();

      if (cheDo === "vuot" && !haiNgon && t) {
        const dx = t.clientX - bd.x;
        const dy = t.clientY - bd.y;
        if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.5 && bayGio - bd.t < 800) {
          cheDo = "khong";
          goRef.current(dx < 0 ? 1 : -1);
          return;
        }
      }

      if (t && !diXa && !haiNgon && bayGio - bd.t < 300) {
        if (bayGio - chamTruoc.t < 320 && Math.hypot(t.clientX - chamTruoc.x, t.clientY - chamTruoc.y) < 30) {
          chamTruoc = { t: 0, x: 0, y: 0 };
          e.preventDefault();
          if (st.s > 1.05) {
            st.s = 1;
            st.x = 0;
            st.y = 0;
          } else {
            const { cx, cy } = khung();
            const px = t.clientX - cx;
            const py = t.clientY - cy;
            const g = gioiHan(PHONG_CHAM_DOI, -px * (PHONG_CHAM_DOI - 1), -py * (PHONG_CHAM_DOI - 1));
            st.s = PHONG_CHAM_DOI;
            st.x = g.x;
            st.y = g.y;
          }
          ve(true);
          cheDo = "khong";
          return;
        }
        chamTruoc = { t: bayGio, x: t.clientX, y: t.clientY };
      }

      /* Nhả tay: nhỏ hơn khung thì bật về vừa khung, to thì kéo mép về sát khung. */
      if (st.s < 1.05) {
        st.s = 1;
        st.x = 0;
        st.y = 0;
      } else {
        const g = gioiHan(st.s, st.x, st.y);
        st.x = g.x;
        st.y = g.y;
      }
      ve(true);
      cheDo = "khong";
      haiNgon = false;
    };

    /* Safari trên iPhone có cử chỉ phóng riêng, không qua touchmove — chặn luôn. */
    const chanCuChi = (e: Event) => e.preventDefault();
    const tuyChon = { passive: false } as const;
    el.addEventListener("touchstart", batDau, tuyChon);
    el.addEventListener("touchmove", di, tuyChon);
    el.addEventListener("touchend", xong, tuyChon);
    el.addEventListener("touchcancel", xong, tuyChon);
    el.addEventListener("gesturestart", chanCuChi, tuyChon);
    window.addEventListener("resize", doiCo);
    return () => {
      clearTimeout(hen);
      window.removeEventListener("resize", doiCo);
      el.removeEventListener("touchstart", batDau);
      el.removeEventListener("touchmove", di);
      el.removeEventListener("touchend", xong);
      el.removeEventListener("touchcancel", xong);
      el.removeEventListener("gesturestart", chanCuChi);
    };
  }, [tiLe]);

  const coTo = coKhiPhong(photo);
  const canTo = xinTo && size < coTo;

  return (
    <div ref={goc} className="absolute inset-0 overflow-hidden" style={{ touchAction: "none" }}>
      <div ref={lop} className="absolute inset-0">
        {/* Ảnh nhỏ của lưới đã nằm sẵn trong bộ nhớ trình duyệt — hiện tức khắc
            làm nền tạm, khách không phải nhìn màn hình đen. */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={duongDanAnh(photo.id, 640)}
          alt=""
          aria-hidden
          draggable={false}
          onClick={(e) => e.stopPropagation()}
          className={`absolute inset-0 size-full object-contain blur-[6px] transition-[opacity,visibility] duration-300 ${
            ready ? "invisible opacity-0" : "opacity-100"
          }`}
        />
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={duongDanAnh(photo.id, size)}
          alt={photo.name}
          draggable={false}
          onLoad={() => setReady(true)}
          onClick={(e) => e.stopPropagation()}
          className={`absolute inset-0 size-full object-contain transition-[opacity,visibility] duration-200 ${
            ready ? "opacity-100" : "opacity-0"
          } ${canTo && toOk ? "invisible" : ""}`}
        />
        {canTo && (
          /* eslint-disable-next-line @next/next/no-img-element */
          <img
            src={duongDanAnh(photo.id, coTo)}
            alt=""
            aria-hidden
            draggable={false}
            onLoad={() => setToOk(true)}
            onClick={(e) => e.stopPropagation()}
            className={`absolute inset-0 size-full object-contain transition-opacity duration-200 ${
              toOk ? "opacity-100" : "opacity-0"
            }`}
          />
        )}
      </div>
      {phongTo && (
        <p className="pointer-events-none absolute inset-x-0 bottom-2 text-center text-[11px] text-white/45">
          Chạm hai lần để thu về
        </p>
      )}
    </div>
  );
}

function Lightbox({
  photos,
  album,
  index,
  onIndex,
  onClose,
}: {
  photos: ClientPhoto[];
  album: string;
  index: number;
  onIndex: (i: number) => void;
  onClose: () => void;
}) {
  const { allowDownload, loiLuc } = useSelection();
  const photo = photos[index];
  const size = useViewerSize();

  /* Nút Back của điện thoại đóng khung xem, không rời album (nutBack.ts). */
  useNutBack(true, onClose);

  /*
    Lưu hỏng (mạng chập chờn) mà khách đang ở trong khung xem thì dải báo đỏ
    trên thanh đầu trang bị khung che mất — soát 31/12/2026: thả tim trong
    khung, lưu hỏng, tim tự tắt mà không một lời nào. Nên báo ngay trong khung,
    vài giây. Chỉ báo lỗi xảy ra SAU khi mở khung.
  */
  const [loiDaThay, setLoiDaThay] = useState(loiLuc);
  const hienLoi = loiLuc > 0 && loiLuc !== loiDaThay;
  useEffect(() => {
    if (!hienLoi) return;
    const t = setTimeout(() => setLoiDaThay(loiLuc), 6000);
    return () => clearTimeout(t);
  }, [hienLoi, loiLuc]);

  /*
    Chạm nền đen để đóng chỉ dành cho CHUỘT. Trên điện thoại, ảnh ngang chỉ
    chiếm khúc giữa, trên dưới toàn nền đen: khách chạm hai lần vào đó định
    phóng to thì cú đầu đóng khung, cú sau rơi xuống lưới và MỞ TẤM KHÁC.
  */
  const chamLuc = useRef(0);

  const go = useCallback(
    (delta: number) => {
      const next = index + delta;
      if (next >= 0 && next < photos.length) onIndex(next);
    },
    [index, photos.length, onIndex]
  );

  /*
    Tải trước tấm kế tiếp và tấm trước đó.
    Đây là thứ quyết định cảm giác nhanh chậm: khách bấm sang ảnh sau thì ảnh
    đã tải xong từ lúc họ còn đang xem ảnh này, hiện ra tức thì.
  */
  useEffect(() => {
    for (const near of [index + 1, index - 1, index + 2]) {
      const p = photos[near];
      if (!p) continue;
      const img = new window.Image();
      img.src = duongDanAnh(p.id, size);
    }
  }, [index, photos, size]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      /*
        Đang gõ lời dặn (hay mã) thì phím là của ô nhập: mũi tên dời con trỏ
        chứ không chuyển tấm — soát 31/12/2026 bấm mũi tên trong ô dặn là
        nhảy sang tấm sau, lời đang gõ dở mất luôn. Esc chỉ thôi gõ.
      */
      const dich = e.target as HTMLElement | null;
      if (dich && (dich.tagName === "INPUT" || dich.tagName === "TEXTAREA" || dich.isContentEditable)) {
        if (e.key === "Escape") dich.blur();
        return;
      }
      if (e.key === "Escape") onClose();
      if (e.key === "ArrowLeft") go(-1);
      if (e.key === "ArrowRight") go(1);
    };
    window.addEventListener("keydown", onKey);

    // Khoá cuộn nền phía sau khi đang xem ảnh to.
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = previous;
    };
  }, [go, onClose]);

  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-[#0d0b0a] select-none">
      <header className="flex items-center justify-between gap-4 px-4 py-3 sm:px-6 thap:absolute thap:inset-x-0 thap:top-0 thap:z-10 thap:bg-gradient-to-b thap:from-black/70 thap:py-1.5">
        <div className="min-w-0">
          <p className="text-sm text-white/85 tabular-nums">
            {index + 1} <span className="text-white/35">/ {photos.length}</span>
          </p>
          <p className="truncate text-[11px] tracking-wider text-white/35 uppercase">
            {photo.name}
          </p>
        </div>
        <button
          onClick={onClose}
          aria-label="Đóng"
          className="grid size-11 shrink-0 place-items-center rounded-full text-xl text-white/60 transition hover:bg-white/10 hover:text-white"
        >
          ✕
        </button>
      </header>

      <div
        className="relative flex min-h-0 flex-1 items-center justify-center"
        onTouchStart={() => {
          chamLuc.current = Date.now();
        }}
        onClick={() => {
          if (Date.now() - chamLuc.current < 800) return;
          onClose();
        }}
      >
        {/* Khoá theo tấm: sang tấm khác là khung mới, mức phóng to tự về ban đầu. */}
        <KhungAnh key={photo.id} photo={photo} size={size} go={go} />

        {index > 0 && (
          <button
            onClick={(e) => {
              e.stopPropagation();
              go(-1);
            }}
            aria-label="Ảnh trước"
            className="absolute left-1 grid size-12 place-items-center rounded-full text-3xl text-white/50 transition hover:bg-white/10 hover:text-white sm:left-6"
          >
            ‹
          </button>
        )}
        {index < photos.length - 1 && (
          <button
            onClick={(e) => {
              e.stopPropagation();
              go(1);
            }}
            aria-label="Ảnh sau"
            className="absolute right-1 grid size-12 place-items-center rounded-full text-3xl text-white/50 transition hover:bg-white/10 hover:text-white sm:right-6"
          >
            ›
          </button>
        )}
      </div>

      <footer className="flex flex-col items-center px-4 pt-3 pb-[max(1.5rem,env(safe-area-inset-bottom))] thap:absolute thap:inset-x-0 thap:bottom-0 thap:z-10 thap:flex-row thap:justify-center thap:gap-3 thap:bg-gradient-to-t thap:from-black/70 thap:pt-6 thap:pb-[max(0.5rem,env(safe-area-inset-bottom))]">
        {hienLoi && (
          <p role="alert" className="mb-2 rounded-full bg-red-500/90 px-3 py-1 text-center text-xs text-white thap:mb-0">
            Tấm vừa rồi chưa lưu kịp — anh chị xem lại mạng rồi bấm lại giúp Hamita nhé
          </p>
        )}
        <GhiChuAnh photo={photo} album={album} />
        <div className="flex items-center justify-center gap-4">
          <SelectButtons photo={photo} album={album} size="lg" />
          {allowDownload && <NutTai key={photo.id} photo={photo} />}
        </div>
      </footer>
    </div>
  );
}

type TrangThaiTai = "san-sang" | "dang-tai" | "cho-cham" | "loi";

/**
 * Nút tải ảnh.
 *
 * Trên iPhone, trang web không có quyền ghi thẳng vào app Ảnh. Thứ gần nhất là
 * mở khay chia sẻ của máy để khách bấm "Lưu vào Ảnh" — một chạm, thay vì phải
 * mở ảnh ra rồi nhấn giữ như trước.
 *
 * Máy tính và Android đi thẳng cách tải thường, ảnh vào thư mục Tải xuống.
 *
 * Điều kiện `laIOS()` dưới đây là BẮT BUỘC, đừng gỡ. Chrome trên Windows CÓ
 * khay chia sẻ kèm tệp, nên bản cũ chỉ hỏi "máy có khay không" đã khiến nút
 * tải trên máy bàn mở ra bảng "Share using: Nearby Sharing, Paint, Discord…"
 * thay vì tải file — anh gặp thật ngày 07/09/2026. Xem chú thích đầy đủ ở
 * `giaoTepChoKhach` trong `taiAnh.ts`.
 */
function NutTai({ photo }: { photo: ClientPhoto }) {
  const { slug } = useSelection();
  const [trangThai, setTrangThai] = useState<TrangThaiTai>("san-sang");
  const [phanTram, setPhanTram] = useState(0);
  const tepSan = useRef<File | null>(null);

  const giaoTep = useCallback(async (file: File) => {
    if (laIOS() && coKhayChiaSe(file)) {
      const kq = await moKhayChiaSe(file);
      if (kq === "het-han-cham") {
        setTrangThai("cho-cham");
        return;
      }
      if (kq !== "khong-ho-tro") {
        setTrangThai("san-sang");
        return;
      }
    }
    luuQuaThe(file);
    setTrangThai("san-sang");
  }, []);

  const xuLy = useCallback(async () => {
    if (trangThai === "dang-tai") return;

    /*
      MÁY KHÔNG PHẢI iPHONE: bấm thẻ tải xuống NGAY TRONG CÚ CHẠM này, trỏ
      thẳng vào máy chủ. Không `await` gì trước đó — đây là điều kiện sống còn
      trên Android.

      Bản cũ tải cả tấm ảnh về bộ nhớ rồi mới bấm thẻ. Tải một tấm gốc qua 4G
      mất vài giây, tới lúc bấm thì cú chạm của khách đã hết hiệu lực, và
      Chrome trên Android CHẶN IM LẶNG những lượt tải như vậy — khách bấm mà
      không thấy gì xảy ra. Anh báo ngày 09/09/2026.

      Đổi lại còn nhẹ hơn: không giữ tấm nào trong bộ nhớ trang, và khách được
      dùng thanh tiến độ với thông báo của chính trình duyệt.
    */
    if (!laIOS()) {
      taiThang(photo.id, photo.name, slug);
      return;
    }

    /*
      Tệp đã tải rồi thì mở khay ngay trong cú chạm này, không chèn thêm await
      nào ở giữa — Safari chỉ chấp nhận khay chia sẻ khi nó mở liền sau cú chạm.
    */
    if (tepSan.current) {
      await giaoTep(tepSan.current);
      return;
    }

    setTrangThai("dang-tai");
    setPhanTram(0);
    try {
      const file = await taiTep(photo.id, photo.name, slug, undefined, setPhanTram);
      tepSan.current = file;
      await giaoTep(file);
    } catch {
      setTrangThai("loi");
      setTimeout(() => setTrangThai("san-sang"), 3000);
    }
  }, [trangThai, photo.id, photo.name, slug, giaoTep]);

  if (trangThai === "cho-cham") {
    return (
      <button
        onClick={xuLy}
        /*
          Truoc day nut nay nhap nhay de goi chu y (anh da tai xong, chi cho
          them mot cu cham de mo khay chia se). Bo nhap nhay theo yeu cau —
          nut trang giua khung xem anh nen den von da noi san, khong can
          nhuc nhich; them vong sang mong cho chac.
        */
        className="flex h-14 items-center gap-2 rounded-full bg-white px-5 text-sm font-medium text-neutral-900 ring-2 ring-white/40 transition active:scale-95"
      >
        <svg viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
          <path d="M12 3v12m0 0 4-4m-4 4-4-4M4 19h16" />
        </svg>
        Lưu ảnh
      </button>
    );
  }

  if (trangThai === "loi") {
    return (
      <button
        onClick={xuLy}
        className="flex h-14 items-center gap-2 rounded-full bg-red-500/20 px-5 text-sm font-medium text-red-200 transition active:scale-95"
      >
        Chưa tải được — bấm thử lại nhé
      </button>
    );
  }

  const dangTai = trangThai === "dang-tai";

  return (
    <button
      onClick={xuLy}
      disabled={dangTai}
      title="Tải ảnh này"
      aria-label="Tải ảnh này"
      className="grid size-14 place-items-center rounded-full bg-white/10 text-white/90 transition hover:bg-white/20 hover:text-white active:scale-90 disabled:active:scale-100"
    >
      {dangTai && phanTram > 0 ? (
        /* Có số phần trăm thì hiện số — một tấm gốc ~11MB, khách cần thấy nó đang về. */
        <span className="text-xs font-semibold tabular-nums">{phanTram}%</span>
      ) : dangTai ? (
        <svg viewBox="0 0 24 24" className="size-5 animate-spin" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
          <path d="M12 3a9 9 0 1 0 9 9" />
        </svg>
      ) : (
        <svg viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
          <path d="M12 3v12m0 0 4-4m-4 4-4-4M4 19h16" />
        </svg>
      )}
    </button>
  );
}
