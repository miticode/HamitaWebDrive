/**
 * Cloudflare Worker còn lượt miễn phí trong ngày không — anh chốt 28/12/2026.
 *
 * Gói miễn phí cho 100.000 lượt/ngày, tính lại lúc 0 giờ UTC (7 giờ sáng giờ
 * mình). Tối 28/12 lần đầu chạm hạn: 7 ngày trước đó trung bình ~115.000
 * lượt/ngày (mùa cưới), Worker trả `429` kèm "error code: 1027" cho MỌI tấm,
 * khách mở album thấy toàn ô trống. Anh không muốn trả $5/tháng nâng gói, nên
 * phần vượt đi tạm qua Vercel — tín dụng $20/tháng của gói Pro mới dùng ~$6.
 *
 * ĐIỀU ANH DẶN: sang ngày mới phải tự quay lại Cloudflare ngay. Nên khi thấy hết
 * lượt thì chỉ nhớ tới ĐÚNG mốc cấp lại (`mocCapLai`), không nhớ lâu hơn.
 *
 * Cách đo: gọi đường gốc của Worker. Còn lượt thì Worker tự trả 404 "Không có
 * gì ở đây." (tốn một lượt); hết lượt thì Cloudflare chặn trước, trả 429 với
 * mã 1027. CHỈ coi là hết lượt khi thấy đúng mã 1027 — Worker trục trặc kiểu
 * khác thì đã có đường lui riêng (nguyên tắc 19), đừng đẩy cả ngày sang Vercel.
 *
 * Nhớ trong bộ nhớ TỪNG MÁY Vercel: còn lượt thì đo lại sau 1 phút, nên mỗi máy
 * tốn nhiều nhất ~1 lượt/phút lúc có người dùng — không đáng kể so với 100.000.
 */

const NHO_KHI_CON_LUOT_MS = 60_000;

/**
 * Vừa qua 0 giờ UTC mà vẫn thấy hết lượt thì CHỈ nhớ 5 phút rồi đo lại.
 *
 * Bộ đếm Cloudflare có thể cấp lại trễ vài phút. Không có chốt này, đo trúng
 * 7:00:05 mà còn thấy 1027 là `mocCapLai` ra 0 giờ UTC NGÀY KIA — cả web dùng
 * Vercel thêm trọn một ngày, đúng thứ anh dặn phải tránh. Dùng hết 100.000
 * lượt trong giờ đầu tiên của ngày thì không thể xảy ra thật.
 */
const GIO_DAU_NGAY_MS = 60 * 60_000;
const DO_LAI_DAU_NGAY_MS = 5 * 60_000;

/** 0 giờ UTC kế tiếp — lúc Cloudflare cấp lại lượt miễn phí. */
export function mocCapLai(bayGio = Date.now()): number {
  const d = new Date(bayGio);
  return Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() + 1);
}

function nenWorker(): string | null {
  const nen =
    process.env.NEXT_PUBLIC_ANH_WORKER_URL?.trim() || process.env.TAI_ANH_WORKER_URL?.trim();
  return nen ? nen.replace(/\/+$/, "") : null;
}

export type TinhTrangWorker = { het: boolean; den: number };

let daNho: TinhTrangWorker | null = null;
let dangDo: Promise<TinhTrangWorker> | null = null;

async function doThat(nen: string): Promise<TinhTrangWorker> {
  const bayGio = Date.now();
  try {
    const res = await fetch(`${nen}/`, { cache: "no-store", signal: AbortSignal.timeout(3000) });
    if (res.status === 429 && (await res.text()).includes("1027")) {
      const moc = mocCapLai(bayGio);
      const vuaQuaNuaDem = moc - bayGio > 24 * 60 * 60_000 - GIO_DAU_NGAY_MS;
      return { het: true, den: vuaQuaNuaDem ? bayGio + DO_LAI_DAU_NGAY_MS : moc };
    }
  } catch {
    // Không đo được thì coi như còn lượt — giữ nguyên đường cũ, không đoán liều.
  }
  return { het: false, den: bayGio + NHO_KHI_CON_LUOT_MS };
}

export async function tinhTrangWorker(): Promise<TinhTrangWorker> {
  const nen = nenWorker();
  if (!nen) return { het: false, den: Date.now() + NHO_KHI_CON_LUOT_MS };
  if (daNho && Date.now() < daNho.den) return daNho;
  dangDo ??= doThat(nen).then((kq) => {
    daNho = kq;
    dangDo = null;
    return kq;
  });
  return dangDo;
}
