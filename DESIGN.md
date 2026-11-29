# HalloVN · Design System (Monochrome Editorial + Emerald Green)

Phong cách: **Trắng & Đen tối giản, sắc nét, pha xanh lá Emerald** — lấy cảm hứng từ độ tinh xảo của Linear, sự rõ ràng của Notion và sự thân thiện của Duolingo.
Người dùng là người Việt đang học tiếng Đức, ôn thi bằng lái (Führerschein) và ôn thi nhập tịch (Leben in Deutschland) — cần độ tương phản chữ cao nhất trên cả điện thoại và máy tính.

Code thật: `src/app/(app)/styles/` (token · thành phần · từng màn — quy tắc sửa ở `styles/README.md`; `globals.css` chỉ import), `src/lib/theme.ts` (Sáng mặc định · Đổi Tối qua `ThemeToggle`), `src/components/PageHeader.tsx`, `src/components/Sidebar.tsx`.

---

## 1. Hệ màu (Trắng – Đen + Xanh lá Emerald)

Mặc định giao diện **Sáng (Trắng & Đen)**, có nút chuyển sang chế độ **Tối (Đen Obsidian & Trắng)** ở góc trên cùng:

| Vai trò | Token | Sáng (Light - Mặc định) | Tối (Dark) | Dùng cho |
|---|---|---|---|---|
| Nền chính | `--background` | `#FAFAFA` | `#09090B` | nền toàn trang |
| Bề mặt phụ trắng | `--sidebar` | `#FFFFFF` | `#111113` | hero trang chủ, trang 404, khung Admin (header/subnav/bottom nav/footer dùng `--background`, xem mục 5) |
| Bề mặt thẻ | `--card` | `#FFFFFF` | `#141417` | card, tile, khung bài học |
| Bề mặt phụ / hover | `--card-2` · `--card-hover` | `#F4F4F5` | `#1C1C21` | trạng thái hover thẻ, `.surface`, header bảng |
| Lớp nổi (Popup / Dialog) | `--raised` | `#FFFFFF` | `#18181C` | `.dialog`, `.popover`, `.auth-card` |
| Viền mảnh | `--line` · `--border` | `#E4E4E7` / `#D4D4D8` | `#27272A` / `#2E2E35` | đường kẻ phân cách, viền card/nút/input |
| Chữ chính (Đen / Trắng) | `--foreground` | `#09090B` | `#FAFAFA` | tiêu đề, nội dung học, nút đen `.btn-ink` |
| Chữ phụ | `--muted` | `#52525B` | `#A1A1AA` | mô tả, metadata, bản dịch phụ |
| Nhấn chính (Xanh lá Emerald) | `--accent` · `-text` · `--on-accent` | `#16A34A` / `#15803D` / `#FFFFFF` | `#22C55E` / `#4ADE80` / `#052010` | thương hiệu `HalloVN`, tiến độ, link, focus, đúng; `.btn-primary` tô `--accent-dark` (riêng `.theme-fahrschule` tô `--accent`) |
| Nhấn "phòng thi" (Lái xe + LiD) | `--accent` trong `[data-sec="laixe"\|"lid"]` | `#1E40AF` / nền `#1E3A8A` | `#7EA3FF` / `#A8C0FF` | thay xanh lá trong mọi trang Lái xe & LiD: nút chính, link, ô biểu tượng đầu trang, thẻ "Thi thử"; `--ok` (đúng) vẫn xanh lá |
| Dải khung trang | `--band` · `--band-deep` · `--band-accent` · `--foot` | Đức/mặc định `#166534` · vạch `#86EFAC`; Lái xe & LiD `#1E3A8A` · vạch `#FCD34D` (Lái xe) / `#FDBA74` (LiD) | `#0F3D24` / `#172554` | header, tab con, footer, thẻ chính; đọc khu vực từ `<main data-sec>` |
| Cảnh báo / Hạng lái xe | `--gold` · `--amber` | `#D97706` / `#92400E` | `#FBBF24` / `#FCD34D` | nhãn hạng lái xe, cảnh báo nhẹ, chuỗi ngày |
| Nhãn LiD / Ghi âm | `--coral` · `--coral-text` | `#EA580C` / `#C2410C` | `#FB923C` / `#FDBA74` | nhãn Leben in DE; nút ghi âm `.btn-record` tô `--coral-dark` |
| Cao cấp (C1–C2) & Cách | `--grape` · `--grape-text` | `#7C3AED` / `#6D28D9` | `#A78BFA` / `#C4B5FD` | nhãn C1–C2, Akkusativ |
| Nguy hiểm / Lỗi | `--red` · `--red-dark` | `#DC2626` / `#B91C1C` | `#F87171` / `#DC2626` | câu sai, xóa, lỗi, đang ghi âm |

