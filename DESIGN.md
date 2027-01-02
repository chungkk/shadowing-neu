# HalloVN · Design System (Thẻ nổi trên nền màu khu + Emerald Green)

Phong cách: **Thoáng, ít chi tiết nhưng có sức sống** — thẻ trắng nổi rõ trên nền trang nhuộm nhẹ theo khu, tiêu đề lớn, mỗi màn một khối màu đậm cho hành động chính, linh vật có mặt ở mọi khu. Xanh lá Emerald dành cho thương hiệu và hành động.
Người dùng là người Việt đang học tiếng Đức, ôn thi bằng lái (Führerschein) và ôn thi nhập tịch (Leben in Deutschland) — cần độ tương phản chữ cao nhất trên cả điện thoại và máy tính.

Code thật: `src/app/(app)/styles/` (token · thành phần · từng màn — quy tắc sửa ở `styles/README.md`; `globals.css` chỉ import), `src/lib/theme.ts` (Sáng mặc định · Đổi Tối qua `ThemeToggle`), `src/components/PageHeader.tsx`, `src/components/Sidebar.tsx`.

---

## 1. Hệ màu (Kem – Mực xanh đen + Xanh lá Emerald)

Mặc định giao diện **Sáng (nền kem, chữ xanh đen)**, có nút chuyển sang chế độ **Tối (xanh đêm)** ở góc trên cùng:

| Vai trò | Token | Sáng (Light - Mặc định) | Tối (Dark) | Dùng cho |
|---|---|---|---|---|
| Nền chính | `--background` | `#EEECE2` | `#0F1311` | nền toàn trang (trang thuộc khu nào thì đổi theo khu, xem mục 1b) |
| Bề mặt phụ trắng | `--sidebar` | `#FFFFFF` | `#161F1B` | thanh phụ, trang 404 |
| Bề mặt thẻ | `--card` | `#FFFFFF` | `#1D2521` | card, tile, khung bài học |
| Bề mặt phụ / hover | `--card-2` · `--card-hover` | `#E5E4D8` · `#FBFAF6` | `#28332D` · `#232D28` | trạng thái hover thẻ, `.surface`, header bảng |
| Lớp nổi (Popup / Dialog) | `--raised` | `#FFFFFF` | `#232D28` | `.dialog`, `.popover`, `.auth-card` |
| Viền mảnh | `--line` · `--border` | `#DBD9CA` / `#C8C7B6` | `#35423B` / `#46554D` | đường kẻ phân cách, viền card/nút/input |
| Chữ chính (Đen / Trắng) | `--foreground` | `#10291D` | `#EEF4F0` | tiêu đề, nội dung học, nút đen `.btn-ink` |
| Chữ phụ | `--muted` | `#4F5F56` | `#A3B3AA` | mô tả, metadata, bản dịch phụ |
| Nhấn chính (Xanh lá Emerald) | `--accent` · `-text` · `--on-accent` | `#16A34A` / `#14713A` / `#FFFFFF` | `#22C55E` / `#4ADE80` / `#052010` | thương hiệu `HalloVN`, tiến độ, link, focus, đúng; `.btn-primary` tô `--accent-dark` (riêng `.theme-fahrschule` tô `--accent`); nền xanh có chữ: `--accent-dark` / `--ok-dark` + chữ `--on-accent`; viền focus dùng `--accent-text` |
| Khối màu đậm | `--band` · `--band-deep` · `--band-accent` | Tiếng Đức `#0F3F2A` · nhấn `#86EFAC`; Lái xe than `#23282A` · nhấn `#FCD34D`; LiD nâu đất `#5A2C19` · nhấn `#FDBA74`; Cẩm nang tím mận `#46205A` · nhấn `#E2B8F5` | `#14382A` · Lái xe `#3A4243` · LiD `#5F3220` · Cẩm nang `#4C2A62` | hero trang chủ, thẻ chính, footer; khu vực = `data-zone` trên `<html>`, tính từ đường dẫn (`zoneOf` + `ZoneSync`) |
| Cảnh báo / Hạng lái xe | `--gold` · `--amber` | `#D97706` / `#92400E` | `#FBBF24` / `#FCD34D` | nhãn hạng lái xe, cảnh báo nhẹ, chuỗi ngày |
| Nhãn LiD / Ghi âm | `--coral` · `--coral-text` | `#EA580C` / `#A8370A` | `#FB923C` / `#FDBA74` | nhãn Leben in DE; nút ghi âm `.btn-record` tô `--coral-dark` |
| Cao cấp (C1–C2) & Cách | `--grape` · `--grape-text` | `#7C3AED` / `#6D28D9` | `#A78BFA` / `#C4B5FD` | nhãn C1–C2, Akkusativ |
| Nguy hiểm / Lỗi | `--red` · `--red-dark` · `--red-400` | `#DC2626` / `#B91C1C` / `#B91C1C` | `#F87171` / `#DC2626` / `#F87171` | câu sai, xóa, lỗi, đang ghi âm; chữ đỏ dùng `--red-400`, nền đỏ có chữ trắng dùng `--red-dark` |
| Exp | `--gem` | `#047857` | `#34D399` | số Exp, chuỗi đúng dài |

