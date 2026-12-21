# Kho kiến thức Cẩm nang

Công cụ tải luật và viết nháp các bài giấy tờ, cư trú, học nghề, bảo hiểm, thuế… ở Đức. Trang `/cam-nang` của HalloVN đọc
thẳng `content/tro-ly/articles` và `laws`. (Server chatbot + widget nhúng từng nằm ở đây đã xoá 12/2026: chưa bao giờ chạy thật.)

```
content/tro-ly/            # KHO KIẾN THỨC (commit vào git)
├── topics.json            # 35 chủ đề cẩm nang + 67 câu hỏi hay gặp: gợi ý, điều luật, link nguồn
├── laws/                  # 216 điều luật nguyên văn từ gesetze-im-internet.de (không có bản quyền, § 5 UrhG)
├── articles/              # BÀI CỦA HALLOVN – chỗ cần cải thiện chính. 1 file = 1 chủ đề
└── official/              # (gitignore) trang cơ quan nhà nước tải về, chỉ làm tài liệu đầu vào
tools/tro-ly/
└── scripts/               # extract → fetch → draft
```

## Nguồn gốc dữ liệu
`topics.json` được rút từ bản crawl ankommly.de (`~/ankommly-crawl`), **chỉ lấy dữ kiện**: tên chủ đề,
điều luật được viện dẫn, link nguồn chính thức. Không dùng câu chữ của Ankommly. Mọi bài trong
`articles/` phải được viết mới từ luật và nguồn chính thức.

## Chạy

```bash
cd tools/tro-ly
npm install
export ANTHROPIC_API_KEY=sk-ant-...

npm run extract -- ~/ankommly-crawl   # (chỉ khi crawl lại) cập nhật topics.json
npm run fetch                          # tải luật + trang chính thức (bỏ qua file đã có; --force để tải lại)
npm run draft -- --limit 3             # Claude viết nháp 3 bài để xem chất lượng
npm run draft                          # viết các bài còn thiếu (~102 bài, ước ~10–15 $)
npm run draft -- anmeldung --force     # viết lại 1 bài
```

## Quy trình duyệt bài
1. Mở `content/tro-ly/articles/<id>.md`, đối chiếu với luật ở `laws/` và link trong `sources`.
2. Sửa nội dung, xoá khối `<!-- CẦN KIỂM TRA … -->`.
3. Đổi `status: draft` → `status: reviewed`, điền `reviewed_by`, cập nhật `updated`.

Bài `anmeldung.md` là mẫu viết tay (vẫn là `draft`, cần người duyệt).
