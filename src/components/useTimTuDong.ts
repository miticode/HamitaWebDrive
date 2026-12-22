"use client";

import { useEffect, useRef, useState } from "react";

/**
 * Tìm NGAY KHI GÕ cho ô gọi máy chủ (server action) — anh yêu cầu 22/12/2026:
 * "tất cả ô tìm kiếm đều real time không cần phải ấn nút tìm".
 *
 * Hai điều phải lo mà một `onChange` gọi thẳng máy chủ không lo được:
 *
 * - CHỜ NGỪNG GÕ (`cho` mili-giây) rồi mới hỏi. Gõ "Ngọc Hân" là tám lần đổi
 *   chữ; hỏi cả tám lần là tám lượt đánh thức database (nguyên tắc 53).
 * - LƯỢT CŨ VỀ MUỘN THÌ BỎ. Mạng chậm có thể trả kết quả của "Ngọ" sau kết quả
 *   của "Ngọc" — không chặn thì danh sách nhảy về kết quả sai. Mỗi lượt mang
 *   một số thứ tự, chỉ lượt mới nhất được ghi kết quả.
 *
 * Gọi `go(chuMoi)` trong `onChange`. Chữ ngắn hơn `toiThieu` thì xoá kết quả
 * (khớp với máy chủ: `timKhachAction` cũng trả rỗng dưới 3 ký tự).
 */
export function useTimTuDong<T>(tim: (q: string) => Promise<T>, { cho = 300, toiThieu = 1 } = {}) {
  const [ketQua, setKetQua] = useState<T | null>(null);
  const [dangTim, setDangTim] = useState(false);
  const hen = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const luot = useRef(0);

  useEffect(() => () => clearTimeout(hen.current), []);

  const go = (q: string) => {
    clearTimeout(hen.current);
    const so = ++luot.current;
    const chu = q.trim();
    if (chu.length < toiThieu) {
      setKetQua(null);
      setDangTim(false);
      return;
    }
    setDangTim(true);
    hen.current = setTimeout(async () => {
      try {
        const kq = await tim(chu);
        if (so === luot.current) setKetQua(kq);
      } catch {
        // Mạng rớt giữa chừng: giữ kết quả cũ, gõ tiếp là tự hỏi lại.
      } finally {
        if (so === luot.current) setDangTim(false);
      }
    }, cho);
  };

  /** Xoá kết quả và huỷ lượt đang chờ — sau khi đã chọn xong một dòng. */
  const datLai = () => {
    clearTimeout(hen.current);
    luot.current++;
    setKetQua(null);
    setDangTim(false);
  };

  return { ketQua, dangTim, go, datLai };
}
