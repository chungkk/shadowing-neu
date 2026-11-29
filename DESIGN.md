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

## 5. Khung trang (tối giản)

- **Header** (`src/app/(app)/layout.tsx`): 1 dòng cao 56px (`h-14`) ở mọi kích thước — thành phần sticky bên dưới dùng `top-14` / `100dvh-3.5rem`, nền `--background` mờ, viền dưới 1px. Logo = linh vật nhỏ + chữ `Hallo`**`VN`** (VN màu `--accent-text`, không pill). Menu chính chỉ có chữ, không icon; mục đang mở in đậm + gạch chân 2px màu `--accent`. Nút giao diện sáng/tối là icon trơn, tài khoản chỉ hiện avatar (lời chào & tên nằm trong menu).
- **Tab con** (`DeutschSubnav`): dòng chữ 13px cao 44px, không icon, không nền; tab đang mở gạch chân `--foreground`.
- **Thanh dưới điện thoại**: icon + chữ, mục đang mở = chữ đậm + vạch `--accent` ngắn ở mép trên (không nền đen).
- **Footer** (`SiteFooter`): một dòng liên kết thông tin/pháp lý (Giới thiệu, Hỗ trợ, Điều khoản, Bảo mật, Impressum, Quyền riêng tư, email) + bản quyền. Lối vào sản phẩm đã có ở header nên không lặp lại.
