/**
 * Tên thao tác và chữ hiện cho người đọc — KHÔNG nhập gì dính tới Prisma
 * (nguyên tắc 43).
 *
 * Tách khỏi nhatKy.ts ngày 28/09/2026: cửa sổ "Logs" trên thẻ album chạy ở máy
 * khách và cần bảng chữ này; để chung với hàm ghi (có Prisma) thì cả Prisma bị
 * kéo vào gói máy khách và build hỏng ngay — đã dính đúng lỗi đó.
 */
/**
 * Tên thao tác. Viết dạng mã để lọc, còn chữ hiện cho người đọc nằm ở
 * `CHU_HANH_DONG` — sửa câu chữ không phải đụng tới dữ liệu đã ghi.
 */
export type HanhDong =
  | "dang-nhap"
  | "dang-nhap-sai"
  | "dang-xuat"
  | "doi-mat-khau"
  | "cap-mat-khau"
  | "them-nhan-vien"
  | "sua-nhan-vien"
  | "xoa-nhan-vien"
  | "nhap-du-lieu"
  | "sua-thong-tin-studio"
  | "them-noi-quy"
  | "sua-noi-quy"
  | "them-dich-vu"
  | "sua-dich-vu"
  | "xoa-dich-vu"
  | "them-danh-muc"
  | "sua-danh-muc"
  | "xoa-danh-muc"
  | "them-loai-buoi"
  | "sua-loai-buoi"
  | "xoa-loai-buoi"
  | "them-loai-phat-sinh"
  | "sua-loai-phat-sinh"
  | "xoa-loai-phat-sinh"
  | "them-phat-sinh"
  | "sua-phat-sinh"
  | "duyet-phat-sinh"
  | "bo-duyet-phat-sinh"
  | "xoa-phat-sinh"
  | "dong-bo-appsheet"
  | "dang-xuat-moi-may"
  | "gan-hop-dong"
  /* Khách hàng độc lập với hợp đồng — đợt 6 (13/11/2026). */
  | "them-khach"
  | "sua-khach"
  | "them-khach-tiem-nang"
  | "sua-khach-tiem-nang"
  | "ghi-su-co"
  | "dong-su-co"
  | "lap-hop-dong"
  | "sua-hop-dong"
  | "xoa-hop-dong"
  | "them-phieu-thu"
  | "duyet-phieu-thu"
  | "xoa-phieu-thu"
  /* Sổ chi — đối trọng của phiếu thu, thêm 13/11/2026 (KE-HOACH-CRM.md đợt 3). */
  | "them-khoan-chi"
  | "duyet-khoan-chi"
  | "xoa-khoan-chi"
  /* Nhân sự — đợt 5 (13/11/2026). Chấm công CỐ Ý không ghi nhật ký: 25 người
     × 2 lần/ngày là 1.500 dòng mỗi tháng, nhật ký sẽ ngập. */
  | "gui-don-tu"
  /** Quản lý ghi hộ giờ ra cho buổi nhân viên quên bấm (30/12/2026). Hiếm, đáng ghi. */
  | "ghi-bu-gio-ra"
  /** Tích "Đã làm" một việc mà kỳ lương của ngày đó đã chốt (30/12/2026) — xem `docViecSauChot`. */
  | "viec-vao-ky-da-chot"
  | "duyet-don-tu"
  | "tu-choi-don-tu"
  | "tinh-luong"
  | "chot-ky-luong"
  | "mo-lai-ky-luong"
  | "sua-tien-luong"
  | "ghi-thuong-phat"
  | "xoa-thuong-phat"
  | "sua-luong-cung"
  | "giao-dau-viec"
  | "doi-trang-thai-viec"
  /** Đổi tên / tiền công của đầu việc — lần đầu 23/12/2026 (hợp đồng Hà Châu). */
  | "sua-dau-viec"
  | "tach-viec"
  | "chia-viec"
  | "sua-lich-chup"
  | "them-viec-lich"
  | "sua-viec-lich"
  | "xoa-viec-lich"
  /*
    Việc trên trang quản lý ALBUM ẢNH (anh yêu cầu 28/09/2026). Trước đó nhật
    ký chỉ theo dõi phần CRM, còn cả mảng ảnh — nơi làm việc chính của phòng
    Media — thì không ghi gì, nên xoá nhầm một album là không truy được ai.
  */
  | "tao-album"
  /* Thu muc Drive + album sinh tu hop dong (anh yeu cau 14/11/2026). */
  | "tao-album-tu-hop-dong"
  | "tao-album-tu-hop-dong-loi"
  | "xoa-album"
  | "sua-album"
  | "lam-moi-album"
  | "gui-thong-bao"
  /*
    KHÁCH bật / tắt thông báo — anh yêu cầu 21/12/2026, sau khi album Tết
    Khánh Linh mất máy nhận tin mà không tra được vì sao. Người ghi là "Khách",
    không phải nhân viên.
  */
  | "khach-bat-thong-bao"
  | "khach-tat-thong-bao"
  /*
    KHÁCH ĐỔI LỰA CHỌN SAU KHI ĐÃ BÁO XONG — anh yêu cầu 25/12/2026 ("bắt đủ
    các thông báo… ảnh hưởng tới hợp đồng"). Ba việc này trước đó không để lại
    dấu vết nào: tim bị xoá là mất dòng, lời dặn bị ghi đè, dấu báo xong bị
    xoá. Studio có thể đã làm đơn giao in theo danh sách cũ. Chỉ ghi khi thư
    mục ĐANG ở trạng thái đã báo xong — lúc khách còn đang chọn thì không ghi.
    Khung Thông báo đọc lại các dòng này (`src/lib/khachDoiSauXong.ts`).
  */
  | "khach-mo-lai-muc"
  | "khach-bo-tim"
  | "khach-sua-dan"
  | "khach-chuyen-thong-bao"
  /* Nhân viên bật / tắt thông báo đẩy trên máy mình (24/12/2026). */
  | "nv-bat-thong-bao"
  | "nv-tat-thong-bao"
  /*
    Đổi bước hợp đồng từ TRANG ALBUM (anh yêu cầu 19/11/2026) — bấm "Gửi
    thông báo" hoặc "Đã gửi file gốc" là hợp đồng nhảy sang bước đã gửi ảnh
    gốc. Ghi riêng một hành động chứ không gộp vào "sua-hop-dong": người mở
    hợp đồng ra thấy bước đã nhảy mà không ai gõ thì phải tra được nó đến từ
    trang album.
  */
  | "doi-buoc-anh-goc"
  /*
    Media up ANH HOAN THIEN roi bao khach duyet → buoc 5 sang 6, hoac 14 sang
    15 (anh bao 26/11/2026). Ghi rieng khoi "doi-buoc-anh-goc" vi day la LUOT
    GUI THU HAI, cach luot dau ca tuan: doc nhat ky ma hai luot cung mot ten
    thi khong biet lan nao la anh goc, lan nao la anh da chinh.
  */
  | "doi-buoc-hoan-thien"
  /*
    MOI BUOI cung nhanh da danh dau "da giao vay" → buoc 10 sang 11 (anh yeu
    cau 26/11/2026). Ghi rieng vi day la viec cua SALE / kho trang phuc, khong
    phai cua media nhu may hanh dong doi buoc khac.
  */
  | "doi-buoc-giao-vay"
  /*
    LICH CO NGAY hay chua → buoc 1 doi 2, hoac 2 ve lai 1 (anh yeu cau
    27/11/2026). La moi noi HAI CHIEU duy nhat, nen ghi rieng: doc nhat ky
    thay mot hop dong lui buoc thi phai biet ngay do la vi khach hoan ngay,
    khong phai vi ai go nham.
  */
  | "doi-buoc-ngay-chup"
  /*
    HAI KHAU CUOI, bam tay o trang hop dong (anh yeu cau 27/11/2026). Ghi
    rieng vi day la hai viec NGOAI WEB: thung hang xuong giao toi tiem, va
    khach toi tiem nhan hinh. Khong dau nao trong database suy ra duoc, nen
    nhat ky la noi duy nhat tra lai duoc ai da xac nhan va luc nao.
  */
  /*
    CHUYEN TU NHANH CHUP SANG NHANH TIEC — buoc 1-9 sang 10 (anh yeu cau
    27/11/2026). Ghi rieng vi doc nhat ky thay buoc nhay tu 9 sang 10 trong
    khi "9. Hoan thanh" nghe nhu da xong han, phai tra duoc ra day la nha con
    nguyen hai ngay tiec phia truoc chu khong phai ai go nham.
  */
  | "doi-buoc-sang-tiec"
  | "doi-buoc-nhan-hinh"
  | "doi-buoc-giao-khach"
  /*
    KHACH tu bam "da chon xong" → buoc 4 sang 5, hoac 13 sang 14 (anh yeu cau
    19/11/2026). Ghi rieng khoi "doi-buoc-anh-goc" vi NGUOI BAM khac han: dong
    nay luon co `nguoi = null`, va do la su that dang ghi chu khong phai thieu
    du lieu.
  */
  | "doi-buoc-khach-chon"
  /*
    MOI BUOI CHUP cua hop dong deu xong → buoc 1/2 sang 3, hoac 10/11 sang 12
    (anh bao 25/11/2026). Ghi rieng khoi hai cai tren vi NGUON khac: day la
    tho bam xong dau viec cua minh, khong ai dong toi trang hop dong ca.
  */
  | "doi-buoc-da-chup"
  /*
    QUAN LY / SALE tu chon trang thai o trang chi tiet hop dong (anh yeu cau
    25/12/2026). Ghi rieng khoi "sua-hop-dong" vi day la doi BUOC bang tay —
    doc nhat ky can tach duoc buoc do nguoi chon hay do web tu nhay.
  */
  | "doi-trang-thai"
  /*
    Media dan link Drive da gui cho xuong in roi chuyen buoc (anh yeu cau
    19/11/2026). Ghi rieng vi day la viec CO TRACH NHIEM: hinh in sai thi phai
    truy duoc ai da gui cai gi.
  */
  | "gui-in";

