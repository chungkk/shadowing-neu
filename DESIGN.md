# HalloVN · Design System (Nền kem phẳng + Emerald Green)

Phong cách: **Thoáng, ít chi tiết nhưng có sức sống** — nền kem, thẻ trắng bóng nghỉ rất mảnh, tiêu đề lớn, mỗi màn chỉ một khối màu đậm, linh vật có mặt ở mọi khu. Xanh lá Emerald dành cho thương hiệu và hành động.
Người dùng là người Việt đang học tiếng Đức, ôn thi bằng lái (Führerschein) và ôn thi nhập tịch (Leben in Deutschland) — cần độ tương phản chữ cao nhất trên cả điện thoại và máy tính.

Code thật: `src/app/(app)/styles/` (token · thành phần · từng màn — quy tắc sửa ở `styles/README.md`; `globals.css` chỉ import), `src/lib/theme.ts` (Sáng mặc định · Đổi Tối qua `ThemeToggle`), `src/components/PageHeader.tsx`, `src/components/Sidebar.tsx`.

---

## 1. Hệ màu (Kem – Mực xanh đen + Xanh lá Emerald)

Mặc định giao diện **Sáng (nền kem, chữ xanh đen)**, có nút chuyển sang chế độ **Tối (xanh đêm)** ở góc trên cùng:

| Vai trò | Token | Sáng (Light - Mặc định) | Tối (Dark) | Dùng cho |
|---|---|---|---|---|
| Nền chính | `--background` | `#F7F6F1` | `#111815` | nền toàn trang |
| Bề mặt phụ trắng | `--sidebar` | `#FFFFFF` | `#161F1B` | thanh phụ, trang 404 |
| Bề mặt thẻ | `--card` | `#FFFFFF` | `#19231E` | card, tile, khung bài học |
| Bề mặt phụ / hover | `--card-2` · `--card-hover` | `#ECEEE4` · `#FBFAF6` | `#212D27` · `#1F2B25` | trạng thái hover thẻ, `.surface`, header bảng |
| Lớp nổi (Popup / Dialog) | `--raised` | `#FFFFFF` | `#1C2822` | `.dialog`, `.popover`, `.auth-card` |
| Viền mảnh | `--line` · `--border` | `#E6E6DD` / `#D8DAD0` | `#27352E` / `#31423A` | đường kẻ phân cách, viền card/nút/input |
| Chữ chính (Đen / Trắng) | `--foreground` | `#10291D` | `#EEF4F0` | tiêu đề, nội dung học, nút đen `.btn-ink` |
| Chữ phụ | `--muted` | `#55655C` | `#9FB1A7` | mô tả, metadata, bản dịch phụ |
| Nhấn chính (Xanh lá Emerald) | `--accent` · `-text` · `--on-accent` | `#16A34A` / `#15803D` / `#FFFFFF` | `#22C55E` / `#4ADE80` / `#052010` | thương hiệu `HalloVN`, tiến độ, link, focus, đúng; `.btn-primary` tô `--accent-dark` (riêng `.theme-fahrschule` tô `--accent`) |
| Khối màu đậm | `--band` · `--band-deep` · `--band-accent` | Tiếng Đức `#0F3F2A` · nhấn `#86EFAC`; Lái xe than `#23282A` · nhấn `#FCD34D`; LiD đất nung `#4A2116` · nhấn `#FDBA74` | `#14382A` · Lái xe `#2A3033` · LiD `#4F261A` | hero trang chủ, thẻ chính, footer; khu vực = `data-zone` trên `<html>`, tính từ đường dẫn (`zoneOf` + `ZoneSync`) |
| Cảnh báo / Hạng lái xe | `--gold` · `--amber` | `#D97706` / `#92400E` | `#FBBF24` / `#FCD34D` | nhãn hạng lái xe, cảnh báo nhẹ, chuỗi ngày |
| Nhãn LiD / Ghi âm | `--coral` · `--coral-text` | `#EA580C` / `#C2410C` | `#FB923C` / `#FDBA74` | nhãn Leben in DE; nút ghi âm `.btn-record` tô `--coral-dark` |
| Cao cấp (C1–C2) & Cách | `--grape` · `--grape-text` | `#7C3AED` / `#6D28D9` | `#A78BFA` / `#C4B5FD` | nhãn C1–C2, Akkusativ |
| Nguy hiểm / Lỗi | `--red` · `--red-dark` | `#DC2626` / `#B91C1C` | `#F87171` / `#DC2626` | câu sai, xóa, lỗi, đang ghi âm |

