import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { FadeIn } from "@/components/FadeIn";
import { STUDIO } from "@/lib/studio";
import { STUDIO_NAME } from "@/lib/constants";
import { docMuc, docNhom } from "@/lib/mucDichVu";
import { docAnhThuMuc, mucDangCo } from "@/lib/anhGioiThieu";
import { KhungDichVu, chuNhom } from "../../../KhungDichVu";
import { duongDanAnh } from "@/lib/anhXem";

/*
  CỐ Ý KHÔNG dựng sẵn trang này, khác ba trang công khai còn lại.

  Nó phải đọc Drive để lấy danh sách ảnh trong thư mục. Dựng sẵn nghĩa là lúc
  build phải gọi Drive cho từng cảnh một — Drive trục trặc đúng lúc đó là hỏng
  cả bản dựng, trái nguyên tắc 19 (Drive lỗi không được giết trang).

  Đánh đổi: mỗi lượt mở trang này vẫn đọc database. Chấp nhận được vì đây là
  trang trong cùng, khách phải bấm qua hai lớp mới tới, còn bot thì dừng ở
  lưới ảnh bên ngoài. Dòng dưới vẫn có ích: nó cho phép Next giữ lại kết quả
  thay vì dựng lại từ đầu mỗi lượt.
*/
export const revalidate = 86400;

