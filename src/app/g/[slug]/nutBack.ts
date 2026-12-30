"use client";

import { useEffect, useRef } from "react";

/*
  NÚT BACK CỦA ĐIỆN THOẠI ĐÓNG LỚP ĐANG MỞ — KHÔNG THOÁT KHỎI ALBUM.

  Soát 31/12/2026 (anh dặn "check thật kĩ giao diện điện thoại"): trang khách
  không ghi gì vào lịch sử khi mở khung xem ảnh hay các hộp thoại. Khách
  Android bấm Back, hoặc khách iPhone vuốt từ mép trái để "đóng ảnh", là RỜI
  KHỎI ALBUM — về Zalo, về trang trước — trong khi họ chỉ muốn đóng tấm ảnh.

  Cách làm: mỗi lớp lúc mở thêm MỘT mục lịch sử (cùng địa chỉ, không đổi gì
  trên thanh địa chỉ) mang mã của lớp đó. Back rút mục đó ra → trình duyệt
  bắn `popstate` → đóng các lớp nằm trên mục đang đứng. Đóng bằng nút trên
  trang (✕, "Để sau"…) thì tự rút mục mình đã thêm, để lần Back sau đi đúng
  chỗ khách nghĩ.

  Chép nguyên `history.state` cũ khi thêm mục: router của Next cất cây trang
  trong đó, thiếu là Next tải lại cả trang lúc Back (xem
  node_modules/next/dist/docs/.../linking-and-navigating.md, "Native History
  API").

  Nhiều lớp chồng nhau (hộp nhập mã mở trên khung xem ảnh) thì xếp thành
  chồng: Back đóng lớp trên cùng trước.
*/

type Lop = { id: string; dong: () => void };

const chong: Lop[] = [];
let daNghe = false;

function maDangDung(): string | undefined {
  return (window.history.state as { hamitaLop?: string } | null)?.hamitaLop;
}

function khiBack() {
  const dangO = maDangDung();
  while (chong.length > 0) {
    const tren = chong[chong.length - 1];
    if (tren.id === dangO) break;
    chong.pop();
    tren.dong();
  }
}

export function useNutBack(mo: boolean, dong: () => void) {
  const dongRef = useRef(dong);
  useEffect(() => {
    dongRef.current = dong;
  }, [dong]);

  useEffect(() => {
    if (!mo) return;
    if (!daNghe) {
      window.addEventListener("popstate", khiBack);
      daNghe = true;
    }

    /*
      Mục lịch sử của một lớp CŨ còn nằm lại — trang vừa tải lại khi khung
      xem ảnh đang mở (PhotoGrid mở lại đúng tấm đó). Dùng lại mục ấy thay vì
      thêm mục mới, không thì khách phải bấm Back hai lần mới ra.
    */
    const cu = maDangDung();
    let id: string;
    if (cu && !chong.some((l) => l.id === cu)) {
      id = cu;
    } else {
      id = Math.random().toString(36).slice(2, 10);
      window.history.pushState({ ...(window.history.state ?? {}), hamitaLop: id }, "");
    }
    const lop: Lop = { id, dong: () => dongRef.current() };
    chong.push(lop);

    return () => {
      const i = chong.indexOf(lop);
      if (i < 0) return; // Back đã đóng lớp này, mục lịch sử đã rút rồi.
      chong.splice(i, 1);
      /*
        Đóng bằng nút trên trang: rút mục mình đã thêm. Hoãn một nhịp vì React
        (chế độ dev) gỡ rồi gắn lại effect ngay — lúc đó lớp đã đăng ký lại
        với chính mã này, không được rút.
      */
      setTimeout(() => {
        if (chong.some((l) => l.id === id)) return;
        if (maDangDung() === id) window.history.back();
      }, 0);
    };
  }, [mo]);
}
