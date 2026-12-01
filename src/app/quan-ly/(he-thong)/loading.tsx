import { VachXuong } from "./_ui/Xuong";

/**
 * KHUNG XÁM CHUNG CHO CẢ KHU QUẢN LÝ — 01/12/2026.
 *
 * Đo trước khi làm (01/12): `Xuong.tsx` viết từ 20/11 nhưng **0 trang dùng**,
 * và cả 29 trang không có `loading.tsx` lẫn `<Suspense>` nào. Mọi trang đặt
 * `dynamic = "force-dynamic"`, nên từ lúc bấm tới lúc database trả lời là một
 * khoảng trắng không nói gì — trên 4G ở tiệm thì một hai giây như thế đủ để
 * người ta bấm lại lần nữa.
 *
 * MỘT TỆP PHỦ CẢ KHU: đặt ở gốc nhóm `(he-thong)` thì Next bọc Suspense cho
 * mọi trang con chưa có `loading.tsx` riêng. Thanh bên và thanh trên nằm ở
 * layout nên KHÔNG nháy — chúng đứng yên, chỉ phần nội dung đổi. Đó cũng là
 * lý do khung này không vẽ lại menu: vẽ lại là thấy menu chớp một cái mỗi lần
 * chuyển trang, tệ hơn hẳn không có gì.
 *
 * CỐ Ý CHUNG CHUNG: một tiêu đề và vài vạch. Trang nào cần khung sát hơn —
 * bảng, lưới lịch — thì đặt `loading.tsx` riêng trong thư mục của nó, Next ưu
 * tiên tệp gần hơn.
 */
export default function DangTai() {
  return (
    <div role="status" aria-live="polite" aria-label="Đang tải" className="max-w-6xl">
      <div className="grid gap-3">
        <VachXuong rong="5rem" cao="0.65rem" />
        <VachXuong rong="14rem" cao="2rem" />
      </div>

      {/*
        Ba khối giả: đủ để mắt biết "nội dung sắp hiện ở quãng này", nhưng
        không vẽ một bố cục cụ thể nào — vẽ sai bố cục rồi trang thật hiện ra
        khác hẳn thì giật hơn là không vẽ.
      */}
      <div className="mt-8 grid gap-4">
        {[0, 1, 2].map((i) => (
          <div key={i} className="card grid gap-3 p-4 sm:p-5">
            <VachXuong rong="7rem" cao="0.65rem" />
            <VachXuong rong="100%" cao="0.9rem" />
            <VachXuong rong="70%" cao="0.9rem" />
          </div>
        ))}
      </div>
    </div>
  );
}