---

## 2. Typography & Bề mặt

- **Chữ:** tiêu đề (`h1–h3`, `.display`, `.page-title`, `.home-title`, `font-display`) dùng **Bricolage Grotesque** (`--font-heading` → `--font-display`, font biến thiên, có dấu tiếng Việt); chữ thường và UI dùng **Manrope** (`--font-body`); số dùng **Geist Mono** (`--font-geist-mono` + `tabular-nums`). `.theme-admin` và `.theme-fahrschule` đặt `--font-display` về Manrope. App mobile vẫn dùng Manrope cho tiêu đề (đổi cần build mới).
- **Thẻ:** `.card`, `.tile`, `.sticker`, `.nhan`, `.cover` có viền mảnh `1px` + bóng nghỉ rất mảnh `--shadow-card` để tách khỏi nền kem (màn thi `.theme-fahrschule` giữ phẳng); thẻ bấm được (`.card-link`) khi rê chuột nhấc lên 2px với bóng mềm `--shadow-card-hover`, chạm trên điện thoại thì ấn xuống (`scale .985`). Chỉ lớp nổi thật sự (`.dialog`, `.popover`, `.toast`) dùng `--shadow-md`/`--shadow-lg`. Bo góc 10 / 14 / 20 / 24px.
- **Đầu trang (`PageHeader`):** tiêu đề lớn `.page-title` (trang con thêm `compact`) và một câu mô tả; không ô biểu tượng, không gạch chân. Trang đầu của mỗi khu (Tiếng Đức, Lái xe, LiD) bật `mascot` để linh vật động đứng cạnh tiêu đề; trang con không bật.
- **Linh vật (`Mascot`):** Tắc kè hoa đeo tai nghe (`src/components/Mascot.tsx`) ở logo, hero trang chủ (cả điện thoại: bản nhỏ góc dưới phải), đầu trang mỗi khu, popup mời đăng nhập, thông báo trống, loading, error và 404. Chỗ lớn dùng bản `animated`.

---

## 3. Popup & Thông báo chuẩn

- **`.dialog-backdrop` + `.dialog`**: nền mờ tối trung tính + blur, bo góc lớn (`20px`), hỗ trợ bottom-sheet trên mobile và modal căn giữa trên desktop.
- **`.popover`**: bề mặt `--raised`, viền `--border`, bóng `--shadow-md` (menu tài khoản, chuông thông báo `ReminderBell`).
- **`.alert` (`.alert-info`, `.alert-ok`, `.alert-warn`, `.alert-err`)**: nền nhạt + viền mảnh cùng màu trạng thái. `.alert-info` trung tính (nền `--card-2`), không dùng xanh lá.
- **`.toast`**: thanh nổi độ tương phản cao (`--foreground` / `--background` hoặc xanh lá/đỏ ngữ nghĩa).

---

## 4. Màn đặc biệt được bảo toàn

- **`.theme-fahrschule`** (màn câu hỏi & thi thử Lái xe): giữ giao diện sáng mô phỏng phần mềm thi lý thuyết thật, đồng bộ xanh lá & đen sắc nét.
- **`.theme-admin`** (khu quản trị `/admin`, phong cách Flat Able): menu trái xanh than `--admin-nav` (`#2C3E50`, tối `#121A22`), mục đang mở có vạch và biểu tượng xanh ngọc `--admin-nav-active` (`#1ABC9C`); nền trang xám dịu `#EEF1F4` (tối `#17212B`); nhấn chính xanh ngọc `#12866F` (tối `#1ABC9C`); bo góc 3–5px. Thẻ `SectionCard` / `KpiCard` dùng `.admin-panel`: bỏ viền bên, vạch 3px mép trên (`--admin-top`, thẻ chỉ số tô theo màu nghĩa), bóng mảnh. Token ở `styles/themes/admin.css`, hình dạng ở `styles/pages/admin.css`.

---

## 5. Khung trang

Header và nội dung chung một nền kem; màu đậm chỉ xuất hiện theo khối bo góc nằm trong trang.

