import { cookies } from "next/headers";
import { batBuocDangNhap, laQuanTri, xemHopDong, xemNhanVien, xemTienVaKhach } from "@/lib/phienNhanVien";
import { TEN_VAI_TRO, tenKhuQuanLy } from "@/lib/nhanVienChung";
import { ThanhBen, type MucMenu } from "./ThanhBen";
import { ThanhTren } from "./ThanhTren";
import { SacTrang } from "./_ui/SacTrang";
import { XoaSoDoNV } from "./XoaSoDoNV";

export const dynamic = "force-dynamic";

/**
 * Khung có thanh bên của phần quản lý studio.
 *
 * Layout này KHÔNG phải lớp chặn đăng nhập: mỗi trang tự gọi batBuocDangNhap()
 * — layout và trang dựng song song, xem lý do ở hàm đó. Ở đây gọi lại chỉ để
 * biết dựng thanh bên cho ai.
 *
 * Thanh bên chia nhóm theo đúng các nhóm của app AppSheet cũ (Hợp đồng – Công
 * việc, Kế toán, Tư vấn – Chăm sóc khách hàng…) để nhân viên đổi sang không
 * phải học lại chỗ nào nằm đâu. Mục nào chưa làm xong thì CHƯA hiện — một
 * menu đầy mục bấm vào không có gì chỉ làm người ta tưởng hệ thống hỏng.
 */
