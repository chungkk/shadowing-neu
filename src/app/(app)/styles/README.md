# Giao diện web HalloVN — mọi CSS nằm ở đây

`src/app/(app)/globals.css` chỉ là danh sách `@import`, không chứa rule nào.
Toàn bộ style nằm trong thư mục này, mỗi file một việc.
Màu, chữ và quy ước thị giác được mô tả ở [DESIGN.md](../../../../DESIGN.md).

```
styles/
├── foundation/          NỀN TẢNG — sửa ở đây thì đổi toàn site
│   ├── tokens.css         biến màu sáng/tối, bo góc, bóng, màu khu vực (data-sec)
│   ├── tailwind-theme.css nối biến → class Tailwind (bg-card, text-muted…)
│   └── base.css           thẻ HTML gốc: html, body, h1–h3, a, focus
├── themes/              CHỦ ĐỀ — chỉ ghi đè biến
│   ├── fahrschule.css     màn làm bài Lái xe (luôn sáng)
│   ├── admin.css          khu quản trị /admin kiểu Flat Able (.theme-admin)
│   └── noel.css           mùa Noel (bật/tắt ở src/lib/theme.ts)
├── components/          THÀNH PHẦN DÙNG CHUNG — dùng ở nhiều màn
│   ├── surface.css        .card .tile .surface .hero (+ .cover .nhan cũ)
│   ├── typography.css     .label .display .lead .page .page-title .section-title
│   ├── button.css         .btn và mọi biến thể
│   ├── tint.css           .icon-bubble .tint-* .sound-mark
│   ├── form.css           .input .input-group .field .check
│   ├── badge-chip.css     .pill .badge-* .chip
│   ├── tabs.css           .tabs .tabs-line .tab
│   ├── overlay.css        .dialog .popover .menu-*
│   ├── feedback.css       .toast-* .alert-*
│   ├── data.css           .table .progress .stat .empty .skeleton kbd
│   ├── points.css         hiệu ứng điểm/Exp .pt-* .points-*
│   └── mascot.css         linh vật .mascot-*
├── motion/animations.css  keyframes dùng chung, .rise-in .sheet-* .shake, nhịp chuyển trang, .nav-progress
├── layout/shell.css       khung trang: lề thanh chia sẻ, ẩn bottom-nav ở màn học/thi
└── pages/               MỖI MÀN MỘT FILE
    ├── home.css               Trang chủ                 .home-*
    ├── lesson-transcript.css  Bài học › transcript      .lesson .trow-*
    ├── lesson-dictation.css   Bài học › chính tả        .dict-*
    ├── lesson-focus.css       Bài học › tập trung       html[data-focus]
    ├── lesson-word-popup.css  Bài học › tra từ          .word-*
    ├── quiz.css               Câu hỏi Lái xe / LiD      .quiz-*
    ├── laixe-sim.css          Lái xe › thi kiểu thật    .laixe-sim .sim-*
    ├── auth.css               Đăng nhập / đăng ký       .auth-* .social-btn
    ├── settings.css           Cài đặt                   .settings-*
    ├── stats.css              Thành tích                .stats-*
    ├── leaderboard.css        Bảng xếp hạng             .g-rank-*
    ├── info.css               Thông tin & pháp lý       .info-page .faq-* .legal-*
    ├── blog.css               Bài viết Góc tiếng Đức    .blog-*
    ├── admin.css              Quản trị /admin           .admin-*
    └── mau-thu.css            Cẩm nang › mẫu thư        .mau-thu-*
```

## Quy tắc sửa — làm theo thứ tự này

1. **Muốn đổi gì thì tìm đúng tầng:**
   | Muốn đổi | Sửa file |
   |---|---|
   | Một màu, độ bo góc hay bóng ở **mọi nơi** | `foundation/tokens.css` (nhớ sửa cả khối sáng `:root` lẫn khối tối `[data-theme="dark"]`) |
   | Hình dạng của **một loại thành phần** ở mọi màn (nút, ô nhập, popup…) | file tương ứng trong `components/` |
   | Chỉ **một màn** | file của màn đó trong `pages/` |
   | Một chủ đề riêng (Lái xe, Admin, Noel) | `themes/` |
2. **Mỗi lần sửa chỉ đụng một file**, kiểm tra trên trình duyệt (sáng + tối, điện thoại + máy tính) rồi mới sang file tiếp theo.
3. **Không thêm mã màu mới** (`#16a34a`…) vào `components/` và `pages/`. Vài mã cũ còn sót, gặp đâu thì dọn đó. Dùng biến `var(--accent)`, `var(--line)`… Cần màu mới thì thêm biến vào `tokens.css` (cả sáng lẫn tối) rồi map trong `tailwind-theme.css` nếu muốn dùng làm class Tailwind.
   Ngoại lệ: `themes/` và các màu mô phỏng phần mềm thi trong `pages/laixe-sim.css` (đã gom thành biến `--sim-*`).
4. **Class trong `pages/` phải có tiền tố riêng của màn** (`.quiz-`, `.settings-`, `.dict-`…). Không viết đè trực tiếp `.btn`, `.card` trong file màn. Cần biến thể cho màn thì đặt class mới (`.quiz-option`) hoặc dùng utility Tailwind ngay trong JSX.
5. **Rule thành phần bọc trong `@layer components { … }`.** Keyframes và hiệu ứng chuyển động để ngoài layer, như các file hiện có.
6. **Có animation thì phải tắt được.** Thêm `@media (prefers-reduced-motion: reduce)` ngay trong cùng file, đặt sau rule gốc.
7. **Thêm màn mới:** tạo `pages/<tên-màn>.css`, thêm dòng `@import` vào **nhóm 1** trong `globals.css`, rồi thêm một dòng vào bảng ở trên.
   **Thêm thành phần dùng chung mới:** tạo `components/<tên>.css`, import vào **nhóm 4**.
8. **Trong JSX, nút dùng component** `<Button>` / `<ButtonLink>` / `<IconButton>` từ [src/components/ui/Button.tsx](../../../components/ui/Button.tsx), không viết tay `className="btn btn-primary"`. Thêm biến thể nút: thêm class `.btn-<tên>` vào `components/button.css`, rồi thêm một dòng vào `buttonVariants`.
9. Đổi quy ước thị giác (màu mới, vai trò màu, kiểu thành phần) thì **cập nhật DESIGN.md** trong cùng lần sửa.

## Vì sao `pages/` đứng đầu và `noel.css` đứng trước tokens

Thứ tự `@import` trong `globals.css` chính là thứ tự cascade, nên đừng đảo các nhóm:

- **`pages/` nạp trước `components/`:** khi một phần tử vừa có class màn vừa có class thành phần và hai class bằng độ ưu tiên, class thành phần sẽ thắng. Nhờ vậy file màn không vô tình phá giao diện chung. Muốn màn ghi đè thì tăng độ ưu tiên có chủ đích (`.word-sheet.dialog`) hoặc dùng utility Tailwind.
- **`themes/noel.css` nạp trước `foundation/tokens.css`:** `:root[data-season="noel"]` và `:root[data-theme="dark"]` có cùng độ ưu tiên. Nếu Noel nạp sau, biến của Noel bản sáng sẽ đè lên chế độ tối.
- **Trong cùng một nhóm, thứ tự file không quan trọng**, vì mỗi file chỉ dùng class của riêng nó (quy tắc 4).

## Tìm nhanh class nằm ở đâu

```sh
grep -rn "\.ten-class" "src/app/(app)/styles"
```