### 1b. Màu từng khu

Nền trang (`data-zone` trên `<html>`) và màu nhận diện (`data-sec` trên phần tử) khai báo ở cuối `tokens.css`:

| Khu | Đường dẫn | Nền trang sáng / tối | Ô icon `--sec-tile` · nét `--on-sec-tile` (sáng) | Tiêu đề `--sec-ink` (sáng) |
|---|---|---|---|---|
| Tiếng Đức (`de`) | `/tieng-duc` `/vocab` `/ngu-phap` `/tra-cau` `/blog` `/sprechen` | `#E5EDE2` / `#0B1610` | `#0F3F2A` · `#86EFAC` | `#0F3F2A` |
| Lái xe (`laixe`) | `/lai-xe` | `#E8E9E9` / `#101212` | `#23282A` · `#FCD34D` | `#23282A` |
| Leben in DE (`lid`) | `/leben-in-deutschland` | `#F3E9DE` / `#160F0C` | `#5A2C19` · `#FDBA74` | `#5A2C19` |
| Cẩm nang (`guide`) | `/cam-nang` | `#EEE8F0` / `#140F18` | `#46205A` · `#E2B8F5` | `#46205A` |

- **Không nhầm với màu trạng thái:** màu khu = nền **đậm** + nét sáng, hoặc sắc rất nhạt của nền trang. Màu trạng thái (đúng, sai, cảnh báo, ghi âm) = nền **nhạt** + chữ đậm cùng màu, hoặc nền rực + chữ trắng.
- Nút chính, link, đúng: xanh lá ở mọi khu. Trang không thuộc khu nào (trang chủ, xếp hạng, cài đặt) giữ nền kem.
- Chủ đề mùa không nhận màu khu (`:not([data-season])`); màn thi `.theme-fahrschule` và `.theme-admin` ghim màu riêng.
- `--card-2` trong từng khu đã sát ngưỡng AA với `--accent-text` (4,55): đừng làm đậm thêm.

---

## 2. Typography & Bề mặt

