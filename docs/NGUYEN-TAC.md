# Nguyên tắc chi tiết — web giao ảnh Hamita Studio

Tách khỏi `CLAUDE.md` ngày 09/10/2026. Tệp đó nạp vào mọi phiên nên chỉ giữ
danh mục tên; mọi lý do, số đo và bẫy đi kèm nằm ở đây.

**Đọc đúng mục trước khi sửa phần tương ứng.** Mỗi mục là một quyết định đã
trả giá — có cái vá một lỗ bảo mật thật, có cái sửa một lỗi khách gặp trên
điện thoại. Làm theo mỗi cái tên trong danh mục mà không đọc lý do là cách
chắc chắn nhất để lặp lại đúng lỗi cũ.

Không biết nên đọc mục nào: hỏi bản đồ graphify trước
(`graphify explain "<tên hàm>"` cho biết tệp và dòng), hoặc tìm theo tên tệp
ngay trong tệp này.

---

## Nguyên tắc tuyệt đối không được đổi

Đây là những quyết định đã chốt sau khi thử và loại các phương án khác. Muốn
thay đổi thì phải hỏi trước và nêu rõ lý do.

**1. Chỉ có MỘT chế độ truy cập: xem tự do, cần mã để chọn ảnh.**
Khách mở link là xem được toàn bộ ảnh. Muốn thả tim thì phải nhập mã của album
(dạng `HAMITA-AB12`). Đã từng làm ba chế độ rồi gỡ đi — đừng thêm lại.

**2. Cả album dùng chung MỘT mã, nên chung MỘT danh sách chọn.**
Nhờ vậy cô dâu chọn trên điện thoại rồi mở laptop vẫn thấy đúng, và hai người
cùng tim một tấm chỉ tính một lần. Đừng nhận diện từng khách riêng (đã thử bằng
số điện thoại rồi bỏ).

**3. Kiểm tra mã ở PHÍA MÁY CHỦ, không chỉ giấu nút.**
`/api/selections` phải tự xác thực. Giấu nút ở giao diện là vô nghĩa.

**Cả GET cũng phải hỏi mã, không riêng POST/PATCH.** Đây là lỗ đã có thật, vá
ngày 27/08/2026: đường GET vốn mở tự do, nên bất kỳ ai cầm link album — thứ rời
khỏi tay khách rất dễ, một lần chuyển tiếp Zalo là đủ — đọc được cả danh sách
khách đã chọn lẫn ghi chú riêng của họ ("in cỡ 40x60"). Đã đo trên bản đang
chạy: gọi thẳng đường đó không có gì trong tay vẫn trả về đủ. Đừng nghĩ "đọc
thì có sao đâu" mà mở lại — nguyên tắc 1 nói ai có link đều **xem ảnh** được,
không nói ai có link đều xem được **khách đã chọn gì**.

Vá ở máy chủ thì phải vá kèm ở máy khách: nhịp đồng bộ trong `Selection.tsx`
có `unlocked` trong dãy phụ thuộc để khách nhập mã xong là tải lại ngay. Thiếu
chốt đó, khách ngồi nhìn màn hình trống tới 15 giây rồi tưởng những tấm cả nhà
đã chọn bị mất. Đo thật sau khi vá: nhập mã xong **873ms** là danh sách về,
và thư mục có sẵn lựa chọn cũ vẫn hiện đúng "Ảnh in 1 · Ảnh chọn 1".

**4. Không chụp danh sách ảnh vào database.**
Mỗi lần khách mở trang thì đọc thẳng Drive (cache 5 phút). Đây là thứ làm nên
"link sống": studio thả folder mới vào Drive là khách F5 thấy ngay.

**5. Kích thước ảnh tính theo CẠNH DÀI, không phải chiều rộng.**
Ảnh cưới phần lớn là ảnh dọc; giới hạn theo chiều rộng sẽ cho ra ảnh cao gấp
rưỡi mức màn hình cần.

**6. Luôn ưu tiên bản dựng sẵn của Google, dùng tham số `=s`.**
Xin cỡ **bằng hoặc lớn hơn** ảnh gốc thì Google trả về nguyên file gốc (có thể
6 MB). Dùng `=w` là dính bẫy này.

**7. Không dùng `next/image`.** Vercel giới hạn số ảnh tối ưu mỗi tháng; việc
resize đã do `/api/img` lo.

**8. Chỉ nhận 6 cỡ ảnh cố định** (320/640/960/1440/2048/4096). Cho truyền cỡ tuỳ ý
thì cache vỡ vụn và dễ bị lạm dụng.

*4096 thêm 31/12/2026* (anh duyệt, trước đó là 5 cỡ tới 2048): CHỈ dùng khi
khách phóng to trong khung xem ảnh — anh xem trên điện thoại thấy phóng to
mờ, vỡ. Đo ảnh gốc 5944px/11MB: bản 4096 nặng 655–765KB, bản 2048 là
220–249KB. Máy khách chỉ xin 4096 khi cạnh dài ảnh gốc lớn hơn 4096 (nguyên
tắc 6). Hai danh sách cỡ phải khớp nhau: `CO_ANH` ở `worker/src/anhXem.ts` và
`ALLOWED_SIZES` ở `src/app/api/img/[fileId]/route.ts` — và **Worker phải lên
TRƯỚC web**: web xin `?w=4096` mà Worker cũ làm tròn về 2048 thì trình duyệt
giữ nhầm bản 2048 dưới địa chỉ đó cả năm (`immutable`).
Đánh đổi đã nói với anh: album tắt quyền tải thì khách vẫn xem được bản 4096.

**9. Trang quản lý KHÔNG gọi Drive.**
Ảnh bìa, số ảnh, tên thư mục con đều lưu sẵn trong database, chụp lại lúc tạo
link và mỗi lần bấm "Làm mới". Đọc thẳng Drive thì 10 album là ~70 lần gọi,
chậm 8–10 giây mỗi lần mở trang.

**10. Ảnh bìa do người dùng chọn có cờ `coverPinned`** — nếu không, mỗi lần
"Làm mới" sẽ ghi đè bằng tấm đầu tiên.

**11. Mọi lớp CSS dùng chung phải nằm trong `@layer components`.**
Viết ngoài layer thì CSS thường luôn thắng lớp tiện ích của Tailwind — `padding`
của `.input` sẽ nuốt mất `pl-10`. Lỗi này âm thầm, không báo lúc build.

*Ngoại lệ có chủ đích:* khối chỉnh màu cứng cho chế độ tối ở cuối
`globals.css` (`[data-admin-theme="dark"] .text-red-700 {…}`) **cố ý viết
ngoài mọi layer**, vì ở đó cần **thắng** lớp tiện ích chứ không phải nhường
nó — trang quản lý có vài chỗ viết màu thẳng bằng `bg-amber-100`,
`text-red-700`… và trên nền tối chúng thành mảng chói hoặc chữ không đọc nổi.
Selector có thêm thuộc tính nên chỉ đè đúng trong trang quản lý ở chế độ tối.

*Ngoại lệ thứ hai:* khối **con trỏ bàn tay** nằm trong `@layer base` (không
phải `components`) — xem ngay dưới đây.

*Ngoại lệ thứ ba (18/12/2026):* khối **ô nhập 16px dưới 640px** ở cuối
`globals.css` cố ý viết ngoài layer để thắng `text-sm`/`text-xs` trên từng ô —
xem nguyên tắc 69.

**BẤM ĐƯỢC THÌ CON TRỎ PHẢI THÀNH BÀN TAY.** Anh yêu cầu 21/09/2026. Mặc định
trình duyệt cho `<button>` là mũi tên thường — chỉ `<a href>` mới sẵn bàn tay —
mà web này hầu hết là nút, nên trông như chữ chết. Khối trong `@layer base` ở
`globals.css` phủ: `button`, `summary`, `select`, `label[for]`, nhãn bọc ô tích
(`label:has(> input[type=checkbox])`), `[role="button"]`, và các `input` kiểu
bấm. Nút đang khoá (`:disabled`, `aria-disabled`) hiện **dấu cấm**, không phải
bàn tay: bàn tay trên nút bấm không ăn thua là hứa hão.

Phải là `@layer base` để lớp tiện ích `cursor-*` còn đè lên được — web đang có
ba chỗ cố ý khác đi: tấm phủ đóng bảng "…" (`cursor-default`), nút "Gửi thông
báo · 0 máy" (`cursor-not-allowed`), ảnh bấm để phóng to (`cursor-zoom-in`).
Viết trần ngoài layer là xoá sổ cả ba.

**GU CỦA HAMITA THẮNG SKILL THIẾT KẾ.** Anh cho cài skill `frontend-design`
của Anthropic ngày 23/09/2026 (`~/.claude/skills/frontend-design`). Skill đó
liệt kê mấy thứ là "dấu hiệu trang do máy sinh ra" và khuyên tránh — trong đó
có **đúng hai thứ web này dùng khắp nơi**:

- **Nhãn chữ hoa giãn cách trên mỗi tiêu đề** (`.eyebrow`) — đang dùng ở **57
  tệp**, là lựa chọn thống nhất của cả web từ đầu.
- **Chuỗi thông tin nối bằng dấu chấm giữa** ("Mã 123456 · gói 100 ảnh",
  "/g/slug · ngày tạo").

Hai thứ đó **ở nguyên**. Đừng đọc skill rồi đi "sửa cho khỏi giống AI": chúng
không phải mặc định ai đó bê vào, mà là hệ thống nhãn đã dùng nhất quán hàng
trăm chỗ và studio đã quen mắt. Skill dùng để tham khảo khi dựng giao diện MỚI,
còn những gì đã chốt trong tệp này và những gì anh đã duyệt thì skill không có
quyền lật lại.

**12. Giao diện cố định tông sáng**, không đổi theo cài đặt máy khách. Album gửi
khách là bộ mặt studio nên phải giống nhau trên mọi máy. Riêng khung xem ảnh to
vẫn nền đen.