type Props = { params: Promise<{ nhom: string; id: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const nhom = await docNhom((await params).nhom);
  if (!nhom) return {};
  return { title: `${chuNhom(nhom).tieuDe} — ${STUDIO_NAME}`, robots: { index: false } };
}

/** Ảnh bên trong MỘT thư mục đã chọn — toàn bộ, tải dần khi cuộn. */
export default async function AnhThuMucPage({ params }: Props) {
  const p = await params;
  const nhom = await docNhom(p.nhom);
  if (!nhom) notFound();

  /*
    Drive lỗi thì ĐỂ LỖI NÉM RA, không bắt lại rồi in câu "ảnh đang tải chưa
    được" (sửa 22/12/2026). Trang này giữ bản dựng 24 giờ (`revalidate` ở
    trên): bắt lỗi rồi trả trang bình thường thì Next coi đó là một bản TỐT và
    phục vụ câu báo lỗi ấy suốt một ngày, dù Drive đã lành sau năm phút.

    Ném ra thì theo tài liệu Next (guides/incremental-static-regeneration.md):
    bản tốt lần trước vẫn được phục vụ, lượt sau thử dựng lại. Lần đầu tiên mà
    đã lỗi thì khách gặp src/app/error.tsx — có nút "Thử lại" và số điện
    thoại, nên vẫn đúng nguyên tắc 19: không trang trắng, có đường liên hệ.
  */
  const du = await docAnhThuMuc(nhom.key, p.id);
  if (!du) notFound();

  const co = await mucDangCo(nhom.key);
  const muc = await docMuc(nhom.key, du.muc);
  // Nút quay lại: nhóm nhiều mục về đúng mục, nhóm một mục về trang nhóm.
  const quayLai =
    nhom.muc.length > 1 && muc
      ? { href: `/dich-vu/${nhom.key}/${muc.key}`, ten: muc.ten }
      : { href: `/dich-vu/${nhom.key}`, ten: chuNhom(nhom).tieuDe };

  return (
    <KhungDichVu nhom={nhom} muc={du.muc} mucCo={co}>
      <section>
        <div className="mx-auto max-w-[1700px] px-5 py-10 sm:px-6 sm:py-14">
          <div className="mb-6 flex flex-wrap items-end justify-between gap-3 sm:mb-8">
            <div>
              <Link href={quayLai.href} className="eyebrow transition hover:text-accent">
                ← {quayLai.ten}
              </Link>
              <h2 className="mt-2 font-display text-3xl font-semibold sm:text-4xl">{du.ten}</h2>
            </div>
            <p className="text-sm text-fg-muted">{du.anh.length} ảnh</p>
          </div>

          {du.anh.length === 0 ? (
            /* Thư mục vừa bị dọn trống trên Drive (Drive LỖI thì đã ném ra ở trên). */
            <p className="py-16 text-center text-sm text-fg-muted">
              Bộ ảnh này đang được Hamita cập nhật. Anh chị xem các bộ khác, hoặc gọi Hamita{" "}
              <a href={`tel:${STUDIO.dienThoaiSo}`} className="font-medium text-fg underline underline-offset-4">
                {STUDIO.dienThoai}
              </a>
              .
            </p>
          ) : (
            /*
              XẾP THEO HÀNG, KHÔNG THEO CỘT BÁO — anh yêu cầu 02/12/2026 ("hãy
              sắp xếp ảnh theo dòng thời gian").

              Ảnh GỬI XUỐNG đã đúng dòng thời gian rồi: `sapAnh()` trong
              drive.ts sắp theo giờ chụp EXIF, đo 02/12 trên 34 thư mục của
              trang giới thiệu thì 4.393/4.513 tấm (97%) còn giờ chụp và 29
              thư mục đang sắp theo giờ. Thư mục anh chỉ — "File hoàn thiện
              nhà gái", 100 tấm — có giờ đủ 100%, chạy từ 07:23 tới 11:32.

              HỎNG Ở CHỖ BÀY RA. `columns-*` là cột báo: ảnh chảy DỌC hết cột
              một rồi mới sang cột hai. Với 100 tấm bốn cột thì hàng trên cùng
              là tấm 1, 26, 51, 76 — mắt đọc trái sang phải nên thấy cô dâu mặc
              đồ (07:23), rồi thẳng tới bàn tiệc (gần 11:30), rồi lại lùi. Đúng
              bốn tấm trong ảnh anh gửi.

              Hàng flex-wrap thì trái→phải rồi mới xuống dòng, nên thứ tự nhìn
              thấy ĐÚNG BẰNG thứ tự gửi xuống. Đây không phải cách làm mới: trang
              khách đã đổi y hệt ngày 19/09/2026 vì anh báo "ảnh sắp xếp lộn
              xộn" — xem chú thích dài trong `PhotoGrid.tsx`, chỗ này chép lại
              cùng công thức.

              Phần tử giả cuối (`after:grow-[999]`) nuốt chỗ trống của hàng lẻ
              cuối, không để một hai tấm cuối bị kéo to bè ra.
            */
            <div className="flex flex-wrap gap-2 [--h:170px] after:grow-[999] after:content-[''] sm:gap-3 sm:[--h:220px] lg:[--h:280px]">
              {du.anh.map((a, i) => {
                /*
                  Mỗi tấm giãn theo TỈ LỆ của nó quanh một chiều cao chuẩn
                  `--h`, nên mọi tấm trong một hàng cao bằng nhau mà không tấm
                  nào bị xén. Chặn hai đầu 0.5–2.2 và mặc định 3:4 giống hệt
                  `PhotoGrid` — ảnh quá dài quá dẹt thì một tấm nuốt cả hàng.
                */
                const tiLe =
                  a.width && a.height ? Math.min(2.2, Math.max(0.5, a.width / a.height)) : 0.75;
                return (
                  <div
                    key={a.id}
                    style={{
                      flexGrow: tiLe,
                      flexBasis: `calc(var(--h) * ${tiLe})`,
                      aspectRatio: String(tiLe),
                    }}
                  >
                    <FadeIn cham={i < 12 ? i * 50 : 0} className="size-full">
                      <div className="skeleton size-full overflow-hidden rounded-sm">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={duongDanAnh(a.id, 960)}
                          alt={`Ảnh do ${STUDIO_NAME} chụp`}
                          loading={i < 6 ? "eager" : "lazy"}
                          className="size-full object-cover"
                        />
                      </div>
                    </FadeIn>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </section>
    </KhungDichVu>
  );
}