- **Chữ:** tiêu đề (`h1–h3`, `.display`, `.page-title`, `.home-title`, `font-display`) dùng **Bricolage Grotesque** (`--font-heading` → `--font-display`, font biến thiên, có dấu tiếng Việt); chữ thường và UI dùng **Manrope** (`--font-body`); số dùng **Geist Mono** (`--font-geist-mono` + `tabular-nums`). `.theme-admin` và `.theme-fahrschule` đặt `--font-display` về Manrope. App mobile vẫn dùng Manrope cho tiêu đề (đổi cần build mới).
- **Thẻ:** `.card`, `.tile`, `.sticker`, `.nhan`, `.cover` có viền `1px` + bóng nghỉ `--shadow-card` để nổi khỏi nền trang; danh sách hỏi đáp cũng nằm trong thẻ. Khối phụ bên trong thẻ dùng `--card-2`, không bóng (màn thi `.theme-fahrschule` giữ phẳng); thẻ bấm được (`.card-link`) khi rê chuột nhấc lên 2px với bóng mềm `--shadow-card-hover`, chạm trên điện thoại thì ấn xuống (`scale .985`). Chỉ lớp nổi thật sự (`.dialog`, `.popover`, `.toast`) dùng `--shadow-md`/`--shadow-lg`. Bo góc 10 / 14 / 20 / 24px.
- **Đầu trang (`PageHeader`):** tiêu đề lớn `.page-title` (trang con thêm `compact`) và một câu mô tả; không ô biểu tượng, không gạch chân. Trang đầu của mỗi khu (Tiếng Đức, Lái xe, LiD) bật `mascot` để linh vật động đứng cạnh tiêu đề; trang con không bật.
- **Linh vật (`Mascot`):** Tắc kè hoa đeo tai nghe (`src/components/Mascot.tsx`) ở logo, hero trang chủ (cả điện thoại: bản nhỏ góc dưới phải), đầu trang mỗi khu, popup mời đăng nhập, thông báo trống, error và 404. Chỗ lớn dùng bản `animated`. Lúc tải: app dùng bản `loading` (`MascotLoader`); web không đặt linh vật hay hộp "Đang tải" lên trang (xem dòng dưới); nút bấm và chỗ nhỏ vẫn dùng vòng xoay.
- **Chuyển trang (web):** mỗi loại trang một khung giữ chỗ đúng dáng trang đó (`Skeleton.tsx`), tiêu đề, tên thẻ, biểu tượng biết trước thì hiện thật và bấm được. Dòng chữ chờ cao đúng bằng dòng chữ thật (`.skeleton-text`), màu nhạt của khu, một dải sáng mềm đi ngang cả trang cùng nhịp. Khung hiện trễ 120ms, cao tối thiểu 80svh để footer không nhảy vào giữa màn; dưới 1024px phần nội dung trang nào cũng cao ít nhất một màn hình, nên trang ngắn không kéo footer lên; nội dung tới thì hiện dần 220ms (`motion/animations.css`). Trang chưa kịp mở sau 100ms thì có thanh mảnh trên cùng (`NavProgress`), đầy thanh rồi mờ đi.

---

## 3. Popup & Thông báo chuẩn

- **`.dialog-backdrop` + `.dialog`**: nền mờ tối trung tính + blur, bo góc lớn (`20px`), hỗ trợ bottom-sheet trên mobile và modal căn giữa trên desktop.
- **`.popover`**: bề mặt `--raised`, viền `--border`, bóng `--shadow-md` (menu tài khoản, chuông thông báo `NotificationBell`).
- **Hộp thư thông báo** (`NotificationBell`, web + app): mỗi thông báo là một thư thu gọn một dòng; chưa đọc thì chữ đậm + chấm xanh. Mở chuông là mở sẵn thư mới nhất chưa đọc, chạm để mở thư khác. Nút Xoá nằm trong thư đang mở (app: thêm vuốt sang trái), cuối hộp thư có "Đánh dấu đã đọc" và "Xoá đã đọc". Xoá không hỏi lại mà cho hoàn tác 7 giây.
- **`.alert` (`.alert-info`, `.alert-ok`, `.alert-warn`, `.alert-err`)**: nền nhạt + viền mảnh cùng màu trạng thái. `.alert-info` trung tính (nền `--card`), không dùng xanh lá.
- **`.toast`**: thanh nổi độ tương phản cao (`--foreground` / `--background` hoặc xanh lá/đỏ ngữ nghĩa).

---

## 4. Màn đặc biệt được bảo toàn