export default async function HeThongLayout({ children }: { children: React.ReactNode }) {
  const nguoi = await batBuocDangNhap();
  /*
    Tông đọc ở ĐÂY chứ không chỉ ở layout cha: thanh trên phải biết tông hiện
    tại để vẽ đúng mặt trời hay mặt trăng ngay từ dòng HTML đầu tiên, không
    nháy sai biểu tượng rồi mới sửa.
  */
  const toi = (await cookies()).get("admin-tong")?.value === "toi";

  const quanTri = laQuanTri(nguoi);
  /*
    Menu chỉ hiện mục người đó VÀO ĐƯỢC (anh chốt 21/09/2026). Giấu ở menu chỉ
    để đỡ bấm nhầm; chặn thật nằm trong từng trang bằng batBuocQuyen — giấu nút
    mà không chặn máy chủ thì ai gõ thẳng đường dẫn vẫn đọc được.
  */
  const menu: MucMenu[] = [
    { nhom: null, ten: "Tổng quan", href: "/quan-ly" },
    // Chấm công: CẢ TIỆM, không lọc theo vai trò nào. Đây là trang nhiều người
    // dùng nhất — mỗi người bấm hai lần mỗi ngày — nên để ngay đầu danh sách.
    { nhom: null, ten: "Chấm công", href: "/quan-ly/cham-cong" },
    /*
      Lịch chụp và Đầu việc lên ĐẦU, cạnh Chấm công — mục P2-4.

      Trước đây hai mục này nằm trong nhóm "Hợp đồng – Công việc", cạnh mục
      Hợp đồng mà Photo và Hậu kỳ không mở được: ba thứ họ dùng mỗi ngày bị
      tách ra, phải cuộn qua tên nhóm kế toán mới thấy. Giờ ba mục dùng hàng
      ngày của MỌI vai trò nằm trong tầm mắt.

      Hai dòng cũ trong nhóm "Hợp đồng – Công việc" bỏ đi — để lại là một mục
      hiện hai lần trong cùng thanh bên. Nhóm đó giờ chỉ còn mục Hợp đồng nên
      đổi tên theo: một nhóm tên "… – Công việc" mà không chứa mục công việc
      nào là đúng loại lỗi cả đợt soát này đi sửa.
    */
    { nhom: null, ten: "Lịch chụp", href: "/quan-ly/lich" },
    { nhom: null, ten: "Đầu việc", href: "/quan-ly/cong-viec" },
    // Đơn từ và lương: AI CŨNG VÀO ĐƯỢC. Hai trang tự lọc theo người đang
    // đăng nhập — người thường chỉ thấy đơn và phiếu lương của chính mình,
    // quản lý thấy cả tiệm. Giấu khỏi thanh bên là nhân viên không biết đường
    // nào mà gửi đơn hay xem lương mình.
    { nhom: "Nhân sự", ten: "Đơn từ", href: "/quan-ly/don-tu" },
    { nhom: "Nhân sự", ten: "Lương", href: "/quan-ly/luong" },
    // Hợp đồng: quản lý + sale. Lịch và đầu việc thì cả tiệm, nhưng đầu việc
    // chỉ hiện việc của chính người đang xem (xem trang cong-viec).
    ...(xemHopDong(nguoi) ? [{ nhom: "Hợp đồng", ten: "Hợp đồng", href: "/quan-ly/hop-dong" }] : []),
    // Khách tiềm năng: quản lý + SALE. Đứng TRƯỚC Khách hàng vì đó là chỗ một
    // nhà bắt đầu — và vì sale không mở được mục Khách hàng (chỉ quản lý), nên
    // nếu để sau thì với sale nhóm này chỉ còn một mục nằm trơ.
    ...(xemHopDong(nguoi)
      ? [{ nhom: "Tư vấn – CSKH", ten: "Khách tiềm năng", href: "/quan-ly/khach-tiem-nang" }]
      : []),
    ...(xemTienVaKhach(nguoi)
      ? [
          { nhom: "Tư vấn – CSKH", ten: "Khách hàng", href: "/quan-ly/khach-hang" },
          { nhom: "Kế toán", ten: "Phiếu thu", href: "/quan-ly/phieu-thu" },
          // Sổ quỹ đứng SAU phiếu thu dù nó tổng quát hơn: thói quen cũ của
          // tiệm là mở phiếu thu, đảo chỗ là mỗi lần vào lại phải tìm.
          { nhom: "Kế toán", ten: "Sổ quỹ", href: "/quan-ly/so-quy" },
        ]
      : []),
    // Danh sách nhân viên: quản lý + sale (anh chốt 25/09/2026).
    ...(xemNhanVien(nguoi) ? [{ nhom: "Thông tin studio", ten: "Nhân viên", href: "/quan-ly/nhan-vien" }] : []),
    { nhom: "Thông tin studio", ten: "Nội quy", href: "/quan-ly/noi-quy" },
    /*
      MỘT MỤC CHO MỌI DANH MỤC — anh chốt 18/11/2026 ("tất cả những mục có
      CRUD sẽ gom chung vô 1 mục gọi là quản lý dịch vụ").

      Trang này có tám tab: dịch vụ, trang phục, sản phẩm, loại buổi chụp,
      loại hợp đồng, trạng thái hợp đồng, hình thức thu, nội dung thu. Tách
      ra tám mục thì thanh bên đang 20 mục sẽ thành 27.

      CHỈ QUẢN LÝ — anh chỉ ra 20/11/2026 ("đăng nhập bằng tài khoản nhân viên
      thì vẫn thấy được phần quản lý dịch vụ, như vậy là không được").

      Trước đó mục này hiện cho mọi người đăng nhập, với lý do "sale tra giá,
      phòng Váy tra mẫu". Hai lý do đó không còn đứng được: đo 20/11 thì
      KHÔNG AI mang vai trò sale, và 11/13 người đăng nhập được là nhân viên
      thường — Media 8, Phòng Váy 1, Makeup 1, Marketing 1. Bảng giá bán kèm
      cấu hình cả tiệm bày cho tám người Media xem không đổi lại được gì.
    */
    ...(quanTri
      ? [{ nhom: "Thông tin studio", ten: "Quản lý dịch vụ", href: "/quan-ly/dich-vu" }]
      : []),
    // Có số tài khoản ngân hàng — chỉ quản lý (AppSheet cũ cũng chỉ Admin xem).
    ...(quanTri ? [{ nhom: "Thông tin studio", ten: "Thông tin studio", href: "/quan-ly/thong-tin" }] : []),
    /*
      Sổ sự cố: CHỈ QUẢN LÝ — anh chốt 21/12/2026 ("ẩn phần sổ sự cố này ở
      trang dành cho nhân viên"). Trước đó mở cho cả tiệm (13/11) với lý do
      "người thấy máy hỏng là người đang đứng đó". Thực tế sổ chỉ có 19 dòng
      chép từ AppSheet — toàn ghi chú sửa phần mềm (chỉnh view lương, xoá hợp
      đồng → xoá công việc…) — chẳng có gì nhân viên làm được. Chặn đủ BỐN chỗ:
      mục này, trang (notFound), nút ghi (server action) và dòng nhắc ở
      Tổng quan.
    */
    ...(quanTri ? [{ nhom: "Hệ thống", ten: "Sổ sự cố", href: "/quan-ly/su-co" }] : []),
    ...(quanTri
      ? [{ nhom: "Hệ thống", ten: "Nhật ký thao tác", href: "/quan-ly/nhat-ky" }]
      : []),
    /*
      QUẢN LÝ ALBUM ẢNH: AI ĐĂNG NHẬP ĐƯỢC CŨNG THẤY — anh chỉ ra 01/12/2026
      ("trang này của nhân viên chưa có nút bấm quay lại xem phần album ảnh").

      Trước đó mục này nằm trong khối chỉ dành cho quản trị, nhưng `quyenAlbum()`
      cho MỌI tài khoản nhân viên đã đăng nhập vào /admin — studio chốt
      16/09/2026, "cả tiệm làm album chứ không riêng sếp". Nghĩa là nhân viên
      Media mở được trang ấy mà trong thanh bên không có đường nào dẫn tới, phải
      tự gõ địa chỉ mới vào.

      Đó là ngược hẳn nguyên tắc của chính thanh bên này, ghi ngay đầu hàm: menu
      chỉ hiện mục người đó VÀO ĐƯỢC. Giấu một mục họ vào được là làm họ tưởng
      mình không có quyền.

      Điều kiện khớp ĐÚNG `quyenAlbum()`, không đoán lại: người đang cầm mật khẩu
      tạm chưa đổi thì trang kia cũng chặn, nên bày mục ra chỉ để họ bấm vào một
      cánh cửa khoá.
    */
    ...(nguoi.doiMatKhau
      ? []
      : [{ nhom: "Hệ thống", ten: "Quản lý album ảnh", href: "/admin" }]),
  ];

  return (
    <div className="md:flex">
      <ThanhBen
        menu={menu}
        ten={nguoi.ten}
        vaiTro={TEN_VAI_TRO[nguoi.vaiTro]}
        coTaiKhoanRieng={nguoi.id !== null}
        tieuDe={tenKhuQuanLy(quanTri)}
      />
      {/*
        Cột phải là một cột dọc riêng: thanh trên dính ở đỉnh CỘT NÀY, nội dung
        cuộn bên dưới nó. Để thanh trên nằm thẳng trong flex ngoài thì nó thành
        một cột thứ ba cạnh menu, chứ không nằm trên nội dung.
      */}
      <div className="flex min-w-0 flex-1 flex-col">
        <ThanhTren menu={menu} toi={toi} ten={nguoi.ten} vaiTro={TEN_VAI_TRO[nguoi.vaiTro]} />
        <main className="min-w-0 flex-1 px-5 py-8 sm:px-8 md:py-10">
          <SacTrang>{children}</SacTrang>
          <XoaSoDoNV />
        </main>
      </div>
    </div>
  );
}
