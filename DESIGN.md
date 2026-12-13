# HalloVN · Design System (Nền kem phẳng + Emerald Green)

Phong cách: **Phẳng, thoáng, ít chi tiết** — nền kem, thẻ trắng không đổ bóng, tiêu đề lớn, mỗi màn chỉ một khối màu đậm. Xanh lá Emerald dành cho thương hiệu và hành động.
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
| Khối màu đậm | `--band` · `--band-deep` · `--band-accent` | `#0F3F2A` · nhấn `#86EFAC`; Lái xe `#FCD34D` / LiD `#FDBA74` | `#14382A` / `#0F2C21` | hero trang chủ, thẻ chính, footer; khu vực = `data-zone` trên `<html>`, tính từ đường dẫn (`zoneOf` + `ZoneSync`) |
| Cảnh báo / Hạng lái xe | `--gold` · `--amber` | `#D97706` / `#92400E` | `#FBBF24` / `#FCD34D` | nhãn hạng lái xe, cảnh báo nhẹ, chuỗi ngày |
| Nhãn LiD / Ghi âm | `--coral` · `--coral-text` | `#EA580C` / `#C2410C` | `#FB923C` / `#FDBA74` | nhãn Leben in DE; nút ghi âm `.btn-record` tô `--coral-dark` |
| Cao cấp (C1–C2) & Cách | `--grape` · `--grape-text` | `#7C3AED` / `#6D28D9` | `#A78BFA` / `#C4B5FD` | nhãn C1–C2, Akkusativ |
| Nguy hiểm / Lỗi | `--red` · `--red-dark` | `#DC2626` / `#B91C1C` | `#F87171` / `#DC2626` | câu sai, xóa, lỗi, đang ghi âm |

---

## 2. Typography & Bề mặt

- **UI & Tiêu đề:** **Manrope** (`--font-body`, hỗ trợ đầy đủ dấu tiếng Việt & tiếng Đức) + **Geist Mono** (`--font-geist-mono` + `tabular-nums`).
- **Thẻ phẳng:** `.card`, `.tile`, `.sticker`, `.nhan`, `.cover` chỉ có viền mảnh `1px`, không bóng nghỉ (`--shadow-card` rỗng); thẻ bấm được (`.card-link`) khi rê chuột nhấc lên 2px với bóng mềm `--shadow-card-hover`. Chỉ lớp nổi thật sự (`.dialog`, `.popover`, `.toast`) dùng `--shadow-md`/`--shadow-lg`. Bo góc 10 / 14 / 20 / 24px.
- **Đầu trang (`PageHeader`):** chỉ có chữ — tiêu đề lớn `.page-title` (trang con thêm `compact`) và một câu mô tả; không ô biểu tượng, không linh vật, không gạch chân.
- **Linh vật (`Mascot`):** Tắc kè hoa đeo tai nghe (`src/components/Mascot.tsx`) giữ nguyên vai trò linh vật ở logo, trang chủ, popup mời đăng nhập, thông báo trống, loading, error và 404.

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

- **Một màu cho toàn site:** xanh lá. Lái xe và Leben in DE chỉ khác màu nhấn trên khối đậm (vàng / cam). Không dùng xanh dương.
- **`.on-band`** (`styles/layout/shell.css`): khối luôn tối, dùng bộ token tối + bề mặt trắng trong suốt; `--accent` = `--band-accent`. Dùng cho hero trang chủ, thẻ chính, footer.
- **Header** (`src/app/(app)/layout.tsx`): `.site-header` nền `--background`, không viền, cao 56px (`h-14`), sticky — thành phần sticky bên dưới dùng `top-14`. Menu chính chỉ chữ, nằm giữa, không mũi tên (rê chuột vẫn xổ menu con); mục đang mở chữ đậm + vạch 3px `--accent`. Khách thấy nút "Bắt đầu học" `variant="primary"`.
- **Ít chữ:** mô tả đầu trang một câu ngắn; thẻ chỉ có tên + tối đa một dòng phụ, không nhắc lại số liệu đã có chỗ khác, không chữ “Mở / Xem chi tiết” cạnh mũi tên. Phần giải thích dài đặt trong `InfoList` (hỏi đáp thu gọn) ở cuối trang, không bày sẵn thành bài viết.
- **Trang chủ** (`page.tsx`, `styles/pages/home.css`): hero `.home-hero` → chọn nội dung học (4 thẻ, hình minh hoạ là chính nội dung học thu nhỏ) → công cụ → câu hỏi thường gặp.
- **Ngữ pháp** (`components/grammar/`): mục lục = cột trái chọn trình độ / chương, bên phải chỉ danh sách tên bài của nhóm đang chọn (nhóm lưu ở neo địa chỉ `#a1`, `#chuong-verben`). Trang bài = một cột chữ, không đóng khung từng khối; bài tập hiện mỗi lần một câu. Cuối trang có danh sách chữ “Bài cùng chương”. Title trên Google nằm riêng ở `content/grammar/seo-titles.ts` (≤ 58 ký tự), không phải tên bài trên trang.
- **Thẻ chính** (`BigCard primary`): nền `--band` đặc, chữ trắng — điểm nhấn duy nhất của trang tổng quan.
- **Thanh dưới điện thoại**: nền `--card`, mục đang mở = chữ đậm + vạch `--accent` ở mép trên.
- **Footer** (`SiteFooter`): khối `.site-footer-panel` nền `--band` bo góc: câu thương hiệu, link app / tiện ích, rồi một dòng liên kết thông tin/pháp lý + bản quyền.

## App mobile (`mobile/`)

App dùng chung ngôn ngữ thiết kế với web; đổi token ở `tokens.css` thì đổi theo trong `mobile/src/lib/theme.ts`.

- **Thanh trên cùng** (`BrandBar`) cùng màu nền trang, chỉ có logo, Exp, chuông; chuỗi ngày chỉ hiện khi > 0.
- **Đầu màn** (`PageHeader`): tiêu đề lớn + tối đa một câu, không ô icon, không đường kẻ.
- **Khối xanh đậm** (`BAND`): mỗi màn nhiều nhất một khối, dành cho hành động chính (ôn từ đến hạn, Thi thử).
- **Danh sách** (`Section` + `Row`): biểu tượng nét một màu xanh, không ô màu; chỉ thêm dòng phụ khi tên chưa đủ rõ; số 0 thì không hiện.