- **`.theme-fahrschule`** (màn câu hỏi & thi thử Lái xe): giữ giao diện sáng mô phỏng phần mềm thi lý thuyết thật, đồng bộ xanh lá & đen sắc nét.
- **`.theme-admin`** (khu quản trị `/admin`, phong cách Flat Able): menu trái xanh than `--admin-nav` (`#2C3E50`, tối `#121A22`), mục đang mở có vạch và biểu tượng xanh ngọc `--admin-nav-active` (`#1ABC9C`); nền trang xám dịu `#EEF1F4` (tối `#17212B`); nhấn chính xanh ngọc `#12866F` (tối `#1ABC9C`); bo góc 3–5px. Thẻ `SectionCard` / `KpiCard` dùng `.admin-panel`: bỏ viền bên, vạch 3px mép trên (`--admin-top`, thẻ chỉ số tô theo màu nghĩa), bóng mảnh. Token ở `styles/themes/admin.css`, hình dạng ở `styles/pages/admin.css`.

---

## 5. Khung trang

Header và nội dung chung một nền (`--background`, nhuộm nhẹ theo khu); màu đậm chỉ xuất hiện theo khối bo góc nằm trong trang.

- **Màu thương hiệu:** xanh lá cho nút, link, tiến độ, đúng ở mọi khu. Nền trang, ô icon, tiêu đề, vạch menu và khối đậm (`--band`) đổi theo khu để nhận ra ngay đang ở đâu: Tiếng Đức xanh lá đậm, Lái xe than đường nhựa + vàng, LiD nâu đất + cam, Cẩm nang tím mận. Màu khu chỉ là bề mặt, không mang nghĩa trạng thái. Không dùng xanh dương.
- **`.on-band`** (`styles/layout/shell.css`): khối luôn tối, dùng bộ token tối + bề mặt trắng trong suốt; `--accent` = `--band-accent`. Dùng cho hero trang chủ, thẻ chính, footer.
- **Header** (`src/app/(app)/layout.tsx`): `.site-header` nền `--background`, không viền, cao 56px (`h-14`), sticky — thành phần sticky bên dưới dùng `top-14`. Menu chính chỉ chữ, nằm giữa, không mũi tên (rê chuột vẫn xổ menu con); mục đang mở chữ đậm + vạch 3px `--sec` (màu khu). Khách thấy nút "Bắt đầu học" `variant="primary"`.
- **Ít chữ:** mô tả đầu trang một câu ngắn; thẻ chỉ có tên + tối đa một dòng phụ, không nhắc lại số liệu đã có chỗ khác, không chữ “Mở / Xem chi tiết” cạnh mũi tên. Phần giải thích dài đặt trong `InfoList` (hỏi đáp thu gọn) ở cuối trang: hiện 3 câu, phần còn lại sau nút “Xem thêm n câu hỏi” (vẫn nằm trong HTML).
- **Trang chủ** (`page.tsx`, `styles/pages/home.css`): dựng theo lượt xem. Khách: hero `.home-hero` → “Thử một câu thi thật” (`components/home/TryQuestion`: 1 câu LiD đổi theo ngày, có tiếng Việt + giải thích, tối đa 5 câu, linh vật vui/buồn theo đáp án) → chọn nội dung học. Đã đăng nhập: khối “Hôm nay” (`components/home/TodayPanel`, cùng hình khối hero: chào tên, chuỗi ngày, Exp hôm nay, nút Tiếp tục = việc đầu trong `listReminders`, vòng mục tiêu Exp ngày `GoalRing` 20/50/100 Exp, mặc định 50, lưu `quiz_prefs` module `home`; cột “Đang chờ bạn” hoặc “Bắt đầu từ đây”) thay hero, không có câu hỏi thường gặp → chọn nội dung học (4 thẻ hiện so le bằng `.rise-in`, hình minh hoạ là chính nội dung học thu nhỏ) → công cụ → câu hỏi thường gặp.
- **Ngữ pháp** (`components/grammar/`): mục lục = cột trái chọn trình độ / chương, bên phải chỉ danh sách tên bài của nhóm đang chọn (nhóm lưu ở neo địa chỉ `#a1`, `#chuong-verben`). Trang bài = một cột chữ, không đóng khung từng khối; bài tập hiện mỗi lần một câu. Cuối trang có danh sách chữ “Bài cùng chương”. Title trên Google nằm riêng ở `content/grammar/seo-titles.ts` (≤ 58 ký tự), không phải tên bài trên trang.
- **Bài viết Góc tiếng Đức** (`/blog/[slug]`, `styles/pages/blog.css`): cả bài nằm trên một tờ giấy trắng `.card.blog-sheet`, cột chữ `.blog-col` 40rem ở giữa, chữ 17px; bình luận là tờ thứ hai cùng cột. Máy tính: mục lục dính bên phải, tô đậm phần đang đọc; dưới 1024px: một hàng gập sau câu trả lời ngắn. Điện thoại: giấy tràn sát hai mép. Không đóng khung từng ví dụ. Cuối bài có ô chấm 5 sao (`--gold`); điểm trung bình chỉ hiện ở đầu bài khi đã có lượt chấm.
- **Danh sách Góc tiếng Đức** (`/blog`, `BlogCard`): bài mới nhất là thẻ lớn ở đầu, các bài còn lại hai cột. Thẻ nào cũng có ảnh bìa, tiêu đề, mô tả, người viết, ngày đăng, phút đọc. Ảnh bìa (`BlogCover`) = cụm tiếng Đức + hình trong `public/emoji` trên nền màu theo dạng bài; bài phân biệt chia đôi hai vế. Khai ở `cover` của bài hoặc trong trang soạn bài.
- **Thẻ chính** (`BigCard primary`): nền `--band` đặc, chữ trắng — khối đậm duy nhất cho hành động chính của trang tổng quan (ô icon và 4 ô chọn khu ở trang chủ được dùng màu đậm của khu).
- **Thanh dưới điện thoại**: nền `--card`, mục đang mở = chữ đậm + vạch `--sec` (màu khu) ở mép trên.
- **Footer** (`SiteFooter`): khối `.site-footer-panel` nền `--band` bo góc: câu thương hiệu, link app / tiện ích, rồi hai hàng liên kết (nội dung, pháp lý) bên trái, email + bản quyền bên phải. Từ 80rem luôn thẳng mép với header.