*Ngoại lệ duy nhất, thêm ngày 25/08/2026:* **trang quản lý `/admin` có nút đổi
tông sáng/tối.** Điều khoản trên nói về album gửi khách; trang quản lý chỉ mình
studio dùng và thường mở lâu để dò số liệu, nên để tự chọn là đúng. Phạm vi
được khoá bằng chính cách gắn: `data-admin-theme` nằm trên một **thẻ bọc bên
trong `/admin`** (`src/app/admin/layout.tsx`), **không phải trên `<html>`** —
rời khỏi trang quản lý là thẻ đó biến mất nên trang khách không có đường nào
dính tông tối. Đừng chuyển thuộc tính này lên `<html>`.
Lựa chọn lưu bằng **cookie** (`admin-tong`) chứ không phải localStorage, để máy
chủ dựng sẵn đúng tông ngay dòng HTML đầu — dùng localStorage thì trang luôn
hiện ra sáng rồi mới nháy sang tối.
Đã đo thật: ở tông tối, số liệu trên thẻ album đạt tỉ lệ tương phản 6,15 (bản
sáng 5,48) và dòng đường dẫn nhỏ đạt 4,73 (bản sáng chỉ 2,77) — tức là tối
đọc số **rõ hơn** sáng, đúng mục đích khi làm. Trang khách đã kiểm chứng vẫn
sáng nguyên (#fdfcfa) kể cả khi cookie đang bật chế độ tối.

**13. `/api/download/[fileId]` bắt buộc kèm `?slug=`.**
Máy chủ tra ngược slug → gallery → kiểm `allowDownload` và ảnh có thật sự nằm
trong album đó không. Thiếu slug hoặc ảnh không thuộc album là 400/403/404.
Từng có lỗ hổng: route cũ nhận bất kỳ mã ảnh nào, không kiểm tra gì — ai xem
trang album cũng ghép được link tải bản gốc dù studio đã tắt quyền tải.

**14. Ô nhập mã album dùng chung `rateLimit.ts` với khoá tiền tố `code:`.**
Mã chỉ có 33.856 tổ hợp (2 chữ + 2 số) — không khoá thì máy dò hết trong vài
phút. Sai 8 lần/15 phút thì khoá, giống hệt trang đăng nhập admin.

**Ô nhập mã phía KHÁCH tuyệt đối không được ghi mã mẫu.** Chỗ đó từng để sẵn
`placeholder="123456"` cho khách dễ hình dung — mà đó đúng là `MA_MAC_DINH` của
mọi album. Ô nhập tự khai luôn đáp án: ai cầm được link chỉ cần gõ lại dòng chữ
mờ đang hiện là chọn ảnh được, vô hiệu hoá cả lớp mã sinh ra để chặn đúng
chuyện đó (nguyên tắc 1). Anh phát hiện ngày 06/09/2026.

Nay ghi `"Mã studio gửi anh chị"`. **Đổi mã mặc định rồi cũng đừng đặt lại mẫu
ở đây** — mã nào rồi cũng có ngày trùng với thứ ai đó đoán ra.

Chữ hoa và giãn ký tự chỉ áp cho mã khách gõ vào, không áp cho dòng gợi ý
(`placeholder:normal-case placeholder:tracking-normal`): mã dạng `HAMITA-AB12`
viết hoa giãn ra thì dễ đọc, còn một câu tiếng Việt bị kéo giãn thì vừa dài vừa
khó đọc.

*Riêng ô đổi mã ở TRANG QUẢN LÝ vẫn giữ mẫu `123456`* — trang đó có mật khẩu,
và nhân viên cần biết mã mặc định là gì để đọc cho khách.

**15. Tên studio chỉ có MỘT nguồn duy nhất: `STUDIO_NAME` trong
`src/lib/constants.ts`.**
`src/lib/studio.ts` (trang giới thiệu) lấy lại từ đây (`ten: STUDIO_NAME`)
thay vì tự định nghĩa — trước đây hai nơi từng ghi hai tên khác nhau ("Hamita
Studio" vs "Hamita Wedding House"). Đổi tên studio thì chỉ sửa một chỗ.

**16. `/api/img` chặn nhúng từ web khác nhưng LUÔN cho qua khi thiếu cả
`Sec-Fetch-Site` lẫn `Referer`.**
Đây không phải lỗ hổng bỏ sót — hệ thống "dựng ảnh sẵn" (`src/lib/warm.ts`)
gọi route này từ máy chủ ngay sau khi tạo/làm mới album, không gửi hai header
đó. Bot xem trước link (Facebook, Zalo) cũng vậy. Siết chặt thêm ở đây sẽ phá
tính năng "link sống" hoặc phá ảnh xem trước khi khách gửi link cho nhau.

*Từ 09/12/2026 phép kiểm đọc **Referer trước**, chỉ khi không có Referer mới
lấy `Sec-Fetch-Dest` + `Sec-Fetch-Site` ra xét — đúng cách Worker đang làm ở
`worker/src/anhXem.ts`.* Trước đó nó đọc một mình `Sec-Fetch-Site`: thấy
`cross-site` là chặn, khỏi xét gì thêm. Nghe thì chặt, nhưng nó **giết luôn
đường lui của Worker** (nguyên tắc 19): Worker nằm ở `workers.dev`, trả 302 về
`/api/img`, mà trình duyệt **không đặt lại `Sec-Fetch-Site` sau mỗi chặng** —
cross-site một lần là cross-site đến hết chuỗi chuyển hướng, kể cả khi chặng
cuối đã về đúng tên miền của mình. Đo thật trên một ảnh còn sống, URL chưa nằm
trong cache CDN: có `Sec-Fetch-Site: cross-site` → **403**, bỏ header đó →
**200**. Nghĩa là suốt thời gian ấy, hễ Drive trục trặc là ảnh trắng chứ không
lui về Vercel như thiết kế. Cách mới không lỏng hơn bao nhiêu: kẻ nhúng trộm
giấu nguồn bằng `referrerpolicy="no-referrer"` thì rơi đúng vào nhánh thứ hai
và vẫn bị chặn, còn kẻ khai Referer thật thì khai ra tên miền của chính họ.
Danh sách `HOST_NHA` trong route **phải khớp** `HOST_CHO_PHEP` trong
`worker/wrangler.toml`.

**17. Mọi slug album đều có đuôi ngẫu nhiên 6 ký tự** (`le-han-k7m2xq`), không
phải chỉ khi trùng tên.
Trước đây slug lấy thẳng tên khách bỏ dấu, nghĩa là ai biết tên cô dâu chú rể
là đoán ra link và xem được cả bộ ảnh cưới — đã thử thật, `/g/le-han` và
`/g/vu-phuong-kim-tien` đều mở được. Nguyên tắc 1 ("ai có link đều xem được")
chỉ đúng khi link là bí mật; đuôi ngẫu nhiên là thứ duy nhất làm nó bí mật.
Hàm `duoiSlug()` trong `src/lib/store/shared.ts`, dùng chung cho cả kho
Postgres lẫn kho JSON. Bảng chữ bỏ `l/o/0/1` cho khỏi nhìn nhầm khi đọc link
qua điện thoại. **9 album tạo trước ngày 25/08/2026 vẫn mang slug cũ đoán
được** — anh đã chọn giữ nguyên để link đã gửi khách không chết.

**18. Refresh token Google phải mã hoá trước khi ghi vào database.**
Phiếu đó không hết hạn và mở được TOÀN BỘ Drive của studio, nên để nguyên văn
trong database là đặt tất cả vào một rổ (database ở Neon, ứng dụng ở Vercel —
hai hệ thống khác nhau). Dùng `src/lib/maHoa.ts` (AES-256-GCM), khoá lấy từ
biến `TOKEN_KEY`.
Thiếu `TOKEN_KEY` thì **vẫn chạy bình thường**, chỉ là lưu nguyên văn như
trước — cố tình không ném lỗi, để một studio đang chạy không mất kết nối Drive
chỉ vì chưa kịp thêm biến môi trường. Chuỗi đã mã hoá mang tiền tố `enc:v1:`;
không có tiền tố nghĩa là bản cũ, đọc nguyên văn và tự ghi đè bằng bản mã hoá
ở lần dùng kế tiếp. **Đổi `TOKEN_KEY` là phiếu cũ không đọc lại được** — phải
vào trang quản trị bấm "Kết nối lại".

**20. Trạng thái "đã chọn xong" tính RIÊNG từng thư mục con.**
Bảng `MucXong`, mỗi thư mục một dòng, giữ cả tên thư mục lúc báo. Trước đây là
một cột `selectionsDoneAt` chung cả album, nên khách xong thư mục đầu rồi sang
thư mục thứ hai thì ở đó vẫn hiện "đã báo xong" — đúng lỗi anh phát hiện ngày
25/08. Con số hỏi khách ("chọn xong N tấm rồi phải không ạ?") cũng phải đếm số
tấm **riêng biệt trong thư mục đang mở**, không phải cả album và không đếm
trùng khi một tấm nằm ở hai danh sách. Cột `selectionsDoneAt` giữ lại nhưng
không còn ai dùng.

**21. Service worker (`public/sw.js`) TUYỆT ĐỐI không cache.**
Nó tồn tại vì hai việc: để album đủ điều kiện cài như app (Chrome trên Android
chỉ mời cài khi có service worker biết xử lý fetch), và để nhận thông báo đẩy
lúc web đã đóng. Thêm cache vào đây là phá nguyên tắc 4 — khách mở app sẽ thấy
bộ ảnh của hôm qua mà không hiểu vì sao. Ảnh đã có CDN lo phần nhanh rồi.

Trang nhân viên có service worker RIÊNG `public/sw-nv.js`, phạm vi `/quan-ly`
(24/12/2026, thông báo đẩy khi được giao việc / đơn được duyệt). Cùng luật
không cache. Tách tệp để sửa phía nhân viên không bao giờ đụng máy khách.
Phạm vi viết KHÔNG có gạch chéo cuối — `/quan-ly/` không bao được trang Tổng
quan `/quan-ly`. Phiếu nhận tin ở bảng `PushNhanVien` (gắn người, không gắn
album); id người luôn lấy từ phiên đăng nhập, không nhận từ máy khách. Gửi
bằng `henGuiNhanVien` (chạy trong `after()`, nuốt lỗi) — nút giao việc không
chờ Apple/Google trả lời. Chỉ báo khi người MỚI nhận việc từ tay người khác.

**22. Biểu tượng app là LOGO STUDIO, không phải ảnh của khách.**
Tệp tĩnh dựng sẵn trong `public/icon-app-*.png`. Hai điều bắt buộc: nền phải
đặc (logo gốc trong suốt, iOS lấp khoảng trong suốt bằng màu đen), và bản
`maskable` cho Android phải để logo nhỏ hơn hẳn (56% thay vì 74%) vì hệ điều
hành tự cắt theo hình của máy. Bản đầu dùng ảnh bìa album để khách phân biệt
được, nhưng studio muốn giữ nhận diện thương hiệu — tên khách nằm dưới biểu
tượng nên vẫn không lẫn.

*Tên dưới biểu tượng (29/12/2026)* — MỘT nguồn: `tenApp()` trong
`src/lib/appKhach.ts` = tên album **bỏ mã nội bộ, không cắt**. Dùng cho
`short_name`/`name` của manifest và `apple-mobile-web-app-title`. Trang bìa
album và trang thư mục con cùng gọi `theApp()` nên ra cùng một app. Đo trước
khi sửa trên 284 album: 270 bị cắt 12 ký tự thành "HC - Văn", "HIS", "TET";
iPhone điền tên còn nguyên mã; trang thư mục con không khai gì nên app mang
tên "Hamita Studio" kèm ảnh chụp màn hình — khách phải tự gõ lại tên. **Đừng
cắt sẵn theo số ký tự nữa**: màn hình điện thoại tự thêm "…", còn cắt sẵn mới
đẻ ra cái mã vô nghĩa. Link chia sẻ (`?nguoithan=1`) không khai manifest vì
manifest mở về cả album (nguyên tắc 63).

**23. Khi chọn ảnh, máy khách gửi Ý ĐỊNH lên máy chủ, không để máy chủ lật ngược.**
`/api/selections` POST mang theo `muon: true/false` — trạng thái khách muốn có
sau cú bấm. Trước đây máy chủ tự lật ngược theo database, và vì nguyên tắc 2
(cả nhà chung một danh sách) nên hai máy cùng bấm một tấm là **mất lựa chọn của
nhau**. Đo thật ngày 26/08/2026 trên bản đang chạy:

```
Máy A (vợ)    thả tim tấm X  →  {"selected":true}
Máy B (chồng) thả tim tấm X  →  {"selected":false}   ← máy chủ XOÁ
```

Chồng bấm **tim** mà máy chủ **bỏ chọn**, vì máy chồng vẫn giữ trạng thái cũ
"tấm này chưa chọn". Ba lớp phải giữ đủ, thiếu một lớp là lỗi quay lại:
- Gửi `muon` thay vì để lật ngược (idempotent — bấm mấy lần cũng ra một kết quả).
- **Đọc giá trị máy chủ trả về** rồi lấy đó làm chuẩn. Chỉ kiểm `res.ok` là
  chưa đủ: 200 vẫn có thể mang kết quả ngược với thứ giao diện đang hiện, và
  đó chính là cách lỗi cũ ẩn mình — hai màn hình đều đỏ tim, database trống rỗng.
- Hỏi lại danh sách mỗi **30 giây** khi tab đang mở VÀ khách còn động vào trang
  trong 5 phút gần đây (`NHIP_DONG_BO`, `NGHI_SAU`), cộng một lần ngay khi
  khách quay lại tab hoặc chạm lại sau lúc nghỉ. *Nới từ 15 giây ngày
  21/09/2026, anh đồng ý* — xem nguyên tắc 53.

`muon` **không bắt buộc** — máy khách đang mở sẵn trang với bản JavaScript cũ
vẫn gửi thiếu, và vẫn phải chạy đúng như trước. Đừng bắt buộc trường này.

Chốt `dangGhi` trong `Selection.tsx` đếm số cú bấm đang trên đường tới máy chủ;
nhịp đồng bộ thấy khác 0 thì bỏ qua lượt đó, nếu không khách bấm tim đúng lúc
sắp tới nhịp sẽ thấy tim hiện rồi biến mất rồi hiện lại.

**Đã cân nhắc WebSocket cho việc này và loại** (26/08/2026). Vercel có hỗ trợ
gốc từ 22/06/2026 và dự án này đã bật Fluid compute, nhưng: gói Hobby giới hạn
**300 giây cứng** nên kết nối rớt và nối lại 9 lần trong một buổi khách ngắm
ảnh; mỗi kết nối ghim vào **một** function instance nên vợ và chồng rơi vào hai
instance là tin không sang được nhau, muốn phát tán phải thêm Redis. Hỏi lại
mỗi 15 giây tốn 1.329 byte / 0,25 giây mỗi lượt — rẻ hơn, và chạy đúng cả khi
hai máy ở hai instance khác nhau.

**24. Khung ảnh mỗi khu trang giới thiệu đặt theo TỈ LỆ THẬT của ảnh trong đó.**

> *Cơ chế chọn ảnh lên trang giới thiệu đã thay hẳn 17/09/2026:* ô tích "Trang
> giới thiệu" trên thẻ album **đã bỏ**, mọi thứ nay chọn ở `/admin/gioi-thieu`
> (bảng `AnhGioiThieu`, xem nguyên tắc 25). Hai cột `featured`/`khuGioiThieu`
> còn trong database nhưng **không ai đọc** — đừng dựng lại chỗ tích trên thẻ.
> `/phim-truong` chuyển hẳn (308) sang `/dich-vu/hamita-garden`.

Tỉ lệ khung **đã đo chứ không chọn cho đẹp**: ảnh cưới và ảnh bé dùng 3/4, ảnh
bối cảnh studio dùng **2/3**, trang album và hình cổng dùng **4/5** (rộng bản
hơn ảnh chân dung). Bản đầu em dựng khung 16:9 cho ảnh bối cảnh thì
`object-cover` xén mất khoảng **63% chiều cao** — mà đó đúng là ảnh khoe không
gian. **Thêm khu mới thì đo tỉ lệ ảnh thật trước rồi mới chọn khung.**

*Và cái luật trên đã cứu một bàn (03/09/2026):* studio thay album bối cảnh cũ
(16 tấm, **toàn ảnh dọc** 2:3) bằng "All View HamitaGarden" **60 tấm trộn cả
dọc lẫn ngang** — đo 20 tấm ra 12 dọc / 8 ngang, tỉ lệ trải từ **0,563 tới
1,499**. Không một khung cố định nào vừa cả hai kiểu: nhét tấm ngang 3:2 vào
khung 2:3 thì xén mất khoảng **55% chiều rộng**. Hai nơi giải hai kiểu:

- **Trang chủ giữ khung 2:3 nhưng chỉ lấy ẢNH DỌC**, tám tấm. Lưới mời gọi cần
  tám ô đều tăm tắp; đo lại sau khi sửa: 6 tấm xén 0%, 2 tấm xén 17%. Thiếu ảnh
  dọc thì bù bằng tấm còn lại — thà một hai ô bị xén còn hơn khu này trống.
- **Trang xem hết ảnh bỏ hẳn khung cố định**, dùng lưới cột báo (`columns`) và
  đặt `aspect-ratio` đúng kích thước Drive trả về cho từng tấm. Không tấm nào bị
  cắt, và vì tỉ lệ đặt sẵn nên trang không giật nhảy lúc ảnh lần lượt hiện.
  Drive **có sẵn** `imageMediaMetadata(width,height)` trong cùng lời gọi liệt kê
  tệp — không tốn thêm lần gọi nào, đừng đi đo lại bằng cách tải ảnh về.

**Trang ảnh công khai KHÔNG dùng lại `/g/[slug]`.** Trang album là chỗ riêng tư
của một nhà khách: có nhập mã, thả tim, đếm ngược hạn giữ ảnh, và tự khai
`noindex`. Trang giới thiệu thì ngược hẳn — công khai, càng nhiều người tìm
thấy càng tốt (nên có trong `sitemap.ts`), và khách xem nó không chọn ảnh gì cả.

`NavGioiThieu` nhận cờ `trangKhac`: các mục là neo trong trang (`#anh`) khi ở
trang chủ, phải thành `/#anh` khi dùng ở trang khác, không thì bấm vào đứng im.

**"HC" = hình cổng** (đọc được từ tên thư mục Drive "File gốc hình cổng"), là
tiếng lóng trong nghề nên **không đưa vào chữ khách đọc** — thanh điều hướng chỉ
ghi "Album". Mã `AB`/`HC` vẫn dùng để đặt tên album nội bộ.

**25. Trang giới thiệu kể chuyện HÀNH TRÌNH CỦA KHÁCH, không kể lịch sử studio.**
Đây không phải lựa chọn văn phong mà là ràng buộc về sự thật: **không ai ở đây
biết chuyện thành lập studio**, nên viết ra là bịa. Còn hành trình của cặp đôi
thì mọi câu đều kiểm chứng được từ dịch vụ có thật — và cách kể đó còn đặt
khách vào giữa câu chuyện thay vì bắt họ đọc về người khác.

**Khu "Hành trình" năm chương đã GỠ 25/09/2026** theo yêu cầu của anh — cùng
đợt rà chỗ dư trên trang (hằng `HANH_TRINH` xoá luôn, `StudioIcon` nay tự khai
tên biểu tượng). Nguyên tắc kể chuyện ở trên vẫn giữ cho phần chữ còn lại; đừng
dựng lại khu đó nếu không được yêu cầu.

Mọi chữ khách đọc nằm trong `src/lib/studio.ts` (`VE_HAMITA`, `LOI_KE`,
`PHIM_TRUONG`, `HAMI_BABY`), **không viết thẳng vào JSX** —
sửa giọng văn thì không phải mở file giao diện.

**Bố cục trang giới thiệu học từ mohome.vn (16/09/2026, theo yêu cầu).** Chỉ học
CÁCH BÀY, giữ nguyên màu, phông và bốn khu của Hamita: đầu trang hai cột (dải
trang album chạy nằm trong khung bo góc bên phải — `AnhBiaChay trongKhung`),
"Về Hamita" kèm thẻ số liệu, thẻ **hai cơ sở**, lưới **"Hamita chụp gì?"** bằng
thẻ ảnh lớn chữ đè lên ảnh (`DICH_VU` trong `studio.ts`), bốn khu ảnh với đầu
mục canh trái, dải kêu gọi bo tròn, và ba
nút liên hệ nổi (`NutLienHeNoi`). Mấy điều phải giữ:

- **Lưới "Hamita chụp gì?" chia BỐN PHẦN theo thương hiệu** (`PHAN_DICH_VU`
  trong `studio.ts`, anh yêu cầu 25/09/2026): Hamita Wedding (ảnh cưới, album &
  hình cổng, Hamita Garden) giữ lưới ba thẻ dọc — **từ 22/12/2026 thành HAI
  DẢI NGANG chia đôi hàng** (anh chọn): gỡ thẻ album xong chỉ còn hai thẻ dọc
  trong lưới ba cột, hổng một ô bên phải; Hami Baby Studio, Tiệm ảnh nhà
  Su và Váy cưới & trang điểm mỗi cái một **dải ngang** ảnh trái chữ phải —
  một thẻ dọc đứng lẻ giữa hàng trông như lưới thiếu ảnh. Hai quy tắc nhỏ:
  **tên phần trùng tên thẻ duy nhất thì không in tên phần** (đọc hai lần cùng
  một cái tên), và **nhãn thẻ trùng tên phần thì bỏ nhãn** (thẻ "Bé & gia đình"
  vốn mang nhãn "Hami Baby Studio").

  **Phần một mảng mà mảng đó chia nhiều mục thì bày thẳng CÁC MỤC** (anh yêu
  cầu 25/09/2026 cho Hami Baby Studio: Bầu, Sơ sinh, Baby - Thôi nôi, Gia
  đình) — lưới bốn cột thay cho dải ngang. Mục chưa chọn thư mục nào vẫn hiện
  (ô nền màu nhấn nhạt + biểu tượng) nhưng **dẫn về `hrefThe` của mảng, không
  dẫn sang trang mục**: mục trống bên đó trả 404. Quy tắc này tự áp dụng cho
  phần khác khi nhóm của nó có từ hai mục trở lên.

- **Trang từng dịch vụ `/dich-vu/<nhóm>/<mục>`** (17/09/2026). Năm nhóm khớp năm
  thẻ "Hamita chụp gì?" — Ảnh cưới, Hamita Garden, Bé & gia đình, Váy cưới &
  trang điểm, Tiệm ảnh nhà Su. **"Album & hình cổng" đã gỡ hẳn 25/09/2026 theo
  yêu cầu của anh**: mất cả thẻ trong lưới, khu ảnh riêng giữa trang chủ, mục
  ALBUM trên menu và hằng `ALBUM_HC`; mã `AB`/`HC` vẫn giữ để đặt tên album nội
  bộ. Đừng dựng lại nếu không được yêu cầu — **nhóm cố định trong mã nguồn**
  (`NHOM_GIOI_THIEU`, `src/lib/nhomGioiThieu.ts`), còn **mục nhỏ và mã gợi ý nằm
  trong database** từ 25/09/2026 (bảng `MucDichVu`, đọc/ghi qua
  `src/lib/mucDichVu.ts`) vì anh yêu cầu tự tạo mục trên web. Key mục là đường
  dẫn gửi khách — sinh từ tên lúc tạo rồi **giữ nguyên mãi**, kể cả khi đổi tên
  mục. Studio chọn THƯ MỤC CON ở `/admin/gioi-thieu` (tab theo nhóm →
  "Thêm vào trang giới thiệu" → album gợi ý theo mã → chọn thư mục; "Đổi bìa"
  trên từng thẻ). Bảng `AnhGioiThieu` (cột `nhom`, `muc`), tra theo MÃ thư mục,
  lưu kèm tên và tấm bìa để trang quản lý và trang danh sách không gọi Drive;
  chỉ trang ảnh `/dich-vu/<nhóm>/anh/<id>` mới đọc Drive. Nhóm một mục thì không
  có hàng nút mục. Mục/nhóm chưa có thư mục thì 404, và thẻ ở trang chủ quay về
  đường cũ. `/anh-cuoi/*` (tên cũ vài tiếng) chuyển hẳn (308) sang đường mới.
  **KEY MỤC KHÔNG ĐƯỢC TRÙNG GIỮA CÁC NHÓM**: ràng buộc không trùng vẫn là
  (muc, galleryId, albumId); đổi nó phải chạy `db push --accept-data-loss` trên
  database thật — Prisma chặn lệnh đó khi trợ lý chạy, đừng lách. KHÔNG dẫn sang
  `/g/[slug]` của nhà khách (nguyên tắc 17). Nhãn và mô tả thẻ "Tiệm ảnh nhà Su"
  cố ý để trống chờ anh viết — đừng tự điền.

  **Nhóm đang xem nằm trong địa chỉ trang** (`?nhom=be-gia-dinh`, 25/09/2026):
  anh đang ở tab Bé & gia đình mà bấm đọc lại Drive thì bị nhảy về tab đầu.
  Ghi bằng `history.replaceState` chứ ĐỪNG dùng `router.replace` — cái đó bắt
  máy chủ dựng lại trang mỗi lần bấm tab, tốn thêm một lượt hỏi database mà
  chẳng được gì (nguyên tắc 53).

  **STUDIO TỰ TẠO MỤC** (anh yêu cầu 25/09/2026): trong mỗi tab nhóm có thẻ
  "Tạo mục mới", và mỗi mục có hàng *Sửa tên, mã · ↑ Lên trước · ↓ Xuống sau ·
  Xoá mục*. Bốn điều phải giữ khi đụng vào phần này:
  - **`MUC_MAC_DINH` chỉ là bản nạp lần đầu.** Bảng trống thì `napLanDau()`
    chép nguyên nó vào database rồi thôi — sửa mảng đó sau này không đổi gì
    trên web thật, muốn đổi phải sửa trong database.
  - **Key mục vẫn không được trùng giữa các nhóm** (khoá không trùng của
    `AnhGioiThieu` chỉ theo `muc`) — `themMuc` tự thêm `-2`, `-3` khi đụng.
  - **Đổi tên KHÔNG đổi key**: link đã gửi khách phải sống, và các thư mục đã
    chọn nối với mục qua key.
  - **Xoá mục bị chặn khi còn thư mục bên trong** — báo số thư mục phải gỡ
    trước, đừng xoá lặng lẽ thành dòng mồ côi.

  **MỖI THƯ MỤC LÀ MỘT CẢNH, studio tự đặt tên và sắp xếp** (anh yêu cầu
  23/09/2026 cho Hamita Garden): ba cột `tenHien`, `moTa`, `thuTu` trong
  `AnhGioiThieu`, sửa ngay trên thẻ ở `/admin/gioi-thieu`. Ba điều đáng nhớ:

  - **Tên khách đọc: `tenHien` studio gõ → TÊN THƯ MỤC DRIVE → tên album đã bỏ
    mã** (`docThuMucCongKhai` và `docAnhThuMuc`, cùng một thứ tự). Bậc giữa là
    anh yêu cầu 25/09/2026; hôm 23/09 chỗ này bỏ qua tên thư mục vì sợ tên nội
    bộ kiểu "All View HamitaGarden", nhưng từ khi Hamita Garden chia theo cảnh
    thì **tên thư mục chính là tên cảnh** ("Lâu Đài", "Tiệc Rượu Đài Phun"),
    còn lấy tên album thì mọi cảnh đều ra "Hamita Garden" giống hệt nhau. Ô
    "Tên cảnh" ở trang quản lý để trống = chạy theo Drive, chữ mờ trong ô
    chính là tên khách sẽ đọc.
    **Tên thư mục KỸ THUẬT thì bỏ qua** (22/12/2026): đo trên web thật, 11/35
    thẻ để trống tên và khách đọc "pts", "file gốc", "hoàn thiện", "All View
    HamitaGarden" — trang Baby - Thôi nôi có hai thẻ cùng tên "pts". Gặp tên
    như vậy thì lùi xuống tên album đã bỏ mã. Cả trang khách lẫn chữ mờ ở
    trang quản lý đều gọi **một** hàm `tenKhachDoc` (`src/lib/tenCanh.ts`) —
    trước đó hai bên tự tính và đã lệch nhau. Chữ đơn ("gốc", "final") chỉ
    tính là kỹ thuật khi đứng một mình: "Gốc cây cổ thụ" là tên cảnh thật.
  - **Nút "↻ Đọc lại Drive" ở MỤC** (`docLaiCaMuc`, anh yêu cầu 25/09/2026) lo
    thứ nút trên từng thẻ không lo được: **thư mục vừa tạo trên Drive thì chưa
    có thẻ nào để bấm**. Nó đọc mỗi album **đúng một lần** dù mục có mười thẻ
    cùng album, cập nhật tên/số ảnh/bìa hỏng, và trả `soMoi` = số thư mục có
    ảnh chưa đưa lên trang. Ô chọn thư mục có nút cùng tên (`docThuMucAlbumAction`
    cờ `docLai`) vì danh sách đó cũng đọc qua cache.
  - **Nút "Đọc lại từ Drive"** (`docLaiThuMucGioiThieu`) cập nhật số ảnh khi
    studio up thêm — trước đó phải gỡ ra thêm lại, mà gỡ ra là **mất luôn tên
    và mô tả đã gõ**. Ảnh bìa giữ nguyên nếu tấm đó còn trong thư mục: đó là
    tấm studio đã chọn tay.
  - **Đổi thứ tự bằng cách ĐỔI CHỖ hai dòng rồi đánh số lại cả cụm**, không
    cộng trừ một số: cộng trừ thì hai dòng dễ mang cùng một số và thứ tự nhảy
    lung tung mỗi lần tải lại.

  Ô chọn thư mục cho **tick nhiều rồi đưa lên một lượt**, chạy **tuần tự** —
  mỗi lượt là một lần đọc Drive, bắn song song mười lượt thì dễ dính hạn mức
  Drive và thêm được nửa chừng mà không biết nửa nào.
- **Lưới dịch vụ đứng NGAY SAU đầu trang**, trước "Về Hamita" (studio chốt
  17/09/2026: khách vào là thấy dịch vụ để dễ bán thêm). Menu cũng để "Dịch vụ"
  lên đầu. Đầu trang bớt lề dưới, lưới dịch vụ bớt lề trên để thẻ ló vào màn
  hình đầu — đo ở 2000×1000: thẻ bắt đầu từ 751px. Đừng dời lại xuống dưới.

- **Không dựng "cảm nhận khách hàng" hay "blog"** như web mẫu — chưa có dữ liệu
  thật, dựng ra là bịa.
- **Thẻ dịch vụ và mục menu chỉ trỏ tới khu ĐANG HIỆN.** Khu ảnh cưới / album
  chỉ dựng khi có album được tích lên trang giới thiệu; đo trên web thật 16/09:
  chưa có album nào, nên thẻ trỏ về `#hanh-trinh` và `NavGioiThieu` nhận
  `anMuc` để ẩn mục đó. Trước đó menu "Ảnh cưới", "Album" bấm vào đứng im.
- Thẻ chưa có ảnh thì hiện biểu tượng trên nền màu nhấn nhạt, chữ đậm — **không**
  để ô xám trông như ảnh tải hỏng. Cụm ảnh "Về Hamita" thiếu ảnh cưới thì dùng
  bìa album dọc `/bia/bia-4.webp` (khung 2:3 đúng tỉ lệ, không xén chữ).
- **Nút liên hệ nổi CHỈ ở trang giới thiệu**, không đưa sang `/g/…`: góc dưới
  trang khách đã có nút thả tim, tải ảnh, khung Hỏi Hamita.
- Nút chính nền đậm (`bg-fg`), không nền vàng đồng: chữ trắng trên #9c7c4f chỉ
  3,9:1.

Đoạn `VE_HAMITA` phải nêu **quan điểm**, không liệt kê dịch vụ: ngay dưới nó đã
có cả một mạch kể dịch vụ rồi, nói lại là lặp. Bản cũ chính là lỗi đó ("Hamita
là nơi lo trọn gói… từ lễ hỏi, ảnh cưới, trang điểm cho tới chiếc váy").

**26. Bản sao lưu KHÔNG được chứa chìa khoá: phiếu Google, mật khẩu nhân viên.**
Bỏ cột `refreshToken` của `GoogleAccount`, cột `matKhau` của `NhanVien`; bỏ hẳn
bảng `LoginAttempt` và `PhienDangNhap`. Mọi bảng khác đều vào bản sao lưu.

**Mọi bảng phải khai báo trong `src/lib/saoLuu.ts`** — `BANG_SAO_LUU` hoặc
`BANG_BO_QUA` kèm lý do. Bảng mới chưa khai báo thì sao lưu BÁO LỖI thay vì
lặng lẽ bỏ sót. Đã xảy ra thật: đo 15/09/2026, bản sao lưu chỉ lấy 6/13 bảng —
thiếu ảnh bìa thư mục, gói ảnh thư mục, mốc thông báo, nhân viên, nhật ký — mà
không ai biết, dù chú thích trong tệp đã cảnh báo đúng chuyện đó.

**Tự động lên Drive mỗi đêm 3 giờ** (vercel.json → `/api/cron/sao-luu`), nén
gzip, cất trong thư mục "Hamita – Sao lưu tự động" của tài khoản Drive đang
kết nối, bằng quyền `drive.file` (chỉ sửa được tệp do web tạo). Chưa đặt
`CRON_SECRET` thì người lạ gọi đường đó tối đa một lần mỗi 20 giờ, tính cả lần
hỏng. Tên tệp theo giờ studio, không theo giờ máy chủ (UTC).

Phiếu Google mở được **toàn bộ** Drive của studio và không hết hạn. Một tệp sao
lưu nằm trên ổ đĩa, được chép đi chép lại, gửi qua chỗ này chỗ kia — không phải
chỗ để giữ một chìa khoá như thế. Mà bỏ nó đi cũng chẳng mất gì: phục hồi xong
chỉ cần vào trang quản lý bấm "Kết nối lại", một phút là xong. Vẫn giữ `email`
và `connectedAt` để người phục hồi biết là đã từng có kết nối.

**Phục hồi CHỈ THÊM, không bao giờ ghi đè hay xoá.** Bản ghi nào còn tồn tại
thì bỏ qua và báo rõ. Lý do: trường hợp cần phục hồi trong thực tế gần như luôn
là "xoá nhầm một album", chứ không phải "quay cả database về hôm qua". Cho ghi
đè thì một lần phục hồi nhầm sẽ xoá mất những lựa chọn khách vừa làm hôm nay —
đúng cái mà bản sao lưu sinh ra để bảo vệ.

**Mặc định là xem trước**, phải gõ thêm `--ghi` mới động vào database. Một lệnh
phục hồi gõ nhầm mà chạy ngay còn tai hại hơn là không có lệnh nào.

`PushSub` có xuất ra tệp nhưng **không phục hồi lại**: phiếu đó gắn với một
trình duyệt cụ thể và hết hiệu lực khi khách gỡ app, phục hồi chỉ tạo ra dòng
rác mà lần gửi đầu tiên sẽ xoá đi (xem `phieuChet()` trong `push.ts`).

Đã đo thật ngày 26/08/2026 bằng một album thử dựng riêng — sao lưu, xoá, phục
hồi — **11/11 trường khớp chính xác**, kể cả ghi chú "in cỡ 40x60" của khách.
Dọn sạch sau khi thử, không đụng album nào của khách.

**27. `/api/suc-khoe` kiểm ĐÚNG hai thứ khách cần, không phải "trang có mở được không".**
Database đọc được, và ảnh trên Drive đọc được. Trả 200 khi khoẻ, **503** khi
hỏng — mọi dịch vụ theo dõi đều dựa vào mã trạng thái này.

Vì sao không chỉ gọi trang chủ: trang chủ trả 200 ngay cả khi kết nối Drive đã
đứt, lúc đó khách vẫn mở được link nhưng thấy màn hình `DriveLoi` thay vì ảnh.
Kiểu hỏng đó dễ xảy ra hơn hẳn việc cả Vercel sập, mà phép kiểm "có 200 không"
lại bỏ sót đúng nó.

Album đem ra thử chọn theo `albumCount` **nhỏ nhất** — mỗi thư mục con là một
lần gọi Drive, thử album 8 thư mục thay vì 1 thư mục là tốn gấp tám lần cho
cùng một câu trả lời. Phải dùng album **thật**: mã thư mục bịa thì Drive trả
404 ngay cả khi kết nối hoàn toàn khoẻ.

**Nhưng chỉ lấy album ĐÃ CÓ THƯ MỤC (`albumCount > 0`).** Thiếu điều kiện này
thì `orderBy` luôn chọn đúng một album **rỗng** — 0 là nhỏ nhất — đọc ra cây
không có thư mục nào rồi kết luận Drive hỏng. Mà album rỗng là trạng thái bình
thường và cố ý: studio gửi link cho khách **trước** khi có ảnh (xem nguyên tắc
34). Đã xảy ra thật ngày 03/09/2026 — đường này trả **503 liên tục** trong khi
ảnh vẫn tải về 77 KB trong 1,9 giây và cả ba trang album đều mở 200. **Báo
nhầm còn tệ hơn không có phép kiểm nào**: dịch vụ theo dõi kêu suốt cho tới lúc
studio tắt nó đi, rồi hỏng thật cũng không ai biết. Không còn album nào đủ điều
kiện thì coi là **khoẻ**, cùng nhánh với trường hợp chưa tạo album nào.

Cùng một cái bẫy ở `scripts/kiem-domain.mts`: nó lấy cứng `gallery[0]` của bản
sao lưu mới nhất, mà bản sao lưu là ảnh chụp một thời điểm — album đó có thể đã
bị xoá, và thế là bốn phép kiểm cùng báo hỏng oan. Nay thử lần lượt các slug,
lấy cái đầu tiên domain còn phục vụ thật.

Để công khai, không đòi mã, nên dịch vụ theo dõi nào cũng gọi được ngay. Đổi
lại phần trả về **cố ý nghèo nàn** — không tên album, không số liệu, không
thông báo lỗi gốc. Cache 60 giây nên gọi dồn không tốn thêm lần gọi Drive.

**Phần gọi thử và nhắn tin PHẢI để dịch vụ bên ngoài lo** — không phải lười mà
là kiến trúc: thứ canh chừng nằm cùng chỗ với thứ nó canh thì Vercel sập là nó
sập theo. Một cron chạy trên chính Vercel vô dụng đúng vào lúc cần nhất. Đừng
đề xuất lại phương án đó.

*Hệ quả kèm theo:* trang quản lý không gọi Drive (nguyên tắc 9) nên Drive đứt
là trang vẫn mở bình thường, không gì tố cáo. Vì vậy khung `KhoAnh` phân biệt
**chưa nối Google** (giấu khung đi) với **gọi Drive hỏng** (hiện dòng đỏ) — gộp
chung thì khung lặng lẽ biến mất và studio chỉ biết khi khách gọi điện.

**28. Đơn giao in CHỈ tính danh sách "Ảnh in" (trái tim) — từ 15/09/2026 cũng là danh sách duy nhất.**
Đây không phải lựa chọn kỹ thuật mà là **lời đã nói với khách**, nguyên văn ở
bước 01 trong `HuongDanChon.tsx` (là bước 02 cho tới 28/08/2026, khi studio
bỏ hẳn bước "Ngắm ảnh thật kỹ" đứng trước nó):

> *"Thấy tấm nào ưng, anh chị bấm **trái tim** để Hamita **in ra** nhé."*

**Dấu tick ("Ảnh chọn", giữ riêng) đã BỎ ngày 15/09/2026** theo yêu cầu studio.
Kho dữ liệu (`getLists`, `getSelections`, `listCounts`) chỉ trả ra danh sách
tim; 520 lượt tick cũ vẫn nằm trong database, KHÔNG xoá. Trước khi bỏ, 5 lời
dặn khách ghi trên lượt tick của tấm cũng có tim ("ảnh bìa", "ảnh bàn" — album
gd-thanh-ngan) đã được chép sang lượt tim, vì đơn giao in chỉ đọc lượt tim.
Một lời dặn nằm trên tấm CHỈ tick (baby-cam-nuong, HMT07543 "Ảnh lớn") đã báo
studio — không tự thả tim hộ khách, vì tim là thêm một tấm vào đơn in. Đừng
thêm lại nút thứ hai cạnh trái tim.

Suy ra ba điều mà `src/lib/anhIn.ts` phải giữ đúng:
- Chỉ danh sách trái tim được in và được tính tiền.
- Đếm theo **tấm riêng biệt**. Hai người cùng thả tim một tấm vẫn chỉ là một
  tấm cần in.
- `soAnhTrongGoi = null` thì **không đưa ra con số tiền nào** — lúc đó phần
  hướng dẫn phía khách cũng đã bỏ qua đoạn giá, tự tính tiền là nói khác với
  thứ khách đọc được.

Chọn danh sách theo **biểu tượng** (`icon === "heart"`), không phải theo vị trí
đầu tiên: thứ tự có thể đổi, còn biểu tượng thì gắn với ý nghĩa.

Đã đo trên dữ liệu thật ngày 26/08/2026: `sn Duyen Ngo` có 13 tim / gói 10 →
vượt 3 tấm → **36.000đ**. Biên cũng đúng: 0 tấm → 0đ, đúng 10 tấm → 0đ, không
đặt gói → không tính.

*Quy tắc CSS cho bản in* nằm cuối `globals.css`, viết **ngoài mọi layer** cùng
lý do với khối chỉnh màu nền tối: cần thắng lớp tiện ích để xoá nền và kéo chữ
xám về đen. Máy in mặc định không in nền màu, nên mọi chữ xám nhạt trên giấy sẽ
mờ hơn hẳn trên màn hình.

**29. Thống kê xếp theo VIỆC CẦN LÀM, không theo con số đẹp.**
*Trang `/admin/thong-ke` đã GỠ ngày 21/12/2026 — anh thấy không có ý nghĩa.
Giữ mục này làm bài học: dựng lại trang số liệu nào thì vẫn theo đúng ý dưới.*
Phần đầu `/admin/thong-ke` là danh sách khách nên nhắn, số liệu để ở dưới. Một
trang thống kê chỉ toàn biểu đồ thì xem một lần rồi thôi; mở ra mà biết ngay
hôm nay phải gọi cho ai thì mới có người mở lại.

**Đếm lượt xem chỉ đếm SỐ LẦN**, không lưu ai xem hay xem từ đâu — studio không
cần biết, và không thu thập thì không phải giữ gìn. Ghi trong `after()` ở
`/g/[slug]` nên khách không phải đợi một phép ghi database; nuốt lỗi vì không
đếm được thì cùng lắm thiếu một con số, còn làm hỏng trang xem ảnh thì không
chấp nhận được.

**Bỏ qua bot xem trước link** (`laBot()` trong `constants.ts`). Facebook/Zalo
gọi vào trang mỗi lần ai đó dán link vào khung chat; đếm cả vào thì con số
"khách đã mở link chưa" thành vô nghĩa — mà đó mới là câu hỏi cần trả lời. Đã
đo: 3 lượt trình duyệt thật được đếm, 2 lượt bot bị bỏ.

**`luotXem = 0` KHÔNG đồng nghĩa với "khách chưa mở"** cho album tạo trước
`MOC_DEM_LUOT_XEM` (26/08/2026) — lúc đó chưa có cột này. Phải phân biệt bằng
ngày tạo, nếu không trang sẽ khuyên gọi làm phiền những khách đã xem từ lâu.

`ghiLuotXem` viết bằng SQL thẳng vì cần `COALESCE`: `xemLanDau` chỉ đặt **một
lần** rồi giữ nguyên mãi, `xemLanCuoi` thì lần nào cũng đổi. Prisma không diễn
đạt được "chỉ đặt nếu đang trống" trong một lệnh update, mà đọc-rồi-ghi thì hai
khách mở cùng lúc sẽ đếm thiếu.

**19. Trang khách không được chết vì Drive trục trặc.**
Danh sách ảnh đọc thẳng từ Drive mỗi lần khách mở trang (nguyên tắc 4), nên một
nhịp Drive không phản hồi là cả trang ném lỗi. Hai trang `/g/[slug]` và
`/g/[slug]/[albumId]` bọc riêng lời gọi `loadTree` và trả về
`src/components/DriveLoi.tsx` — màn hình nói rõ **ảnh vẫn còn nguyên**, kèm số
điện thoại studio. Không được để khách rơi vào trang lỗi đỏ chung: khách đang
chờ xem ảnh cưới của mình rất dễ hiểu nhầm là studio đã xoá mất ảnh.

**30. Ba kích thước trên trang khách là chuyện AN TOÀN, không phải thẩm mỹ.**
Đo ngày 27/08/2026 trên màn hình 375px, cả ba đều là số đo được.

- **Nút trái tim: 44px.** Trước là 40px, trong khi đầu ngón tay người lớn rộng
  45–57px. (Cho tới 15/09/2026 bên cạnh còn nút tick, phải đặt cách 12px vì hai
  nút mang ý nghĩa ngược nhau; nay chỉ còn trái tim.)
- **Nút "Nhập mã": 44px cao, có viền.** Trước là chữ gạch chân cao 16px —
  thứ nhỏ nhất trên màn hình, mà chưa nhập mã thì khách không thả tim được
  tấm nào.
- **Ba bước hướng dẫn thu lại khi khách đã từng chọn.** Để mở sẵn thì khách
  phải cuộn **1.506px** — gần hai màn hình — mới thấy tấm ảnh đầu tiên, và
  cuộn lại từng ấy mỗi lần đổi thư mục. Thu lại còn **438px**, tức là ảnh nằm
  ngay trong màn hình đầu.
  *Đo lại 03/09/2026* sau khi tách khối gói ảnh ra riêng (nguyên tắc 38):
  mở sẵn **1.394px**, thu lại **670px**. Mở sẵn ngắn đi vì thẻ bước 01 nhẹ bớt
  một đoạn; thu lại dài thêm vì khối gói nằm ngoài phần gấp. Điều phải giữ
  không phải con số mà là **ảnh đầu tiên vẫn nằm trong màn hình đầu** — 670 <
  812. Đổi gì ở khối này thì đo lại mốc đó.

Việc thu/mở dùng **`<details>` của HTML, không phải state React** — và đây là
phần dễ bị "sửa cho hiện đại" nhất. Lý do không phải ít code hơn: trạng thái
mở/thu phải **đúng ngay dòng HTML đầu tiên**. Làm bằng React thì component phải
đợi danh sách đã chọn tải về mới biết khách đã từng chọn chưa — khách đã chọn
rồi sẽ thấy các bước hiện ra rồi tự gấp lại, kéo cả trang giật một cái và nhảy
mất vị trí đang cuộn. `daTungChon` đọc ở máy chủ trong `[albumId]/page.tsx`
và tính trên **cả album**, không riêng thư mục đang mở: khách đọc hướng dẫn ở
thư mục đầu là đã biết cách, sang thư mục thứ hai không phải đọc lại.

**31. Ô ghi chú phải có nút xác nhận nhìn thấy được — lưu ngầm là chưa đủ.**
Ô này vẫn lưu lúc rời khỏi ô (blur) và lúc bấm Enter như trước, nhưng **không
được bỏ nút "Lưu" đi** với lý do "blur lo rồi".

Anh phát hiện ngày 27/08/2026: ô ghi chú trên ảnh to không có nút nào, mà ngay
dưới nó là ba nút tròn — tim, **tick**, tải về. Khách gõ xong "Bóp eo", nhìn
xuống thấy dấu tick thì hiểu đó là nút xác nhận, bấm vào. Hậu quả: tấm ảnh bị
thêm vào danh sách **"Ảnh chọn" (giữ riêng)** — việc họ không hề định làm — mà
câu hỏi thật sự của họ ("ghi chú của mình lưu chưa?") vẫn không ai trả lời.

Ba chi tiết trong `OGhiChu` đều có lý do, đừng gỡ:

- **Nút luôn có mặt**, chỉ đổi trạng thái (mờ → sáng → "Đã lưu" → mờ lại sau
  2 giây). Cho nút hiện ra lúc bắt đầu gõ thì ô nhập co lại giữa chừng, chữ
  đang viết nhảy một cái.
- **`onPointerDown` chứ không phải `onClick`.** Ô nhập đang có con trỏ; bấm
  vào nút làm nó blur **trước** khi click kịp chạy, mà blur đã gọi `luu()` rồi
  nên cú bấm rơi vào khoảng không — nút bấm mà như không bấm. `pointerdown`
  chạy trước blur, kèm `preventDefault()` để giữ con trỏ lại.
- **Chưa mở khoá thì KHÔNG báo "Đã lưu".** Lúc đó `guiGhiChu` không gửi gì cả,
  nó treo thao tác lại chờ khách nhập mã. Báo đã lưu là nói dối, mà nói dối ở
  đây còn tệ hơn không có nút nào: khách yên tâm đóng máy, đến ngày in mới biết
  lời dặn không tới nơi. Trường hợp gửi đi rồi mà mạng hỏng thì thanh đỏ "Có
  tấm chưa lưu kịp" ở đầu trang tự hiện — để cho nó lo, đừng nhân đôi một lời
  báo nữa.

Hàng ghi chú dùng `max-w-sm` chứ không phải `max-w-xs`: phải chừa chỗ cho nút.
Đo trên bản thật ở màn hình 375px — ô nhập 222×44, nút 49×44, cùng hàng.

**32. Thứ gì gắn với một THƯ MỤC CON thì phải là bảng riêng, tra theo `albumId`.**
Thư mục con **không có bản ghi nào** trong database — danh sách thư mục đọc
thẳng từ Drive mỗi lần khách mở trang (nguyên tắc 4). Muốn gắn thêm gì cho một
thư mục thì phải có bảng trỏ tới nó bằng mã thư mục. `MucXong` làm vậy trước,
`BiaMuc` (ảnh bìa riêng từng thư mục, 28/08/2026) làm theo.

**Tra theo MÃ thư mục, không phải tên.** Studio đổi tên thư mục trên Drive là
mọi liên kết đứt — mà đổi tên thì họ đổi luôn chứ không báo ai. Vì cột
`subfolders` chỉ lưu tên chứ không lưu mã, đường `/api/admin/photos` phải trả
kèm danh sách thư mục có mã cho ô chọn ảnh bìa dùng.

**Không có dòng nào = rơi về mặc định**, đừng bắt studio phải đặt cho đủ. Thư
mục chưa đặt bìa vẫn lấy tấm đầu tiên như trước, nên mọi thư mục đều có bìa kể
cả cái chưa ai đụng tới.

*Bài học kèm theo, ghi vì đã vấp:* em từng chặn ô chọn bìa thư mục ở điều kiện
"album có từ hai thư mục trở lên", với lý do tự suy ra là *"một thư mục thì bìa
album và bìa thư mục là một"*. Sai — khách nhìn thấy **cả hai** trên trang bìa:
ảnh lớn ở đầu trang, và thẻ thư mục ngay bên dưới. **Đừng chặn một tính năng
bằng suy luận về cách người dùng nhìn màn hình; mở trang ra mà xem.**

**33. Lời mời cài app phải chốt TRƯỚC khi React chạy, và Android không bao giờ
bị giấu nút.**
Sửa ngày 03/09/2026 sau khi anh báo khách Android không tạo được app.

Chrome bắn `beforeinstallprompt` đúng **một lần**, ngay khi trang đủ điều kiện —
không ai nghe lúc đó thì mất luôn. Chỗ nghe cũ nằm trong `useEffect`, tức phải
đợi React tải và dựng xong. Đo trên trang album đang chạy, **máy bàn mạng cáp
quang**: `domInteractive` = **2.405ms**; điện thoại Android tầm trung dùng 4G
còn lâu hơn nhiều. Lần khách vào thứ hai trở đi, service worker đã nằm sẵn nên
Chrome xét đủ điều kiện gần như tức thì — sự kiện bắn ra lúc React chưa động
đậy. Nay một đoạn `<script>` nội tuyến trong `g/[slug]/layout.tsx` giữ sự kiện
lại trên `window.__hamitaCaiApp` rồi báo bằng `hamita:co-the-cai`. Nó **đồng
bộ**, còn mọi tệp của Next đều `async`, nên nó luôn chạy trước. **Đừng dời chỗ
nghe này về lại React.**

**Không được giấu nút trên Android vì thiếu sự kiện.** Bản cũ có
`if (!may.ios && !suKien) return null` — hệ quả là khách iPhone luôn được chỉ
tận nơi còn khách Android không thấy gì, trong khi sự kiện của Chrome vắng mặt
ở đủ tình huống thường gặp: mở link ngay trong Zalo/Facebook (trình duyệt nhúng
không bắn), Firefox, Samsung Internet, hoặc chỉ là bắn trước khi React nghe kịp.
Số liệu xác nhận: **cả 7 phiếu thông báo trong database đều là `web.push.apple.com`
— không một máy Android nào**. Nay điện thoại luôn thấy nút; thiếu sự kiện thì
mở bảng chỉ đường Android ("⋮ → Thêm vào Màn hình chính"), y như iPhone. Chỉ
**máy bàn** không có lời mời mới giấu nút — ở đó lời chỉ đường kia là chỉ sai.

`prompt()` phải bọc `try/catch`: nó ném thật khi sự kiện đã dùng một lần. Bản
cũ không bắt, nên lỗi rơi vào khoảng không và khách bấm nút thấy **không có gì
xảy ra** — không cách nào biết là hỏng. Hỏng thì lùi về bảng chỉ đường.

**34. "Làm mới" và "Gửi thông báo" là HAI NÚT TÁCH BẠCH.**
Tách ngày 04/09/2026 theo yêu cầu. **Đừng gộp lại.**

| Nút | Làm gì | Chạm tới ai |
|---|---|---|
| **Làm mới** | đọc lại Drive, chụp số liệu, dựng sẵn ảnh đầu | chỉ dữ liệu trong nhà |
| **Gửi thông báo** | nhắn cho khách đã bật nhận tin | điện thoại khách |

Vì sao phải tách: gộp chung thì nhân viên bấm "Làm mới" để xem ảnh đã lên chưa
mà **không ngờ mỗi cú bấm là một lần điện thoại khách rung**. Hai việc khác hẳn
nhau về hậu quả — một cái sai thì sửa lại được, một cái sai thì không thu hồi.

Nút gửi có **bước hỏi lại**, cho xem trước đúng câu khách sẽ đọc và nói rõ sẽ
gửi tới mấy máy. Album chưa ai đăng ký thì nút vẫn **hiện nhưng mờ** kèm lý do,
không giấu đi — giấu thì studio tưởng tính năng hỏng.

**Nhãn trên nút luôn là `Gửi thông báo · N máy`**, kể cả khi N = 0. Hai điều
đừng đổi:

- **Đừng bỏ chữ "máy".** Bản đầu chỉ in số trần (`Gửi thông báo 3`) và studio
  phải hỏi lại nó là gì — số ảnh mới? số lần đã gửi? Một con số đứng một mình
  cạnh chữ thì đọc kiểu nào cũng được.
- **Đừng viết dài hơn** cho trường hợp 0. Đã thử `· chưa ai đăng ký`: đo trong
  thẻ album thật (325px) thì nút phình lên **236px** và hàng nút vỡ thành **ba
  dòng**, mà 13/22 album đang ở trạng thái đó nên đa số thẻ sẽ rối. Dạng
  `· N máy` giữ nút ở **172–181px** cho mọi giá trị từ 0 tới 10, hàng nút gọn
  hai dòng, các thẻ cao bằng nhau. Lý do đầy đủ để trong chú thích khi rê chuột.

Không chạy trong `after()` như "Làm mới": studio cần biết ngay tin đã tới mấy
máy. Gửi xong mà im lặng thì lần sau không ai dám bấm.

**"Làm mới" KHÔNG ghi vào nhật ký** (anh yêu cầu 15/10/2026) — "Gửi thông báo"
thì có. Cùng một lý do đã tách hai nút: làm mới là thao tác bấm liên tục trong
lúc đợi Drive lên ảnh, còn gửi thông báo là việc chạm tới khách, cần truy được.

Đo lúc bỏ: **435 trong 847 dòng nhật ký (51,4%)** là "Đọc lại album từ Drive",
rải trên **59 album**, album nhiều nhất **47 dòng**. Khung "Studio đã làm" chỉ
lấy **30 dòng gần nhất** — nên ở album đó, nhật ký không còn chỗ cho bất cứ
việc nào khác.

**435 dòng cũ đã xoá hẳn** khỏi bảng `NhatKy` chiều 15/10/2026 theo yêu cầu của
anh (847 → 412 dòng, không sót dòng nào, các loại việc khác nguyên vẹn). Sao
lưu `data/sao-luu/hamita-2026-10-15-1328.json` chụp **trước** khi xoá nên vẫn
còn đủ 847 dòng.

`docViecStudio()` **vẫn giữ bộ lọc** `hanhDong: { not: "lam-moi-album" }` dù
hiện không bỏ dòng nào: `npm run db:restore` một bản trước 15/10 là 435 dòng đó
quay lại. Chữ `"lam-moi-album"` trong `CHU_HANH_DONG` cũng giữ vì lý do tương
tự — bỏ đi thì sau khi phục hồi, sổ nhật ký hệ thống in ra tên khoá thô.

**Lời nhắn CỐ ĐỊNH, dẫn về trang bìa album**, không nêu tên thư mục. Tách hai
nút ra thì lúc studio bấm gửi, số liệu đã cập nhật xong từ đời nào — không còn
gì để so ra "thư mục nào vừa thêm". Dựng một kho trạng thái riêng chỉ để giữ
"lần trước đã báo tới đâu" là thêm một thứ có thể sai, đổi lấy một dòng chữ.
Khách vẫn nhận ra chỗ mới: ở trang bìa, thư mục họ chưa từng mở mang sẵn chấm
"Mới" (`DauMoi.tsx`).

*Lịch sử, ghi để đừng dựng lại:* trước đó `syncAndWarm` tự đoán có đáng báo
không — thư mục mới, hay số ảnh tăng — kèm khoảng lặng sáu tiếng chống bấm liên
tục. Cỗ máy đoán ấy đã bỏ hết khi tách nút, không phải vì sai mà vì **câu hỏi
nó trả lời không còn ai hỏi nữa**: studio tự quyết lúc nào gửi. Giữ lại một cỗ
máy đoán mà không ai dùng thì lần sau đọc code sẽ tưởng "Làm mới" vẫn gửi tin —
đúng cái nhầm lẫn đang muốn dẹp.

Riêng bài học từ nó thì giữ: **thứ tự các phép kiểm là chỗ dễ sai nhất.** Bản
đầu đặt khoảng lặng lên trên cùng nên nó chặn cả thư mục mới; studio thử và gặp
ngay — thêm thư mục thứ nhất thì khách nhận tin, thêm thư mục thứ hai vài phút
sau thì im bặt.

**42. Không tìm thấy thư mục thì ĐỌC LẠI Drive rồi mới kết luận `notFound()`.**
Cache cây thư mục là một `Map` trong bộ nhớ của **từng máy chạy hàm**, mà Vercel
chạy nhiều máy song song. Studio bấm "Làm mới" thì chỉ máy nhận cú bấm đó xoá
cache; máy khác vẫn giữ cây cũ thêm tới năm phút.

Đã xảy ra thật (04/09/2026): studio thêm thư mục mới, khách bấm thông báo vào
thẳng thư mục đó, request rơi vào một máy còn giữ cây cũ — trang trả về **"không
tìm thấy trang"**. Thử lại lần nữa thì được, vì rơi vào máy khác. Đúng lúc khách
vừa được mời vào xem thì lại gặp trang lỗi.

`loadTreeMoi()` trong `gallery.ts` xoá cache rồi đọc lại. **Chỉ gọi khi đã tìm
mà không thấy**, không gọi cho mọi lượt xem — một lần đọc Drive đắt hơn nhiều so
với đọc cache. Thư mục thật sự không tồn tại thì tốn một lần đọc rồi vẫn về
`notFound()`; chấp nhận được vì đó là trường hợp hiếm.

*Cùng bản chất với bẫy đã ghi ở `rateLimit`:* đếm trong bộ nhớ trên Vercel không
đáng tin. Bất cứ chỗ nào dựa vào bộ nhớ của một máy để quyết định điều mà máy
khác cũng phải biết, đều sẽ sai kiểu này.

**43. Đếm lượt tải theo SỐ TẤM, không theo số lần bấm.**
Thêm 06/09/2026 theo yêu cầu. Cột `luotTai` + `taiLanCuoi` trên `Gallery`.

Nút "Tải cả thư mục" tải **từng tấm một** qua chính `/api/download`, nên đếm
theo lượt bấm sẽ ra con số vô nghĩa — một lần bấm có thể là 600 tấm. Đếm theo
tấm thì con số trả lời đúng câu cần hỏi: **khách đã lấy ảnh về chưa.** Album hết
hạn giữ ảnh mà khách chưa tải tấm nào thì studio còn phải nhắc; tải hết rồi thì
dọn Drive được yên tâm.

Ghi trong `after()` và nuốt lỗi, y như đếm lượt xem (nguyên tắc 29): không đếm
được thì cùng lắm thiếu một con số, còn làm hỏng việc tải ảnh thì không.

Đặt lệnh đếm **sau khi đã dọn dẹp xong ảnh, trước khi trả về** — tới đó mới chắc
chắn có file để giao, không đếm nhầm những lần Drive trả lỗi.

Cộng bằng SQL `"luotTai" + N` chứ không đọc-rồi-ghi. Đo thật: bốn lượt tải cùng
lúc trên một album cho ra đúng 7 (3 + 4), không đếm thiếu.

**Ô số liệu trên thẻ album tự giấu ở hai trường hợp**, đừng bỏ:
- Album **không cho tải** — con số luôn 0, hiện ra chỉ thành ô rỗng làm nhiễu.
- Album **tạo trước `MOC_DEM_LUOT_TAI`** — 0 ở đó nghĩa là "hồi đó chưa đếm",
  không phải "khách chưa tải", mà nhìn số 0 thì không phân biệt được. Cùng cách
  trang thống kê xử lý lượt xem.

*Bẫy đã vấp khi làm:* `MOC_DEM_LUOT_TAI` để ở `constants.ts` chứ **không** ở
`thongKe.ts` (nơi có `MOC_DEM_LUOT_XEM` cùng loại). Thẻ album chạy ở máy khách;
nhập hằng số từ `thongKe.ts` là kéo theo `getPrisma` vào gói phía khách và
Turbopack đổ ngay lúc build — *"the chunking context does not support external
modules (request: node:module)"*. **Hằng số cả hai phía cùng dùng thì để
`constants.ts`; file nào có dính tới database thì chỉ server được nhập.**

**44. Điện thoại tải TỪNG TẤM ẢNH, máy tính tải FILE NÉN.**
Studio yêu cầu 07/09/2026: *"tệp khách hàng của a dùng đt nhiều và không biết gì
về file zip"*. Khách chỉ có điện thoại mà nhận về một tệp .zip là nhận về một
thứ mở ra không xem được, phải đi tìm app giải nén — trong khi đích đến họ muốn
chỉ là ảnh nằm trong app Ảnh của máy.

**Hai hệ điều hành đi hai đường khác nhau vì khả năng của chúng khác nhau
thật**, không phải chọn cho vui:

- **Android** — thẻ tải xuống chạy đúng, ảnh rơi vào thư mục Tải về và các app
  xem ảnh (Google Photos, Thư viện) đều liệt kê thư mục đó thành một album. Nên
  cứ tải lần lượt từng tấm, khách không phải chạm thêm cái nào. Nghỉ 250ms giữa
  hai tấm: không nghỉ thì trình duyệt xếp hàng chục lượt tải chồng lên nhau
  trong một nhịp, máy yếu dễ bỏ sót.
- **iPhone** — KHÔNG có API nào cho trang web ghi vào app Ảnh, và thẻ tải xuống
  cũng không chạy. Đây là giới hạn của iOS, không phải chỗ chưa làm. Đường duy
  nhất là khay chia sẻ kèm tệp: khách bấm "Lưu N ảnh" là cả chụm vào thẳng app
  Ảnh. Khay không ôm nổi vài trăm tấm, và Safari chỉ cho mở khay trong vài giây
  kể từ cú chạm của khách — nên phải **chia đợt**: mỗi đợt tải trước vào bộ nhớ
  rồi mời khách chạm một cái để lưu.

**Máy tính vẫn giữ file nén, đừng đổi.** Ở đó khách biết giải nén; còn một thư
mục 772 tấm rơi lẻ vào Downloads thì lẫn hết vào những thứ khác, lại mất luôn
cách sắp xếp thư mục con của studio. Đường ghi thẳng xuống ổ đĩa
(`showSaveFilePicker`) cũng chỉ máy tính mới có, và đó mới là đường tải nổi vài
GB mà không phình bộ nhớ.

Số tấm mỗi đợt lấy **cái nào chặt hơn** giữa 20 tấm và 100 MB. Ảnh gốc ở đây
trung bình 1–2 MB nên thường chạm trần số tấm; trần dung lượng để chặn những thư
mục toàn ảnh in khổ lớn vài chục MB một tấm.

**Lời mời chuyển sang máy tính đứng sẵn dưới nút** với thư mục từ 300 MB (studio
yêu cầu), không đợi khách bấm mới hiện: đọc trước khi bấm thì còn kịp đổi ý, đọc
sau khi bấm thì họ đã bắt đầu chờ rồi.

**Nhận dạng máy trong `useEffect`, không đọc `navigator` lúc dựng giao diện** —
máy chủ không có `navigator`, đọc lúc dựng là hai bên ra hai kết quả khác nhau.
Đặt state qua `setTimeout` như `NutLuuApp`, không thì ESLint chặn.

**Đừng nói chắc điều mình không đo được.** Khay chia sẻ đóng lại chỉ có nghĩa hệ
điều hành báo xong; khách bấm "Lưu ảnh" hay gửi đi đâu khác thì trang web không
hề biết. Nên câu báo xong trên iPhone là *"anh chị mở app Ảnh xem lại giúp"*,
không phải *"ảnh đã nằm trong app Ảnh"*.

*Chưa đo được trên máy thật:* khay chia sẻ nhiều tệp của iPhone, và lời hỏi
"Tải nhiều tệp?" của Chrome trên Android. **Cần studio thử bằng một iPhone và
một máy Android thật.**

**TRÊN ANDROID, THẺ TẢI XUỐNG CHỈ CHẠY TRONG CÚ CHẠM CỦA KHÁCH.** Anh báo ngày
09/09/2026: bấm nút tải một tấm ảnh trên điện thoại Android thì **không có gì
xảy ra**, ảnh không lưu được.

Nguyên nhân: nút đó tải cả tấm ảnh về bộ nhớ trước (`taiTep`) rồi mới bấm thẻ
`<a download>`. Tải một tấm gốc qua 4G mất vài giây — tới lúc bấm thẻ thì cú
chạm đã hết hiệu lực, và Chrome trên Android **chặn im lặng** những lượt tải
không gắn với một cú chạm còn hiệu lực. Không báo lỗi, không nhật ký, khách chỉ
thấy bấm mà không có gì.

Cách chữa là `taiThang()` trong `taiAnh.ts`: trỏ thẻ **thẳng vào
`/api/download`** và bấm **ngay trong cú chạm**, không `await` gì phía trước.
Route đó vốn đã trả kèm `Content-Disposition: attachment` và đúng tên tệp nên
trình duyệt tự lo phần còn lại — kèm luôn thanh tiến độ và thông báo của chính
nó. Nhẹ hơn hẳn: không giữ tấm ảnh nào trong bộ nhớ trang.

Đo sau khi sửa (giả lập Android): thẻ được bấm **0ms** sau cú chạm, đúng đường
`/api/download/<id>?slug=…` với `download="TRI02365.jpg"`, và máy chủ nhận thật
— `luotTai` của album nhích đúng 1 (đã trả lại số cũ sau khi đo).

**Quy tắc rút ra: mọi lượt tải trên điện thoại phải nổ ra trong chính cú chạm.**
Cần dữ liệu trước khi tải thì đó là dấu hiệu đi sai đường — hãy để máy chủ giao
thẳng, đừng gom vào bộ nhớ trang rồi giao lại. (Riêng iPhone bắt buộc phải gom
trước vì đi qua khay chia sẻ; đổi lại chấp nhận cảnh "cho-cham" — mời khách
chạm thêm một cái.)

**ANDROID CŨNG PHẢI CHIA ĐỢT, VÀ MỖI ĐỢT LÀ MỘT CÚ CHẠM MỚI.** Đo trên máy
thật ngày 09/09/2026: thư mục 115 tấm, bấm "Tải tất cả" một lần thì máy nhận
đúng **6 tấm** rồi im — vừa đúng số thẻ bắn ra trong ~1,5 giây đầu. Trình duyệt
chỉ nhận lượt tải khi cú chạm còn hiệu lực; hết cửa sổ đó thì chặn lặng lẽ,
không lỗi, không thông báo.

`TRAN_MOT_DOT_ANDROID = 6` lấy thẳng từ con số đo được (6 × 250ms = 1,5 giây).
**Muốn nâng thì phải đo lại trên máy thật, đừng đoán.**

Hai máy chia đợt vì hai lý do KHÁC HẲN nhau, đừng gộp thành một con số:

| Máy | Cái gì chặn | Mỗi đợt |
|---|---|---:|
| iPhone | sức chứa của khay chia sẻ | 20 tấm (hoặc 100 MB) |
| Android | cửa sổ hiệu lực của cú chạm | **6 tấm** |

Nút đợt kế tiếp trên Android gọi `chayAndroid()` **ngay trong cú chạm**, không
`await` gì trước — chạy tiếp tự động là quay đúng về lỗi vừa sửa.

**Từ 5 đợt trở lên thì mời khách sang máy tính TRƯỚC KHI bắt đầu.** Thư mục 171
tấm chia 6 tấm mỗi đợt là **29 lần bấm** — không còn là chuyện nhanh hay chậm
nữa mà là việc không ai làm hết. Bảng cảnh báo nói thẳng con số đó ("anh chị
phải bấm 29 lần ạ") để khách tự quyết, chứ đừng để họ bấm tới lần thứ mười mới
nhận ra. Vì vậy `nang` trên Android tính bằng CẢ số đợt, không chỉ dung lượng.

Đo sau khi sửa: đợt 1 bắn đúng 6 thẻ rồi dừng chờ chạm; bấm "Tải tiếp 6 tấm"
thì sang đúng 6 tấm kế, không trùng tấm nào, mọi thẻ đều trỏ thẳng
`/api/download`.

**TRÌNH DUYỆT NHÚNG CỦA MESSENGER/ZALO NUỐT LƯỢT TẢI.** Anh gặp thật ngày
09/09/2026, và đây là ca nặng nhất trong cả chuỗi lỗi tải ảnh: mở link từ
Messenger, bấm "Tải tất cả", thanh tiến độ chạy đủ 115 tấm, khung báo **"Đã
lưu xong 6 tấm ạ"** — mà trong máy **không có lấy một tấm**.

Hai lỗi chồng nhau, và cái thứ hai mới đáng sợ:

1. Trình duyệt nhúng (Messenger, Facebook, Zalo, Instagram) không thực thi
   lượt tải — nhất là qua đường dẫn tạm `blob:`. Không lỗi, không thông báo.
2. **Giao diện KHẲNG ĐỊNH một việc nó không hề đo được.** Bản cũ đếm số tấm
   đã *tải về bộ nhớ trang* rồi ghi "đã lưu xong" — hai chuyện khác hẳn nhau.
   Khách đọc xong yên tâm đóng máy, tưởng đã có ảnh trong tay.

Ba việc phải giữ, thiếu một là lỗi quay lại:

- **`laTrongUngDungKhac()` trong `taiAnh.ts`** nhận diện trình duyệt nhúng.
  Trên Android, bấm "Tải tất cả" trong đó thì hiện bảng chỉ đường sang Chrome
  **trước khi** tải. Phép kiểm này đứng TRƯỚC phép kiểm "bộ nặng" — thứ tự có
  chủ đích: "trình duyệt này không lưu được gì" là chuyện lớn hơn "bộ này
  nặng", để sau thì khách ngồi đợi hết 115 tấm rồi mới biết.
- Vẫn để nút **"Vẫn thử"**. Không phải bản nhúng nào cũng chặn, mà chặn đường
  của khách khi mình không chắc thì cũng sai.
- **Câu chữ nói đúng thứ đo được**: "Hamita gửi xong N tấm rồi ạ", không phải
  "đã lưu xong". Kèm câu chỉ đường khi khách không thấy ảnh. Cùng luật với
  iPhone ở đoạn ngay trên — web chỉ biết mình đã GIAO, không biết máy đã LƯU.

Đo sau khi sửa (giả lập UA `FB_IAB/Orca-Android`): bảng chỉ đường hiện đúng;
bấm "Vẫn thử" thì 6 thẻ đầu đều trỏ thẳng `/api/download/<id>?slug=…` kèm đúng
tên tệp, **không còn một `blob:` nào**, nhãn tiến độ ghi "Đang gửi 6/171 tấm
về máy".

**Trình duyệt nhúng KHÔNG KHAI TÊN APP cũng phải nhận (29/12/2026).** Android
ghi dấu `; wv)` vào mọi WebView, nhưng không phải app nào cũng gắn tên mình
(Zalo, FB…). Log Vercel 23 giờ: 26 máy kiểu đó, 2.635 lượt tải; máy tính bảng
Samsung SM-X406B tải đủ 363 tấm rồi tải lại đúng 363 tấm ấy thêm một tiếng
(1.014 lượt, gấp 2,8 lần) mà không hề được nhắc mở bằng Chrome, vì bản cũ chỉ
dò tên app. Nay `laTrongUngDungKhac()` nhận thêm `/Android.*; wv\)/`. Chrome
thật và Samsung Internet không mang dấu `wv` — đã thử 7 chuỗi thật, 0 nhận nhầm.
Câu nhắc đổi thành "bên trong một ứng dụng (Messenger, Zalo…)" vì không còn
chắc là app nào.

**Lỗi giữa chừng thì TẢI TIẾP, đừng quay lại tấm đầu (29/12/2026).** Cùng log:
16.684 lượt tải cho 6.921 tấm — 59% là tấm đã có người tải trước. Hai chỗ sửa:

- *Điện thoại* (`TaiTungTam`): trạng thái "loi" bấm vào gọi `taiTiep()`, làm
  lại đúng đợt `dot` đang dở (tối đa 20 tấm), các đợt trước đã giao xong thì
  để yên. Đo bằng ảnh giả, rớt mạng ở tấm 26/50: bấm tải tiếp lấy đúng tấm
  21→50, 0 tấm của đợt 1 bị lấy lại, tổng 70 lượt thay vì 90.
- *Máy tính* (file nén): KHÔNG nối tiếp được một file nén đã ghi dở xuống đĩa,
  nên làm cách gần nhất — `layAnh()` thử lại TẠI CHỖ tấm lỗi 2 lần (nghỉ 2s,
  4s) khi lỗi có thể tự hết (mất mạng, 429, 5xx). 4xx khác dừng ngay. Đo: tấm
  503 hai lần rồi được → file nén đủ 8 tấm; tấm 403 → báo lỗi sau 0,1 giây,
  gọi đúng 1 lần.

**Trình duyệt nhúng dùng để chạy thử KHÔNG có Web Share API** — đo lại ngày
07/09/2026: `navigator.share` và `navigator.canShare` đều là `undefined` ngay
trên localhost dù `isSecureContext` bằng true. Nên mọi nhánh khay chia sẻ không
bao giờ chạy trong lúc thử. **Đừng kết luận "máy này không hỗ trợ khay" từ nó** —
em đã kết luận sai đúng kiểu đó và bỏ lọt lỗi ở nguyên tắc 46.

**Kiểm toàn bộ ngày 21/12/2026 — hai bẫy rút ra.**
- *Bấm dừng phải hỏi `signal.aborted`, không hỏi tên lỗi.* Lỗi huỷ đi qua dòng
  chảy file nén (`client-zip`) rồi mới tới `catch`, và `blob()` ném ra lỗi KHÁC
  tên `AbortError` — bản cũ hiện chữ đỏ "Chưa tải được" khi khách tự dừng. Cùng
  lỗi ở iPhone từ đợt thứ hai (đợt đó chạy từ `luuDotDaSan`, không từ `batDau`).
- *Kiểm khay chia sẻ TRƯỚC khi tải.* iPhone không có khay (Zalo, iOS cũ) từng
  tải hết đợt đầu — 20 tấm, ~30 MB 4G — rồi mới báo không lưu được. Nay thử
  bằng tệp giả một byte như `TaiFileNen`.
- *Cách thử không làm bẩn số liệu:* chặn `HTMLAnchorElement.prototype.click`
  để ghi lại thẻ tải mà không lưu tệp; giả `fetch` cho `/api/download` khi chỉ
  cần thử giao diện (Response giả PHẢI có `content-length`, thiếu là `client-zip`
  báo lỗi — lỗi của đồ giả, không phải của web). Lượt tải thật nào cũng cộng
  `luotTai`: ghi số gốc trước, trừ đúng số lượt sau.

**45. Trang quản lý: từ 1536px thì TRANG KHÔNG CUỘN, chỉ lưới thẻ album cuộn.**
Studio yêu cầu 07/09/2026. Mọi thứ còn lại trên trang đều là thứ phải luôn nhìn
thấy — khung kho ảnh trên Drive, ô "Tạo link mới", cây lọc theo tháng, khung
thông báo. Cuộn xuống tới album thứ hai mươi là mất sạch, mà đó lại đúng lúc
cần chúng nhất.

**Ô tìm và hàng mã lọc nằm NGOÀI ô cuộn**, dù chúng ở ngay trên lưới thẻ: đó là
công cụ để lọc chính cái lưới bên dưới. Cuộn mất công cụ đi trong lúc đang xem
kết quả thì phải cuộn ngược lên mới sửa được từ khoá.

**Mốc là `2xl` (1536px), KHÔNG phải `lg`.** Bản đầu em đặt ở `lg` và đo ở
1280px thì hỏng hẳn: dưới 1536px cột trái nằm ngang phía trên danh sách, khoá
chiều cao lại thì phần lưới thẻ chỉ còn một dải chừng **40px**. Dưới 1536px cứ
để trang cuộn như cũ — cùng mốc với chỗ ba cột thật sự đứng cạnh nhau
(nguyên tắc 36).

Chuỗi lớp phải đủ cả bốn tầng, thiếu một tầng là ô cuộn không có chiều cao và
trang lại dài ra như cũ: `2xl:h-dvh 2xl:overflow-hidden` ở `<main>` →
`2xl:min-h-0 2xl:flex-1` ở lưới ba cột → `2xl:flex 2xl:min-h-0 2xl:flex-col` ở
cột giữa → `2xl:min-h-0 2xl:flex-1 2xl:overflow-y-auto` ở ô cuộn. `min-h-0` là
tầng hay quên nhất: mặc định `min-height:auto` của flex/grid không cho con co
nhỏ hơn nội dung, nên `overflow` bên trong không bao giờ kích hoạt.

`h-dvh` chứ không `h-screen`. Cột phải cũng phải cuộn được: ô "Tạo link mới"
cao hơn màn hình 13 inch, khoá chiều cao mà không cho cuộn là không tới được
nút "Tạo link".

**Khung "Thông báo" dọn sang cột trái, đứng dưới cây lọc theo tháng** (cùng yêu
cầu). Cột trái hợp hơn vì cả hai thứ ở đó đều là cách **nhìn vào** danh sách
album, còn cột phải là chỗ **tạo ra** album mới — việc khác hẳn.

Nó được truyền xuống `AlbumList` dưới dạng **phần tử đã dựng sẵn ở máy chủ**
(`thongBao: ReactNode`), không phải dữ liệu thô: `AlbumList` chạy ở máy khách,
mà `docThongBao()` đọc thẳng database — nhập vào đó là kéo Prisma sang phía
khách và Turbopack đổ lúc build (cùng bẫy ở nguyên tắc 43). Phải nằm trong
`AlbumList` vì cây lọc dùng chung state lọc với danh sách.

*Bẫy đã vấp:* thả `{thongBao}` trần cạnh `<LocTheoThang/>` thì React kêu
*"Each child in a list should have a unique key prop"* — hai thẻ con tĩnh biên
dịch thành một **mảng**, mà phần tử dựng từ trang cha rơi vào vị trí mảng thì
bị đòi `key`. Bọc nó trong một thẻ là hết.

**THẺ ALBUM DỰNG THEO KIỂU GUMP, VÀ SÁU THẺ ĐẦU PHẢI LỌT TRỌN MỘT MÀN HÌNH.**
Anh yêu cầu 21/09/2026, qua hai vòng trong cùng một ngày: đầu tiên là "mở
`/admin` phải thấy trọn sáu album", sau đó là "giao diện giống y hệt Gump, ảnh
bìa đang bị hẹp quá, các nút làm nhỏ lại". Hai yêu cầu đó kéo ngược nhau, nên
hình dạng thẻ bây giờ là lời giải chung cho cả hai:

```
┌─────────────────────────────┐
│  ảnh bìa to (3:2, có trần)  │  ← nhãn "không cho tải", "đã báo tin",
│                             │     "đã chọn xong" đè lên ảnh
├─────────────────────────────┤
│ Tên album        [⚙] [ … ]  │  ← bánh răng mở cửa sổ cài đặt; "…" là mọi việc
│ 1046 · 3 · ♥0 · ↓2  Mã · gói│  ← một hàng số liệu duy nhất
└─────────────────────────────┘
```

**Chiều cao ảnh bìa là thứ quyết định một màn thấy mấy thẻ** (đây là lý do cả
mục này tồn tại). `aspect-[3/2]` một mình không kiểm soát được: cột càng rộng
bìa càng cao (cột 492px → bìa 328px). Nên bìa có thêm trần tính theo chính
chiều cao màn hình, ở `GalleryCard`:
`2xl:max-h-[calc(50vh-255px)] 2xl:min-h-36`. Con số 255 ra từ phép tính:

```
2 × (bìa + 76) + 24 (khe) + 20 (lề trên lưới) ≤ chiều cao ô cuộn
chiều cao ô cuộn = chiều cao màn hình − 267 (đầu trang + ô tìm + hàng lọc + lề)
⇒ bìa ≤ 50vh − 232px, lấy 255 để dư 39px
```

**76px là phần còn lại của thẻ** (tên + hàng số liệu + lề `p-3`). Sửa gì làm
phần đó cao lên thì phải sửa luôn con số 255, không thì hàng thứ hai bị cắt.
Đo lại bằng cách so `getBoundingClientRect().bottom` của thẻ thứ sáu với đáy ô
cuộn — đo ngày làm: bìa 285px, thẻ 365px, thẻ thứ sáu kết thúc ở 1017 so với
đáy ô cuộn 1056, thẻ thứ bảy ló ra 15px cho biết bên dưới còn album.

Đường đi của con số này đáng nhớ, vì nó đúng là cái bẫy: bản trước có thêm
hàng bốn nút và dòng "Mã · gói · Cài đặt" đứng riêng, phần dưới thẻ ngốn 222px
nên bìa chỉ còn **140px** — anh nhìn ra ngay ("ảnh bìa bị hẹp quá"). Gom nút
vào bảng "…" lấy lại được 146px, và toàn bộ 146px đó chảy thẳng vào ảnh bìa.

**Mọi thông tin phụ đều đè lên ảnh bìa, không ăn chiều cao:** nhãn "không cho
tải" (trái trên), nhãn báo tin (phải trên, chấm vàng = chưa nhắn khách, chấm
xanh = đã nhắn), nhãn "đã chọn xong" từng thư mục (đáy). Nhãn nào cũng nền đen
trong mờ — bản đầu để miếng vàng đậm cho "chưa gửi" thì mấy miếng ấy nhảy hẳn
ra khỏi ảnh, mà đó là lời nhắc chứ không phải báo động.

Ba thứ đã bỏ khỏi mặt thẻ, **mỗi thứ đều còn đường xem lại**: tên các thư mục
con → chú thích của con số thư mục; dòng `/g/slug · ngày tạo` → chú thích của
ảnh bìa; nút "sửa" cạnh tên album → mờ đi, chỉ hiện khi rê chuột (dưới 640px
thì luôn hiện, không thì trên điện thoại không ai đổi tên được nữa).

**Bốn cài đặt album mở thành CỬA SỔ** (`CaiDatDialog.tsx`), gọi bằng nút bánh
răng **dính sát** nút "…" ở mép phải hàng tên (tên album chiếm phần còn lại
bằng `min-w-0 flex-1`; để cả ba cùng một hàng `justify-between` thì tên ngắn là
bánh răng bị bỏ lại giữa thẻ — anh chỉ ra 21/09/2026) — anh yêu cầu 21/09/2026: "nút cài đặt album đang
bất tiện". Trước đó nó là một mục trong bảng "…" và bấm vào thì bốn ô xổ ngay
trong thẻ: hai cú bấm mới tới, tới rồi thì thẻ phình cao gấp đôi và đẩy cả hàng
album bên dưới chạy xuống, mà bốn ô nhập chen trong bề ngang 470px của thẻ nên
chữ gãy dòng liên tục. **Đừng gom nó trở lại vào bảng "…"** và đừng thêm nút
"Lưu" chung cho cửa sổ: bốn mục con (`AccessControl`, `LoiNhan`, `ThoiHan`,
`GoiAnh`) mỗi mục tự lưu phần của nó, một nút lưu chung là hứa điều chúng không
làm.

**Cửa sổ có chuyển động cả lúc mở lẫn lúc đóng** (anh yêu cầu cùng ngày): lớp
`.nen-hien` / `.hop-hien` / `.nen-tat` / `.hop-tat` trong `globals.css` — nền
chỉ mờ dần, hộp vừa mờ vừa trượt lên một quãng ngắn. **Đóng không được gỡ hộp
ngay**: component bật cờ `dangTat`, đợi 170ms cho `.hop-tat` (160ms) chạy hết
rồi mới gọi `onDong` — gỡ ngay thì hộp biến mất cái bụp, đúng cảm giác giật cần
bỏ. Sửa thời lượng một bên thì sửa cả hai. Máy bật "giảm chuyển động" thì bốn
lớp này tắt hẳn.

**Bảng "…" (`MenuThe.tsx`) — ba điều phải giữ:**

- Thẻ ngoài **không được `overflow-hidden`**, không thì bảng bị xén mất một
  nửa. Ảnh bìa tự lo phần bo góc bằng `overflow-hidden rounded-t-[3px]`.
- Thẻ ở hàng dưới thì bảng **mở ngược lên** (`bottom-full`), vì lưới album là
  một ô cuộn riêng: mở xuống là thò quá đáy ô, phải cuộn mới thấy mục cuối mà
  cuộn thì thẻ chạy mất.
- Đóng bảng bằng **một tấm phủ `fixed inset-0`** chứ không nghe `click` trên
  `document`: không phải gỡ listener, không lo thứ tự sự kiện, và cú bấm ra
  ngoài bị tấm phủ nuốt nên không đồng thời bấm trúng thứ nằm dưới.

**Nút trong thẻ album nhỏ hơn nút thường** (anh yêu cầu "làm các nút nhỏ lại"):
lớp `.btn-gon` và `.muc-menu` trong `globals.css` để 32px/36px **từ 640px trở
lên**, và **tự trở lại 44px dưới mốc đó** — 44px là mức tối thiểu cho đầu ngón
tay, đừng bỏ đoạn media query ấy. Màn từ 640px là màn có chuột, trỏ chuột nhắm
32px thoải mái.

Mấy nút dùng chung (`CopyLink`, `NutLamMoi`, `NutGuiThongBao`) nhận prop `lop`
để đổi hình dạng theo chỗ đứng — cùng một nút vừa dùng ở hàng nút thường
(`.btn`) vừa dùng trong bảng "…" (`.muc-menu`). Thừa kế lớp chứ đừng đoán.

**46. Khay chia sẻ CHỈ dành cho iPhone — máy tính và Android tải thẳng.**
Anh phát hiện ngày 07/09/2026: bấm nút tải một tấm ảnh trên **máy bàn Windows**
thì hiện ra bảng *"Share using: Nearby Sharing, Paint, Discord, Feedback Hub…"*
thay vì tải file về.

Nguyên nhân là một **giả định sai đã viết thành chú thích** trong code cũ:
*"máy tính và Android không dùng khay chia sẻ"*. Nên `giaoTepChoKhach` và
`NutTai` chỉ hỏi `coKhayChiaSe(file)` rồi mở luôn. Chrome trên Windows **có**
`navigator.share` kèm tệp, nên điều kiện đó đúng và khay bật lên.

Trên máy tính, tải xuống vốn đã chạy tốt và đúng thứ khách muốn — hỏi họ muốn
gửi tấm ảnh đi đâu là chen thêm một câu không ai hỏi, lại còn dẫn tới chỗ khách
bấm nhầm "Discord" rồi mất luôn tấm ảnh. Android cũng vậy: ảnh rơi vào thư mục
Tải về và app xem ảnh liệt kê ngay (nguyên tắc 44). **Chỉ iPhone mới thật sự
cần khay**, vì ở đó thẻ tải xuống không chạy.

Nay cả hai chỗ đều bọc trong `laIOS()`. **Đừng bỏ điều kiện đó ra** với lý do
"máy nào có khay thì cứ dùng cho tiện".

*Vì sao lỗi này lọt qua buổi kiểm cùng ngày:* trình duyệt nhúng dùng để chạy
thử **không có Web Share API** — `navigator.share` là `undefined`. Nhánh khay
không bao giờ chạy trong lúc thử, còn Chrome thật của anh thì có. Bài học chung:
**thiếu một API trong môi trường thử KHÔNG chứng minh môi trường thật cũng
thiếu.** Muốn biết chắc thì hỏi máy thật, hoặc đọc bảng hỗ trợ của trình duyệt,
đừng suy từ kết quả `undefined` của một trình duyệt nhúng.

**47. Thẻ album nói rõ ĐÃ GỬI THÔNG BÁO CHƯA, và có BA trạng thái.**
Studio yêu cầu 07/09/2026: *"a không biết cái nào đã ấn gửi thông báo cho
khách"*. Hai mươi bảy album, bấm gửi rải rác cả ngày, rồi không nhớ đã bấm cho
nhà nào — hoặc bỏ sót một nhà đang chờ, hoặc gửi lại lần hai làm điện thoại họ
rung vô cớ.

Mốc ghi vào bảng `Moc` với tiền tố `bao-tin:<galleryId>`, y cách khung Thông
báo ghi dấu đã đọc (nguyên tắc 39) — bảng đó vốn để ghi "lần cuối làm việc X",
đúng hình dạng, khỏi thêm cột vào `Gallery`.

**CHỈ ghi khi `daGui > 0`.** `daGui = 0` nghĩa là mọi phiếu đều chết (khách gỡ
app) — không một ai nhận được gì. Ghi "đã gửi" lúc đó là dán cho studio yên tâm
về một việc chưa xảy ra.

**Ba trạng thái, không phải hai** — chỗ dễ làm sai nhất:

| Tình trạng | Thẻ hiện |
|---|---|
| Có mốc | **Đã gửi thông báo · 7/9 17:40** (màu nhấn) |
| Không mốc, album tạo TỪ `MOC_GHI_LAN_BAO` trở đi | Chưa gửi thông báo lần nào |
| Không mốc, album tạo TRƯỚC mốc đó | **Chưa rõ đã gửi tin chưa** |
| Không mốc, **0 máy chờ tin** | không hiện gì |

Dòng "chưa rõ" là bắt buộc, đừng gộp vào "chưa gửi": trước `MOC_GHI_LAN_BAO`
web không ghi lại gì cả, nên "không có dòng nào" **không chứng minh** được là
chưa gửi. Viết đại là "chưa gửi" thì studio gửi lại cho một nhà đã nhận rồi —
đúng cái phiền đang muốn dẹp. Cùng cách trang thống kê phân biệt lượt xem
(nguyên tắc 29) và thẻ album phân biệt lượt tải (nguyên tắc 43).

Đo trên dữ liệu thật lúc làm: 10/27 album có máy chờ tin — 1 album tạo hôm nay
ra "chưa gửi lần nào", 9 album cũ ra "chưa rõ", 17 album còn lại không hiện gì.

**Ẩn hẳn khi chưa có mốc VÀ không máy nào chờ tin.** Album đó không gửi được
cho ai; nói "chưa gửi" chỉ thành một dòng nhiễu trên hai phần ba số thẻ. Đây là
ngoại lệ có chủ đích với thói quen "không tự ẩn" ở nguyên tắc 39 — khung Thông
báo ẩn đi thì studio mất một chỗ canh việc, còn dòng này ẩn đi chỉ vì **không
có câu hỏi nào để trả lời**.

`lucGon()` ghép từ `formatToParts` chứ không dùng thẳng `format()`: bản tiếng
Việt xếp giờ lên TRƯỚC ngày ("17:40 7/9"), đọc ngược với cách người ta nói.
Múi giờ vẫn để `Intl` lo qua `MUI_GIO` (nguyên tắc 35).

`MOC_GHI_LAN_BAO` để ở `constants.ts`, **không** ở `moc.ts` — thẻ album chạy ở
máy khách mà `moc.ts` nhập `getPrisma` (cùng bẫy build ở nguyên tắc 43).

**48. Khung "Hỏi Hamita" trên trang album KHÔNG DÙNG AI, và khách BẤM chứ không GÕ.**
Studio yêu cầu 07/09/2026. Cả hai vế đều là quyết định, không phải bước đệm
chờ làm tiếp.

**Không dùng AI**, ba lý do:
- Mọi câu trả lời ở đây đều dính tới **tiền và ngày tháng** của khách. Câu chữ
  dựng thẳng từ dữ liệu album nên không có đường nào ra một con số khác với con
  số đang hiện trên trang.
- Không gọi mạng lần nào sau khi trang đã tải: không tốn tiền, không chậm,
  không hỏng khi mạng trục trặc.
- Đã cân nhắc bản có AI (Claude API) và **hoãn có chủ đích** — ước tính
  50–250k/tháng cho ~350 cuộc, tiền không phải rào cản; rào cản là chưa biết
  khách có dùng khung này không. Làm bản tĩnh trước để đo.

**Khách bấm, không gõ.** Đây là điểm mấu chốt, **đừng đổi thành ô nhập chữ**.
Studio nói thẳng: tệp khách của họ *"ít đọc chữ trên web"*. Một ô trống bắt họ
tự nghĩ ra câu hỏi rồi gõ — phần lớn sẽ bỏ qua. Danh sách nút bấm thì đọc lướt
là thấy ngay câu mình đang thắc mắc.

**MÃ CHỌN ẢNH KHÔNG BAO GIỜ ĐƯỢC ĐƯA VÀO KHUNG NÀY.** Ai cầm link cũng mở được
nó; có mã trong đó là bất kỳ ai cũng hỏi ra được, vô hiệu hoá đúng lớp bảo vệ
mà nguyên tắc 1 và 14 dựng lên. Câu "bấm tim mà không được" chỉ đường tới nút
"Nhập mã" và tới Zalo studio, không đọc mã ra. Đã kiểm trên trang thật: chuỗi
`123456` không xuất hiện ở đâu trong khung.

**Câu chữ phải KHỚP với thứ đang hiện trên trang** (nguyên tắc 28). Đoạn
thả tim lấy đúng ý bước 01 phần hướng dẫn; số tấm trong gói và giá ảnh thêm
lấy thẳng từ `Gallery`; ngày giữ ảnh dùng chung cách viết với thanh đếm ngược
(`05/12/2026`) — hai chỗ nói cùng một ngày mà viết hai kiểu thì khách tưởng là
hai mốc khác nhau. Gói ảnh vẫn phải xử đủ **ba trạng thái** `null`/`0`/`N`
(nguyên tắc 38).

**Nút nổi ở góc TRÁI dưới, không phải góc phải.** Góc phải dưới đã có nút "lên
đầu trang" của lưới ảnh (`fixed right-4 bottom-4`); hai nút tròn chồng chỗ thì
khách bấm nhầm, mà dời nút cũ đi là đụng vào thứ đang chạy tốt. Đo ở 375px:
nút hỏi đáp chiếm 16→150px tính từ mép trái, nút lên đầu trang chiếm từ 315px —
không chạm nhau.

**Tầng z phải là 30.** Trên nội dung trang nhưng **dưới** khung xem ảnh to
(z-50) và hộp nhập mã (z-60): khách đang ngắm ảnh toàn màn hình thì không có
nút nào nổi lên che ảnh. Đã kiểm đúng thứ tự đó trên trang thật.

**Đường sang người thật luôn đứng sẵn ở đáy khung**, không đợi khách bấm hết
các câu mới hiện. Khung chỉ trả lời được chừng ấy việc; thứ nó không biết thì
giao lại cho studio ngay. Đây cũng là **đường liên hệ duy nhất** trên trang
album — trước đó trang không có lấy một liên kết gọi điện nào kể từ khi bỏ khối
"Phân vân quá…" ngày 28/08/2026.

Mọi câu chữ nằm trong `src/lib/hoiDap.ts`, **không viết thẳng vào JSX** — sửa
giọng văn thì không phải mở file giao diện (cùng lý do với `studio.ts`,
nguyên tắc 25). File đó chạy cả ở máy khách nên **không được nhập gì dính tới
Prisma** (nguyên tắc 43).

*Còn thiếu, cần studio bổ sung:* bộ câu hỏi hiện tại chỉ gồm những câu **web
tự trả lời được**. Những câu khách hay hỏi nhân viên sale (giá chụp, gói dịch
vụ, đặt lịch, có váy không…) **chưa có trong đây** — em không biết và không
được bịa. Studio đưa danh sách thì thêm vào `hoiDap.ts`, không cần đụng giao
diện.

**49. Thư mục ẢNH ĐÃ CHỈNH XONG hỏi khách một câu khác hẳn thư mục file gốc.**
Studio yêu cầu 09/09/2026. Hai loại thư mục đòi khách làm hai việc khác nhau,
nên chữ cũng phải khác:

| Loại thư mục | Khách đang làm gì | Câu hỏi | Nút |
|---|---|---|---|
| **File gốc** | CHỌN — lướt vài trăm tấm, thả tim tấm muốn in | "chọn xong thư mục X chưa ạ?" | Báo cho Hamita — đã chọn xong N tấm |
| **Hoàn thiện / PTS** | DUYỆT — Hamita chỉnh xong rồi, khách gật đầu | "xem thư mục X ưng chưa ạ?" | **Đã ok, báo Hamita để in** |

Hỏi "chọn xong chưa" trong thư mục ảnh đã chỉnh là **hỏi sai việc** — khách
không chọn gì ở đó, họ duyệt.

**Thư mục hoàn thiện KHÔNG đòi khách thả tim tấm nào mới hiện nút** (studio
chốt 09/09/2026). Ở file gốc, chưa chọn tấm nào nghĩa là chưa có gì để báo —
một khối lớn nói "chưa có gì" chỉ tốn một màn hình cuộn, nên vẫn ẩn. Ở thư mục
hoàn thiện thì ngược hẳn: Hamita đã chỉnh xong hết, việc của khách chỉ là xem
qua rồi gật đầu. Bắt họ tim một tấm mới hiện nút duyệt là bắt làm một bước
thừa — mà phần lớn sẽ không làm, rồi ngồi đợi studio trong khi studio ngồi đợi
họ. Vẫn giữ điều kiện **đã nhập mã**: chưa có mã thì không báo được gì cả.

Khi chưa thả tim tấm nào thì **đừng nói tới con số** — "anh chị đang chọn 0
tấm" vừa sai vừa làm khách tưởng mình còn thiếu một bước chưa làm. Câu lúc đó
là *"Hamita chỉnh xong cả thư mục này rồi ạ…"*.

**CHỈ ĐỔI CÂU CHỮ, không đổi cách chạy.** Vẫn là một lần bấm báo xong, vẫn ghi
vào đúng bảng `MucXong` như cũ (nguyên tắc 20). Đừng dựng thêm trạng thái mới.

**Nhận dạng bằng TÊN THƯ MỤC** (`laMucHoanThien()` trong `constants.ts`): tên
là thứ duy nhất có sẵn — thư mục con không có bản ghi nào trong database
(nguyên tắc 4 và 32), mà bắt studio đánh dấu tay từng thư mục thì sẽ có ngày
quên. Đổi lại phải chấp nhận: **studio đổi tên thư mục trên Drive là đổi luôn
chữ khách đọc.**

Khớp sau khi bỏ dấu và hạ chữ thường, nên `Hoàn thiện` · `hoan thien` ·
`HOÀN THIỆN` · `Pts` · `pts` đều ăn như nhau. `\b` hai đầu của `pts` là **cố
ý**: thiếu nó thì một tên như `scripts` cũng khớp. Đã thử 16 tên thật và tên
bẫy — `photobook hoàn thiện` khớp, `photobooks` và `scripts` không.

**Tính MỘT LẦN ở `AlbumView` rồi truyền xuống cả hai chỗ** (thanh trên cùng và
khối cuối trang). Để hai nơi tự nhận dạng riêng là có ngày một nơi đổi luật mà
nơi kia không — khách đọc trên một kiểu, đọc dưới một kiểu về đúng một việc.

*Bẫy đã vấp khi làm:* sửa bằng `perl -pi -e 's|...|...|'` mà trong phần thay
thế có `${tongSoDaChon}` — perl coi đó là **biến của chính nó** và thay bằng
chuỗi rỗng, nên câu hỏi ra "Anh chị chọn xong  tấm rồi phải không ạ?", mất con
số mà TypeScript lẫn ESLint đều không kêu (chuỗi vẫn hợp lệ). Chỉ mở trang thật
lên đọc mới thấy. **Đừng dùng perl thay chuỗi có `${...}`; dùng công cụ sửa tệp
hoặc đọc lại đúng dòng vừa sửa.**

**50. Mỗi thư mục con có thể mang một GÓI ẢNH RIÊNG.**
Studio yêu cầu 10/09/2026: *"có trường hợp khách chụp hình cổng rồi 1 thời gian
về sau chụp hình cưới thì mỗi gói sẽ có số lượng ảnh khác nhau"*. Một nhà khách
là một link, nhưng có thể là nhiều lần mua.

Lưu ở bảng `GoiMuc` (galleryId + albumId). **Không có dòng nào nghĩa là theo số
chung của album** (`Gallery.soAnhTrongGoi`) — nhờ quy tắc đó, album một gói duy
nhất, tức phần lớn album, không sinh thêm dòng nào và studio không phải đặt lại
từng thư mục.

**Số 0 vẫn là một gói THẬT** (gói chỉ lấy file), nên chỗ nào cũng phải so với
`null`/`undefined`, đừng viết gọn thành `goi ? …` (nguyên tắc 38).

**Đơn giao in phải tính TÁCH TỪNG THƯ MỤC rồi mới cộng.** Cách cũ đem tổng số
tấm khách thả tim so với một con số duy nhất, sai ở cả hai chiều: đo thử nhà có
gói chung 21 và một thư mục đặt riêng 30, khách thả 10 tấm ở thư mục này và 40
tấm ở thư mục kia — tính đúng 120.000đ, tính gộp ra 348.000đ.

**Ghép theo hai khoá khác nhau, cố ý:** phía khách tra bằng **mã thư mục**
(`goiCuaMuc`), đơn giao in tra bằng **tên** (`goiCuaMucTheoTen`) vì
`Selection.albumName` chỉ lưu tên, mà trang đó không được gọi Drive (nguyên tắc
9). Điểm yếu đã biết: **đổi tên thư mục trên Drive sau khi đặt gói riêng thì đơn
in quay về gói chung** — chữa bằng cách mở ô "Gói ảnh" đặt lại một lần.

**Khung "Hỏi Hamita" ở trang bìa liệt kê ĐỦ mọi thư mục** khi có gói riêng, kể
cả thư mục đang theo gói chung: vắng mặt một thư mục thì khách đọc xong tưởng
thư mục đó không được chọn tấm nào. Và **không bao giờ cộng các gói lại thành
một con số** — khách sẽ thả tim theo con số đó rồi tới lúc nhận đơn mới biết
mình vượt gói ở đợt này và còn thiếu ở đợt kia.

**Tiền vượt gói — MỘT phép tính `tinhVuotAlbum` (anhIn.ts) cho đơn giao in,
thông báo "khách đã báo xong" và dòng nhắc sale ở trang hợp đồng** (anh chốt
25/12/2026). Thư mục không gói riêng dùng CHUNG gói album (một gói cho tất cả);
thư mục có gói riêng **bù qua lại trong cùng loại** (nhà trai/nhà gái/đính hôn
với nhau, album với album, hình cổng với hình cổng — theo `kieuMucAnh`); ảnh
**studio tặng** (`Gallery.anhTang`, kèm lý do, khách thấy) trừ vào tổng vượt;
thư mục ảnh đã chỉnh không tính tiền. Trước đó ba chỗ tính ba kiểu, cùng một
nhà ra ba con số. Lời nói với khách vẫn giữ luật trên: liệt kê từng thư mục,
không cộng gói thành một số.

**Gói CHỈ CHỈNH SỬA, gửi file, không in** (`Gallery.chiChinh`, `GoiMuc.chiChinh`
— anh yêu cầu 25/12/2026). Số trong gói là số tấm được chỉnh, tim là ảnh cần
chỉnh, tấm vượt cùng giá ảnh thêm (15.000đ), sale thu bằng dòng "Chỉnh sửa
file ảnh". Không bù với gói có in (khoá nhóm trong `tinhVuotAlbum`). Đơn đổi
tên thành "Đơn chỉnh sửa", không đi xưởng. Khách muốn in thì sale thêm dòng
Hình lụa vào hợp đồng và đi đường in như thường; không có dòng ấy thì trang
hợp đồng ở bước 6/15 có nút "Đã gửi file chỉnh" → Hoàn thành (`buocSauKhiGuiFile`).

**51. Phần quản lý studio (`/quan-ly`) đăng nhập bằng TÊN + MẬT KHẨU, không phải Google.**
Studio chốt 15/09/2026, bỏ phương án đăng nhập Google cho đơn giản. Đây là phần
thay dần app AppSheet mua lại (kế hoạch G0–G5, xem `BAN-GIAO.md`).

- **Tên đăng nhập mặc định là số điện thoại** — nhân viên nào cũng nhớ số mình.
- **Mật khẩu băm scrypt, có muối** (`src/lib/matKhau.ts`). Không bao giờ lưu
  dạng đọc được, không ghi vào nhật ký.
- **KHÔNG nhập mật khẩu từ AppSheet.** Bên đó mật khẩu nằm trần trong file
  Google Sheet đứng tên người bán; 25/26 cái là số điện thoại của chính người
  đó (đo 15/09). Quản lý bấm "Cấp mật khẩu", mật khẩu tạm hiện ĐÚNG MỘT LẦN để
  chép gửi Zalo, nhân viên bị bắt đổi ở lần đăng nhập đầu. Cấm đặt mật khẩu
  trùng số điện thoại hay tên đăng nhập.
- **Bộ đếm đăng nhập sai tính theo TÀI KHOẢN** (khoá `tk:<tên>` trong bảng
  LoginAttempt), không theo địa chỉ mạng: cả tiệm dùng chung wifi, tính theo
  địa chỉ thì một người gõ sai là khoá cả tiệm, kể cả trang quản lý album.
- **MỘT MÀN HÌNH ĐĂNG NHẬP DUY NHẤT** cho cả hệ thống: `/quan-ly/dang-nhap`
  (gộp 16/09/2026 theo yêu cầu studio). Trang quản lý album `/admin` trước đó
  có màn hình riêng chỉ hỏi mật khẩu — hai cửa cho cùng một người, đứng nhầm
  cửa thì không thấy ô tài khoản và tưởng hệ thống hỏng. Nay `/admin` chuyển
  về màn hình chung kèm `?tiep=<đường cần quay lại>`; đăng nhập xong quay
  đúng chỗ. **Không có `tiep` thì mọi tài khoản vào thẳng `/admin`**
  (`TRANG_DAU` trong `src/app/quan-ly/actions.ts`, studio chốt 16/09): quản
  lý album là việc mở ra mỗi ngày, còn phần quản lý studio vào bằng link ngay
  đầu trang album. `tiep` CHỈ nhận đường nội bộ (bắt đầu bằng một dấu "/") — nhận
  bừa là ai đó gửi link đưa người dùng sang web khác sau khi đăng nhập.
- **Sếp gõ tên `admin`** + mật khẩu quản lý album (`ADMIN_PASSWORD`). Tên
  "admin" cấm nhân viên dùng.
- **Quyền trang album có HAI mức** (`src/lib/quyenAlbum.ts`), đừng gọi thẳng
  `isAdmin()` ở trang hay đường API của `/admin` nữa:
  - `quyenAlbum()` — MỞ trang: mật khẩu quản lý album, hoặc **bất kỳ nhân
    viên nào đã đăng nhập** (studio chốt 16/09: cả tiệm làm album). Người còn
    mật khẩu tạm thì chưa vào được, phải đổi mật khẩu trước.
  - `quyenAlbumNguyHiem()` — **xoá album, kết nối/ngắt Drive, bản sao lưu**:
    chỉ quản lý. Xoá nhầm là mất cả lựa chọn ảnh của khách; ngắt Drive là cả
    tiệm không xem được ảnh; bản sao lưu mang dữ liệu cả tiệm đi ra ngoài.
  Giấu nút trong giao diện là để đỡ bấm nhầm; chặn thật phải nằm trong từng
  action và đường API. Nút "Đăng xuất" ở `/admin` xoá CẢ HAI phiếu.
- **"Đăng xuất mọi máy"** (nút ở mục Nhân viên, chỉ quản lý; hoặc
  `npx tsx scripts/dang-xuat-moi-may.mts`): xoá sạch bảng PhienDangNhap VÀ ghi
  mốc `dangXuatMoiMay`. Phiếu mật khẩu chung không nằm trong database nên
  không xoá từng cái được — nó là dấu băm của mật khẩu, nên mốc đó được đem
  băm cùng (`admin-<mốc>` trong `src/lib/auth.ts`): đổi mốc là mọi phiếu cũ
  chết ngay, mật khẩu vẫn nguyên. Chưa bấm lần nào thì mốc là "v1" — đúng
  chuỗi cũ, phiếu đang có vẫn sống. Studio bấm lần đầu 16/09/2026 để cả tiệm
  bỏ mật khẩu chung, chuyển sang tài khoản riêng; ai chưa được cấp mật khẩu
  thì từ đó không vào được nữa.
- **Phiên lưu trong database** (bảng PhienDangNhap, chỉ giữ SHA-256 của cookie)
  để cấp lại mật khẩu, đánh dấu nghỉ việc, hay hạ quyền là mọi máy của người
  đó văng ra NGAY. Mỗi lần mở trang đều kiểm lại người đó còn làm không.
- **Nhật ký** (bảng NhatKy, `src/lib/nhatKy.ts`): mọi thao tác sửa dữ liệu
  phải ghi. Không nối khoá tới NhanVien để nhật ký còn nguyên khi xoá người.
- **Ba vai trò** (`VAI_TRO` trong `src/lib/nhanVienChung.ts`, chốt 15/09):
  quản lý, sale, nhân viên. **Sửa hợp đồng: quản lý + sale. Duyệt phiếu thu
  chi: chỉ quản lý.** Sale mặc định gán cho phòng Tư Vấn (AppSheet chỉ ghi
  Admin/User). Chữ lạ trong cột vai trò luôn coi là nhân viên, quyền thấp nhất.
- **Quyền xem lương** (dùng từ đợt 4): quản lý xem lương mọi người, nhân viên
  chỉ xem lương của chính mình. Lương cứng và số tài khoản CHƯA nhập từ
  AppSheet — chờ tới đợt 4.
- **Không làm chức năng quét QR trang phục** (studio chốt 15/09; bảng đó bên
  AppSheet cũng trống).
- **MỖI TRANG tự gọi `batBuocDangNhap()`**, đừng trông vào layout của nhóm
  `(he-thong)`: trong Next, layout và trang dựng SONG SONG — layout chuyển hướng
  thì trang vẫn chạy. Đã vấp thật 15/09: bốn lượt thử không đăng nhập làm trang
  Tổng quan văng lỗi `null` vì tin là layout đã chặn. Thanh bên chỉ hiện mục
  đã làm xong; mục đang làm liệt kê ở trang Tổng quan.
- Nhập nhân viên: `npx tsx scripts/nhap-nhan-vien.mts` (chỉ thêm người chưa
  có; `--cap-nhat` để cập nhật thông tin). Ghép bằng "Mã NV", không bao giờ
  ghi đè tên đăng nhập, vai trò, mật khẩu. **NV001 (Võ Đại Dương) là NGƯỜI BÁN
  app AppSheet, không phải nhân viên** — studio xoá 15/09; script bỏ qua mã đó
  (`KHONG_NHAP`). Đừng gỡ: nhập lại là người bán có quyền quản lý trên web.
- **Thông tin studio:** liên hệ công khai (địa chỉ, hotline, Zalo, Facebook)
  CHỈ nằm ở `src/lib/studio.ts` — trang giới thiệu và khung Hỏi Hamita đọc từ
  đó. Bảng ThongTinStudio chỉ giữ phần NỘI BỘ (tài khoản ngân hàng, giờ làm,
  ngày công, toạ độ chấm công), chỉ quản lý xem. Đừng thêm hotline vào bảng
  đó: hai nơi giữ một số điện thoại là có ngày lệch. Tiệm có **HAI cơ sở** —
  377 Đỗ Tường Tự là Hamita Wedding House (cưới hỏi), 337 là Hami Baby (bé,
  gia đình); mỗi cơ sở một địa chỉ, số điện thoại, bản đồ riêng trong `STUDIO`
  và `HAMI_BABY`. Nơi nào hiện địa chỉ thì hiện đủ cả hai.
- **Nội quy không bao giờ xoá**, chỉ ngưng áp dụng — lịch sử phạt (đợt 4) trỏ
  tới nó. Nhân viên chỉ thấy nội quy đang áp dụng.
- **Dịch vụ & trang phục** (bảng DichVu + GiaHangMuc, `src/lib/dichVuChung.ts`,
  nhập 15/09 bằng `npx tsx scripts/nhap-dich-vu.mts`; `--cap-nhat` ĐÈ cả chỗ đã
  sửa trên web). Ai đăng nhập cũng XEM. SỬA: quản lý + sale mọi loại; **nhân
  viên phòng Váy chỉ trang phục** (bên AppSheet phòng Váy tự nhập trang phục) —
  quyền theo phòng đọc từ `NguoiDung.phongBan`. **Mã DV không đổi được** sau khi
  tạo: hợp đồng AppSheet (đợt 2) tìm dịch vụ theo mã. **Không xoá**, chỉ ngưng
  dùng. **Chi phí từng hạng mục (GiaHangMuc) chỉ quản lý thấy** — phần lớn là
  tiền công thợ, nền của lương sản phẩm đợt 4. Ảnh trang phục chưa có (thư mục
  ảnh AppSheet chưa được chia sẻ); đường dẫn cũ nằm ở `hinhAppSheet`.
- Script đọc AppSheet dùng chung `src/lib/appsheet.ts` (tải file vào bộ nhớ,
  không ghi xuống đĩa).

**52. Hợp đồng: WEB LÀ NƠI LẬP (từ 21/09/2026). AppSheet chỉ còn để tra dữ liệu cũ.**
Anh chốt 21/09/2026, đảo hẳn luật cũ ("AppSheet là nơi tạo", 16/09). Lịch chép
`dong-bo` **đã tắt trong `vercel.json` và phải ở nguyên đó** — bật lại là bản
AppSheet cũ đè lên hợp đồng vừa lập trên web, đúng cái bẫy luật cũ đã cảnh báo.

Lập hợp đồng ở `/quan-ly/hop-dong/moi`: `src/lib/hopDongChung.ts` (hằng số và
hàm kiểm dùng chung), `src/lib/taoHopDong.ts` (sinh mã, ghi database),
`src/app/quan-ly/actionsHopDong.ts` (server action), `moi/FormHopDongMoi.tsx`.
**Quyền lập: quản lý + sale** (`lapHopDong` trong `phienNhanVien.ts`), kiểm ở cả
trang lẫn server action.

Một lần lập sinh đủ bộ trong MỘT giao dịch, đúng như bên AppSheet vẫn làm:
khách (nếu là nhà mới) → hợp đồng → từng dòng dịch vụ → phiếu thu cọc → lịch
chụp → đầu việc. Những chỗ dễ làm sai:

- **Mã hợp đồng giữ hình dạng AppSheet**: `STT_26.0900-3_MT1206_14-30` = năm,
  tháng, số thứ tự trong tháng, mã nhân viên người lập, giờ-phút. Bên AppSheet
  con số sau dấu gạch **lặp lại giữa các tháng** (riêng tháng 1/2026 có 46 mã
  trùng số đó), nên đừng tưởng nó là khoá — khoá là cả chuỗi.
- **Mã khách chính là số điện thoại** (1.992/1.992 nhà đang vậy). Số đã có thì
  dùng lại nhà cũ, không tạo thêm hồ sơ trùng số.
- **Mã dòng chi tiết** = mã hợp đồng + `_1`, `_2`… (cột `maAppSheet`, bắt buộc
  và unique). Phiếu thu, lịch, đầu việc lập trên web để `maAppSheet` null —
  cột đó chỉ dành cho dòng chép từ AppSheet.
- **Tiền tính ở máy chủ** trong `kiemHopDongMoi`, không nhận con số form gửi
  lên: tổng = cộng dòng − khuyến mãi; đã thu = cộng MỌI phiếu kể cả phiếu chờ
  duyệt (đúng cách AppSheet tính, kiểm 300 hợp đồng mới nhất không lệch dòng).
- **Phiếu thu của sale nằm "Chờ duyệt"**, quản lý lập thì ghi thẳng "Đã thu…"
  và chính họ là người duyệt (`trangThaiThu`).
- **Đầu việc sinh theo bảng giá hạng mục của dịch vụ** (`GiaHangMuc`) — chỉ
  96/1.018 dịch vụ có bảng giá nên nhiều dòng không sinh việc, đó không phải
  lỗi. Tên việc lấy tên hạng mục; bên AppSheet tên việc nhiều khi khác hẳn
  ("CHỤP TIỆC" cho hạng mục "PHOTO", chỉ 121/380 việc trùng tên) — **quy tắc
  đổi tên đó không suy ra được**, nên đừng đoán, để người lập sửa.
- **Người lập phải có mã nhân viên** (`NhanVien.maNV`) thì mã hợp đồng mới đọc
  ra tên; chưa có mã thì web dùng tên đăng nhập.

Sáu bảng KhachHang, HopDong, ChiTietHopDong, PhieuThu, LichChup, CongViec nay
**có dòng của web lẫn dòng chép từ AppSheet**. Phân biệt bằng `bamAppSheet`:
dòng web luôn null, và bộ đồng bộ chỉ đụng dòng CÓ dấu vân tay ấy.

Dữ liệu cũ vẫn chép được khi cần: quản lý bấm "Đồng bộ ngay" trên trang Hợp
đồng, hoặc chạy `npx tsx scripts/dong-bo-appsheet.mts`
(`src/lib/dongBoAppSheet.ts`). Mỗi lượt hỏi Drive "file sửa lần cuối lúc nào"
trước (`lucSuaFileAppSheet`), không đổi thì dừng luôn.

- **SỬA, XOÁ và vận hành hợp đồng — làm được từ 23/09/2026** (`src/lib/suaHopDong.ts`,
  `actionsHopDong.ts`, `actionsViec.ts`). Nhớ: dòng chép từ AppSheet vẫn mang
  `bamAppSheet`, nên nếu ai bật lại lịch `dong-bo` thì mọi sửa đổi trên web bị
  đè — thêm một lý do nữa để lịch đó ở nguyên trạng thái tắt.

  **Lập hợp đồng mở bằng CỬA SỔ ngay trên trang danh sách**
  (`NutLapHopDong.tsx`, anh yêu cầu 23/09/2026), nhưng trang riêng
  `/quan-ly/hop-dong/moi` **vẫn giữ**: đó là đường vào khi ai dán thẳng địa chỉ,
  và là chỗ chạy được khi trình duyệt chặn JavaScript. Cửa sổ dùng LẠI đúng
  `FormHopDongMoi` chứ không chép thành bản thứ hai — hai bản form sẽ lệch nhau
  ngay lần sửa đầu tiên; form nhận hai prop `onThoi` và `onXong` để biết mình
  đang nằm trong cửa sổ hay đứng riêng một trang.

  Bảng dịch vụ tải **khi bấm nút** (`duLieuFormHopDongAction`), không tải sẵn
  lúc mở trang danh sách: 1.018 dịch vụ + 313 dòng bảng giá là hai câu hỏi
  database mà phần lớn lượt mở trang không dùng tới (nguyên tắc 53). Cửa sổ
  hiện RA NGAY kèm dòng "Đang mở bảng dịch vụ…" rồi form thế chỗ — chờ đủ dữ
  liệu mới mở thì bấm xong phải đợi một nhịp không biết chuyện gì đang xảy ra.

  **Bốn điều của đợt này đừng phá:**

  - **Tiền LUÔN cộng lại từ dữ liệu thật** (`tinhLaiTien`): mọi thao tác sửa
    dòng, thêm hay xoá phiếu thu đều kết thúc bằng một lượt cộng lại thành
    tiền, tổng, đã thu, còn lại từ bảng chi tiết và bảng phiếu thu. Đừng bao
    giờ cộng dồn vào số cũ — chỉ cần một lần hỏng giữa chừng là sổ sai mãi mà
    không ai biết. "Đã thu" vẫn cộng cả phiếu **chờ duyệt**, đúng cách AppSheet
    tính suốt mấy năm.
  - **Mã dòng chi tiết (`_1`, `_2`…) của dòng cũ giữ nguyên khi sửa**, dòng mới
    lấy số tiếp theo số lớn nhất đang có — không đánh số lại từ đầu, vì mã đó
    đã in trên đơn giao in và có thể đã gửi cho khách.
  - **Bỏ một dòng dịch vụ chỉ xoá đầu việc CHƯA AI LÀM** của dòng đó; việc đã
    giao hoặc đã xong thì chỉ cắt dây (`chiTietId = null`) — người ta đã bỏ
    công thật.
  - **Xoá hợp đồng phải gõ lại đúng mã**, và xoá tay cả phiếu thu, lịch, đầu
    việc: ba bảng đó để `onDelete: SetNull` nên không tự đi theo, để lại là
    tiền lơ lửng không thuộc hợp đồng nào (đo lúc làm: sau khi xoá, 0 dòng mồ côi).

  **Quyền:** sửa hợp đồng, thêm phiếu thu, sửa lịch = quản lý + sale
  (`lapHopDong`). Duyệt phiếu, xoá phiếu, xoá hợp đồng = **chỉ quản lý**. Đầu
  việc: quản lý giao cho bất kỳ ai; người khác **tự nhận việc chưa giao** và
  đổi trạng thái việc mang tên mình, không đụng được việc người khác.

  *Bẫy đã vấp:* tệp `"use server"` **chỉ được xuất hàm async**. Xuất một mảng
  hằng từ đó (`TRANG_THAI_VIEC`) thì Next biến nó thành tham chiếu sang máy
  chủ, phía trình duyệt gọi `.includes` trên nó là nổ *"… is not a function"* —
  trang trắng ngay. Hằng dùng chung để ở `hopDongChung.ts`.
- Chép theo dấu vân tay (`bamAppSheet`): dòng không đổi thì không ghi. Dòng
  biến mất bên AppSheet chỉ đánh dấu `matBenAppSheet`, không xoá; và chỉ đụng
  dòng CÓ `bamAppSheet` — dòng tạo trên web sau này không bao giờ bị đánh dấu.
- Tiền là con số AppSheet đã tính, web không tính lại ("Thanh toán" bên đó cộng
  cả phiếu chờ duyệt — trang phiếu thu tách phiếu chờ duyệt ra khỏi tổng tháng).
  Ngày không giờ lưu chuỗi `"YYYY-MM-DD"`; thời điểm bên AppSheet là giờ Việt
  Nam đọc ra như UTC nên lùi 7 tiếng.
- **AI XEM ĐƯỢC GÌ — anh chốt lại 21/09/2026**, thay hẳn luật cũ "ai đăng nhập
  cũng xem hết":

  | Trang | Ai xem được |
  |---|---|
  | Hợp đồng (xem, và **lập mới** từ 21/09) | quản lý + **sale** (sale là người lập hợp đồng) |
  | Khách hàng, Phiếu thu | **chỉ quản lý** — tiền, công nợ và số điện thoại của hàng trăm nhà khách |
  | Lịch chụp | cả tiệm |
  | Đầu việc | quản lý thấy hết; người khác chỉ thấy việc **ghi tên mình** cộng việc **chưa giao cho ai** (anh muốn ai rảnh thì nhận) |

  Ba điều phải giữ:
  - Quyền viết trong `src/lib/phienNhanVien.ts` (`xemHopDong`, `xemTienVaKhach`,
    `batBuocQuyen`) — **đừng rải điều kiện vai trò khắp các trang**.
  - **Lọc đầu việc ngay trong câu lệnh database**, không lọc ở giao diện: lọc ở
    giao diện thì dữ liệu vẫn rời khỏi máy chủ (cùng bài học nguyên tắc 3). Hai
    con số "Quá hạn" và tổng cũng phải đếm trong đúng phạm vi đó, không thì con
    số tố cáo phần mình không được xem.
  - Giấu mục trong menu và ẩn liên kết sang hợp đồng ở trang Lịch **chỉ để đỡ
    bấm nhầm**; chặn thật nằm ở `batBuocQuyen` trong từng trang. Bị chặn thì
    đưa về Tổng quan, không ném lỗi.

  Đo trên máy dev bằng ba tài khoản tạm (đã xoá sau khi thử): nhân viên thấy
  138/186 đầu việc (2 của mình + 136 chưa giao), cột "Người làm" chỉ có "—" và
  tên họ, ba trang bị chặn đều quay về Tổng quan; sale vào được Hợp đồng nhưng
  bị chặn Khách hàng và Phiếu thu; quản lý thấy đủ 186 việc và mọi trang.
- **Nối album ảnh với hợp đồng** (`Gallery.hopDongId`, `src/lib/noiAlbum.ts`,
  16/09): đây là DỮ LIỆU CỦA WEB — AppSheet không biết gì về album, nên bộ
  đồng bộ đêm không đụng cột này. Web **chỉ gợi ý** hợp đồng trùng tên rồi để
  người bấm, **không tự gắn**: trùng tên khách là chuyện thường (hai nhà cùng
  tên, một nhà hai hợp đồng), gắn nhầm thì tiền và tiến độ nhà này hiện sang
  nhà kia. Gắn ở trang "Ảnh khách chọn" của album; trang hợp đồng hiện lại
  album, số tấm khách đã thả tim và lúc khách báo chọn xong. Khách đã báo xong
  mà hợp đồng còn ở bước 4 hay 13 thì trang hợp đồng NHẮC chuyển bước — nhắc
  thôi, không tự chuyển: AppSheet vẫn là bản gốc, sửa ở web thì đêm sau bị ghi đè.
- Mã dịch vụ mới bên AppSheet: bộ đồng bộ chỉ THÊM vào bảng Dịch vụ, không sửa
  mục đã có (bảng đó sửa trên web).
- Lịch 02:30 chạy TRƯỚC sao lưu 03:00 để bản sao lưu đêm có dữ liệu mới. Chưa
  đặt `CRON_SECRET` nên ai không phải quản lý gọi thẳng đường này thì tối đa
  một lần mỗi 20 giờ (mốc `dongBoThu`). **Thử tay bằng tài khoản không phải
  quản lý thì xoá mốc đó sau**, không thì đêm đó lịch chạy bị bỏ qua — y hệt
  bẫy đã gặp với đường sao lưu.

**41. Số đỏ trên biểu tượng app** (Badging API), thêm 04/09/2026 theo yêu cầu.
Thông báo trên màn hình khoá rất dễ vuốt qua rồi quên; con số thì nằm lì trên
biểu tượng tới khi khách mở album ra.

Chỉ chạy trên máy đã **cài app ra màn hình chính** — trình duyệt thường không có
chỗ nào để vẽ con số. Máy không hỗ trợ thì lặng lẽ bỏ qua.

Bộ đếm **cộng dồn**, giữ trong Cache API (`hamita-so-do`), không phải biến trong
bộ nhớ: hệ điều hành tắt service worker giữa hai thông báo là biến mất sạch, mà
studio thêm ba thư mục trong một buổi thì khách phải thấy số 3.

*Điều này KHÔNG phá nguyên tắc 21.* Nguyên tắc đó cấm cache **nội dung** — ảnh
và trang — vì thế sẽ phá "link sống". Ở đây kho chỉ giữ đúng một con số. **Đừng
mở rộng kho đó ra để giữ thêm thứ gì khác.**

Xoá số phải làm **hai việc**, thiếu một là sai: xoá con số đang hiện
(`clearAppBadge`) và nhắn service worker xoá **bộ đếm** của nó
(`postMessage({kieu:"xoaSoDo"})`). Bộ đếm nằm bên service worker — không xoá thì
tin kế tiếp cộng tiếp từ số cũ, khách thấy "4" trong khi chỉ có một tin mới.
Xoá ở hai chỗ: khách mở/quay lại album (`TuLamMoi.tsx`) và khách bấm vào chính
thông báo (`notificationclick` trong `sw.js`).

*Bẫy về thứ tự khi vá dữ liệu cũ:* `npm run db:sync` chỉ gọi `updateGalleryMeta`,
**không** gọi `syncAndWarm` nên **không gửi thông báo**. Chạy nó trước là
`photoCount` nhảy lên số mới, lần "Làm mới" sau không còn thấy chênh lệch, và
khách vĩnh viễn mất đợt tin đó. Muốn khách nhận được thì phải đi qua nút **"Làm
mới"** ở trang quản lý (hoặc gọi thẳng `syncAndWarm`).

**35. Mọi phép chia theo NGÀY THÁNG đều tính theo giờ studio, không theo giờ máy.**
Dùng `MUI_GIO` trong `constants.ts` (`Asia/Ho_Chi_Minh`) với
`Intl.DateTimeFormat`, đừng dùng `getFullYear()`/`getMonth()` của `Date`.

Hai lý do, cái nào cũng đủ để bắt buộc. Thứ nhất là **lỗi thật**: hàm chạy trên
Vercel dùng UTC, trình duyệt ở Long An dùng UTC+7, nên album tạo lúc 0h30 ngày
1/1 giờ Việt Nam bị máy chủ xếp vào năm cũ còn máy khách xếp vào năm mới —
React báo lệch giữa bản dựng sẵn và bản dựng lại. Thứ hai là **đúng về nghiệp
vụ**: "album này tạo tháng 9" phải tính theo lịch của studio, không đổi theo
nơi người đang xem ngồi. Đã kiểm bằng một mốc đặt đúng 17h30 UTC 31/12 — cây
lọc xếp nó vào tháng 1 năm sau, đúng như tờ lịch treo ở studio.

**36. Bộ lọc theo tháng ở trang quản lý xếp theo NGÀY TẠO LINK.**
Ngày chụp không tồn tại ở đâu cả — ảnh nằm trên Drive, database chỉ giữ mốc
studio tạo link, mà hai mốc đó thực tế sát nhau. Đây cũng đúng con số ngày in
dưới mỗi thẻ album, nên bấm tháng nào thì ra đúng những thẻ mang ngày tháng đó.

Ba quyết định trong `LocTheoThang.tsx`, đều có lý do đo được:

- **Chỉ thành cột riêng từ 1536px**, không phải 1024px như phần lớn bố cục
  khác trong dự án. Cột rộng **17rem** (nới từ 13rem ngày 07/09/2026 khi khung
  thông báo dọn sang đứng cùng), cộng khoảng cách là 292px lấy thẳng từ phần
  dành cho thẻ album. Đo ở 1920px: thẻ còn **298px** — vẫn đủ rộng, mọi hàng
  trong thẻ nằm gọn. Nhưng ở 1024px thẻ tụt xuống còn 182px, chật tới mức các
  hàng "Hạn giữ ảnh", "Gói ảnh" tràn dòng. Dưới mốc đó cột này nằm ngang phía
  trên, cây lọc và thông báo chia đôi hàng. Bề rộng trang cũng nới từ `90rem`
  lên `104rem` để bù đúng chỗ cột chiếm.
- **Trạng thái mở/thu giữ bằng state React**, khác hẳn nguyên tắc 30. Ở đây
  `<details>` tự lo KHÔNG chạy được: `open` là thuộc tính React kiểm soát, nên
  mỗi lần bấm lọc là component vẽ lại và React ghi đè `open` về giá trị ban
  đầu — mở năm 2025 ra rồi bấm một tháng thì nó tự gấp lại ngay trước mắt, đã
  thử và thấy đúng vậy. Vẫn không nháy như nguyên tắc 30 lo, vì giá trị đầu
  tính thẳng từ props bằng hàm khởi tạo của `useState`.
- **Bấm vào năm thì LUÔN mở ra, không bao giờ gấp lại.** Nút năm nằm trong
  `<summary>` nên một cú bấm mang hai ý nghĩa. Bấm một năm còn thu mà nó vẫn
  thu thì không có đường nào thấy các tháng bên trong; bấm một năm đang mở mà
  nó gấp lại thì đúng thứ vừa lọc ra biến mất. Cả hai chiều đều dẫn về "mở" —
  muốn gấp thì bấm mũi tên. *Cách làm sai đã thử:* `stopPropagation()` trong
  nút — nó chặn luôn cả việc mở, vì `<summary>` gấp/mở dựa trên cú bấm đi qua
  nó.

Chỉ dựng những năm và tháng **thật sự có album**. Liệt kê đủ mười hai tháng thì
hơn nửa cây là số 0, nhân viên phải đọc lướt một đống dòng chết để tìm dòng sống.

**37. Bộ mã đầu tên album có MỘT nguồn duy nhất: `src/lib/maAlbum.ts`.**
Hai chỗ đọc từ đó — hàng nút gợi ý ở ô "Tên khách" lúc tạo link, và hàng nút
lọc ở danh sách album. Trước đây danh sách có bảng riêng gõ tay; thêm mã mới mà
quên sửa một chỗ là nhân viên đặt tên bằng mã đó rồi lọc không ra.

Hiện có mười mã: `HC` (hình cổng) · `AB` (album) · `ĐH` (đính hôn) · `HIS`
(nhà trai) · `HER` (nhà gái) · `Baby` (chụp bé) · `GD` (gia đình) · `NS`
(nhà Su) · `DN` · `TET`.

**`nghia` để `null` khi không biết chắc mã viết tắt của gì** — `DN` và `TET`
đang vậy. Chú thích bịa còn hại hơn để trống: nhân viên đọc rồi đặt tên theo
cái nghĩa sai đó. Tám mã còn lại đều có căn cứ (studio nói, hoặc đọc được từ
tên thư mục Drive của chính album mang mã ấy).

**Hai hàng nút giống nhau nhưng hỏi hai câu khác nhau, đừng gộp:**
- Ô tạo link hiện **đủ bộ**, kể cả mã chưa album nào dùng — câu hỏi là "được
  phép đặt những mã nào". Ẩn mã chưa dùng thì mã mới không bao giờ có album
  đầu tiên; `GD` và `NS` lúc thêm vào đúng ở tình trạng đó.
- Danh sách **ẩn mã không có album** — câu hỏi là "đang có gì để xem".

**Bấm mã trên ô trống phải chèn kèm dấu nối** (`"ĐH - "`, không phải `"ĐH"`).
Thứ tự nhân viên hay làm nhất là bấm mã trước rồi gõ tên; trả về mã trơn thì họ
gõ tiếp ra `"ĐHTrúc Mai & Minh Tiến"` dính liền — đã thử trên trình duyệt và ra
đúng chuỗi đó.

**CHỈ CÓ MÃ mà chưa gõ tên thì `createGalleryAction` tự lấy tên thư mục Drive
ghép vào** (`chiCoMa` + `ghepMaVoiTenThuMuc`) — anh yêu cầu 23/09/2026: bấm
"HC" rồi bấm Tạo link luôn thì album ra tên trống trơn, chỉ còn mỗi chữ "HC".
Nay ra `"HC - Anh Thư & Rich Kim"` (đo thật khi làm, có tạo album rồi xoá).
Tên thư mục **mang sẵn mã thì bỏ mã của nó đi rồi mới ghép**, không thì ra
`"HC - HC Ngọc Thơ"`.

Dọn ở `createGalleryAction` chứ không dọn ở giao diện: đó là chỗ duy nhất mọi
đường vào database đều đi qua, nên gõ tay ra chuỗi như vậy cũng được dọn. Ô để
**trống hẳn** thì vẫn ghi `null` như cũ — lúc đó cả hai trang tự quay về dùng
tên thư mục, không cần chép lại làm gì.

`maDangCo()` **so với bộ mã đã biết**, không nhận bừa cụm chữ đầu tiên. Tên
`"Khmer- Y Bình"` có dạng giống hệt mã cộng dấu nối mà `Khmer` không phải mã —
nhận bừa thì bấm nút gợi ý sẽ nuốt mất một phần tên khách. Cũng phải đòi dấu
ngăn ngay sau mã, không thì `AB` khớp cả `"Abigail"`.

**38. Thông tin gói ảnh là khối riêng, NẰM NGOÀI phần hướng dẫn thu gọn được.**
Studio yêu cầu làm nổi bật ngày 03/09/2026.

Trước đó đoạn này là dòng chữ **nhỏ nhất và nhạt nhất** trên thẻ bước 01 — 12px,
màu `fg-faint`, nằm dưới một gạch mảnh. Tức là thứ duy nhất trên trang dính tới
**tiền của khách** lại được trình bày mờ nhất.

Ba điều phải giữ:

- **Ngoài `<details>`.** Khách đã chọn lần nào rồi thì ba bước tự thu lại
  (nguyên tắc 30), mà thu lại là nuốt luôn thông tin gói. Trong khi gói ảnh mới
  là thứ khách cần **đúng lúc đang chọn** — tới tấm thứ mười lăm mới nảy ra câu
  hỏi "quá gói mấy tấm rồi, bao nhiêu tiền". Đừng gộp lại vào thẻ bước 01 cho
  "gọn".
- **Rộng hết hàng.** Đo ở 1440px: khối rộng **1.120px**, gấp **3,1 lần** một
  thẻ bước (363px) — đó là chỗ khác biệt lớn nhất trên máy tính. Trên điện
  thoại vốn đã một cột nên cái làm nên khác biệt là nền màu nhấn và cỡ chữ:
  14px `text-fg` thay cho 12px `text-fg-faint`.
- **Hai con số in đậm, tô màu nhấn.** Khách đọc lướt chỉ cần bắt được hai thứ:
  gói bao nhiêu tấm, thêm một tấm thì bao nhiêu tiền.

**Giữ nguyên câu chữ**, chỉ đổi cách trình bày. Đây là lời studio đã nói với
khách (nguyên tắc 28); rút gọn thành dạng bảng cho "dễ đọc" là nói khác đi.

`soAnhTrongGoi === null` thì **không vẽ khối này** — album không tính theo gói
thì tự dựng ra một con số là thu tiền thứ khách không đặt.

**`soAnhTrongGoi` có BA trạng thái, không phải hai** (thêm 06/09/2026):

| Giá trị | Nghĩa | Khách thấy gì |
|---|---|---|
| `null` | không tính theo gói | không có khối gói ảnh |
| `0` | **gói chỉ lấy file, không kèm ảnh in** | "gói chỉ lấy file ảnh… tấm nào muốn in thì 15.000đ, đã bao gồm cả chỉnh sửa và in" |
| `N > 0` | gói có N tấm in | ba gạch đầu dòng, mở đầu bằng "Gói của anh chị cần tim N tấm" |

**Phải so với `null`, không được viết `soAnhTrongGoi ? …`** — số 0 cũng là giá
trị "sai" trong JavaScript nên gói 0 tấm sẽ bị đọc nhầm thành chưa đặt, và
khách mua gói chỉ lấy file sẽ không thấy dòng nào về giá in. Đã sửa ba chỗ mắc
bẫy này lúc thêm trạng thái 0.

Phần tính tiền **không phải sửa gì**: `tinhTienIn(soTam, 0, gia)` cho ra
`vuotGoi = soTam` — đúng nghiệp vụ, vì gói không kèm tấm in nào thì tấm nào
khách thả tim cũng là in thêm. Đo: 5 tấm → 75.000đ, 100 tấm → 1.500.000đ.

**GIÁ HIỆN HÀNH: 15.000đ MỘT TẤM IN THÊM, ĐÃ BAO GỒM CẢ CHỈNH SỬA VÀ IN**
(anh chốt 01/10/2026). Quyết định này **đảo ngược** đợt 27/09/2026 — khi đó anh
hạ xuống 10.000đ và bỏ hẳn cụm "đã gồm chỉnh sửa và in" khỏi mọi chỗ khách đọc.
Nay cả hai vế quay lại: giá lên 15.000đ, và câu đó có mặt ở **bốn chỗ** khách
đọc, phải nói giống nhau cả bốn:

| Chỗ | Tệp |
|---|---|
| Khối gói ảnh, nhánh gói 0 tấm | `HuongDanChon.tsx` |
| Khối gói ảnh, gạch đầu dòng thứ ba | `HuongDanChon.tsx` |
| "Hỏi Hamita" — album nhiều gói, và album gói N tấm | `hoiDap.ts` (2 câu) |
| "Hỏi Hamita" — album gói chỉ lấy file | `hoiDap.ts` |

Giá là **một khoản đã trộn công chỉnh sửa**, không phải hai khoản cộng lại —
đừng tách thành dòng riêng trên đơn in hay trong câu chữ phía khách.

**Đã đổi cả 74 album đang có sang 15.000đ** (đo lại sau khi chạy: 74/74), kể cả
**39 album khách đã bấm "chọn xong"** khi giá còn 10.000đ hoặc 12.000đ — anh
yêu cầu "đổi tất cả" và đã được nêu rủi ro trước khi chạy. Nghĩa là đơn in của
39 nhà đó tính theo giá mới; khi báo giá thì studio tự cân lại. `@default` của
cột cũng lên 15.000 nên album tạo sau này tự mang giá mới.

Đơn giao in bỏ hàng "Trong gói 0/0" khi gói là 0 — hàng đó không nói được gì mà
còn làm người cầm tờ đơn tưởng studio quên điền số; thay bằng một dòng nói thẳng
bản chất của gói, và đổi nhãn "Vượt gói" thành "In thêm".

**39. Khung "Thông báo" ở trang quản lý chỉ chứa VIỆC CỦA STUDIO.**
Thêm 04/09/2026 theo yêu cầu. Ranh giới với ba chỗ báo sẵn có — nhầm là cùng
một tin hiện hai nơi:

| Chỗ báo | Lo việc gì |
|---|---|
| Khung **Kho ảnh** đầu trang | Drive sắp đầy, album quá hạn giữ ảnh |
| Cạnh nút **Sao lưu ngay** | Lần sao lưu gần nhất cách đây bao lâu |
| Trang **thống kê** | **Nhắc khách** — chưa mở link, chưa chọn, chọn dở rồi dừng |
| Khung **Thông báo** (mới) | **Việc studio tự làm** — không ai gọi điện thay được |

**Làm lại 24/12/2026** (anh: "kiểm tra thật kĩ… thêm thông báo quan trọng… câu
từ dễ hiểu hơn… giao diện đẹp hơn"). Đo trước khi sửa, dữ liệu thật:

- **Bấm "đã đọc" một lần là việc dở biến mất vĩnh viễn.** Nhà Nhã Hân & Tân
  Lộc nhờ chỉnh lại ảnh đã 33 ngày mà khung trống. Nay việc còn dở mang BẬC
  CHỜ trong id (3 / 7 / 14 / 30 ngày) — qua mốc là hiện lại, kèm nhãn "Chờ N
  ngày".
- **Thêm loại "hạn lấy hình"** (`MucXong.hanLay`, nguyên tắc 66): báo từ 2 ngày
  trước tới 3 ngày sau hạn, mỗi giai đoạn (còn 2 ngày / ngày mai / hôm nay /
  trễ) hiện một lần. KHÔNG báo trễ lâu hơn: web không biết nhà nào đã giao (bảng
  `GuiIn` 0 dòng, phần lớn album chưa ghép hợp đồng) — 19/25 hạn đã qua, báo hết
  là nhiễu. Có lượt "Đã gửi in" sau lúc báo xong thì thôi báo.
- **Thư mục ẢNH ĐÃ CHỈNH khách bấm "Đã ok"** từng bị báo "làm đơn giao in" — sai
  việc. Nay tách loại `duyet` ("Khách đã duyệt ảnh chỉnh — gửi in được rồi").
- **Số tấm chỉ đếm thư mục đã báo xong**, kèm vượt gói và tiền thu thêm theo
  gói của từng thư mục (`goiCuaMucTheoTen`, cùng cách tờ đơn giao in), kèm hạn
  lấy hình nếu khách hẹn.
- **Đổi cách đặt id thì phải giữ id cũ** (`ThongBao.idCu`): bản đầu quên, đo ra
  109 thông báo hiện lại cùng lúc vì 490 dấu đã đọc không còn khớp.
- **Giao diện theo nguyên tắc 70:** sắc nói LOẠI (dải trái + biểu tượng — khách
  xanh dương, hạn chàm, Media cam, thả tim hồng, gói tím, mất mã đỏ), `Chip` nói
  TRẠNG THÁI ("Hôm nay", "Trễ 2 ngày"), kèm "7 giờ trước" tính ở máy chủ. Nhãn
  phải ngắn ("Chờ 33 ngày"): cột chỉ 17rem, nhãn dài đè lên nút "Mở album →".
- Câu chữ chỉ nhắc nút CÓ THẬT ở chỗ đó: "Đã gửi in" chỉ hiện ở album đã ghép
  hợp đồng bước 6/15, nên không bảo người ta bấm nó trong lời nhắc chung.

Bốn loại đầu tiên (vẫn canh):

- **Khách đã báo chọn xong** (thêm 06/09/2026). Đây là **tín hiệu chuyển việc
  từ khách sang studio** nên luôn là mức gấp: khách làm xong phần của họ và
  đang đợi. Trước đó chỉ có thẻ nổi ở góc (`TheoDoiKhach`) hiện đúng lúc khách
  vừa bấm — thoáng qua rồi mất, mở trang quản lý sau đó thì không còn dấu vết.
  Xong hết hay mới một phần **đều báo**, chỉ khác lời: album năm thư mục mà
  khách xong thư mục đầu thì studio in trước thư mục đó được, không phải đợi cả
  bộ.
  *Khách báo xong mà KHÔNG thả tim tấm nào thì đừng mời đi làm đơn giao in* —
  đơn đó sẽ trống trơn. Có thật: nhà "baby- Châu" báo xong mà chỉ tick giữ
  riêng 7 tấm (hồi còn nút tick). Có thể họ hiểu nhầm hai nút, cũng có thể chỉ muốn giữ file;
  đằng nào studio cũng nên hỏi lại trước khi kết sổ, nên câu chữ nói thẳng vậy.
- **Chưa đặt gói ảnh.** Tách hai mức, đừng gộp: đã có khách thả tim là **gấp**
  (đơn giao in không tính được tiền, tới ngày giao mới lộ ra); chưa ai thả tim
  thì chỉ là lời nhắc. Đo trên dữ liệu thật: 2 album gấp, 2 album nhắc.
- **Khách chọn thêm sau khi đã báo xong.** Đây là kiểu lỗi im lặng nhất: studio
  thấy "đã báo xong" thì đem đi in, khách còn thêm mấy tấm sau đó, tới ngày
  giao mới biết thiếu mà không ai lần ra vì sao. Thật: Tú Trinh thêm 10 tấm sau
  khi báo.

  **So theo TỪNG THƯ MỤC** — mốc báo xong của chính thư mục chứa tấm ảnh, ghép
  bằng `Selection.albumName` ↔ `MucXong.tenMuc`. Bản đầu so với mốc **sớm nhất
  của cả album** và anh bắt lỗi 23/09/2026: nhà "Nhã Linh & Văn Chiêu" xong
  "File gốc nhà gái" lúc 10:36 rồi khách sang "File gốc nhà trai" chọn tiếp 58
  tấm — chuyện hoàn toàn bình thường mà web báo như có gì sai. Đo lại trên toàn
  bộ dữ liệu: cách cũ báo **18 album**, cách đúng còn **7** — 11 nhà kia chỉ là
  khách đang chọn ở thư mục khác. Thư mục chưa báo xong thì khách chọn bao
  nhiêu cũng không phải chuyện để báo.
- **Album mất mã bảo vệ.** `daMoKhoa()` trả `true` khi album không có mã, nghĩa
  là ai cầm link cũng chọn được. Giao diện chặn mã dưới 4 ký tự nên không xảy
  ra từ đó, nhưng nếu xảy ra bằng đường khác thì phải thấy ngay.

**KHÔNG gọi Drive** (nguyên tắc 9). Vì vậy khung này **không thể** biết media
vừa đổ thêm ảnh vào một thư mục cũ — thứ chỉ lộ ra khi đọc lại Drive. Đừng thêm
phép kiểm kiểu đó vào đây; nó sẽ làm trang quản lý chậm hẳn.

**Không tự ẩn khi rỗng**, và khi rỗng thì **nói rõ đang canh những gì**. Khung
lặng lẽ biến mất thì studio không phân biệt được "hôm nay không có việc" với
"cái khung đó hỏng rồi" — đúng bẫy đã ghi ở nguyên tắc 27 với khung kho ảnh.

**Bấm vào dòng = đánh dấu ĐÃ ĐỌC, dòng biến mất ngay** (yêu cầu 06/09/2026).
Bản đầu để cả dòng là liên kết tới `/admin/[slug]`, nhưng việc studio làm nhiều
nhất là **đọc rồi dẹp** chứ không phải mở album ra ngay — ba trong năm thông
báo lúc đó là "chưa đặt gói ảnh" cho album của chính studio, đọc xong biết là
bỏ qua được. Đường sang album vẫn còn, là một liên kết nhỏ **"mở album"** đặt
đè lên góc dưới phải.

Hai thẻ đó phải là **anh em, không lồng nhau**: `<a>` nằm trong `<button>` là
HTML sai và mỗi trình duyệt xử lý một kiểu. Đặt tuyệt đối lên trên thì bấm vào
liên kết không chạm tới nút bên dưới.

Dấu tích lưu ở **DATABASE**, không phải trong trình duyệt: studio mở trang quản
lý trên cả máy tính lẫn điện thoại, đánh dấu ở máy này mà máy kia vẫn hiện là
đọc hai lần cho cùng một việc. Mượn bảng `Moc` với tiền tố `da-doc-tb:` — bảng
đó vốn ghi "lần cuối làm việc X", đúng hình dạng, khỏi đổi schema.

Dòng biến mất **ngay khi bấm**, không đợi máy chủ trả lời: cùng lắm là ghi hụt
một dấu tích và thông báo hiện lại ở lần tải sau, không đáng để studio ngồi
nhìn một vòng xoay.

**BẢNG `Moc` KHÔNG NẰM TRONG DÂY CHUYỀN XOÁ — phải dọn tay.** Mọi bảng con
(`MucXong`, `BiaMuc`, `PushSub`, `SelectionList`…) đều khai `onDelete: Cascade`
nên tự biến mất theo album. `Moc` thì không có quan hệ nào tới `Gallery` — nó
chỉ là một bảng khoá/giá trị dùng chung — nên dòng của nó **nằm lại vĩnh viễn**
sau khi album đã xoá. Đã xảy ra thật: rà ngày 09/09/2026 thấy một dòng
`bao-tin:` trỏ tới album không còn tồn tại. `deleteGallery` nay gọi
`xoaMocCuaAlbum()` ngay sau khi xoá album; đối chiếu bằng `contains` mã album
nên **thêm tiền tố mới cũng tự được dọn**, không phải nhớ sửa thêm chỗ nào.

**Id của thông báo "khách chọn thêm" mang theo SỐ TẤM** (`them-<id>-<soTam>`).
Đánh dấu đã đọc là tắt nó đi, nhưng nếu khách chọn **thêm nữa** thì phải báo
lại — không thì lại giao in thiếu mà không ai biết. Số tấm đổi thì id đổi, dấu
tích cũ không khớp và thông báo hiện trở lại. Hai loại kia không cần vậy: chúng
nói về một trạng thái đứng yên, không phải một con số lớn dần.

**40. Khung xem ảnh to ở trang quản lý dùng ĐÚNG bộ phím của khung phía khách.**
`Esc` đóng, mũi tên trái/phải chuyển tấm, vuốt ngang trên điện thoại — giống
hệt `PhotoGrid.tsx`. Hai khung viết riêng nhưng cùng một người dùng: studio mở
album của khách xem thử rồi quay lại trang này, tay quen phím nào thì phím đó
phải chạy.

Ba điểm khác với khung phía khách, đều có lý do:

- **Mũi tên chỉ chạy trong MỘT thư mục.** Lưới nhận ảnh theo từng nhóm thư mục
  chứ không cả danh sách, nên lướt hết một thư mục là dừng — không trôi sang
  thư mục khác lúc nào không hay.
- **Lời dặn của khách hiện dưới ảnh** trong khung to. Đây mới là chỗ studio đọc
  nó: đang nhìn kỹ đúng tấm đó để quyết chỉnh sửa thế nào.
- **Nền đen cố định**, không theo tông sáng/tối của trang quản lý — cùng lý do
  với ngoại lệ ở nguyên tắc 12: nền kem hắt màu lên ảnh thì không đánh giá được
  màu da và màu váy.

*Bẫy đã vấp, ghi để khỏi lặp:* hàm chuyển tấm phải tính từ vị trí CŨ do React
đưa vào (`setState(cu => …)`), **không đọc `viTri` trong closure**. Giữ mũi tên
cho phím tự lặp thì nhiều sự kiện rơi vào cùng một nhịp, React chưa kịp vẽ lại
nên lần nào cũng tính từ đúng một vị trí. Đo trước khi sửa: đang ở tấm 2, bấm
trái hai lần ra tấm 1 thay vì tấm 10 — nuốt mất một bước. Sau khi sửa: từ 1/10
bấm trái hai lần ra 9/10, bấm phải ba lần ra 2/10, đúng từng bước.

Ảnh trong lưới bọc trong `<button>` chứ không gắn `onClick` thẳng lên thẻ ảnh:
có nút thì bàn phím Tab tới được và Enter mở được.

**53. Neon tính tiền theo THỜI GIAN DATABASE THỨC, nên thứ gọi ĐỀU ĐẶN mới là
thứ tốn tiền — không phải câu lệnh nặng.**
Ngày 21/09/2026 tài khoản Neon hết hạn mức gói miễn phí và **cả web sập**: mọi
trang trả 500, `/api/suc-khoe` trả `database:false`, lỗi gốc là
`53000 … exceeded the quota`. Anh nâng lên gói Launch nên web sống lại; sau đó
rà lại các nguồn gọi database. Mỗi lần bị gọi là Neon thức thêm ít nhất 5 phút,
nên một thứ gọi 20 giây/lần giữ database thức 24/24.

Đã đo và đã sửa:

| Nguồn | Trước | Sau |
|---|---|---|
| `/api/img` xin phiếu Drive | **mỗi tấm ảnh một lần đọc database** (đo: 20 lượt → 20 lần đọc, 3.050ms) | giữ token trong bộ nhớ 50 phút (20 lượt → **1 lần**, 1.578ms) |
| `/api/admin/trang-thai` (thẻ "khách vừa chọn xong") | 20 giây/lần, **kể cả khi tab bị ẩn** | 60 giây/lần, **chỉ khi tab đang hiện** VÀ (từ 22/09) **ngưng sau 5 phút không ai đụng vào trang** |
| `/api/selections` (khách đang chọn ảnh) | 15 giây/lần khi tab hiện | 30 giây/lần, **ngưng sau 5 phút khách không đụng vào** |
| Cron đồng bộ AppSheet | mỗi giờ, 17 lượt/ngày | **tắt** (anh chốt 21/09: chưa dùng CRM) |

Ba điều đừng phá:
- **Token Drive giữ trong bộ nhớ của từng máy chạy hàm**, không phải database.
  "Kết nối lại" và "Ngắt kết nối" xoá ngay ở máy nhận cú bấm; máy khác cùng lắm
  50 phút rồi cũng đọc lại, và nếu phiếu đã chết thì Drive trả lỗi rồi code tự
  quay về service account như cũ (xem `tokenCache` trong `googleAuth.ts`).
- **Mọi vòng lặp hỏi lại phải kiểm `document.visibilityState` VÀ "còn ai đụng
  vào trang không"** — cả trang khách lẫn trang quản lý (từ 22/09/2026, trước
  đó trang quản lý chỉ kiểm vế đầu). Nếp chung: mốc `chamCuoi` cập nhật theo
  `pointerdown`/`keydown`/`scroll`, nghỉ quá `NGHI_SAU` thì ngưng hỏi, chạm lại
  thì hỏi NGAY một lần rồi mới tính nhịp tiếp — không thì người vừa quay lại
  bàn phải đợi hết một nhịp mới thấy tin mới. Thêm một vòng lặp mới mà quên hai
  phép kiểm này là quay lại đúng chỗ làm sập web.
- - **Chưa nhập mã thì KHÔNG hỏi lại danh sách** (30/09/2026). Máy chủ đòi mã
  mới cho đọc (nguyên tắc 3), nên khách chưa nhập mã thì mọi nhịp đều bị từ
  chối 403 — hỏi bao nhiêu lần cũng không được gì, mà mỗi lượt vẫn đánh thức
  database thêm 5 phút. Soi nhật ký Vercel 30/09 thấy 403 đều tăm tắp 30 giây
  một lượt suốt nửa tiếng, cho một khách không định chọn tấm nào. Nay effect
  trong `Selection.tsx` thoát ngay khi `!unlocked`; nhập mã xong nó chạy lại
  và tải NGAY nên khách không phải đợi hết một nhịp.
**Cron `dong-bo` đang TẮT trong `vercel.json`.** Nút "Đồng bộ ngay" và
  `npx tsx scripts/dong-bo-appsheet.mts` vẫn chạy được. Bật lại khi studio dùng
  CRM: thêm lại dòng `{ "path": "/api/cron/dong-bo", "schedule": "5 0-15,19 * * *" }`.

**Số thật sau một ngày chạy gói Launch** (anh gửi ảnh bảng Billing 22/09/2026):
**6,06 CU-giờ = $0,62** cho ngày đầu, lưu trữ 45,9 MB, truyền mạng 0,4 GB trong
500 GB kèm gói. Giá compute ≈ **$0,10/CU-giờ**; cứ nhịp đó thì khoảng **$19 một
tháng**. Biểu đồ cho thấy **ban đêm database ngủ thật** (vệt "endpoint inactive"
từ ~22h tới ~7h), còn ban ngày thức gần như liên tục ở mức sàn 0,25 CU.

Thủ phạm ban ngày là **tab `/admin` mở cả buổi**: tab còn hiện thì vòng hỏi 60
giây vẫn chạy, kể cả lúc không ai ngồi trước máy. Nên 22/09 `TheoDoiKhach` thêm
vế thứ hai giống trang khách — **ngưng sau 5 phút không ai đụng vào trang**,
chạm lại là hỏi ngay. Không thấy dịch vụ theo dõi ngoài nào gọi `/api/suc-khoe`
(đếm nhật ký 3 phút: 0 lượt).

**Đo lại 24/09/2026 (17h20):** 15,11 CU-giờ = **$1,58** cộng dồn từ 21/09 →
**~4,1 CU-giờ/ngày**, giảm ~⅓ so với ngày đầu. Giá thật $0,105/CU-giờ, dự
phóng **$11–13/tháng**. **Thước đo nhanh:** database chạy ở sàn 0,25 CU nên
thức trọn ngày = đúng **6 CU-giờ/ngày**; lấy số CU-giờ/ngày ÷ 0,25 ra số giờ
thức rồi đối chiếu giờ làm việc của studio — lệch nhiều là có thứ gọi lén.
Đừng đề xuất hạ trần autoscale: chưa bao giờ vượt 0,25 CU nên không đổi gì.

---

### 57. Địa chỉ ảnh xem luôn đi qua `duongDanAnh()`

Không bao giờ viết thẳng `/api/img/...?w=640` trong thành phần giao diện. Dùng
`duongDanAnh(id, 640)` từ `src/lib/anhXem.ts`.

Hàm đó là chỗ DUY NHẤT quyết định ảnh đi qua Cloudflare Worker hay qua Vercel.
Viết thẳng địa chỉ thì tấm ảnh đó vĩnh viễn đi đường Vercel — mà **không ai
thấy gì bất thường**: ảnh vẫn hiện đúng, chỉ là tháng sau hoá đơn không giảm
như tính. Đúng kiểu lỗi không bao giờ tự lộ ra.

Trước 28/09/2026 địa chỉ này nằm rải rác 21 chỗ trong 10 tệp.

Cỡ ảnh truyền vào phải nằm trong `ALLOWED_SIZES` của `/api/img`, và danh sách
đó phải khớp `CO_ANH` trong `worker/src/anhXem.ts` — hai đường cùng phục vụ
một trang, lệch nhau thì bật/tắt Worker là ảnh đổi kích thước giữa chừng.

**Cloudflare hết lượt miễn phí thì ảnh tự đi qua Vercel (28/12/2026).** Gói
miễn phí 100.000 lượt/ngày, tính lại lúc 0 giờ UTC = **7 giờ sáng**. Tối 28/12
lần đầu chạm hạn (7 ngày trước đó trung bình ~115.000 lượt/ngày, mùa cưới):
Worker trả `429` + "error code: 1027" cho mọi tấm, khách thấy ô trống. Anh
KHÔNG nâng gói $5 — chốt cho phần vượt đi tạm qua Vercel, vì tín dụng $20/tháng
của gói Pro mới dùng ~$6. Anh dặn kèm: **sang ngày mới phải tự về Cloudflare**.

- Ảnh xem: script `scriptLuiAnh()` (`src/lib/luiAnh.ts`) nằm trong `<head>` của
  layout gốc. Tấm nào từ Worker hỏng thì đổi sang `/api/img`; hỏi
  `/api/anh-worker` — CHỈ khi máy chủ thấy đúng mã 1027 mới nhớ trong
  localStorage (`hamita-anh-qua-vercel`) tới mốc 7 giờ sáng, từ đó đổi sẵn mọi
  ảnh trước khi tải. Qua mốc là thử Cloudflare lại.
- Nút tải: `/api/download` hỏi `tinhTrangWorker()` (`src/lib/luotWorker.ts`)
  trước khi chuyển hướng sang Worker; hết lượt thì giao thẳng như đường cũ.
  Mỗi máy Vercel đo lại 1 phút/lần khi còn lượt, nhớ tới 0 giờ UTC khi hết.
- KHÔNG sửa `duongDanAnh()` để đọc localStorage: hàm chạy cả ở máy chủ, đổi kết
  quả theo trình duyệt là lệch HTML lúc hydrate. Script đổi DOM thì React chỉ
  báo lệch thuộc tính ở bản dev ("This won't be patched up") và giữ nguyên địa
  chỉ đã đổi — vô hại, bản thật không in gì.
- Đã đo 28/12 trên máy, Worker đang hết lượt thật: trang chủ 37/37 tấm hiện,
  album khách lưới + khung xem to + tấm kế tiếp đều qua `/api/img`, nút tải trả
  JPEG 1,4 MB thay vì trang lỗi; đặt nhớ hết hạn thì trình duyệt gọi Worker
  trước (10 lượt) rồi mới quay lại Vercel.
- **Bốn chốt chống dùng Vercel quá 7 giờ sáng** (rà lại 28/12 theo lệnh anh,
  vì là chuyện tiền — bản đầu thiếu cả bốn):
  1. Cloudflare cấp lượt trễ: trong giờ đầu ngày UTC mà còn thấy 1027 thì máy
     chủ chỉ nhớ 5 phút. Thiếu chốt này, đo trúng 7:00:05 là nhớ tới 7 giờ
     NGÀY KIA. Đã thử bằng đồng hồ giả: trễ 3 phút → 7:05:03 về Cloudflare.
  2. Đồng hồ máy khách sai: `/api/anh-worker` trả `con` (còn bao lâu), trình
     duyệt cộng vào giờ của nó; ghi `{luc, den}`, đồng hồ vặn lùi hoặc hạn
     quá 24 giờ là bỏ. Dạng nhớ cũ (một con số) cũng bị bỏ.
  3. Trang mở qua mốc: hẹn giờ trả mọi tấm `data-qv` CHƯA tải xong về
     Cloudflare (đo: 30/30 tấm chưa tải đổi lại sau mốc 2 giây). Tab nằm nền
     thì kiểm thêm lúc tab hiện lại (`visibilitychange`).
  4. `/api/anh-worker` KHÔNG cho CDN giữ (`no-store`) — bản giữ mang `con` cũ.

---

### 58. Trang công khai dùng bản dựng sẵn — đụng vào thì phải gọi `revalidatePath`

Trang chủ và hai trang dịch vụ (`/dich-vu/[nhom]`, `/dich-vu/[nhom]/[muc]`) KHÔNG
đọc database mỗi lượt nữa. Chúng là bản dựng sẵn, làm mới khi studio sửa.

**Thêm bất kỳ việc nào sửa nội dung hiện trên mấy trang đó thì phải gọi
`revalidatePath("/")` hoặc `revalidatePath("/dich-vu", "layout")` trong action.**
Quên là trang đứng nguyên, mà không có lỗi nào hiện ra để biết — studio sẽ
tưởng máy hỏng. Đã vấp đúng thế với `themNhanVienAction` và `suaNhanVienAction`
(28/09/2026): đổi phòng ban hay cho nghỉ việc đều không hiện ra khu Đội ngũ.

**Hai việc phải làm cùng lúc, thiếu một là vô ích:**

1. Bỏ `dynamic = "force-dynamic"`, đặt `revalidate = 86400`.
2. Khai `generateStaticParams` cho mọi đoạn động trên đường dẫn.

Thiếu bước 2 thì Next không biết `[nhom]` nhận giá trị nào nên vẫn dựng lại mỗi
lượt. Đã đo: chỉ có `revalidate` thôi thì trang vẫn trả `Cache-Control:
no-store`; thêm `generateStaticParams` mới thành `x-nextjs-cache: HIT`.

Con số 86400 là lưới an toàn cho trường hợp quên gọi `revalidatePath`, không
phải cách làm mới chính.

**`/dich-vu/[nhom]/anh/[id]` cố ý để nguyên động.** Nó đọc Drive; dựng sẵn nghĩa
là lúc build phải gọi Drive cho từng cảnh một, Drive trục trặc đúng lúc đó là
hỏng cả bản dựng — trái nguyên tắc 19.

**Cách kiểm sau khi sửa:** `npm run build` rồi `npm start`, gọi
`curl -s -o /dev/null -D - http://localhost:3000/` và tìm dòng `x-nextjs-cache`.
Nhớ giết tiến trình giữ cổng 3000 trước, nếu không đo trúng bản cũ mà không biết
(`netstat -ano | grep :3000`).


---

### 59. Trang "Ảnh khách chọn": mỗi thư mục là một khối có ranh giới, thư mục khách chọn SAU đứng TRƯỚC

Anh yêu cầu 01/10/2026 trên album 224 tấm chia hai thư mục: *"tách biệt rõ ra
file nào với file nào, hiện tại đang khó nhìn"* và *"file nào chọn sau đưa lên
trước"*. Studio gọi thư mục con là "file" (đúng như tên trên Drive: "File gốc
nhà gái", "File gốc nhà trai").

**Thứ tự nhóm: mốc `createdAt` LỚN NHẤT trong thư mục, giảm dần.** Trước đó
thứ tự là thứ database trả về — không mang nghĩa gì với người đang làm việc,
nên thư mục khách vừa động vào có thể nằm tận đáy trang. Dùng mốc lớn nhất chứ
không phải nhỏ nhất: câu hỏi của studio là "khách vừa làm gì", không phải
"khách bắt đầu từ đâu". Đo trên album Văn Chiêu & Nhã Linh: nhà trai (chọn gần
nhất 25/9 07:02) nhảy lên trên nhà gái (21/9 17:36).

**Ba thứ cùng làm nên ranh giới, bỏ một thứ là yếu hẳn:**

| Thứ | Trước | Sau |
|---|---|---|
| Tên thư mục | `.eyebrow` 11px màu nhạt | phông tiêu đề 24px màu `fg` |
| Khoảng cách giữa hai thư mục | 24px | **96px** (56 lề + 40 đệm) |
| Vạch ngăn | không có | kẻ `border-line-strong` hết bề ngang |

**Đầu mục DÍNH LẠI khi cuộn** (`sticky top-0 z-10`) — đây mới là thứ trả lời
câu "đang xem thư mục nào" ở giữa một lưới trăm tấm. Kẻ ngang chỉ nói được chỗ
giáp ranh; cuộn qua rồi thì không còn gì trên màn hình nhắc nữa. Hai điều phải
giữ:

- **Nền phải ĐẶC (`bg-bg`), không trong suốt** — ảnh chạy phía dưới sẽ lộ qua
  và chữ không đọc nổi. Đo sau khi làm: cuộn tới 900px, điểm giữa đầu mục trả
  về `SPAN.eyebrow` chứ không phải thẻ ảnh, tức nền che trọn.
- **Dải nền kéo rộng bằng lề âm rồi bù bằng đệm** (`-mx-5 px-5`), không thì ảnh
  ló ra ở hai mép.

Mọi màu lấy từ biến, **không viết màu cứng**: đo ở tông tối ra nền `#181614`,
chữ `#f1ebe3`, kẻ `#443d35` — đúng bộ biến tối (nguyên tắc 12).

**Thứ tự ẢNH TRONG thư mục giữ nguyên**: tấm có lời dặn lên đầu, còn lại theo
tên file (chốt 15/09, xem nguyên tắc 28). Anh nói "file" tức thư mục; đổi cả
thứ tự ảnh sẽ nuốt mất quy tắc lời dặn.

`lucGon()` chuyển từ `GalleryCard.tsx` sang `constants.ts` vì nay cả thẻ album
(máy khách) lẫn trang này (máy chủ) cùng in giờ theo múi giờ studio. Hai bản
chép tay thì có ngày hai nơi in hai kiểu cho cùng một mốc.


---

### 60. Quyền tải ảnh bật/tắt được bất cứ lúc nào, ở cửa sổ Cài đặt

Anh hỏi 02/10/2026 *"nút bật cho phép tải ảnh ở đâu"* — câu trả lời đúng lúc đó
là **không có**. `allowDownload` chỉ ghi được MỘT LẦN trong `createGalleryAction`
(ô tích của khung "Tạo link mới"); cửa sổ Cài đặt không có mục nào, và không
đường API nào chạm tới cột đó. Nhà nào lúc tạo quên tích thì khách vĩnh viễn
không tải được ảnh — tạo lại link là giết link cũ đã gửi khách (nguyên tắc 17).

Nay là mục **"Tải ảnh"** trong `CaiDatDialog`, đứng **ngay sau "Mã gửi khách"**:
hai mục đó cùng trả lời "khách làm được gì với album này", còn Lời nhắn / Thời
hạn / Gói ảnh là nội dung. Cửa sổ nay có **năm** mục, không phải bốn.

- **Một cú bấm là đổi, không có bước hỏi lại** — khác nút "Gửi thông báo"
  (nguyên tắc 34). Việc này không chạm tới điện thoại khách và bấm nhầm thì bấm
  lại là xong; thêm một bước hỏi chỉ làm chậm thứ studio phải làm thường xuyên.
- **Nhưng luôn nói hậu quả theo đúng trạng thái đang có**, ngay dưới nút. Hai
  chữ "cho tải" một mình không nói ra rằng đây là cái quyết định khách có mang
  được bộ ảnh cưới về máy hay không.
- **Quyền là `quyenAlbum()`**, không phải `quyenAlbumNguyHiem()`: bật nhầm thì
  tắt lại được ngay, khác hẳn xoá album hay ngắt Drive.
- **Phải `revalidatePath("/", "layout")`** — nút tải từng tấm, nút tải cả thư
  mục và dòng đếm ngược đều đọc cờ này (nguyên tắc 58).

### Lỗi đã vấp cùng ngày: GIÁ ẢNH THÊM NẰM Ở BA CHỖ, sửa thiếu một là hỏng ngầm

Trong lúc làm mục trên, phát hiện `GIA_ANH_THEM_MAC_DINH` trong `constants.ts`
vẫn là **12.000đ** — em đổi giá hôm 01/10 mà bỏ sót đúng chỗ này.

`setGoiAnhAction` gọi `setGoiAnh(galleryId, so, GIA_ANH_THEM_MAC_DINH)`, tức
**mỗi lần studio bấm Lưu ở mục "Gói ảnh" là giá của album đó bị ghi đè bằng
hằng số**. Ghi đè là có chủ đích (để mọi album cùng một giá), nên hằng sai thì
mọi album studio đụng vào đều âm thầm tụt về giá cũ — không lỗi, không cảnh báo,
chỉ có con số trên trang khách đổi.

Đo trên dữ liệu thật 02/10: **3 album** đã bị kéo về 12.000đ trong hai ngày —
Minh Trọng & Kiều Nhi, AB Hoàng Phúc & Trúc Viên, HC Văn Chiến & Kim Loan — cả
ba đều là album mới tạo rồi studio đặt gói ảnh cho chúng. Đã sửa hằng thành
15.000 và đưa cả ba về 15.000đ (đo lại: 79/79 album).

**Đổi giá ảnh thêm thì phải sửa ĐỦ BA CHỖ:**

| Chỗ | Tệp | Hỏng thế nào nếu quên |
|---|---|---|
| `GIA_ANH_THEM_MAC_DINH` | `constants.ts` | album nào studio đụng vào gói ảnh là tụt về giá cũ |
| `@default` của cột | `prisma/schema.prisma` + `ALTER TABLE` trên database thật | album tạo mới mang giá cũ |
| Dữ liệu album đang có | `updateMany` rồi đếm lại | album cũ giữ giá cũ |

Sửa schema thôi là chưa đủ: Prisma để **Postgres** lo giá trị mặc định, nên
`@default` mới chỉ có tác dụng sau khi đã đẩy xuống database thật.


---

### 61. Ảnh trang khách sắp theo GIỜ CHỤP, trừ thư mục ảnh đã chỉnh

Anh yêu cầu 04/10/2026: *"1 bộ hình nhưng nhiều máy chụp nên có nhiều mã số ảnh
khác nhau, up lên bị nhảy ảnh tùm lum"*.

Trước đó thứ tự là thứ Drive trả về với `orderBy: "folder,name_natural"` — tức
**theo tên file**, và trang khách không sắp lại lần nào. Đo trên thư mục thật
"File gốc ĐH" (2.755 ảnh, **ba** máy Sony — tiền tố `TB_`, `HMT`, `DY_`):

| | Số lần đổi máy | Ảnh đầu | Giữa thư mục |
|---|---|---|---|
| theo TÊN | 1 | 10:00 | **09:09** ← thời gian lùi về quá khứ |
| theo GIỜ CHỤP | 563 | 07:25 | 09:40, ba máy xen kẽ |

Theo tên thì mỗi máy thành một khối riêng: khách xem hết buổi lễ qua góc máy
một, rồi quay lại từ đầu với góc máy hai. Ngay trong MỘT máy tên cũng đã sai —
`DY_00235` (12:17 trưa) đứng trước `DY_09462` (07:27 sáng) vì số file reset
vòng. Sau khi sửa: **0 chỗ thời gian lùi** trên cả 2.755 tấm.

**Giờ chụp lấy từ `imageMediaMetadata.time`** — Drive trả sẵn trong **cùng lời
gọi liệt kê tệp**, chỉ thêm một chữ vào `fields`. Không tốn thêm lượt gọi nào,
y như `width/height` (nguyên tắc 24). **Đừng đi đo lại bằng cách tải ảnh về.**

**KHÔNG dùng `createdTime`** — đó là lúc tệp được up lên Drive. Đo 198 ảnh một
thư mục: giờ up xáo trộn hoàn toàn (10:24, 10:25, 10:23, 10:32…) trong khi giờ
chụp tăng đều. Up bằng nhiều luồng song song nên thứ tự đó là ngẫu nhiên.

**THƯ MỤC ẢNH ĐÃ CHỈNH TỰ GIỮ NGUYÊN THEO TÊN — phần quan trọng nhất.** Đo 18
thư mục thật: ảnh file gốc có giờ chụp **99,7%** (8.031/8.059), còn ảnh hoàn
thiện **mất sạch** (photobook 11/11, file hoàn thiện ptb 14/14) vì xuất lại từ
phần mềm chỉnh sửa là bay EXIF. Ở đó **tên file mới là thứ mang thứ tự** —
`1.jpg`, `2.jpg`, `3.jpg` là trang 1, 2, 3 của quyển photobook — nên sắp theo
giờ sẽ đảo lộn cả quyển sách.

Vì vậy `sapAnh()` chỉ sắp theo giờ khi **quá nửa số ảnh trong thư mục có giờ
chụp**. Khoảng cách giữa hai nhóm là ~100% và 0% nên mốc ở giữa rất an toàn.
Dùng một mốc tự đo chứ **không bắt studio đánh dấu tay từng thư mục** — họ sẽ
quên, cùng lý do với `laMucHoanThien` (nguyên tắc 49).

Tấm lẻ không có giờ chụp nằm trong thư mục CÓ giờ chụp thì **xếp cuối theo
tên**: không biết nó chụp lúc nào nên không xen vào giữa mạch được, mà bỏ ra
ngoài thì khách mất ảnh.

**So sánh CHUỖI, không dựng `Date`.** Drive trả về dạng `"2026:05:17 11:50:54"`
— cùng một khuôn, số có số 0 đứng đầu, nên so chữ đã ra đúng thứ tự thời gian.
Khỏi tạo vài nghìn đối tượng `Date` chỉ để sắp một lần.

**Giờ EXIF là giờ của MÁY ẢNH, không kèm múi giờ.** Hai máy đặt lệch giờ thì
trộn ra sai — đã đo thư mục trên, ba máy khớp nhau nên không vấn đề, nhưng đó
là thứ studio phải giữ đúng chứ web không đoán được.

**Tác dụng phụ đã biết: ảnh bìa của album/thư mục CHƯA GHIM sẽ đổi.** Bìa mặc
định lấy `photos[0]` (`warm.ts`, `g/[slug]/page.tsx`, `anhGioiThieu.ts`), nay
là tấm **chụp sớm nhất** thay vì tấm có tên nhỏ nhất — thường là ảnh chuẩn bị
hoặc ảnh cổng. Không hỏng gì, và studio ghim bìa tay thì `coverPinned` vẫn
thắng (nguyên tắc 10).

Sắp **SAU khi đã gộp cả thư mục con sâu hơn** (`collectPhotos`), để cả cụm kể
lại đúng một mạch thời gian. `orderBy` của Drive vẫn giữ `name_natural`: nó lo
thứ tự THƯ MỤC, và là thứ tự dự phòng cho thư mục không có EXIF.


---

### 62. Nút "Gửi link cho người thân" — chia sẻ ĐÚNG THƯ MỤC đang mở

Anh yêu cầu 08/10/2026: *"trong từng thư mục con, làm chức năng share link để
dâu rể có thể gửi link ảnh cho người thân"*. Trước đó muốn gửi thì khách phải
tự chép địa chỉ trên thanh trình duyệt — trên điện thoại, nơi gần như cả tệp
khách của studio ngồi, thao tác đó rất lóng ngóng.

**Gửi link của THƯ MỤC ĐANG MỞ, không phải trang bìa album.** Người thân
thường chỉ quan tâm một phần — nhà gái gửi "File gốc nhà gái" cho họ hàng bên
gái. Gửi link trang bìa thì người nhận mở ra còn phải tự dò vào thư mục nào,
mà tên thư mục là chữ nội bộ của studio ("file gốc HC").

**Không kèm mã, và cũng không có gì để kèm:** mã không nằm trong địa chỉ trang.
Người nhận xem được toàn bộ ảnh nhưng KHÔNG thả tim được — đúng nguyên tắc 1.
Nhờ vậy gửi cho mười người thân cũng không ai lỡ tay thêm một tấm vào đơn in.

**Điện thoại mở khay, máy tính chép link — NGOẠI LỆ CÓ CHỦ Ý với nguyên tắc
46.** Nguyên tắc đó ("khay chia sẻ chỉ dành cho iPhone") nói về chia sẻ TỆP
ẢNH: ở đó máy tính và Android vốn đã tải xuống ngon lành nên mở khay chỉ chen
thêm một câu hỏi, lại dẫn tới chỗ khách bấm nhầm "Discord". Ở đây ngược hẳn —
việc khách muốn làm ĐÚNG LÀ gửi đi chỗ khác, nên khay là đường thẳng nhất tới
Zalo và Messenger, trên cả Android lẫn iPhone. Riêng máy tính vẫn chép link:
Windows mở bảng "Nearby Sharing, Mail, Paint…", thứ không ai dùng để nhắn cho
người thân. Nhận ra điện thoại bằng **số điểm chạm**, không bằng chuỗi
UserAgent — chuỗi đó mỗi hãng viết một kiểu, số điểm chạm thì đo được.

**CHÉP LINK PHẢI CÓ HAI ĐƯỜNG, và đường thứ hai không phải để cho đẹp.**
`navigator.clipboard` bị trình duyệt từ chối ở khá nhiều chỗ khách thật sự
ngồi — nhất là trang nhúng trong Zalo/Messenger (xem `laTrongUngDungKhac`).
Đo ngay khi làm, trong khung xem thử: lời gọi đi **đúng địa chỉ trang** nhưng
trả về `NotAllowedError`, và nút rơi vào nhánh báo hỏng. Thêm
`execCommand("copy")` làm lưới đỡ thì đo lại ra đúng chu trình
**"Gửi link cho người thân" → "Đã chép link" → về lại sau 2,5 giây**. Ô nhập
tạm phải nằm trong trang thật (không `display:none`), đẩy ra ngoài khung nhìn
bằng toạ độ âm và khai `readOnly` để iPhone không bật bàn phím giữa chừng.

**KHÔNG báo "đã gửi xong" sau khi khay đóng.** Khay đóng chỉ có nghĩa hệ điều
hành báo xong; khách bấm gửi thật hay bấm huỷ thì trang không hề biết — cùng
luật với nút tải ảnh (nguyên tắc 44).

#### Nút này suýt phá mốc của nguyên tắc 30 — ghi lại vì đúng là cái bẫy

Bản đầu: nút đứng riêng một hàng, kèm hai dòng trấn an ("người nhận chỉ xem
được…"). Đo trên màn **375×812** ở album bốn thư mục, lúc hướng dẫn đã thu lại:

| Bản | Ảnh đầu tiên nằm ở | Lọt màn hình đầu? |
|---|---:|---|
| chưa có nút | 767px | có |
| nút riêng một hàng + 2 dòng chữ | **874px** | **không** |
| gộp nút vào hàng "N tấm ảnh" | **840px** | **không** |
| thêm: chữ chỉ hiện khi chép hỏng | **786px** | **có**, dư 26px |

Hai việc phải giữ, bỏ một là ảnh tụt khỏi màn hình đầu trở lại:

- **Nút đứng CÙNG HÀNG với dòng "N tấm ảnh"** (`flex-wrap` để màn hẹp vẫn
  xuống dòng được), không xếp chồng thành hàng mới.
- **Không có dòng chữ nào đứng thường trực dưới nút.** Câu trấn an dời vào
  chú thích (`title`) của nút. Mất chỗ đứng trên điện thoại, nhưng nó vốn chỉ
  để yên lòng chứ không cảnh báo gì: khay chia sẻ mở ra đã mang sẵn dòng
  "Ảnh cưới của … — tên thư mục". Câu **báo hỏng** thì vẫn hiện thật, không
  nuốt — khách bấm mà không thấy gì xảy ra là kiểu hỏng tệ nhất.

Bài học chung: **thêm bất cứ thứ gì vào khoảng giữa tiêu đề và lưới ảnh thì
phải đo lại mốc "ảnh đầu tiên trong màn hình đầu"** (nguyên tắc 30), và đo ở
album NHIỀU THƯ MỤC — hàng chọn thư mục đã ngốn sẵn ~70px nên đó mới là ca
chật nhất.

*Chưa đo được:* nhánh khay chia sẻ trên điện thoại thật. Khung xem thử không
có `navigator.share` (đúng cảnh báo ở nguyên tắc 44), nên mọi lượt bấm ở đó
đều rơi xuống nhánh chép link. **Cần anh thử bằng một điện thoại thật.**


---

### 63. Link chia sẻ GIẤU hết đường sang thư mục khác — nhưng chỉ giấu, không chặn

Anh phát hiện ngay sau khi làm nút chia sẻ (08/10/2026): *"người thân nhận được
link và mở lên vẫn có nút quay lại, ấn quay lại thì vẫn thấy được các thư mục
khác"*. Đúng — cô dâu gửi "File gốc nhà gái" cho họ hàng bên gái, mà họ bấm một
cái là sang được "file gốc nhà trai" và "file hoàn thiện HC".

Link do nút chia sẻ sinh ra mang thêm `?nguoithan=1` (`THAM_SO_CHIA_SE` trong
`constants.ts` — **một nguồn duy nhất** cho cả hai đầu; hai nơi gõ tay thì lệch
một chữ là nút vẫn gửi mà trang không nhận ra, và không có lỗi nào hiện ra để
biết). Trang thư mục đọc tham số đó rồi bỏ **ba** thứ:

| Bỏ gì | Vì sao |
|---|---|
| Nút "← tên nhà khách" | cửa đầu tiên dẫn sang trang bìa rồi sang mọi thư mục |
| Hàng chọn thư mục | liệt kê thẳng tên các thư mục còn lại |
| Chính nút chia sẻ | người thân không phải chủ nhà; mời họ phát tán tiếp bộ ảnh của nhà khác là thứ studio không muốn mời |

Đo trên trang thật: link thường có **5 liên kết nội bộ** (1 về trang bìa + 4 thư
mục), link chia sẻ còn **0**. Ảnh vẫn hiện đủ 60 tấm đầu, nút tải vẫn chạy như
khách (anh chốt 08/10: người thân tải ảnh được như khách).

**Tên nhà khách vẫn hiện, dạng chữ thường chứ không phải liên kết.** Bỏ nút quay
lại là bỏ luôn chỗ duy nhất in tên nhà khách — người thân mở ra chỉ thấy "File
gốc nhà gái" thì không biết đây là ảnh cưới của ai.

**ĐỌC THAM SỐ Ở MÁY CHỦ, không giấu bằng JavaScript ở máy khách.** Giấu ở máy
khách thì nút quay lại và hàng thư mục vẫn nằm trong dòng HTML đầu tiên, hiện ra
một nhịp rồi mới biến mất — đủ để người thân kịp đọc tên các thư mục khác, đúng
thứ đang muốn giấu.

**ĐÂY LÀ GIẤU, KHÔNG PHẢI CHẶN — anh biết và đã chọn mức này.** Địa chỉ trang
vẫn chứa slug album, nên ai xoá `?nguoithan=1` hoặc xoá đoạn mã thư mục ở cuối
là vào được trang bìa như thường. Với họ hàng trong nhà thì đủ; đây không phải
lớp bảo vệ trước người cố tình.

**Muốn chặn thật thì phải đi đường khác hẳn** (đã bàn và hoãn 08/10): một đường
riêng kiểu `/x/<mã>` không chứa slug nên không ghép ngược ra được, máy chủ chỉ
phục vụ đúng thư mục đó. Nặng hơn nhiều — phải dựng trang riêng và sửa lại nút
tải ảnh (đang bắt buộc kèm `?slug=`, nguyên tắc 13). **Đừng tự nâng cấp lên mức
đó nếu anh không yêu cầu**, và cũng đừng nhầm mức hiện tại là chặn thật.

`laChiaSe` mặc định `false` để mọi chỗ gọi `AlbumView` cũ chạy y như trước.


---

### 64. Mỗi thư mục có nút "Chép mã số" riêng; nút ở đầu trang nói rõ là CẢ ALBUM

Anh yêu cầu 08/10/2026: *"chép mã số ảnh đang chép tất cả bao gồm ảnh trong
nhiều thư mục con, a muốn trên mỗi thư mục đều có nút chép riêng"*.

Trước đó chỉ có một nút ở đầu trang, chép mã số của **cả danh sách**. Nhà
Lan Hương & Linh Dương có hai thư mục, bấm một cái ra **238 mã** — trong khi
việc studio làm là đem từng thư mục đi dò ảnh gốc, mà hai thư mục nằm hai chỗ
khác nhau trên Drive.

**Nút đặt trong ĐẦU MỤC DÍNH của thư mục** (`sticky`, nguyên tắc 59), không để
dưới lưới: thư mục vài trăm tấm thì cuộn tới cuối mới gặp nút, còn ở đây nó đi
theo màn hình suốt lúc studio đang xem đúng thư mục đó.

**Mã số lấy theo `rows` — cùng thứ tự TÊN FILE với danh sách chép ở đầu
trang**, không phải thứ tự hiển thị (tấm có lời dặn được đẩy lên đầu lưới, xem
nguyên tắc 28). Bên in dò file theo tên, nên hai chỗ chép phải cho ra cùng một
dãy. Đo trên nhà Lan Hương & Linh Dương: nhà gái **110** mã, nhà trai **128**,
cộng lại đúng **238** của nút cả album, không mã nào trùng.

**Nút đầu trang đổi nhãn thành "Chép mã số ảnh — cả album".** Đây là phần sửa
đúng gốc chứ không phải trang trí: chính cái nhãn trần "Chép mã số ảnh" làm anh
bấm nhầm, và từ khi mỗi thư mục cũng có nút thì hai nút tên giống hệt nhau còn
nhiều khả năng nhầm hơn trước.

`NutChep` **xuất ra khỏi `ExportButton.tsx`** để cả hai chỗ dùng chung đúng một
component — chép thành bản thứ hai thì có ngày một bên báo "Đã chép" còn bên
kia không. Mỗi nút giữ trạng thái riêng (đo: bấm nút thư mục đầu thì nút thư
mục thứ hai vẫn nguyên nhãn cũ).

Nút nhận prop `lop` để đổi hình dạng theo chỗ đứng. Đo: **32px** từ 640px trở
lên, **tự về 44px** dưới mốc đó — đúng mức tối thiểu cho đầu ngón tay
(nguyên tắc 45).

**Nút để NỀN ĐẬM, và đường tới đó đáng ghi vì vấp hai lần.**

Bản đầu em truyền mỗi `lop="btn-gon"`. Lớp đó **CHỈ đổi cỡ chữ và chiều cao**,
không mang viền hay nền nào — nó sinh ra để đi KÈM một lớp nền (`.btn`,
`.btn-primary`). Thiếu lớp nền thì nút ra đúng một dòng chữ xám nằm cạnh ngày
tháng, và anh phải báo lại "làm cho nút này nổi bật hơn".

Bản thứ hai tô **màu nhấn** (viền + chữ `#9c7c4f` trên nền `#f3ede2`) — nhìn
thì nổi, nhưng đo ra tương phản chữ chỉ **3,33**, dưới mức 4,5 cho chữ nhỏ.
Đây đúng cái bẫy đã ghi ở nguyên tắc 25: *"Nút chính nền đậm, không nền vàng
đồng: chữ trắng trên #9c7c4f chỉ 3,9:1"*. **Màu nhấn của web này dùng làm chữ
thì không bao giờ đủ tương phản** — nó là màu để viền, để tô số, không phải để
đọc.

Bản chốt dùng `.btn-primary` thu nhỏ bằng utility: đo **16,53** ở tông sáng và
**15,24** ở tông tối (nút tự đảo thành nền sáng chữ đen). Không lấn tên thư
mục: nút chữ 12px đứng cạnh tiêu đề 24px, đo ở 1200px ra 117×32px.

Nút đeo thêm **biểu tượng chép** bên trái chữ, nên `NutChep` nhận `nhan` kiểu
`ReactNode` chứ không còn là `string`.


---

### 65. Thư mục ảnh đã chỉnh có HAI lối ra: "Đã ok" và "Cần chỉnh lại"

Anh nêu 08/10/2026: *"trong các file hoàn thiện chỉ có nút ok báo in, chưa có
nút thông báo cho media cần chỉnh sửa lại, đồng nghĩa với việc bên phía media
không biết khách đã yêu cầu chỉnh sửa xong chưa"*.

Đúng là một lỗ hổng nghiệp vụ, không phải chuyện giao diện: khách xem ảnh đã
chỉnh thấy cần sửa thì ghi lời dặn vào từng tấm — lời dặn có lưu, nhưng **không
có mốc nào nói "tôi dặn xong rồi"**. Media không biết lúc nào bắt tay vào làm,
khách tưởng đã báo. Hai bên cùng đợi nhau.

**Cột `loai` trên `MucXong`**, giá trị `"xong"` | `"can-sua"`, mặc định `"xong"`
để 92 dòng có sẵn giữ nguyên nghĩa cũ. **Một thư mục chỉ mang MỘT trạng thái**
— khoá không trùng `(galleryId, albumId)` giữ nguyên, bấm nút khác thì dòng cũ
đổi loại chứ không sinh dòng thứ hai (đo khi làm: sau khi bấm "cần chỉnh lại"
rồi "thôi đã ok", album vẫn đúng **1 dòng**). Nhờ vậy không bao giờ có cảnh vừa
"xong" vừa "cần sửa".

**Chữ ký `setMucXong` đổi từ `xong: boolean` sang `loai: LoaiBaoXong | null`**
(null = gỡ). Một giá trị đúng/sai không diễn đạt nổi ba trạng thái, mà thêm
tham số thứ hai cạnh nó thì có ngày gọi nhầm thứ tự.

**API `/api/gallery-done` vẫn nhận trường `xong` cũ.** Máy khách đang mở sẵn
trang với bản JavaScript cũ chỉ biết gửi trường đó; bỏ đi là khách đang ngồi
chọn bấm "báo xong" ra lỗi 400 mà không hiểu vì sao (cùng lý do với `muon` ở
nguyên tắc 23). Chiều ngược lại cũng vậy: máy khách mới gửi **cả hai** trường,
để trong vài phút Vercel đang đổi bản thì máy chủ cũ vẫn hiểu. Phân biệt
`"loai" in body` chứ không `body.loai ?? …` — `loai: null` (gỡ) và "không gửi
loai" là hai ý định khác hẳn nhau.

**Nút "Cần chỉnh lại" nhẹ hơn nút chính**, không phải vì kém quan trọng mà vì
phần lớn khách sẽ bấm "đã ok"; để hai nút nặng ngang nhau thì thành một câu hỏi
bắt khách cân nhắc, trong khi đa số chỉ cần gật đầu. **Thư mục FILE GỐC không
có nút này** — ở đó khách đang chọn ảnh, chưa có bản chỉnh nào để yêu cầu sửa.

**Khối xác nhận đổi sang MÀU VÀNG kèm biểu tượng cây cọ** (thay dấu tích xanh):
xanh là xong chuyện, vàng là Hamita còn phải làm tiếp. Dùng chung một màu thì
khách bấm "cần chỉnh lại" xong nhìn thấy dấu tích xanh và tưởng mình vừa duyệt
nhầm. Trong khối đó có **"Thôi, đã ok rồi"** để khách chuyển thẳng sang duyệt,
không bắt gỡ trạng thái cũ rồi bấm lại từ đầu.

**Nhắc khi chưa ghi lời dặn nào** (anh chốt: vẫn cho báo, nhưng nhắc). Có khách
muốn dặn chung cả bộ ("sáng hơn chút") chứ không riêng tấm nào, chặn lại là bế
tắc; nhưng báo suông thì Media mở ra không biết sửa gì. `soLoiDan` trong
`Selection` đếm theo **tấm riêng biệt trong thư mục đang xem**, cùng cách
`tongSoDaChon` đếm.

**Phía studio thấy ở ba chỗ:**

| Chỗ | Hiện gì |
|---|---|
| Nhãn trên ảnh bìa thẻ album | nền **vàng đậm** "Khách cần chỉnh lại", khác hẳn nhãn đen "Đã chọn xong" |
| Khung Thông báo `/admin` | mục **gấp** "Khách nhờ chỉnh lại", kèm TÊN thư mục — Media mở Drive phải biết vào đâu, một nhà có thể có cả "file hoàn thiện HC" lẫn "file hoàn thiện AB" |
| Bảng "…" của thẻ | mục **"Đã sửa xong"** cho từng thư mục đang chờ, đặt ngay sau "Ảnh khách chọn" vì hai việc đi liền nhau |

**`thongBao.ts` phải TÁCH hai loại trước khi đếm.** Gộp chung thì mục "Khách đã
chọn xong" sẽ báo cho một nhà đang chờ sửa lại — studio đọc xong đem đi in. Đo
sau khi sửa: album đang ở trạng thái cần sửa sinh **1** thông báo "nhờ chỉnh
lại" và **0** thông báo "đã chọn xong".

**Studio tự bấm dẹp, không đợi khách** (anh chốt 08/10/2026). Media sửa xong là
đang up ảnh mới lên Drive ngay lúc đó nên họ ở sẵn trước máy; chờ khách vào bấm
thì có nhà quên và nhãn vàng nằm lại mãi. Nút đó **XOÁ HẲN dòng**, không đổi về
"xong": khách chưa duyệt bản mới thì không được thay mặt họ nói là đã duyệt —
gỡ xong thư mục về trạng thái chưa báo gì, khách mở lại thấy lời mời duyệt như
lần đầu.

### 66. Thư mục file gốc hình cổng / album hỏi NGÀY CẦN LẤY HÌNH khi khách báo xong

Anh yêu cầu 05/11/2026. Trước đó Media chỉ biết "khách đã chọn xong" chứ không
biết khách cần khi nào, nên **nhà nào cũng gấp như nhau** — mà ảnh cổng và
album là thứ phải xong TRƯỚC ngày cưới.

**Luật đọc TÊN THƯ MỤC CON, không phải tên album** (anh nói rõ khi em hỏi).
Một album mang mã `HC` vẫn có thể chứa "file gốc nhà gái" của ngày cưới — đọc
theo tên album thì thư mục đó cũng bị hỏi ngày, sai. `laMucHoiHanLay()` trong
`constants.ts` bắt ba điều kiện, thiếu một là không hỏi:

1. tên có chữ **"gốc"** — chặn những thứ không phải ảnh chụp ("hami6 ab 25x35
   satin" là quy cách in, có chữ "ab" nhưng chẳng liên quan);
2. **không** phải thư mục hoàn thiện;
3. có dấu hiệu **hình cổng / album**: `hinh cong`, `cong`, `hc`, `album`, `ab`,
   kèm số đuôi ("HC2", "album 1" đều có thật trong kho).

Đo trên **152 tên thư mục thật** trong database (05/11/2026): lọt đúng **20
tên**, tất cả là file gốc HC/AB; "file gốc nhà gái", "file gốc ĐH", "file gốc
thôi nôi", "file gốc sinh nhật" đều nằm ngoài. **Đổi luật thì đo lại trên dữ
liệu thật, đừng đoán** — `boDau()` còn lo giúp chuyện Drive trả tên dạng NFD
(chữ "ô" tách làm hai ký tự); bỏ chuẩn hoá là một nửa số tên trong kho trượt hết.

**Cửa đặt trong `baoDaXong()` của `Selection.tsx`, KHÔNG ở từng nút.** Có HAI
nơi bấm báo xong — thanh trên cùng (`GalleryHeader`) và khối cuối trang
(`XacNhanXong`) — để mỗi nơi tự gác một cửa là sớm muộn hai nơi lệch nhau. Thứ
tự hai cửa: hỏi mã trước (chưa mở khoá thì chưa báo được gì), rồi mới hỏi ngày.
Chỉ chặn đúng `loai === "xong"`; "chọn thêm nữa" và "cần chỉnh lại" đi thẳng.

**KHÔNG bắt buộc.** Có nút "Chưa biết ngày, để Hamita chủ động" — vẫn báo xong,
chỉ là không kèm hạn. Chặn lại thì khách không biết ngày sẽ kẹt ở cửa sổ, mà
việc chính (báo cho studio biết đã chọn xong) mới là thứ không được mất.

**KHÔNG chặn ngày gấp**, chỉ nhắc một dòng khi dưới 7 ngày. Studio mới là người
quyết nhận hay không — web không thay họ từ chối khách được.

`MucXong.hanLay` cho phép null, và **null mang hai nghĩa đều hợp lệ**: thư mục
không thuộc diện hỏi, hoặc khách bấm "chưa biết". Hai quy tắc đừng đổi:

- **Không gửi trường `hanLay` = giữ nguyên hạn cũ**, chỉ gửi thẳng `null` mới
  là xoá. Cảnh có thật: khách hẹn ngày 20, hôm sau bấm "cần chỉnh lại" rồi bấm
  "đã ok" lần nữa — hai cú bấm đó không hỏi ngày, ghi đè null vào thì Media mất
  hạn lúc nào không biết.
- **Gỡ trạng thái ("chọn thêm nữa") thì bỏ luôn hạn**: lần báo trước không còn
  hiệu lực, để hạn cũ nằm lại là Media đọc nhầm.

Lưu `DateTime` nhưng **chỉ dùng phần ngày**, quy về 00:00 giờ studio
(nguyên tắc 35). Vercel chạy giờ UTC, mà 00:00 ngày 20 giờ Việt Nam là 17:00
ngày 19 UTC — để máy chủ tự đổi thì hạn khách hẹn bị lùi một ngày.

Studio thấy hạn ở **hai chỗ**, cố ý viết hai kiểu khác nhau:

| Chỗ | Viết gì | Vì sao |
|---|---|---|
| Nhãn trên thẻ album | "còn 5 ngày" / "trễ 2 ngày", **đỏ khi trễ** | ở lưới thẻ, câu studio tự hỏi là "còn kịp không" — đọc "20/11" vẫn phải tự nhẩm |
| Đầu mục trang "Ảnh khách chọn" | "cần lấy 20/11/2026 · còn 5 ngày" | đây là nơi Media ngồi làm, cần cả ngày cụ thể để ghi vào lịch |

*Bẫy gặp khi làm:* đọc `information_schema.columns` bằng `$queryRaw` thì cột
`column_name` mang kiểu `name` của Postgres, mà adapter Neon không giải tuần tự
được — lỗi `UnsupportedNativeDataType`. Phải ép `column_name::text`.

---

### 67. Album TỰ LÀM MỚI khi Drive có ảnh mới — lịch 5 phút, 7h–22h, lượt rỗng KHÔNG chạm database

Anh yêu cầu 16/12/2026: up ảnh lên Drive mà không phải bấm "Làm mới". Lịch
Vercel gọi `/api/cron/drive-moi` (`*/5 0-14 * * *` theo giờ UTC = 7h00–21h55
giờ Việt Nam), mã ở `src/lib/theoDoiDrive.ts`. Mỗi lượt hỏi Drive có ảnh hay
thư mục nào mới trong 10 phút qua, dò ngược lên xem nằm trong album nào, rồi
làm đúng việc của nút "Làm mới" cho riêng album đó.

**Năm điều đừng phá:**

- **Lượt không có gì mới KHÔNG được chạm database** (nguyên tắc 53). Vì thế
  hỏi Drive theo KHUNG GIỜ (`createdTime`/`modifiedTime`), không dùng sổ thay
  đổi `changes.list` — sổ đó bắt phải ghi "đã đọc tới đâu" vào database mỗi 5
  phút, giữ Neon thức suốt. Route cũng kiểm `CRON_SECRET` TRƯỚC, chỉ thiếu mã
  mới hỏi phiên đăng nhập (phiên đọc database).
- **Không tự gửi thông báo cho khách** (nguyên tắc 34).
- **Nút "Làm mới" vẫn giữ** — cho lúc cần thấy ngay, và cho hai thứ lịch
  không bắt được: ảnh bị XOÁ (kể cả bỏ thùng rác), và album dựng bằng lối tắt
  sang thư mục ở chỗ khác.
- **Lượt đầu ngày (7h00–7h04) nhìn lại tới 21h50 tối trước** — thợ hay up
  khuya, lịch thì nghỉ đêm.
- **Chỉ chạy 7h–22h.** Chạy cả đêm thì database không bao giờ ngủ, thêm
  khoảng 2 CU-giờ/ngày (~$7/tháng).

Tab quản lý đang mở tự vẽ lại khi `syncedAt` của album nào đổi — đi nhờ vòng
hỏi 60 giây sẵn có của `TheoDoiKhach`, không thêm lượt gọi nào.

**Đo lúc làm (16/12/2026, Drive thật):** khung 10 phút không có gì mới → 1,3
giây, không đụng database. Khung từ 21h50 tối trước: 327 tệp mới, dò ngược 18
thư mục, làm mới 5 album trong 11,7 giây — trong đó album *Minh Tiến & Kiều
Trinh* nhảy từ 2.938 lên **3.138 ảnh**: 200 tấm đã nằm trên Drive mà thẻ quản
lý không biết, số liệu chụp lần cuối từ 12/10.

### 68. Đồng bộ AppSheet: XEM TRƯỚC rồi mới ghi — dòng web đã sửa KHÔNG BAO GIỜ bị đè

Anh yêu cầu 16/12/2026 sau khi hỏi "ấn vào có mất dữ liệu trên web không".
Đo hôm đó: bản cũ bấm một cái là đè 154 hợp đồng, 213 đầu việc, 37 dòng
lương; 15 hợp đồng vừa đổi bước trên web bị kéo về bước cũ (có nhà lùi từ
bước 10 về bước 2); bước dọn trùng xoá cả đầu việc đã giao và việc PHÁT SINH
(có tiền thu khách). Anh kể lần trước bấm là "mất hết phải làm lại".

**Cách chạy bây giờ** (`src/lib/dongBoAppSheet.ts`, ba chế độ `CheDo`):

- Bấm "Đồng bộ ngay" = **chỉ đọc** (GET), hiện bảng: dòng mới · AppSheet sửa
  mà web chưa đụng · web đã sửa (giữ) · trùng web (bỏ).
- Anh chọn **"Chỉ thêm dòng mới"** (mặc định) hoặc **"Thêm + cập nhật dòng web
  chưa sửa"** (POST kèm `che`). POST thiếu `che` thì từ chối.
- Script tay `scripts/dong-bo-appsheet.mts` cũng mặc định CHỈ XEM.

**Năm điều đừng phá:**

- **Biết web đã sửa bằng VÂN TAY, không thêm cột.** `bamAppSheet` = vân tay
  bản AppSheet lúc chép. Tính vân tay bản ĐANG TRÊN WEB theo đúng các cột ấy
  (`banWeb`): trùng thì web chưa đụng, lệch thì đã sửa → giữ bản web. Lệch vì
  lý do kỹ thuật cũng rơi vào "giữ" — sai về phía an toàn. Đo 16/12 khớp nhật
  ký: 15 hợp đồng giữ = 15 hợp đồng đổi bước trên web; 4 lịch giữ = 4 lần
  "sửa lịch chụp".
- **Dọn đầu việc trùng CHỈ xoá việc chưa ai đụng** (`CHUA_AI_DUNG` trong
  `sinhDauViec.ts`): chưa giao ai, trạng thái "Chưa giao việc", chưa có ngày
  xử lý/hoàn thành, không phải phát sinh.
- **Chấm công:** người nào ngày nào đã chấm trên web thì không chép lượt
  AppSheet cùng người cùng ngày — chép là tính công hai lần.
- **Bước hợp đồng chỉ THÊM, không sửa** — web sửa được bước, bảng này không có
  vân tay.
- **"Chỉ thêm" không đánh dấu "mất bên AppSheet"** — dòng bị đánh dấu thì trang
  đầu việc ẩn đi, với người dùng thì như mất.

**Giữ bản web KHÔNG có nghĩa là giữ cả SỐ TIỀN cũ (21/12/2026).** Web tự đổi
bước hợp đồng (`trangThaiBuoi.ts`, `doiBuocAlbum.ts`), nên đồng bộ coi dòng hợp
đồng là "web đã sửa" và giữ nguyên — nhưng dòng dịch vụ, phiếu thu mới của nó ở
bảng khác vẫn chép vào. Tổng và số còn nợ đứng yên: đo ngay sau lượt "Thêm +
cập nhật" 21/12 có 18 hợp đồng sai nợ, 9 nhà đã trả đủ mà web vẫn báo nợ (tổng
nợ hiện 726,1 triệu, thật 708,5 triệu). Nay mỗi lượt ghi kết thúc bằng
`congLaiTienHopDongLech()` (`suaHopDong.ts`): so cả bảng bằng một câu SQL, cộng
lại đúng những hợp đồng lệch, ghi số trước/sau vào nhật ký. Tiền hợp đồng luôn
là TỔNG CÁC DÒNG, không phải thứ ai gõ tay — kiểm 2.528 hợp đồng AppSheet còn
lại thì số bên đó cũng đúng bằng tổng các dòng.

**Sửa HÀNG LOẠT trên web là làm kẹt đồng bộ của cả loạt đó (24/12/2026).** Ngày
21/12 web đổi 239 việc "Đang làm" chưa người thành "Chưa giao việc". Từ đó dòng
nào nhân viên vào AppSheet giao người, bấm "Đã làm" thì đồng bộ "giữ bản web":
lương sản phẩm tháng 12 thiếu 4.818.000đ ở 10 người (26 việc). Gỡ bằng luật
"cùng nghĩa" (`TuongDuong` trong `dongBoAppSheet.ts`): viết lại bản web theo cách
AppSheet viết rồi mới so vân tay cũ. **Trước khi đổi hàng loạt một cột mà
AppSheet cũng ghi, phải thêm luật cùng nghĩa cho nó** — không thì kẹt im lặng,
chỉ lộ ra khi bảng lương lệch.

**Chấm công: lượt web CHƯA CHẤM RA không chặn lượt AppSheet (24/12/2026).**
Trước đó chỉ cần chấm vào trên web là lượt AppSheet cả ngày bị bỏ, trong khi
web tính 0 công cho lượt chưa ra (tháng 12: 15 ngày, pttm81 thiếu 133.333đ).
`motDongMoiNgay` GIỮ NGUYÊN luật ưu tiên bản AppSheet — đã thử cho "dòng có công
thắng dòng 0 công" rồi bỏ: AppSheet ghi 0 công cho npk1211 ngày 14/12 dù có chấm
vào/ra (có thể quản lý cố ý chỉnh), luật đó làm web trả dư 107.333đ.

**Chấm công: GIỜ VÀO LINH HOẠT — vào tới 10:00 là đúng giờ, miễn đủ 8 tiếng
(29/12/2026).** Anh: *"từ 7h sáng đến 10h sáng sẽ đc xem là đúng giờ miễn sao 1
ngày làm đủ 8 tiếng"*. Mốc nằm ở `ThongTinStudio.gioVaoMuonNhat` (ô "Vào ca muộn
nhất" trong Thông tin studio); để trống là quay về luật cũ (trễ sau giờ bắt
đầu, về sớm trước giờ kết thúc). Có mốc thì:
- **Trễ** = vào sau mốc. **Về sớm** = buổi làm chưa đủ giờ chuẩn (8), ra lúc mấy
  giờ không quan trọng. Nhắc "bấm ra ca" theo giờ được về CỦA TỪNG NGƯỜI (giờ
  vào + 8 + nghỉ giữa buổi), không còn 18:00 chung. Luật ở `chamCongChung.ts`.
- **KHÔNG có mốc 7h trong luật.** Đo 1.012 lượt từ tháng 10: 207 lượt vào trước
  7h (110 lúc 6h, còn lại 0h–5h) — ngày cưới đi make-up từ khuya. Gắn nhãn
  "sớm" hay cắt giờ trước 7h là phạt đúng người làm cực nhất.
- **Bảng công xếp trễ/đúng giờ LÚC ĐỌC từ giờ vào thật, cho CẢ dòng AppSheet.**
  Tháng 12: 280/378 dòng là AppSheet (bảng ưu tiên bản AppSheet), 21 dòng ghi
  "Trễ giờ" dù vào trước 10h — chỉ xếp lại dòng web thì luật mới không tới được
  bảng. Không sửa dữ liệu: cột `trangThaiVao` giữ nguyên nhãn AppSheet, chỉ
  dùng khi dòng không có giờ vào. App AppSheet thì vẫn tự gắn nhãn theo luật
  của nó — web không đổi được bên đó.
- Ngày **"Nghỉ làm"** không tính trễ, không tính về sớm (tháng 12: 7 dòng
  AppSheet 0 giờ suýt thành "về sớm").
- Đo tháng 12 sau khi sửa: trễ 52 → 30, về sớm 4 → 36 (= buổi làm thật chưa
  đủ 8 giờ); ngày công và tổng giờ thiếu KHÔNG đổi — lương tính theo số giờ.

### 69. MỘT phông Plus Jakarta Sans · viền thứ bấm được ≥ 3:1 · ô nhập 16px trên điện thoại

Anh yêu cầu 18/12/2026: *"kiểu chữ của web hiện đại nhất có thể và các nút,
các ô phải có màu dễ dàng để nhìn thấy và ưu tiên giao diện điện thoại"*.

**Phông.** Bỏ cặp Cormorant Garamond (tiêu đề, nét 300) + Be Vietnam Pro, cả
web dùng **Plus Jakarta Sans**. Số đo khi chọn (cùng cỡ 100px):

| Phông | Chữ thường cao | Câu mẫu rộng |
|---|---|---|
| Cormorant Garamond (cũ, tiêu đề) | 39 | — |
| Be Vietnam Pro (cũ, chữ thường) | 53 | 2056 |
| **Plus Jakarta Sans** | **54** | **1919** |
| Manrope | 54 | 1896 |
| Lexend | 53 | 2063 |

Cormorant ở cỡ 24px (51 chỗ) trên điện thoại chỉ còn chữ thường ~9px, nét mảnh
— lý do tiêu đề trông nhỏ và nhạt. Plus Jakarta Sans cao ngang Be Vietnam Pro
mà hẹp hơn 7%: màn 375px chứa được nhiều chữ hơn mà không nhỏ đi. Phông tải về
trang chủ đo được: **13 tệp / 166 KB → 6 tệp / 116 KB**.

- Biến `--font-display` vẫn còn (trỏ về `--font-body`) để 129 chỗ
  `font-display` khỏi sửa. Tiêu đề khác chữ thường bằng **độ đậm** (`h1–h3`:
  `font-semibold`, chỗ khác `font-medium`; đoạn văn dài như `LoiChuc` để
  `font-normal`) và **khoảng chữ khít -0.02em** (`.font-display` trong layer).
- **Đừng quay lại `font-light` cho tiêu đề** — đó chính là thứ làm chữ nhạt.
- Bị loại: Bricolage Grotesque (lỗi nạp `font-stretch` trong Turbopack 16.3),
  Libre Bodoni (không có nét mảnh, quá đậm), Playfair / Noto Serif Display /
  Fraunces / Newsreader (có chân — anh chọn hướng hiện đại).

**Viền thứ bấm được.** `--line-strong` gần như chỉ dùng cho viền nút, ô nhập,
viên lọc (~90/104 chỗ). Mức cũ `#d9d3c9` đo **1,45:1** trên nền trang — dưới
nắng gần như vô hình. Nay `#958b80` (3,02–3,34 trên mọi nền sáng), khu Baby
`#ad837c`, khu phim trường `#9a8558`, tông tối quản lý `#766c61` — tất cả ≥ 3:1
theo chuẩn WCAG cho đường biên của nút/ô. **`--line` (đường kẻ trang trí, khung
thẻ) cố ý giữ nhạt**: thứ không bấm được đừng tranh mắt với thứ bấm được.

- `.btn` chữ `--fg` đậm 500 cỡ 14px (cũ: chữ mờ 13px — "nút như chữ chết").
- Ô đang gõ: viền **đen** + quầng đồng (cũ chỉ đổi sang viền đồng nhạt).
- Chữ gợi ý trong ô `#8a8075` (cũ 2,7:1, khó đọc).
- Bo góc nút / ô **8px** (`rounded-lg`, `.btn`, `.input`) thay cho 3px; 39 chỗ
  `rounded-[3px]` viết tay đã đổi theo.
- Ô tích / nút tròn `accent-color: var(--fg)` thay vì xanh mặc định.

**Chữ phụ ≥ 4,5:1 (19/12/2026, anh yêu cầu "làm đậm chữ chú thích cho cả
web").** `--fg-faint` cũ `#a29a92` chỉ 2,5–2,8:1 → nay `#726a62` (4,56–5,31 trên
bốn nền sáng). `--fg-muted` đậm THEO, `#6f6862` → `#5b5550` (6,3–7,3), vì nếu
để nguyên thì chữ nhạt mới gần trùng chữ phụ cũ, mất thứ bậc. Khu Baby và khu
phim trường đổi cùng tỉ lệ. Tông tối KHÔNG đổi (đã đạt 4,7 từ trước). Đừng
"làm nhạt lại cho thanh" — chữ chú thích là thứ khách và nhân viên phải đọc.

**Ô nhập 16px dưới 640px** — iPhone tự phóng to trang khi bấm vào ô có chữ
dưới 16px và không tự thu lại. `.input` cũ 15px, ô viết tay `text-sm`/`text-xs`.
Khối này **viết NGOÀI mọi layer** ở cuối `globals.css` — ngoại lệ thứ ba của
nguyên tắc 11, vì phải thắng `text-sm` gắn trên từng ô. Máy tính giữ cỡ cũ (đo:
ô 15px, ô chọn 14px ở 1280px; 16px ở 375px).

Đo sau khi làm, trang thư mục khách ở 375px: 64 thứ bấm được, mọi nút có viền
≥ 3:1 và cao ≥ 44px — trừ 60 trái tim nằm đè trên ảnh (cố ý không viền).

**Bổ sung 18/12/2026 — tiêu đề nhẹ lại, logo thành huy hiệu.** Anh: *"chữ tiêu
đề quá to và đậm"*, *"logo cảm giác đang bị chìm"*. Bản 69 đầu đổi mọi h1
`font-light` → `font-semibold`; đứng cạnh logo nét mảnh thì chữ đè bẹp logo.

- **h1 trang khách / công khai: nét MẢNH (300)**, `tracking-[-0.03em]`, nhỏ đi
  một bậc (thư mục 32→44px thay 30→48px; trang album 38→64px thay 40→72px).
  Nét mảnh to nhìn thanh, hợp nét logo — vẫn MỘT phông Plus Jakarta Sans.
- **h1 trang quản lý: đậm VỪA (500)**, 28px (`text-[1.75rem]`) thay 30px đậm 600.
  "Quản lý album" 20→24px. Không còn h1 nào `font-semibold`.
- **Logo `huyHieu`** (`src/components/Logo.tsx`): đĩa TRẮNG + viền đồng mảnh +
  bóng — dùng ở đầu trang (quản lý, thanh bên, trang khách, đăng nhập, lỗi).
  Đĩa luôn trắng kể cả tông tối (trước đó nét đen trên nền tối gần như MẤT),
  và trên ảnh bìa thay cho bản đảo màu. Nét dày thêm bằng hai lớp
  `drop-shadow(0 0 0.35px)`. Chữ ký cuối trang (mờ 60%) KHÔNG dùng huy hiệu.
- **Bẫy:** `padding: 7%` trong đĩa tính theo chiều rộng KHUNG CHA, không phải
  đĩa — khung rộng thì ảnh co về 0px. Dùng ảnh `width/height: 86%`.

### 70. Trang quản lý: MỖI LOẠI THÔNG TIN MỘT SẮC, dùng giống nhau ở mọi chỗ

Anh yêu cầu 18/12/2026: *"ở những trang có nhiều chữ hoặc nhiều thông tin,
chức năng thì hãy làm cho có nhiều màu sắc để dễ nhìn hơn"*.

Màu gắn theo **loại**, không theo khối: Khách xanh dương · Tiền (phiếu thu,
sổ quỹ, lương) xanh lá · Dịch vụ tím · Lịch chụp chàm · Đầu việc cam · Album
hồng · Nhân sự xanh ngọc · Sự cố đỏ · Hợp đồng/Tổng quan đồng · Hệ thống xám
xanh. Cùng một màu xuất hiện ở biểu tượng thanh bên, ô biểu tượng + chip số
của tiêu đề khối, dải đầu thẻ, đầu bảng và nhãn nhỏ — nên liếc màu là biết
đang đọc về cái gì. Tô mỗi khối một màu cho vui thì nhiều màu mà không nói gì.

- **Một nguồn:** `src/app/quan-ly/(he-thong)/_ui/sac.ts` (đường dẫn → sắc).
  Giá trị màu: khối `[data-sac]` trong `globals.css`. Mỗi sắc chỉ khai MỘT màu
  `--sac`; `--sac-nhat` / `--sac-vien` tự trộn (`color-mix`) với nền thẻ, nên
  bản tối chỉ khai lại một màu. Đo chữ `--sac` trên nền nhạt / nền trang / nền
  mềm: thấp nhất **4,63** (sáng), **5,53** (tối). Cam hạ #c2410c → #9a3412 vì
  bản đầu chỉ 4,35.
- **`SacTrang`** bọc nội dung mọi trang trong `layout.tsx`, gắn sắc theo đường
  dẫn — 23 trang dùng `Bang` tự có đầu bảng đúng màu, không sửa từng trang.
  Khối thuộc loại khác tự gắn `data-sac` riêng (khối Tiền trong trang hợp đồng).
- **Sắc ≠ trạng thái.** `Chip` (5 kiểu yên / cảnh báo / nguy…) vẫn là thứ DUY
  NHẤT báo "ổn hay không". Xanh lá của sắc nghĩa là "tiền", không phải "tốt".
  Ô ở Tổng quan: NỀN nói trạng thái (vàng = gấp), NHÃN + biểu tượng nói loại.
- **Trang khách: CÓ màu từ 18/12/2026, nhưng KHÔNG đụng lưới ảnh** (anh:
  *"trang xem ảnh cho khách nữa"*; bản đầu nguyên tắc này ghi "không đưa sang
  trang khách" — anh đã đổi). Ở đây màu gắn theo VIỆC KHÁCH LÀM, không theo
  loại thông tin: **hồng = thả tim** (bước 01, nút "Ảnh in", tim trên ảnh),
  **xanh dương = dặn dò** (bước 02, viền ô dặn khi gõ, nút gửi link người
  thân), **xanh lá = báo xong** (bước 03, chữ "Báo cho Hamita", khung "Bước
  cuối cùng", biểu tượng tải). Nút "Nhập mã" nền đặc — việc đầu tiên phải
  làm. Ảnh, thẻ thư mục, khối gói ảnh giữ nguyên. Trang khách cố định tông
  sáng (nguyên tắc 12) nên chỉ cần một bộ màu.
- Nút xoá (`.btn-danger`) **đỏ sẵn**, không đợi rê chuột — điện thoại không có
  rê chuột, trước đây "Xoá hợp đồng" trông y hệt "Sửa hợp đồng".
- **Bổ sung 18/12/2026 — ba trang danh sách** (anh: *"tô màu luôn các trang
  danh sách hợp đồng, lịch, đầu việc"*):
  - Đầu trang: ô biểu tượng to mang sắc trang (`_ui/BieuTuongTrang.tsx`, cũng
    gắn vào `KhungTrang` nên mọi trang dùng khung đều có) + số đếm thành viên.
  - Cột khách: ô chữ cái đầu xanh dương (`_ui/TenKhach.tsx`) — cái neo để dò dọc.
  - DS hợp đồng: loại DV = viên tím, tổng tiền xanh lá, ngày chụp còn xa = chàm
    (≤ 7 ngày vẫn vàng — đó là trạng thái).
  - Lịch: hàng thứ trong tuần, ô ngày đang chọn, vòng "hôm nay", dải đầu panel
    ngày = chàm; khung đầu việc trong panel = cam. Chữ trên nền sắc đặc dùng
    `text-bg-raised`, KHÔNG `text-white` — bản tối sắc là màu sáng.
  - Đầu việc: ô trạng thái tô theo giá trị (chưa giao vàng · đang làm đồng ·
    đã làm xanh) — vẫn nghĩa Chip. "Quá hạn" đổi vàng → ĐỎ vì vàng đứng cạnh
    sắc cam của trang gần như không phân biệt được.
  - `ChipLoc`: chip đang bật theo sắc trang; chip tắt viền `line-strong` (≥ 3:1);
    `kieu="nguy" | "canh-bao"` tô SỐ ĐẾM (Quá hạn đỏ, Hôm nay / Còn nợ vàng).
  - Thêm bản tối cho `text-amber-800`, `text-emerald-800`, `text-red-800`,
    `border-emerald-300` — đã dùng từ trước mà chưa đảo, chữ gần như mất trên nền tối.
- **Bổ sung 18/12/2026 — Khách hàng, Phiếu thu, Sổ quỹ** (anh: *"tô màu luôn
  các trang khách hàng, phiếu thu, sổ quỹ"*):
  - Ba trang bỏ `lopChip` tự chế, dùng `ChipLoc` chung; "Chờ duyệt" thành số
    đếm nền vàng (`kieu="canh-bao"`). Ô tháng đang xem nền sắc trang.
  - Khách hàng: TenKhach, số điện thoại xanh dương, số HĐ viên đồng, tổng xanh lá.
  - Phiếu thu: ô TỔNG nền + viền sắc tiền, hai ô theo hình thức viền trái; số
    tiền xanh lá; trạng thái dùng `Chip` chờ / xong như Sổ quỹ.
  - Hình thức thanh toán (`_ui/HinhThuc.tsx`): KHÁC HÌNH (tờ tiền / thẻ), không
    khác sắc — cả hai đều là "tiền".
  - Sổ quỹ: THU xanh lá, CHI cam đất (trang vốn đã quy ước vậy) — đưa lên viền
    ô, tiêu đề, vạch biểu đồ "tiền đi đâu" và cột số tiền bảng chi.
  - Lỗi tông tối có sẵn: `bg-emerald-50/40`, `bg-amber-50/60` (có `/độ mờ`)
    KHÔNG khớp bản tối của `bg-amber-50` → ô thành xám bạc, chữ chìm. Đã đổi
    sang `--sac-nhat` / `bg-amber-50`. **Ở trang quản lý đừng dùng `/độ mờ` trên
    màu Tailwind có bản tối** — bản tối chỉ khai cho lớp trần. Thêm bản tối cho
    `text-emerald-900`, `text-red-900` (Chip chờ/xong/hỏng).
- **Bổ sung 18/12/2026 — trang Quản lý album `/admin`** (anh: *"ưu tiên trang
  này trước"*). Ở đây "loại" là **MÃ ALBUM** (HC, AB, Baby…), nên mỗi mã một
  màu — nguồn: `src/lib/sacMaAlbum.ts`.
  - Mã sửa được từ giao diện (bảng `MaAlbum`) nên KHÔNG viết sẵn lớp CSS cho
    từng mã: hàm trả cặp màu sáng/tối đặt vào `--ma-sang` / `--ma-toi` qua
    `style`, lớp `.mau-ma` chọn theo tông. Mã biết trước có màu chọn tay; mã
    thêm sau lấy màu dự phòng theo băm tên (cùng mã → cùng màu). Đo trên nền
    nhạt 12% của chính nó: thấp nhất **4,54** (sáng), **6,31** (tối).
  - Thẻ album: mã đầu tên tách thành viên màu (`.vien-ma`), tên hiện phần còn
    lại; ô SỬA tên vẫn mở với tên đầy đủ (`TenAlbum` prop `chuHien`). Tên có
    hai mã ("HC - ĐH - …") ra hai viên. Mã hiện theo dạng chuẩn trong bộ
    ("baby" gõ tay → "Baby").
  - Nút lọc mã: chấm + chữ màu mã; bật thì nền nhạt màu mã. Danh sách album
    quá hạn bên trái cũng có viên mã; "quá N ngày" màu đỏ (việc cần dọn).
  - Biểu tượng số liệu trên thẻ: ảnh xanh trời, thư mục hổ phách, tim hồng,
    lượt tải xanh lá — số vẫn màu chữ thường.
  - Dòng "chưa gắn hợp đồng" GIỮ mờ — đã chốt 20/11 là lời mời, không phải báo động.
  - **Màu theo NHÓM, anh chốt cùng ngày:** HC, AB vàng · HER, HIS, ĐH, DN
    (cưới) xanh lá · Baby, NB, Bầu, GD hồng · TET, NS xanh dương. Đừng tách
    lại mỗi mã một màu.

## Đã thử và bị loại — đừng đề xuất lại

- **Nhận diện khách bằng số điện thoại** → đã code xong rồi bỏ theo yêu cầu.
- **Ba chế độ truy cập** (mở tự do / cần mã / riêng tư) → chỉ giữ một.
- **Duyệt thư mục Drive trong trang quản lý** → chỉ giữ ô dán link thủ công.
- **Phạm vi quyền `drive.file`** → Google nói rõ: chọn một thư mục KHÔNG cấp
  quyền đọc nội dung bên trong. Bắt buộc dùng `drive.readonly`.
- **Tạo thư mục mẹ chung trên Drive** → người dùng không muốn sắp xếp lại Drive.

---

**56. XOÁ ALBUM: quản lý + phòng Media** (anh chốt 28/09/2026, trước đó chỉ
quản lý). Hàm `quyenXoaAlbum` trong `quyenAlbum.ts` — KHÁC `quyenAlbumNguyHiem`
(nay chỉ còn lo kết nối Drive và bản sao lưu). Media là phòng dựng album nên
họ biết album nào tạo nhầm; bắt đi nhờ quản lý từng cái là tắc việc. Vẫn chặn
người đang cầm mật khẩu tạm chưa đổi. So phòng ban bằng `boDau`, không phân
biệt hoa thường — trong bảng nhân viên chữ mỗi nơi một kiểu. Đo 28/09: 9/15
người xoá được (7 Media + 2 quản lý).

*Từ 30/12/2026 một người có thể thuộc NHIỀU phòng* ("Phòng Váy, Makeup" —
cùng cột `phongBan`, cách nhau dấu phẩy). Mọi phép kiểm quyền theo phòng phải
đi qua `coPhong()` trong `nhanVienChung.ts`; so `boDau(phongBan) === "media"`
cả chuỗi như bản cũ là người "Media, Makeup" mất quyền xoá mà không ai hay.
Không đổi cột sang mảng: bảng công và bảng lương CHỤP chữ phòng ban theo từng
ngày, chỗ đó chỉ cần một dòng chữ để hiện. Trang giới thiệu (nguyên tắc 54)
xếp người nhiều phòng vào phòng đứng trước nhất trong thứ tự cố định, vì một
người chỉ hiện một lần.

**55. Danh sách nhân viên: quản lý + sale, KHÔNG cho nhân viên thường**
(anh chốt 25/09/2026). Bảng đó có số điện thoại, ngày vào làm, phòng ban của
cả tiệm — thông tin cá nhân của đồng nghiệp chứ không phải thứ ai cũng cần mở
ra xem. Hàm `xemNhanVien` trong `phienNhanVien.ts`; trang gọi `batBuocQuyen`
chứ không chỉ giấu mục trên thanh bên (nguyên tắc 3) — gõ thẳng đường dẫn cũng
bị đưa về Tổng quan. Ba chỗ phải sửa cùng lúc khi đổi luật này: trang, thanh
bên (layout), và mục trong danh sách ở trang Tổng quan.

**54. Khu "Đội ngũ" lấy người từ bảng NhanVien, KHÔNG có danh sách thứ hai**
(anh yêu cầu 25/09/2026). Cờ `hienTrenTrang` + `thuTuHien` trên NhanVien, ảnh
nằm ở bảng riêng `AnhNhanVien` (cột Bytes). Bốn ràng buộc phải giữ:

- **Mặc định TẮT.** Bảng nhân viên là dữ liệu nội bộ; bật từng người, và chỉ
  quản lý bật được (`doiHienTrenTrangAction` kiểm `laQuanTri`).
- **Ảnh của người chưa bật cờ chỉ trả cho người đã đăng nhập** (route
  `/api/anh-nv/[id]` trả 403 cho khách lạ). Ảnh nhân viên là thứ của họ.
- **Nhân viên chỉ sửa được ảnh của CHÍNH MÌNH**: action lấy id từ phiên đăng
  nhập, không nhận id từ máy khách.
- **`dangLam` false là rơi khỏi trang** dù cờ còn bật.

Ảnh nén ở TRÌNH DUYỆT (canvas, cắt vuông giữa, 320px, JPEG ~0.82) rồi mới gửi
base64 lên; máy chủ tự kiểm cỡ (≤400 KB) và hai byte đầu phải là JPEG. Không
dùng Drive vì quyền hiện tại chỉ đọc — bật quyền ghi là phải xin lại cả tài
khoản Google của studio.

Bảng ảnh TÁCH RIÊNG khỏi NhanVien: mọi truy vấn nhân viên (đăng nhập, danh
sách, chấm công) sẽ kéo theo vài chục KB mỗi dòng nếu để chung.

## Bẫy kỹ thuật đã gặp

**`mask-image` (và `filter`, `transform`) trên một khung NHỐT luôn hộp thoại
`fixed` nằm bên trong nó.** Dải mờ mép trên lưới album (15/12/2026) đặt mask lên
ô cuộn; anh báo 18/12 là mở "Chọn ảnh bìa" sau khi cuộn thì hộp thoại mất nửa
trên, mất hàng chọn thư mục. Đo bằng trang thử: lớp phủ `fixed inset-0` chỉ
hiện trong khung ô và mờ 28px đầu — `getBoundingClientRect()` vẫn báo đủ màn
hình, nên **phải chụp màn hình mới thấy**. Muốn làm mờ mép một ô có chứa hộp
thoại thì dùng một lớp màu nền `sticky` nổi lên trên (xem `AlbumList.tsx`).

**Prisma 7 khác hẳn bản cũ.** Không còn engine nhị phân, bắt buộc dùng driver
adapter (`@prisma/adapter-neon`). URL kết nối để trong `prisma.config.ts` chứ
không phải trong schema. Client sinh ra là TypeScript nên script rời phải chạy
bằng `tsx` với đuôi `.mts`.

**Đổi schema xong phải dừng dev server, xoá `.next`, chạy lại.** Không thì server
giữ Prisma Client cũ và báo lỗi kiểu "Unknown argument" hay "Cannot read
properties of undefined".

**`fetch` không ném lỗi khi máy chủ trả về 4xx** — chỉ ném khi đứt mạng. **Luôn
kiểm tra `res.ok`.** Bỏ qua là giao diện hiện "đã lưu" trong khi máy chủ không
lưu gì. Lỗi này đã xảy ra hai lần trong dự án.

**`cache: "no-store"` phá việc dựng sẵn ảnh** — header đó bảo CDN đừng lưu, đúng
cái việc đang cố làm.

**Tab chạy nền bị ép `setTimeout` về 1 giây.** Mọi phép đo tốc độ trong tab ẩn
đều ra ~1000ms và hoàn toàn sai. Đo bằng `MutationObserver` hoặc sự kiện.

**Kho JSON (chỉ dùng khi chạy ở máy) cần khoá tuần tự cho CẢ đọc lẫn ghi.**
Chỉ khoá lúc ghi thì request đọc trúng lúc đang ghi sẽ thấy file rỗng.

**Chrome headless không nhúng được phông Bitter khi xuất PDF** — đã thử mọi cách,
trình duyệt thật thì bình thường. Bản in dùng phông chung của web (từ 18/12/2026 là Plus Jakarta Sans) đậm cho tiêu đề.

**`shrink-0` trong flex làm chữ TRÀN RA NGOÀI thẻ rồi bị cắt cụt.** Anh phát
hiện 09/09/2026 trên thẻ album: nhãn "Xong · file hoàn thiện AB" chạy hẳn ra
ngoài mép thẻ, cắt giữa chữ, không có dấu ba chấm nào — nhìn như chữ bị mất.

Khối nhãn để `flex shrink-0 flex-wrap`. `shrink-0` nghĩa là **cấm co lại**, nên
hai nhãn nằm cạnh nhau dài hơn thẻ; `flex-wrap` bên trong vô dụng vì khối cha
không bao giờ hẹp lại để buộc xuống dòng. Đo trên thẻ 298px: tràn **76px**, bị
`overflow-hidden` của thẻ xén mất.

Đúng phải là **`min-w-0`**: cho khối co được, rồi `flex-wrap` mới xếp nhãn
xuống dòng. Sửa xong đo lại 24 thẻ: **0 phần tử tràn**.

Luật chung: trong flex, `shrink-0` chỉ dành cho thứ có bề rộng CỐ ĐỊNH và nhỏ
(biểu tượng, nhãn một hai chữ). Thứ nào chứa chữ do người dùng đặt — tên thư
mục, tên khách — thì `min-w-0` cộng `truncate` hoặc `flex-wrap`, không bao giờ
`shrink-0`.

**ĐỔI ĐƯỜNG TẢI SANG TÊN MIỀN KHÁC LÀM CHẾT MỌI LƯỢT `fetch` CỦA TRANG.**
Anh gặp thật trên điện thoại ngày 29/09/2026: bấm "Lưu ảnh" chỉ thấy
*"Chưa tải được — bấm thử lại nhé"*.

Nút đó không mở link mà gọi `fetch` để lấy tệp vào bộ nhớ rồi đưa sang khay
chia sẻ của máy (bắt buộc với iPhone, xem nguyên tắc 44). Khi `/api/download`
còn cùng tên miền với trang thì không phải xin phép gì. Từ lúc nó chuyển hướng
sang `workers.dev`, lượt `fetch` ấy thành **khác tên miền** — trình duyệt chặn
nếu bên nhận không khai `Access-Control-Allow-Origin`, và chặn **sau khi** đã
theo chuyển hướng nên chẳng có mã lỗi nào để lần.

**Vì sao máy tính vẫn tải được, làm lỗi ẩn thêm một ngày:** trên máy tính và
Android, nút tải trỏ thẻ `<a download>` thẳng vào đường dẫn — điều hướng thật,
không phải `fetch`, nên không dính luật này. Chỉ đường đi qua `fetch` mới chết.

Nay Worker kèm lời cho phép vào **mọi** phản hồi của `/t/`, kể cả báo lỗi:
thiếu nó thì ngay cả câu "đường dẫn hết hạn" cũng không tới được trang, khách
chỉ thấy lỗi chung chung. Chỉ cho phép đúng tên miền đang hỏi (đọc từ
`HOST_CHO_PHEP`), không dùng `*`.

**Luật rút ra: dời một đường API sang tên miền khác thì phải rà xem có chỗ nào
gọi nó bằng `fetch` không.** Thẻ `<a>` và `<img>` không sao, `fetch` và
`XMLHttpRequest` thì chết — mà hai thứ đó lại hay nằm ở đường quan trọng nhất.

**Chữ bị `truncate` thì phải có `title`.** Ba dòng trên thẻ album bị cắt mà
không có cách nào xem lại: tên album, lời nhắn, và dòng đường dẫn kèm ngày tạo.
Cắt cho vừa thẻ là đúng, nhưng cắt xong không cho xem lại là mất thông tin thật —
nay cả ba đều có chú giải khi rê chuột.

**Tailwind v4 đổi `divide-y` sang dùng `border-bottom`** (trừ phần tử cuối cùng)
thay vì `border-top` (trừ phần tử đầu) như bản cũ hay nhớ nhầm. Đo
`border-top-width` sẽ luôn ra `0px` dù class áp đúng — phải đo `border-bottom-width`.

**CDN cache (`Cache-Control: immutable`) làm việc chặn hotlink theo Referer chỉ
có tác dụng với ảnh CHƯA từng được xem.** Ảnh đã có người xem hợp lệ trước đó
thì Vercel phục vụ thẳng từ cache, không chạy lại hàm kiểm tra Referer nữa —
đây là giới hạn chấp nhận được của mọi kiểu chặn hotlink kết hợp CDN, không
phải lỗi cần sửa tiếp (sửa tiếp sẽ phải hy sinh lợi ích cache).

**`dispatchEvent(new Event('blur'))` giả không kích hoạt `onBlur` của React.**
Blur không nổi bọt tự nhiên; phải gọi thật `element.blur()` để test.

**Thư viện ảnh (sharp) từ chối ảnh quá lớn.** Mặc định chỉ nhận 268 triệu điểm
ảnh để chặn "bom nén". Ảnh in khổ lớn của studio vượt xa mốc đó — tấm mica
60x120cm đo được 18000x36000 = 648 triệu điểm — và route trả về *"Input image
exceeds pixel limit"* sau 30 giây chờ. Đã nới bằng `TRAN_DIEM_ANH` trong
`constants.ts`, phải truyền vào **mọi** lời gọi `sharp()` (cả `/api/img` lẫn
`/api/download`, bỏ sót một chỗ là ảnh hiện được mà tải lại hỏng). Nới không
tốn bộ nhớ như tưởng: thư viện giải nén JPEG thẳng ở tỉ lệ thu nhỏ, tấm 648
triệu điểm chỉ tốn 340 MB và 1,9 giây.

**Phiếu thông báo đẩy chết theo hai kiểu, phải xử lý cả hai.** Dịch vụ trả
404/410 là một kiểu (khách gỡ app). Kiểu thứ hai: dữ liệu phiếu tự nó hỏng
(khoá sai dạng) — lỗi xảy ra lúc **mã hoá**, chưa kịp gửi đi đâu nên **không có
mã trạng thái nào cả**. Chỉ bắt 404/410 thì phiếu rác nằm lại vĩnh viễn. Xem
`phieuChet()` trong `src/lib/push.ts`.

**Mở lại app đã cài KHÔNG phải là tải trang mới.** Hệ điều hành khôi phục
nguyên cửa sổ cũ trong bộ nhớ, nên studio vừa thêm thư mục mà khách bấm vào
lối tắt thì vẫn thấy bộ ảnh của lần xem trước. Đã xử lý bằng `TuLamMoi.tsx`
(tự lấy lại nội dung khi khách quay lại sau hơn 20 giây, và bắt cả `pageshow`
cho trường hợp trang lấy từ bộ nhớ đệm). Cùng lỗi này ở service worker: bấm
thông báo mà chỉ gọi `focus()` thì cửa sổ hiện lên vẫn ở trang cũ — phải
`navigate()` tới đúng nơi.

**Thử một component có gọi mạng: chỉ chặn ĐÚNG đường cần giả.** Ghi đè
`window.fetch` cho mọi đường sẽ làm `router.refresh()` của Next nhận dữ liệu
rác rồi hỏng, mà triệu chứng giống hệt như component không chạy — mất rất
nhiều thời gian lần. Nhớ thêm: chế độ phát triển của React chạy hiệu ứng hai
lần, nên lần trả dữ liệu đầu tiên có thể bị nuốt.

**Chú thích `{/* … */}` không đứng một mình trong `return (` hay trong nhánh
của toán tử ba ngôi.** Chỗ đó chỉ nhận **một** phần tử gốc, mà chú thích JSX
tính là một phần tử — thành ra hai. Lỗi báo rất khó lần: *"JSX expressions must
have one parent element"* rồi kéo theo cả loạt lỗi cú pháp ở những dòng phía
dưới, trông như hỏng ở chỗ khác. Đã vấp ba lần trong một buổi. Cách viết đúng:
đặt chú thích **bên ngoài** `return`, hoặc dùng chú thích thường `/* … */`
ngay sau dấu `(`, hoặc đẩy nó vào **trong** thẻ đã mở.

**ESLint của React 19 bắt hai thứ mà bản cũ bỏ qua**, và cả hai đều là lỗi
thật chứ không phải khó tính:
- *Gọi hàm bất thuần lúc dựng giao diện* — `Date.now()` viết thẳng trong thân
  component. Máy chủ dùng một mốc lúc vẽ trang, máy khách dùng mốc khác lúc
  nhận trang, hai bên ra hai con số. Sửa bằng cách để `null` ở lượt đầu rồi
  tính trong `useEffect` (xem `ThoiHan.tsx`, `DemNguoc.tsx`).
- *Đổi state đồng bộ trong thân `useEffect`* — kéo theo một lượt vẽ lại ngay
  sau lượt vừa xong. Hai cách chữa tuỳ việc: đặt lại state khi một giá trị đầu
  vào đổi thì **so với lượt trước ngay trong thân component**
  (`PhotoGrid.tsx`); còn tải dữ liệu thì để hàm gọi máy chủ **thuần tuý, không
  đụng state**, mỗi nơi gọi tự quyết định lúc nào bật đèn "đang tải"
  (`CoverPicker.tsx`). Lưu ý ESLint không phân tích xuyên hàm: gọi một hàm có
  `setState` bên trong từ effect vẫn bị bắt, dù `setState` đó nằm sau `await`.

**Một byte NUL lẫn vào mã nguồn làm CẢ TỆP tàng hình với mọi lệnh tìm kiếm.**
Tìm ra ngày 09/09/2026: `CoverPicker.tsx` có một byte `0x00` nằm trong chuỗi ở
dòng 11 (`const CA_ALBUM = "\0ca-album"`). Chương trình vẫn chạy đúng vì hằng số
đó chỉ so với chính nó, nhưng `file` nhận cả tệp là **nhị phân**, nên `grep`
và mọi công cụ dò theo dòng đều **bỏ qua tệp này** — chỉ in
*"Binary file … matches"*. Hệ quả: tìm một đoạn mã trong cả kho sẽ tưởng tệp đó
không có gì, và một buổi rà soát có thể bỏ sót nguyên một tệp.

Cách phát hiện nhanh: `file src/**/*.tsx` — tệp lành phải là *"Unicode text,
UTF-8 text"*, tệp hỏng ra *"data"*. Sửa = lọc bỏ byte 0, không cần viết lại gì.

**Lưới ảnh có tải thêm KHÔNG được dùng cột báo (`columns-*`).** Anh báo
19/09/2026: ảnh "sắp xếp lộn xộn", "lướt tới ảnh mới thì bị reload mất ảnh".
Cột báo xếp ảnh DỌC hết cột này mới sang cột kia (đo: 6 tấm đầu chồng cả trong
cột trái), và mỗi lần nối thêm 60 tấm trình duyệt chia lại mọi cột — tấm thứ
30 đang xem bị đẩy từ (334, 4372) sang (24, 8409). `PhotoGrid` nay xếp HÀNG
(flex-wrap, `flex-grow` = tỉ lệ ảnh quanh chiều cao `--h`): đúng thứ tự tên
file, không xén, ảnh tải thêm chỉ nối hàng mới. Cột báo chỉ dùng được ở trang
hiện HẾT ảnh một lần (trang ảnh `/dich-vu/.../anh/<id>` vẫn dùng — nhưng thứ tự
đọc ở đó cũng là theo cột).

**Lưới "Ảnh khách chọn" (`/admin/[slug]`) dùng Ô VUÔNG + `object-contain`.**
Anh báo 21/09/2026: "ảnh ngang vẫn đang hiển thị thành ảnh dọc" — bản cũ để
`aspect-[3/4] object-cover` nên ảnh tiệc chụp ngang bị xén mất hai bên, đúng
phần nhiều người ngồi trong bàn, mà đây là trang để đối chiếu trước khi giao in.

Vì sao KHÔNG dựng lưới theo tỉ lệ thật như `PhotoGrid`: tỉ lệ ảnh chỉ có trên
Drive, mà **trang quản lý không gọi Drive** (nguyên tắc 9) — bảng `Selection`
chỉ lưu `driveFileId`, tên file, lời dặn, không có `width`/`height`. Đo tỉ lệ ở
trình duyệt sau khi ảnh tải xong thì mỗi tấm tải xong lại đẩy lưới nhảy một
nhịp — đúng lỗi vừa sửa ở trang khách. Ô vuông không cắt tấm nào và không nhảy;
đổi lại ảnh dọc nhỏ hơn bản cũ chừng một phần tư.

Muốn lưới hàng-đều như trang khách thì phải **lưu `width`/`height` vào
`Selection`** lúc khách chọn (trang khách có sẵn hai số đó) và lấp cho dữ liệu
cũ bằng một lượt đọc Drive chạy nền — đừng gọi Drive ngay trong trang.

**State cũ trong closure khi vừa set state vừa gọi lại hàm trong cùng lượt
bấm.** React chưa kịp cập nhật state trước khi hàm chạy lại, đọc phải giá trị
cũ. Sửa bằng cách truyền thẳng tham số vào hàm thay vì dựa vào state cho quyết
định cần đúng ngay lập tức (gặp ở nút "Vẫn tải" của cảnh báo tải file lớn).

**Cache 5 phút của `loadTree` làm hai lần đọc lệch nhau.** Hộp "Đổi ảnh bìa"
liệt kê ảnh từ một lượt đọc, máy chủ kiểm ảnh đó ở một lượt đọc khác — người
dùng thấy ảnh ngay trước mắt mà bị báo "Ảnh này không nằm trong thư mục" (gặp
23/09 ở cảnh Hamita Garden vừa chia lại trên Drive). **Hàm kiểm ở máy chủ không
được tin cache:** không thấy thì đọc lại bằng `loadTreeMoi` một lần nữa rồi mới
kết luận. Áp dụng cho `doiBiaThuMucGioiThieu` và `themThuMucGioiThieu`; câu lỗi
cũng phải chỉ đường ("bấm Đọc lại từ Drive") chứ đừng chỉ nói sai.

---