- **Màu thương hiệu:** xanh lá cho nút, link, tiến độ, đúng ở mọi khu. Riêng khối đậm (`--band`) đổi theo khu để nhận ra ngay đang ở đâu: Tiếng Đức xanh lá đậm, Lái xe than đường nhựa + vạch vàng, LiD đất nung + cam. Màu khu chỉ là bề mặt, không mang nghĩa trạng thái. Không dùng xanh dương.
- **`.on-band`** (`styles/layout/shell.css`): khối luôn tối, dùng bộ token tối + bề mặt trắng trong suốt; `--accent` = `--band-accent`. Dùng cho hero trang chủ, thẻ chính, footer.
- **Header** (`src/app/(app)/layout.tsx`): `.site-header` nền `--background`, không viền, cao 56px (`h-14`), sticky — thành phần sticky bên dưới dùng `top-14`. Menu chính chỉ chữ, nằm giữa, không mũi tên (rê chuột vẫn xổ menu con); mục đang mở chữ đậm + vạch 3px `--accent`. Khách thấy nút "Bắt đầu học" `variant="primary"`.
- **Ít chữ:** mô tả đầu trang một câu ngắn; thẻ chỉ có tên + tối đa một dòng phụ, không nhắc lại số liệu đã có chỗ khác, không chữ “Mở / Xem chi tiết” cạnh mũi tên. Phần giải thích dài đặt trong `InfoList` (hỏi đáp thu gọn) ở cuối trang: hiện 3 câu, phần còn lại sau nút “Xem thêm n câu hỏi” (vẫn nằm trong HTML).
- **Trang chủ** (`page.tsx`, `styles/pages/home.css`): dựng theo lượt xem. Khách: hero `.home-hero` → “Thử một câu thi thật” (`components/home/TryQuestion`: 1 câu LiD đổi theo ngày, có tiếng Việt + giải thích, tối đa 5 câu, linh vật vui/buồn theo đáp án) → chọn nội dung học. Đã đăng nhập: khối “Hôm nay” (`components/home/TodayPanel`, cùng hình khối hero: chào tên, chuỗi ngày, Exp hôm nay, nút Tiếp tục = việc đầu trong `listReminders`, vòng mục tiêu Exp ngày `GoalRing` 20/50/100 Exp, mặc định 50, lưu `quiz_prefs` module `home`; cột “Đang chờ bạn” hoặc “Bắt đầu từ đây”) thay hero, không có câu hỏi thường gặp → chọn nội dung học (4 thẻ hiện so le bằng `.rise-in`, hình minh hoạ là chính nội dung học thu nhỏ) → công cụ → câu hỏi thường gặp.
- **Ngữ pháp** (`components/grammar/`): mục lục = cột trái chọn trình độ / chương, bên phải chỉ danh sách tên bài của nhóm đang chọn (nhóm lưu ở neo địa chỉ `#a1`, `#chuong-verben`). Trang bài = một cột chữ, không đóng khung từng khối; bài tập hiện mỗi lần một câu. Cuối trang có danh sách chữ “Bài cùng chương”. Title trên Google nằm riêng ở `content/grammar/seo-titles.ts` (≤ 58 ký tự), không phải tên bài trên trang.
- **Thẻ chính** (`BigCard primary`): nền `--band` đặc, chữ trắng — điểm nhấn duy nhất của trang tổng quan.
- **Thanh dưới điện thoại**: nền `--card`, mục đang mở = chữ đậm + vạch `--accent` ở mép trên.
- **Footer** (`SiteFooter`): khối `.site-footer-panel` nền `--band` bo góc: câu thương hiệu, link app / tiện ích, rồi một dòng liên kết thông tin/pháp lý + bản quyền.

- **Bảng xếp hạng** (`/leaderboard`): người đã đăng nhập thấy “Tuần này của bạn” (Exp tuần này so với tuần trước + cột 8 tuần, `weeklyPoints`). Bảng chung chỉ hiện khi có ≥ 10 người có Exp (`MIN_PLAYERS`); chưa đủ thì không nói “cộng đồng” hay “đua Top”.

## App mobile (`mobile/`)

App dùng chung ngôn ngữ thiết kế với web; đổi token ở `tokens.css` thì đổi theo trong `mobile/src/lib/theme.ts`.

- **Thanh trên cùng** (`BrandBar`) cùng màu nền trang, chỉ có logo, Exp, chuông; chuỗi ngày chỉ hiện khi > 0.
- **Đầu màn** (`PageHeader`): tiêu đề lớn + tối đa một câu, không ô icon, không đường kẻ.
- **Khối xanh đậm** (`BAND`): mỗi màn nhiều nhất một khối, dành cho hành động chính (ôn từ đến hạn, Thi thử).
- **Danh sách** (`Section` + `Row`): biểu tượng nét một màu xanh, không ô màu; chỉ thêm dòng phụ khi tên chưa đủ rõ; số 0 thì không hiện.