- **Tra câu** (`/tra-cau`, `components/SentenceSearch`): cùng khung với màn Shadowing. Tên trang + ô tìm một hàng; từ 80rem ba cột: video, câu hiện tại chữ lớn, danh sách `.trow` cuộn bên trong; từ 64rem hai cột, danh sách ở dưới. Dưới 48rem: video dính trên đầu, bản dịch nằm ngay dưới câu đang phát, thanh điều khiển thay thanh dưới khi đang phát. Khung hình luôn 16:9 (cả podcast) để nút không nhảy. Chỗ nhúng (`limit`) dùng trình phát gọn một cột.

- **Bảng xếp hạng** (`/leaderboard`, chỉ người đã đăng nhập thấy danh sách): 3 người đầu đứng trên bục `RankPodium` (2 · 1 · 3, bục hạng 1 xanh lá, vương miện `--gold`; dùng cả ở Trang chủ), hạng 4–10 dạng dòng. Tên người khác: từ đầu + `***` mờ. người đã đăng nhập thấy “Tuần này của bạn” (Exp tuần này so với tuần trước + cột 8 tuần, `weeklyPoints`). Bảng chung chỉ hiện khi có ≥ 10 người có Exp (`MIN_PLAYERS`); chưa đủ thì không nói “cộng đồng” hay “đua Top”.

## App mobile (`mobile/`)

App dùng chung ngôn ngữ thiết kế với web; đổi token ở `tokens.css` thì đổi theo trong `mobile/src/lib/theme.ts`.

- **Thanh trên cùng** (`BrandBar`) cùng màu nền trang, chỉ có logo, Exp, chuông; chuỗi ngày chỉ hiện khi > 0.
- **Đầu màn** (`PageHeader`): tiêu đề lớn + tối đa một câu, không ô icon, không đường kẻ.
- **Khối xanh đậm** (`BAND`): mỗi màn nhiều nhất một khối, dành cho hành động chính (ôn từ đến hạn, Thi thử).
- **Danh sách** (`Section` + `Row`): biểu tượng nét một màu xanh, không ô màu; chỉ thêm dòng phụ khi tên chưa đủ rõ; số 0 thì không hiện.