export const CHU_HANH_DONG: Record<HanhDong, string> = {
  "dang-nhap": "Đăng nhập",
  "dang-nhap-sai": "Đăng nhập sai mật khẩu",
  "dang-xuat": "Đăng xuất",
  "doi-mat-khau": "Đổi mật khẩu",
  "cap-mat-khau": "Cấp mật khẩu tạm",
  "them-nhan-vien": "Thêm nhân viên",
  "sua-nhan-vien": "Sửa thông tin nhân viên",
  "xoa-nhan-vien": "Xoá nhân viên",
  "nhap-du-lieu": "Nhập dữ liệu từ AppSheet",
  "sua-thong-tin-studio": "Sửa thông tin studio",
  "them-noi-quy": "Thêm nội quy",
  "sua-noi-quy": "Sửa nội quy",
  "them-dich-vu": "Thêm dịch vụ / trang phục",
  "sua-dich-vu": "Sửa dịch vụ / trang phục",
  "xoa-dich-vu": "Xoá dịch vụ / trang phục",
  "them-danh-muc": "Thêm giá trị danh mục",
  "sua-danh-muc": "Sửa giá trị danh mục",
  "xoa-danh-muc": "Xoá giá trị danh mục",
  "them-loai-buoi": "Thêm loại buổi chụp",
  "sua-loai-buoi": "Sửa loại buổi chụp",
  "xoa-loai-buoi": "Xoá loại buổi chụp",
  "them-loai-phat-sinh": "Thêm loại việc phát sinh",
  "sua-loai-phat-sinh": "Sửa loại việc phát sinh",
  "xoa-loai-phat-sinh": "Xoá loại việc phát sinh",
  "them-phat-sinh": "Thêm việc phát sinh vào hợp đồng",
  "sua-phat-sinh": "Sửa việc phát sinh",
  "duyet-phat-sinh": "Duyệt việc phát sinh",
  "bo-duyet-phat-sinh": "Bỏ duyệt việc phát sinh",
  "xoa-phat-sinh": "Xoá việc phát sinh",
  "dong-bo-appsheet": "Đồng bộ từ AppSheet",
  "dang-xuat-moi-may": "Đăng xuất mọi máy",
  "gan-hop-dong": "Gắn album vào hợp đồng",
  "them-khach": "Thêm khách hàng",
  "sua-khach": "Sửa khách hàng",
  "them-khach-tiem-nang": "Thêm khách tiềm năng",
  "sua-khach-tiem-nang": "Sửa khách tiềm năng",
  "ghi-su-co": "Ghi sự cố",
  "dong-su-co": "Đóng sự cố",
  "lap-hop-dong": "Lập hợp đồng",
  "sua-hop-dong": "Sửa hợp đồng",
  "xoa-hop-dong": "Xoá hợp đồng",
  "gui-don-tu": "Gửi đơn từ",
  "ghi-bu-gio-ra": "Ghi bù giờ ra ca",
  "viec-vao-ky-da-chot": "Tích xong việc vào kỳ lương đã chốt",
  "duyet-don-tu": "Duyệt đơn từ",
  "tu-choi-don-tu": "Không duyệt đơn từ",
  "tinh-luong": "Tính lương",
  "chot-ky-luong": "Chốt kỳ lương",
  "mo-lai-ky-luong": "Mở lại kỳ lương",
  "sua-tien-luong": "Sửa tạm ứng / đã thanh toán",
  "ghi-thuong-phat": "Ghi thưởng / phạt",
  "xoa-thuong-phat": "Xoá thưởng / phạt",
  "sua-luong-cung": "Sửa lương cứng",
  "them-khoan-chi": "Ghi khoản chi",
  "duyet-khoan-chi": "Duyệt khoản chi",
  "xoa-khoan-chi": "Xoá khoản chi",
  "them-phieu-thu": "Thêm phiếu thu",
  "duyet-phieu-thu": "Duyệt phiếu thu",
  "xoa-phieu-thu": "Xoá phiếu thu",
  "giao-dau-viec": "Giao đầu việc",
  "doi-trang-thai-viec": "Đổi trạng thái đầu việc",
  "sua-dau-viec": "Sửa đầu việc",
  "tach-viec": "Tách đầu việc",
  "chia-viec": "Chia đầu việc cho nhiều người",
  "sua-lich-chup": "Sửa lịch chụp",
  "them-viec-lich": "Thêm việc vào lịch",
  "sua-viec-lich": "Sửa việc trên lịch",
  "xoa-viec-lich": "Xoá việc trên lịch",
  "tao-album": "Tạo album ảnh",
  "tao-album-tu-hop-dong": "Tạo thư mục Drive và album từ hợp đồng",
  "tao-album-tu-hop-dong-loi": "Tạo thư mục Drive từ hợp đồng KHÔNG THÀNH",
  "xoa-album": "Xoá album ảnh",
  "sua-album": "Sửa album ảnh",
  // Khong con ghi moi tu 15/10/2026 (xem refreshGalleryAction) — giu chu de
  // nhung dong CU trong so nhat ky he thong van doc duoc ra tieng Viet.
  "lam-moi-album": "Đọc lại album từ Drive",
  "gui-thong-bao": "Gửi thông báo cho khách",
  "khach-bat-thong-bao": "Khách bật thông báo",
  "khach-tat-thong-bao": "Khách tắt thông báo",
  "khach-mo-lai-muc": "Khách mở lại thư mục đã báo xong",
  "khach-bo-tim": "Khách bỏ tim sau khi đã báo xong",
  "khach-sua-dan": "Khách sửa lời dặn sau khi đã báo xong",
  "khach-chuyen-thong-bao": "Máy khách chuyển sang nhận tin album khác",
  "nv-bat-thong-bao": "Bật thông báo trên máy",
  "nv-tat-thong-bao": "Tắt thông báo trên máy",
  "doi-buoc-anh-goc": "Đổi bước: đã gửi ảnh gốc",
  "doi-buoc-hoan-thien": "Đổi bước: đã gửi ảnh hoàn thiện",
  "doi-buoc-giao-vay": "Đổi bước: đã giao váy mọi buổi",
  "doi-buoc-ngay-chup": "Đổi bước: theo ngày chụp trên lịch",
  "doi-buoc-sang-tiec": "Đổi bước: chuyển sang nhánh tiệc",
  "doi-buoc-nhan-hinh": "Đổi bước: đã nhận hình in về tiệm",
  "doi-buoc-giao-khach": "Đổi bước: đã giao hình cho khách",
  "doi-buoc-khach-chon": "Đổi bước: khách đã chọn xong",
  "doi-buoc-da-chup": "Đổi bước: đã chụp xong",
  "doi-trang-thai": "Đổi trạng thái hợp đồng (chọn tay)",
  "gui-in": "Gửi in cho xưởng",
};