---

## 2. Typography & Bề mặt

- **UI & Tiêu đề:** **Manrope** (`--font-body`, hỗ trợ đầy đủ dấu tiếng Việt & tiếng Đức) + **Geist Mono** (`--font-geist-mono` + `tabular-nums`).
- **Phẳng & sắc nét:** Phân tầng bằng độ trắng/đen và viền mảnh `1px`, chỉ dùng bóng đổ nhẹ cho lớp nổi thật sự (`.dialog`, `.popover`, `.toast`).
- **Linh vật (`Mascot`):** Tắc kè hoa đeo tai nghe (`src/components/Mascot.tsx`) giữ nguyên vai trò linh vật ở logo, trang chủ, đầu trang tổng quan, popup mời đăng nhập, thông báo trống, loading, error và 404.

---

## 3. Popup & Thông báo chuẩn

- **`.dialog-backdrop` + `.dialog`**: nền mờ tối trung tính + blur, bo góc lớn (`20px`), hỗ trợ bottom-sheet trên mobile và modal căn giữa trên desktop.
- **`.popover`**: bề mặt `--raised`, viền `--border`, bóng `--shadow-md` (menu tài khoản, chuông thông báo `ReminderBell`).
- **`.alert` (`.alert-info`, `.alert-ok`, `.alert-warn`, `.alert-err`)**: viền mảnh + thanh nhấn `3px` bên trái giúp quét nhanh trạng thái. `.alert-info` trung tính (nền `--card-2`, thanh `--foreground`), không dùng xanh lá.
- **`.toast`**: thanh nổi độ tương phản cao (`--foreground` / `--background` hoặc xanh lá/đỏ ngữ nghĩa).

---

## 4. Màn đặc biệt được bảo toàn

- **`.theme-fahrschule`** (màn câu hỏi & thi thử Lái xe): giữ giao diện sáng mô phỏng phần mềm thi lý thuyết thật, đồng bộ xanh lá & đen sắc nét.

---

## 5. Khung trang (dải màu theo khu vực)

Ba tầng tách bạch: **dải màu trên** (header + tab con) · **body sáng** · **footer tối**.

- **Bản sắc hai nhóm:** Tiếng Đức (và trang chủ, thuyết minh, cài đặt…) = xanh lá đậm, học vui qua video. Lái xe + Leben in DE = navy "phòng thi", giống nhau hoàn toàn, chỉ khác vạch nhấn (vàng / cam). Body trang thi nền xám xanh `#F3F5F9`.
- **`.on-band`** (`styles/layout/shell.css`): vùng luôn tối, dùng bộ token tối + bề mặt trong suốt trắng; `--accent` = `--band-accent`. Popover mở từ header theo giao diện tối.
- **Header** (`src/app/(app)/layout.tsx`): `.site-header` nền `--band`, cao 56px (`h-14`), sticky — thành phần sticky bên dưới dùng `top-14`. Logo = linh vật + `Hallo`**`VN`** (VN màu vạch nhấn). Menu chính chỉ chữ; mục đang mở chữ trắng đậm + vạch 3px `--band-accent` sát mép dưới. Khách thấy nút trắng `variant="inverse"` "Bắt đầu học".
- **Tab con** (`DeutschSubnav`): `.site-subnav` nền `--band-deep`, chữ 13px cao 44px; tab đang mở chữ trắng + vạch `--band-accent`.
- **Thẻ chính** (`BigCard primary`): nền `--band` đặc, chữ trắng — điểm nhấn duy nhất của trang tổng quan.
- **Thanh dưới điện thoại**: nền sáng, mục đang mở = chữ đậm + vạch `--band` ở mép trên.
- **Footer** (`SiteFooter`): `.site-footer` nền `--foot` (gần đen pha màu khu vực): wordmark + một câu giới thiệu, rồi một dòng liên kết thông tin/pháp lý + bản quyền.
