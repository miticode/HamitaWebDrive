# Dựng lại web giao ảnh cho khách chọn — bản tóm tắt cho người làm

Tài liệu này mô tả **phần web khách xem và chọn ảnh** của Hamita Studio
(https://www.hamitastudio.com), đủ để dựng lại từ con số không.

**Phạm vi:** chỉ phần giao ảnh. Phần CRM của bản gốc (hợp đồng, phiếu thu,
nhân viên, chấm công, lương, lịch chụp, đồng bộ AppSheet) **nằm ngoài tài
liệu này** và không cần tới.

Mọi con số và lý do dưới đây lấy từ bản đang chạy thật, không phải phỏng đoán.
Chỗ nào ghi "đã thử và loại" thì **đừng đề xuất lại** — người ta đã mất thời
gian cho nó rồi.

---

## 1. Sản phẩm làm gì

Studio chụp ảnh cưới xong, đổ ảnh lên Google Drive như vẫn làm. Web tạo một
link cho mỗi nhà. Khách mở link trên điện thoại, xem toàn bộ ảnh, **thả tim**
những tấm muốn in, ghi chú thêm nếu cần ("tấm này xoá mụn giúp em"), rồi bấm
"đã chọn xong". Studio mở trang quản lý thấy đúng danh sách khách chọn, đem đi
in.

Thay cho việc gửi link Drive trần (khách lạc trong hàng trăm tấm, chọn bằng
cách nhắn tên file qua Zalo).

**Điều kiện cốt lõi: ảnh KHÔNG rời Google Drive.** Web chỉ là lớp hiển thị.
Studio không phải tải ảnh lên đâu nữa, không tốn chỗ chứa, và thả thư mục mới
vào Drive là khách F5 thấy ngay. Mọi quyết định kiến trúc bên dưới đều chảy ra
từ ràng buộc này.

---

## 2. Hạ tầng

| Lớp | Bản gốc dùng | Ghi chú |
|---|---|---|
| Khung web | Next.js App Router (hiện 16.x), React 19, TypeScript | Server Components là mặc định |
| CSS | Tailwind v4, không thư viện giao diện nào khác | Cố ý: xem §8 |
| Database | Postgres (Neon) qua Prisma + `@prisma/adapter-neon` | Chỉ lưu *lựa chọn* và *siêu dữ liệu*, không lưu ảnh |
| Ảnh | Google Drive, đọc bằng Service Account | Quyền `drive.readonly` |
| Chạy ở đâu | Vercel | Gói Pro vì băng thông ảnh |
| Đệm ảnh (tuỳ chọn) | Cloudflare Worker | Gánh băng thông ảnh, xem §7 |

**Quyền Google:** bắt buộc `drive.readonly`. Phạm vi hẹp `drive.file` **không
dùng được** — Google nói rõ: người dùng chọn một thư mục thì cũng không cấp
quyền đọc nội dung bên trong.

Biến môi trường tối thiểu: `DATABASE_URL`, `ADMIN_PASSWORD`, khoá Service
Account của Google, `NEXT_PUBLIC_SITE_URL`.

---

## 3. Mô hình dữ liệu

Chỉ những bảng thuộc phần chọn ảnh. Tên cột giữ nguyên bản gốc để dễ đối chiếu.

### `Gallery` — một album giao cho một nhà

```
id, slug (duy nhất), title, clientName, message
driveFolderId              thư mục gốc trên Drive
accessCode                 mã để chọn ảnh, dạng "HAMITA-AB12"
allowDownload              cho khách tải ảnh về hay không
coverFileId, coverPinned   ảnh bìa; coverPinned = người chọn tay
photoCount, albumCount, subfolders[], dungLuongMB   số liệu chụp lại từ Drive
luotXem, xemLanDau, xemLanCuoi, luotTai, taiLanCuoi  theo dõi khách
syncedAt, treeMoc          mốc đọc lại Drive
expiresAt                  mốc studio dự định xoá ảnh khỏi Drive
soAnhTrongGoi, giaAnhThem  gói ảnh: trong gói bao nhiêu tấm, vượt thì bao nhiêu/tấm
createdAt
```

### `SelectionList` + `Selection` — khách chọn gì

```
SelectionList: id, galleryId, name, icon, position
Selection:     id, listId, driveFileId, fileName, albumName, visitorId, note, createdAt
               @@unique([listId, driveFileId, visitorId])
```

Hiện chỉ còn **một** danh sách: "Ảnh in" (trái tim). Bản đầu có thêm danh sách
"Ảnh chọn" riêng, đã bỏ — giữ cấu trúc nhiều danh sách phòng sau này.

`Selection` **lưu cả `fileName` và `albumName`**, không chỉ `driveFileId`. Lý
do: ảnh bị xoá hoặc tải lên lại trên Drive thì mã file đổi, nhưng danh sách
vẫn đọc được tên tấm khách đã chọn. Chuyện này đã xảy ra thật — một thư mục bị
xoá rồi tải lại, 150/150 mã chết, phải ghép lại theo tên file.

**Nên thêm ngay từ đầu (bản gốc thiếu):** `width`, `height` vào `Selection`.
Trang quản lý không gọi Drive (§8 nguyên tắc 9) nên không biết tỉ lệ ảnh, đành
dựng lưới ô vuông. Có hai số đó thì dựng được lưới theo tỉ lệ thật. Trang
khách đã có sẵn hai số đó lúc khách chọn — chỉ việc gửi kèm.

### `MucXong` — khách báo xong *từng thư mục con*

```
id, galleryId, albumId, tenMuc, xongLuc, loai, hanLay
@@unique([galleryId, albumId])
```

- `albumId` chuỗi rỗng = ảnh nằm ngay thư mục gốc.
- `loai`: `"xong"` (duyệt xong, đem đi in) hoặc `"can-sua"` (khách muốn chỉnh lại).
  Một thư mục chỉ mang MỘT trạng thái; bấm nút khác thì dòng cũ đổi loại.
- `hanLay`: ngày khách cần lấy hình, chỉ hỏi ở thư mục file gốc. `null` có hai
  nghĩa hợp lệ: thư mục không thuộc diện hỏi, hoặc khách bấm "chưa biết".
  Lưu `DateTime` nhưng **chỉ dùng phần ngày** (đặt 00:00 giờ studio).

### Các bảng nhỏ

```
MoMuc    galleryId, albumId, tenMuc, luc   — khách mở thư mục nào, lúc nào
BiaMuc   galleryId, albumId, fileId        — ảnh bìa riêng từng thư mục
GoiMuc   galleryId, albumId, tenMuc, soAnh — gói ảnh riêng từng thư mục
PushSub  galleryId, endpoint, p256dh, auth — phiếu thông báo đẩy
Moc      ten, luc                          — các mốc thời gian toàn hệ thống
LoginAttempt  ip, createdAt                — chống dò mã album
GoogleAccount id, email, refreshToken      — refresh token PHẢI mã hoá
```

**Quy tắc đặt bảng:** thứ gì gắn với một **thư mục con** thì phải là bảng
riêng tra theo `(galleryId, albumId)`, không nhét thêm cột vào `Gallery`. Một
album có năm sáu thư mục, mỗi thư mục một trạng thái riêng.

---

## 4. Ba luồng chính

### 4.1 Studio tạo link

1. Dán link thư mục Drive vào ô ở `/admin`, đặt tên nhà, đặt mã.
2. Web đọc cây thư mục qua Service Account, **chụp lại số liệu vào database**
   (số ảnh, số thư mục con, tên các thư mục, dung lượng).
3. Sinh slug có **đuôi ngẫu nhiên 6 ký tự** (`le-han-k7m2xq`). Không dùng slug
   đoán được: link rời khỏi tay khách rất dễ.
4. Dựng sẵn ảnh đầu tiên qua CDN (`after()` nên người tạo không phải đợi).

**Không làm trình duyệt thư mục Drive trong web.** Đã thử, đã bỏ, chỉ giữ ô
dán link.

### 4.2 Khách xem và chọn

1. Mở `/g/<slug>` — **xem được ngay, không cần mã**. Nếu album nhiều thư mục
   con thì hiện màn chọn thư mục trước.
2. Lưới ảnh tải dần. Bấm một tấm thì mở khung xem to (nền đen).
3. Muốn thả tim thì nhập mã album. Mã kiểm **ở máy chủ**.
4. Mỗi tấm có ô ghi chú riêng, **có nút xác nhận nhìn thấy được** — lưu ngầm
   là chưa đủ, khách không tin.
5. Chọn xong bấm "Đã chọn xong" cho **thư mục đang mở** (không phải cả album).
   Thư mục file gốc thì hỏi thêm ngày cần lấy hình.

### 4.3 Studio nhận kết quả

1. `/admin` hiện lưới thẻ album, mỗi thẻ có nhãn "Đã chọn xong · <tên thư mục>".
2. Mở `/admin/<slug>` xem đúng những tấm khách chọn, kèm ghi chú.
3. Nhóm theo thư mục, **thư mục khách chọn SAU đứng TRƯỚC** — việc mới nhất là
   việc cần làm.

---

## 5. Các trang

### Phía khách

| Đường dẫn | Việc |
|---|---|
| `/g/[slug]` | Bìa album; nhiều thư mục con thì là màn chọn thư mục |
| `/g/[slug]/[albumId]` | Lưới ảnh của một thư mục |
| `/g/[slug]/manifest.webmanifest` | Cho khách cài album như một app |
| `/xem-thu/[slug]` | Studio xem thử đúng thứ khách thấy |

Thành phần đáng chú ý trong `/g/[slug]/`:

- **`PhotoGrid`** — lưới ảnh. Mỗi ô bọc `memo` nên mở/đóng ảnh to không vẽ lại
  cả trăm ô. **Xếp theo HÀNG** (`flex-wrap` + `flex-grow` theo tỉ lệ ảnh quanh
  một chiều cao chung), **không dùng `columns-*`** — xem §9.
- **`Selection`** — giữ trạng thái chọn, đồng bộ với máy chủ.
- **`GalleryHeader`** — thanh dính trên cùng: nút quay lại, tên thư mục, số đã
  chọn. **Con số cũng là nút lọc**: bấm vào chỉ hiện ảnh đã chọn.
- **`CodeForm` / `CodeDialog`** — nhập mã.
- **`XacNhanXong`, `HoiNgayLay`** — báo xong, hỏi ngày lấy hình.
- **`HuongDanChon`, `HopHoiDap`** — hướng dẫn và hỏi đáp, **không dùng AI**,
  khách **bấm** chứ không gõ.
- **`NutChiaSe`** — gửi link cho người thân, chia sẻ **đúng thư mục đang mở**.
- **`TuLamMoi`** — tự lấy lại nội dung khi khách quay lại sau hơn 20 giây.
  Cần vì mở lại app đã cài **không phải** là tải trang mới.

### Phía studio

| Đường dẫn | Việc |
|---|---|
| `/admin` | Lưới thẻ album, ô tìm, nút lọc, tạo link mới |
| `/admin/[slug]` | Ảnh khách đã chọn, ghi chú, đổi bìa, cài đặt album |
| `/admin/thong-ke` | Thống kê |

Đăng nhập bằng **một mật khẩu chung** trong biến môi trường (`ADMIN_PASSWORD`),
cookie là HMAC của mật khẩu. Đủ cho một studio. Có sẵn cơ chế "đăng xuất mọi
máy": đổi một mốc đem đi băm thì mọi phiếu cũ hết hiệu lực, mật khẩu vẫn nguyên.

---

## 6. API

| Đường | Việc |
|---|---|
| `GET /api/img/[fileId]?w=<cỡ>` | Proxy ảnh xem. Chặn nhúng từ web khác |
| `GET /api/download/[fileId]?slug=<slug>` | Tải ảnh gốc, đã xoá metadata GPS |
| `GET/POST /api/selections` | Đọc và ghi lựa chọn. **Cả GET cũng phải hỏi mã** |
| `POST /api/gallery-done` | Khách báo xong một thư mục, kèm `hanLay` |
| `POST /api/push` | Đăng ký nhận thông báo đẩy |
| `GET /api/suc-khoe` | Kiểm tra sức khoẻ |
| `/api/google/connect`, `/api/google/callback` | Nối tài khoản Drive |
| `GET /api/admin/photos` | Danh sách ảnh cho hộp đổi bìa |

---

## 7. Đường đi của một tấm ảnh

Đây là phần tốn tiền nhất và cũng nhiều bẫy nhất.

```
<img src={duongDanAnh(fileId, 960)}>
      │
      ├── có Worker  → https://<worker>/i/<fileId>?w=960
      │                   Worker hỏi Drive, nén, trả, tự đệm
      │                   lo không nổi thì chuyển hướng 302 về ↓
      │
      └── không có   → /api/img/<fileId>?w=960   (chạy trên Vercel)
```

**Mọi địa chỉ ảnh phải đi qua một hàm duy nhất** (`duongDanAnh()`). Viết tay
`/api/img/...` ở một chỗ nào đó là chỗ ấy không bao giờ qua Worker.

Quy tắc bắt buộc:

- **Cỡ ảnh tính theo CẠNH DÀI, không phải chiều rộng.** Ảnh cưới phần lớn là
  ảnh dọc; giới hạn theo chiều rộng cho ra ảnh cao gấp rưỡi mức màn hình cần.
- **Chỉ nhận 5 cỡ cố định**: 320 / 640 / 960 / 1440 / 2048. Cho cỡ tuỳ ý là
  mỗi khách một cỡ, CDN không đệm được gì.
- **Luôn ưu tiên bản dựng sẵn của Google** (tham số `=s` của Drive), chỉ tải
  bản gốc khi Drive chưa có. Lưu ý: xin cỡ bằng hoặc lớn hơn ảnh gốc thì Google
  trả nguyên file gốc.
- **Không dùng `next/image`.** Vercel giới hạn số ảnh tối ưu mỗi tháng, mà ở
  đây ảnh đã được Google dựng sẵn rồi.
- **Nới trần điểm ảnh của `sharp`.** Mặc định 268 triệu điểm; ảnh in khổ lớn
  vượt xa (tấm mica 60×120cm = 18000×36000 = 648 triệu điểm) và route trả lỗi
  sau 30 giây chờ. Phải truyền trần mới vào **mọi** lời gọi `sharp()` — bỏ sót
  một chỗ là ảnh xem được mà tải về hỏng.

### Chặn nhúng từ web khác

Đọc `Referer` **trước**, chỉ khi không có Referer mới xét `Sec-Fetch-Site`.

Bẫy đã mất một buổi để tìm: **`Sec-Fetch-Site` KHÔNG reset lại sau mỗi chặng
chuyển hướng.** Khách xem ảnh qua Worker, Worker chuyển hướng 302 về
`/api/img` — chặng thứ hai vẫn mang `Sec-Fetch-Site: cross-site` từ chặng đầu,
và bị chính mình chặn 403.

Giới hạn chấp nhận được: ảnh **đã từng có người xem** nằm trong cache CDN nên
hàm kiểm Referer không chạy lại. Mọi kiểu chặn hotlink kết hợp CDN đều vậy;
sửa tiếp là phải hy sinh cache.

### Tải ảnh về máy

- **Máy tính**: tải file nén cả thư mục.
- **Điện thoại**: tải **từng tấm** — máy không mở được file nén.
- **Khay chia sẻ chỉ dành cho iPhone.** Máy tính và Android tải thẳng.

Bẫy: nút "Lưu ảnh" trên iPhone gọi `fetch` để lấy tệp vào bộ nhớ rồi đưa sang
khay chia sẻ. Khi đường tải chuyển sang tên miền khác (Worker), `fetch` đó
thành khác tên miền và **bị chặn sau khi đã theo chuyển hướng** — không có mã
lỗi nào để lần. Worker phải khai `Access-Control-Allow-Origin` trên **mọi**
phản hồi, kể cả báo lỗi, và chỉ cho đúng tên miền đang hỏi, không dùng `*`.

**Luật rút ra:** dời một đường API sang tên miền khác thì phải rà xem có chỗ
nào gọi nó bằng `fetch` không. Thẻ `<a>` và `<img>` không sao; `fetch` và
`XMLHttpRequest` thì chết.

---

## 8. Quyết định đã chốt — giữ nguyên

Mỗi dòng là một thứ đã trả giá để biết.

### Truy cập và lựa chọn

1. **Chỉ MỘT chế độ truy cập**: ai có link đều xem được toàn bộ ảnh; muốn thả
   tim thì nhập mã. Đã làm ba chế độ (mở tự do / cần mã / riêng tư) rồi gỡ.
2. **Cả nhà dùng chung MỘT mã, nên chung MỘT danh sách chọn.** Cô dâu chọn
   trên điện thoại, mở laptop vẫn thấy đúng; hai người cùng tim một tấm chỉ
   tính một lần. **Đừng nhận diện từng khách riêng** — đã thử bằng số điện
   thoại rồi bỏ.
3. **Kiểm mã ở PHÍA MÁY CHỦ, không chỉ giấu nút.** *Cả GET cũng phải hỏi mã.*
   Đây là lỗ đã có thật: đường GET vốn mở, nên bất kỳ ai cầm link — một lần
   chuyển tiếp Zalo là đủ — đọc được cả danh sách khách chọn lẫn ghi chú riêng
   ("in cỡ 40x60"). Ai có link đều **xem ảnh** được, không có nghĩa ai có link
   đều xem được **khách đã chọn gì**.
4. **Khi chọn ảnh, máy khách gửi Ý ĐỊNH** (`muon: true/false`), không để máy
   chủ tự lật ngược theo database. Đo thật trên bản cũ:

   ```
   Máy A (vợ)    thả tim tấm X  →  {"selected": true}
   Máy B (chồng) thả tim tấm X  →  {"selected": false}   ← máy chủ XOÁ
   ```

   Ba lớp phải giữ đủ: gửi `muon`; **đọc giá trị máy chủ trả về** rồi lấy đó
   làm chuẩn (chỉ kiểm `res.ok` là chưa đủ — 200 vẫn có thể mang kết quả ngược
   với thứ giao diện đang hiện); và hỏi lại danh sách định kỳ.
   `muon` **không bắt buộc** — máy đang mở sẵn trang với JS cũ vẫn gửi thiếu.
5. **Đồng bộ bằng cách hỏi lại mỗi 30 giây**, và chỉ khi tab đang mở *và* khách
   còn động vào trang trong 5 phút gần đây, cộng một lần ngay khi khách quay
   lại tab. **WebSocket đã cân nhắc và loại**: mỗi kết nối ghim vào một
   function instance nên vợ và chồng rơi vào hai instance là tin không sang
   được nhau; muốn phát tán phải thêm Redis. Hỏi lại tốn 1.329 byte mỗi lượt —
   rẻ hơn và chạy đúng ở mọi instance.
6. **Trạng thái "đã chọn xong" tính RIÊNG từng thư mục con.** Một cột chung cả
   album thì khách xong thư mục đầu, sang thư mục thứ hai vẫn thấy "đã báo
   xong". Con số hỏi khách ("chọn xong N tấm rồi phải không ạ?") cũng phải đếm
   riêng trong thư mục đang mở.
7. **Thư mục ảnh đã chỉnh hỏi câu khác hẳn thư mục file gốc**, và có HAI lối
   ra: "Đã ok" và "Cần chỉnh lại". File gốc thì hỏi *chọn tấm nào để chỉnh*;
   ảnh đã chỉnh thì hỏi *duyệt hay sửa lại*.
8. **Ô ghi chú phải có nút xác nhận nhìn thấy được.** Lưu ngầm là chưa đủ.

### Dữ liệu và Drive

9. **Không chụp danh sách ảnh vào database.** Mỗi lần khách mở trang thì đọc
   thẳng Drive (cache 5 phút). Đây là thứ làm nên "link sống".
10. **Trang quản lý KHÔNG gọi Drive.** Số liệu từng album chụp lại vào database
    lúc tạo link và mỗi lần bấm "Làm mới". Đọc thẳng Drive thì 9 album ≈ 70 lần
    gọi, chậm 8–10 giây mỗi lần mở trang.
11. **"Làm mới" và "Gửi thông báo" là HAI nút tách bạch.** Gộp lại thì studio
    sửa một lỗi chính tả cũng bắn thông báo cho khách.
12. **Không tìm thấy thư mục thì ĐỌC LẠI Drive rồi mới kết luận `notFound()`.**
    Cache 5 phút làm hai lượt đọc lệch nhau: hộp "Đổi bìa" liệt kê ảnh từ một
    lượt, máy chủ kiểm ở lượt khác — khách thấy ảnh ngay trước mắt mà bị báo
    "không nằm trong thư mục".
13. **Trang khách không được chết vì Drive trục trặc.** Drive lỗi thì hiện cái
    hiện được, báo rõ, đừng đổ cả trang.
14. **Ảnh sắp theo GIỜ CHỤP**, trừ thư mục ảnh đã chỉnh (thư mục đó theo tên
    file, vì thứ tự tên là thứ tự studio đã sắp).
15. **Slug có đuôi ngẫu nhiên 6 ký tự.** **Refresh token Google phải mã hoá**
    trước khi ghi vào database.

### Giao diện

16. **Giao diện cố định tông sáng**, không đổi theo cài đặt máy khách. Album
    gửi khách là bộ mặt studio nên phải giống nhau trên mọi máy. Riêng khung
    xem ảnh to vẫn nền đen vì ảnh nổi hơn hẳn.
17. **Mọi lớp CSS dùng chung nằm trong `@layer components`.** Không cài thư
    viện giao diện nào (không shadcn, không lucide) — bản gốc chốt vậy và giữ
    được.
18. **Ba kích thước ảnh trên trang khách là chuyện AN TOÀN, không phải thẩm
    mỹ** — khách phải thấy đủ rõ để biết mình chọn đúng tấm.
19. **Vùng bấm tối thiểu 38–56px** cho ngón tay.
20. **Chữ bị `truncate` thì phải có `title`.** Cắt cho vừa thẻ là đúng; cắt
    xong không cho xem lại là mất thông tin thật.
21. **Lưới "ảnh khách đã chọn" dùng ô vuông + `object-contain`.** Dùng
    `aspect-[3/4] object-cover` thì ảnh tiệc chụp ngang bị xén mất hai bên —
    đúng phần nhiều người ngồi trong bàn, mà đây là trang đối chiếu trước khi
    giao in.
22. **Tên studio chỉ có MỘT nguồn duy nhất** trong `constants.ts`.
23. **Mọi phép chia theo ngày tháng tính theo giờ studio**, không theo giờ máy
    chủ. Vercel chạy giờ UTC; 00:00 ngày 20 giờ Việt Nam là 17:00 ngày 19 UTC.

### App và thông báo

24. **Service worker TUYỆT ĐỐI không cache.** Album là thứ thay đổi liên tục.
25. **Biểu tượng app là LOGO STUDIO**, không phải ảnh của khách.
26. **Lời mời cài app phải chốt TRƯỚC khi React chạy**, và Android không bao
    giờ bị giấu nút.
27. **Phiếu thông báo đẩy chết theo HAI kiểu.** Dịch vụ trả 404/410 là một
    (khách gỡ app). Kiểu thứ hai: dữ liệu phiếu tự nó hỏng — lỗi xảy ra lúc
    **mã hoá**, chưa kịp gửi đi đâu nên **không có mã trạng thái nào cả**. Chỉ
    bắt 404/410 thì phiếu rác nằm lại vĩnh viễn.
28. **Bấm thông báo phải `navigate()` tới đúng nơi**, không chỉ `focus()` —
    cửa sổ hiện lên vẫn ở trang cũ.

---

## 9. Bẫy kỹ thuật — đọc trước khi vấp

**Lưới ảnh có tải thêm KHÔNG được dùng cột báo (`columns-*`).** Cột báo xếp
ảnh **dọc** hết cột này mới sang cột kia, và mỗi lần nối thêm 60 tấm thì trình
duyệt chia lại mọi cột — tấm thứ 30 đang xem bị đẩy từ (334, 4372) sang
(24, 8409), khách thấy "ảnh lộn xộn, lướt tới ảnh mới thì mất chỗ". Xếp theo
**hàng** (`flex-wrap`, `flex-grow` theo tỉ lệ ảnh quanh một chiều cao chung):
đúng thứ tự, không xén, ảnh tải thêm chỉ nối hàng mới.

**`fetch` không ném lỗi khi máy chủ trả 4xx** — chỉ ném khi đứt mạng. **Luôn
kiểm `res.ok`.** Bỏ qua là giao diện hiện "đã lưu" trong khi máy chủ không lưu
gì. Lỗi này đã xảy ra hai lần trong dự án.

**`cache: "no-store"` phá việc dựng sẵn ảnh** — header đó bảo CDN đừng lưu,
đúng cái việc đang cố làm.

**`shrink-0` trong flex làm chữ TRÀN RA NGOÀI thẻ rồi bị cắt cụt.** Đo trên
thẻ 298px: tràn 76px, bị `overflow-hidden` xén mất, nhìn như chữ bị mất. Dùng
**`min-w-0`** cho khối chứa chữ do người dùng đặt, rồi `flex-wrap` mới xếp
xuống dòng được. `shrink-0` chỉ dành cho thứ có bề rộng cố định và nhỏ.

**Mở lại app đã cài KHÔNG phải là tải trang mới.** Hệ điều hành khôi phục
nguyên cửa sổ cũ trong bộ nhớ, nên studio vừa thêm thư mục mà khách bấm lối
tắt thì vẫn thấy bộ ảnh lần trước.

**Tab chạy nền bị ép `setTimeout` về 1 giây.** Mọi phép đo tốc độ trong tab ẩn
đều ra ~1000ms và hoàn toàn sai. Đo bằng `MutationObserver` hoặc sự kiện.

**ESLint của React 19 bắt hai thứ, và cả hai đều là lỗi thật:**
- Gọi hàm bất thuần lúc dựng giao diện (`Date.now()` trong thân component) —
  máy chủ một mốc, máy khách một mốc, hai bên ra hai con số. Để `null` ở lượt
  đầu rồi tính trong `useEffect`.
- Đổi state đồng bộ trong thân `useEffect` — kéo theo một lượt vẽ lại ngay sau
  lượt vừa xong.

**Chú thích `{/* … */}` không đứng một mình trong `return (`** hay trong nhánh
của toán tử ba ngôi — chỗ đó chỉ nhận một phần tử gốc, mà chú thích JSX tính là
một phần tử. Lỗi báo rất khó lần.

**Đổi schema Prisma xong phải dừng dev server, xoá `.next`, chạy lại.** Không
thì server giữ client cũ và báo "Unknown argument".

**Tailwind v4 trả màu dạng `lab()`/`oklch()`** — không đọc bằng regex `rgb`
được. Muốn đo tương phản thì quy về sRGB qua canvas.

**Tệp `"use server"` chỉ được export HÀM ASYNC.** Export một hằng số là Next
từ chối dựng. Để hằng số và hàm thuần ở một tệp `*Chung.ts` riêng.

**Một byte NUL lẫn vào mã nguồn làm CẢ TỆP tàng hình với `grep`.** Chương
trình vẫn chạy đúng, nhưng `file` nhận cả tệp là nhị phân nên mọi công cụ dò
theo dòng đều bỏ qua. Kiểm nhanh: `file src/**/*.tsx` — tệp lành phải ra
"UTF-8 text", tệp hỏng ra "data".

---

## 10. Đã thử và bị loại — đừng đề xuất lại

- **Nhận diện khách bằng số điện thoại** — code xong rồi bỏ.
- **Ba chế độ truy cập** (mở tự do / cần mã / riêng tư) — chỉ giữ một.
- **Duyệt thư mục Drive trong trang quản lý** — chỉ giữ ô dán link thủ công.
- **Phạm vi quyền `drive.file`** — Google không cho đọc nội dung bên trong.
- **Tạo thư mục mẹ chung trên Drive** — studio không muốn sắp xếp lại Drive.
- **WebSocket cho đồng bộ lựa chọn** — xem §8 mục 5.
- **Cột báo (`columns-*`) cho lưới ảnh có tải thêm** — xem §9.

---

## 11. Thứ tự dựng

Làm theo thứ tự này thì mỗi đợt đều có thứ chạy được để xem.

**Đợt 1 — xem được ảnh.** Nối Drive bằng Service Account, đọc cây thư mục,
proxy ảnh (`/api/img` với 5 cỡ cố định, theo cạnh dài), `PhotoGrid` xếp theo
hàng, trang `/g/[slug]`. Chưa cần database.

**Đợt 2 — tạo và quản lý link.** Database, bảng `Gallery`, trang `/admin` với
ô dán link Drive, slug có đuôi ngẫu nhiên, chụp số liệu vào database, ảnh bìa.
Đăng nhập bằng mật khẩu chung.

**Đợt 3 — khách chọn ảnh.** `SelectionList` + `Selection`, mã album,
`/api/selections` (**GET cũng hỏi mã**), gửi `muon` thay vì lật ngược, đồng bộ
định kỳ, ô ghi chú có nút xác nhận.

**Đợt 4 — nhiều thư mục con.** Màn chọn thư mục, `MucXong` theo từng thư mục,
`BiaMuc`, báo xong riêng từng thư mục, hai lối ra cho thư mục ảnh đã chỉnh.

**Đợt 5 — tải ảnh.** `/api/download` có `?slug=`, xoá metadata GPS, file nén
cho máy tính, từng tấm cho điện thoại, khay chia sẻ cho iPhone. **Nới trần
điểm ảnh của `sharp` ngay từ đầu.**

**Đợt 6 — app và thông báo.** `manifest.webmanifest` theo từng album, service
worker không cache, thông báo đẩy, `TuLamMoi`.

**Đợt 7 — tiết kiệm băng thông.** Cloudflare Worker đệm ảnh, có đường lui về
`/api/img` khi Worker lo không nổi. Nhớ danh sách host cho phép ở Worker phải
**khớp** danh sách ở route Vercel, và nhớ bẫy `Sec-Fetch-Site` ở §7.

---

## 12. Ngoài phạm vi

Bản gốc còn một phần CRM ở `/quan-ly`: hợp đồng, chi tiết hợp đồng, phiếu thu,
sổ quỹ, nhân viên, chấm công, lương, đơn từ, lịch chụp, đầu việc, dịch vụ, và
một đường đồng bộ từ AppSheet. Phần đó **độc lập** với web chọn ảnh — chỉ dính
nhau ở một cột `Gallery.hopDongId` để biết album này thuộc hợp đồng nào.

Bỏ hẳn phần CRM thì web chọn ảnh vẫn chạy đủ. Bỏ cột `hopDongId` và bảng
`AlbumHopDong` là xong.

Phần "gói ảnh" (`soAnhTrongGoi`, `giaAnhThem`, `GoiMuc`) thì **thuộc web chọn
ảnh**, không thuộc CRM — nó là thứ hiện cho khách biết gói của mình gồm bao
nhiêu tấm và vượt thì tính bao nhiêu một tấm. Giữ lại.
