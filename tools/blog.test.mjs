import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { registerHooks } from "node:module";

registerHooks({
  resolve(spec, ctx, next) {
    if (spec.startsWith("@/")) spec = new URL(`../src/${spec.slice(2)}`, import.meta.url).href;
    if ((spec.startsWith(".") || spec.startsWith("file:")) && !/\.[a-z]+$/.test(spec)) {
      const base = new URL(spec, ctx.parentURL);
      const file = new URL(`${base.href}.ts`);
      spec = fs.existsSync(file) ? file.href : `${base.href}/index.ts`;
    }
    return next(spec, ctx);
  },
});
process.env.DATABASE_PATH = path.join(fs.mkdtempSync(path.join(os.tmpdir(), "hallovn-blog-test-")), "test.db");
const { BLOG_POSTS } = await import("../src/content/blog/index.ts");
const { ALL_GRAMMAR_LESSONS } = await import("../src/lib/grammar.ts");
const { parseBlogForm, toBlogForm } = await import("../src/lib/blog-form.ts");
const { stripGrammarMarkup } = await import("../src/lib/grammar-markup.ts");
const blog = await import("../src/lib/blog.ts");
const { isBlogSlug } = await import("../src/lib/blog-routes.ts");
const { todayBerlin } = await import("../src/lib/tz.ts");
const cm = await import("../src/lib/blog-comments.ts");
const db = await import("../src/lib/db.ts");
const { dbConn } = db;

test("mỗi bài đủ phần, đúng độ dài SEO, không trùng địa chỉ và tiêu đề", () => {
  assert.equal(new Set(BLOG_POSTS.map((p) => p.slug)).size, BLOG_POSTS.length);
  assert.equal(new Set(BLOG_POSTS.map((p) => p.seoTitle)).size, BLOG_POSTS.length);
  for (const p of BLOG_POSTS) {
    assert.match(p.slug, /^[a-z0-9-]+$/);
    assert.ok(p.seoTitle.length <= 58, `${p.slug}: tiêu đề ${p.seoTitle.length} ký tự`);
    assert.ok(p.description.length >= 90 && p.description.length <= 160, `${p.slug}: mô tả ${p.description.length} ký tự`);
    assert.match(p.published, /^\d{4}-\d{2}-\d{2}$/);
    assert.ok(p.updated >= p.published, p.slug);
    const emojis = blog.coverEmojis(p.cover.emoji);
    assert.equal(emojis.length, p.cover.text.split("|").length, `${p.slug}: mỗi vế trên bìa một hình`);
    for (const e of emojis) assert.ok(fs.existsSync(new URL(`../public${blog.emojiSrc(e)}`, import.meta.url)), `${p.slug}: không có hình ${e}`);
    assert.ok(p.sections.length >= 3 && p.quiz.length >= 3 && p.links.length >= 1, p.slug);
    assert.equal(new Set(p.sections.map((s) => s.id)).size, p.sections.length, p.slug);
    for (const q of p.quiz) assert.ok(q.answer >= 0 && q.answer < q.options.length, `${p.slug}: ${q.question}`);
  }
});

test("bài hẹn ngày: chưa tới ngày thì không hiện ở đâu, mỗi bài chỉ link sang bài đăng trước nó", () => {
  const day = new Map(BLOG_POSTS.map((p) => [`/blog/${p.slug}`, p.published]));
  for (const p of BLOG_POSTS) for (const [, h] of JSON.stringify(p).matchAll(/(\/blog\/[a-z0-9-]+)/g)) assert.ok(day.get(h) <= p.published, `${p.slug} → ${h}`);
  const later = { ...BLOG_POSTS[0], slug: "hen-ngay", published: "2999-01-01", updated: "2999-01-01" };
  blog.saveStoredPost(later, "published");
  assert.equal(blog.getBlogPost("hen-ngay"), null);
  assert.ok(!blog.listBlogPosts().some((p) => p.slug === "hen-ngay"));
  assert.ok(blog.isScheduled(blog.getStoredPost("hen-ngay")));
  dbConn().prepare("DELETE FROM blog_posts WHERE slug = 'hen-ngay'").run();
  assert.equal(todayBerlin(new Date("2026-12-29T23:30:00Z")), "2026-12-30");
});

test("link nội bộ sang bài blog và ngữ pháp đều có thật", () => {
  const known = new Set([...BLOG_POSTS.map((p) => `/blog/${p.slug}`), ...ALL_GRAMMAR_LESSONS.map((l) => `/ngu-phap/${l.slug}`)]);
  for (const p of BLOG_POSTS)
    for (const l of p.links) if (/^\/(blog|ngu-phap)\//.test(l.href)) assert.ok(known.has(l.href) && l.href !== `/blog/${p.slug}`, `${p.slug}: ${l.href}`);
});


test("mở bài có sẵn trong trình soạn rồi lưu lại thì không mất gì", () => {
  for (const p of BLOG_POSTS) {
    const { post, errors } = parseBlogForm(toBlogForm(p, "Lisa"));
    assert.deepEqual(errors, [], p.slug);
    assert.deepEqual({ ...post, published: p.published, updated: p.updated }, { ...p, author: "Lisa" });
  }
});

test("mọi loại khối đọc đúng, viết sai thì báo lỗi", () => {
  const base = { ...toBlogForm(BLOG_POSTS[0], ""), mistakes: "", quiz: "", links: "" };
  const body = "## Một\n\n### Các bước\n1. A | B | C.\n2. D | E\n\n!sosanh L | R\n- a | b\n- c |\n\n!congthuc T | F\n\n### Bảng\n| x | y |\n|---|---|\n| 1 | 2 |\n\n- p\n- q\n\n## Một\n\nchữ\nhai dòng";
  const { post, errors } = parseBlogForm({ ...base, body });
  assert.deepEqual(errors, []);
  assert.deepEqual(post.sections.map((s) => s.id), ["mot", "mot-2"]);
  assert.deepEqual(post.sections[0].blocks.map((b) => b.type), ["steps", "compare", "rule", "table", "list"]);
  assert.deepEqual(post.sections[0].blocks[1].leftItems, ["a", "c"]);
  assert.deepEqual(post.sections[0].blocks[3].rows, [["1", "2"]]);
  for (const bad of ["không có mục", "## A", "## A\n\n> chỉ có câu Đức", "## A\n\n!la gì", "## A\n\n| a | b |\n| 1 |"]) assert.ok(parseBlogForm({ ...base, body: bad }).errors.length, bad);
  assert.ok(parseBlogForm({ ...base, quiz: "Hỏi?\n- a\n- b\n= vì" }).errors.length);
  assert.ok(parseBlogForm({ ...base, links: "https://evil.example | x" }).errors.length);
  assert.ok(parseBlogForm({ ...base, links: "//evil.example | x" }).errors.length);
});

test("bỏ định dạng gồm cả link (để đọc thành tiếng)", () => {
  assert.equal(stripGrammarMarkup("Xem **{dat:mir}** ở [bài *này*](/ngu-phap/x)."), "Xem mir ở bài này.");
});

test("bài trong DB thay bài trong mã nguồn; nháp và đã xoá thì không hiện", () => {
  const p = BLOG_POSTS[0];
  const today = todayBerlin();
  assert.equal(blog.listBlogSummaries().length, BLOG_POSTS.filter((x) => x.published <= today).length);
  const live = BLOG_POSTS.filter((x) => x.published <= "2026-12-27");
  assert.ok(live.length >= 3);
  blog.saveStoredPost({ ...p, title: "Tên mới" }, "published");
  assert.equal(blog.getBlogPost(p.slug).title, "Tên mới");
  blog.saveStoredPost({ ...p, slug: "bai-nhap", published: "", updated: "" }, "draft");
  assert.equal(blog.getBlogPost("bai-nhap"), null);
  assert.equal(blog.getStoredPost("bai-nhap").status, "draft");
  blog.deleteStoredPost(BLOG_POSTS[1].slug);
  assert.equal(blog.getStoredPost(BLOG_POSTS[1].slug), null);
  assert.ok(blog.blogSlugTaken(BLOG_POSTS[1].slug));
  blog.saveStoredPost({ ...p, slug: "hen-proxy", published: "2999-01-01" }, "published");
  assert.equal(isBlogSlug("hen-proxy"), false);
  assert.deepEqual([p.slug, "bai-nhap", BLOG_POSTS[1].slug, "la"].map(isBlogSlug), [true, false, false, false]);
  assert.ok(blog.postsLinkingTo("/ngu-phap/tieu-tu-va-tieu-tu-tinh-thai-modalpartikel").some((x) => x.slug === p.slug));
});

test("bình luận: chờ duyệt chỉ người viết thấy, xoá tài khoản thì xoá chữ và tên", () => {
  const user = (n) => db.createUser({ email: `${n}@example.com`, name: n, passwordHash: "x", role: "user" });
  const [a, b] = [user("An"), user("Binh")];
  const add = (userId, body, parentId = null, status = "visible") => cm.addComment({ slug: "s", userId, parentId, body, status });
  const root = add(a, "gốc của An");
  assert.equal(add(a, "gốc của An"), null); // bấm hai lần
  add(b, "Binh trả lời", root);
  add(a, "An trả lời", root);
  const wait = add(b, "có link", null, "pending");
  const shown = (viewer) => cm.commentThreads("s", viewer).map((t) => [t.body, t.replies.map((r) => r.body)]);
  assert.deepEqual(shown(null), [["gốc của An", ["Binh trả lời", "An trả lời"]]]);
  assert.equal(shown(b).length, 2);
  assert.equal(shown(a).length, 1);
  assert.equal(db.adminSidebarCounts().pendingComments, 1);
  cm.setCommentStatus(wait, "hidden");
  assert.equal(shown(b).length, 1);

  assert.equal(db.exportUserData(a).blogComments.length, 2);
  db.deleteUser(a);
  const [t] = cm.commentThreads("s", null);
  assert.deepEqual([t.status, t.body, t.userName, t.replies.map((r) => r.body)], ["removed", "", "", ["Binh trả lời"]]);
  cm.deleteComment(t.replies[0].id); // câu trả lời cuối → dọn cả chỗ trống
  assert.deepEqual(shown(null), []);
  assert.equal(cm.getComment(root), null);
});

test("link rút gọn cũng chờ duyệt, câu thường thì không; tên giả tác giả bị ghi rõ", () => {
  for (const s of ["https://a.b", "bit.ly/abc", "discord.gg/x1", "shop.eu", "mua ở abc.com"]) assert.ok(cm.hasLink(s), s);
  for (const s of ["z.B. so", "Hay quá...cảm ơn", "ngày 27.12.2026", "der/die/das", "A2.Mình học"]) assert.ok(!cm.hasLink(s), s);
  for (const n of ["Lisa", "l i s a", "Lisa ✔", "Hallo VN", "Admin1"]) assert.match(cm.publicName(n, false), /người đọc/, n);
  assert.equal(cm.publicName("Lisa", true), "Lisa");
  assert.equal(cm.publicName("Lisa Nguyen", false), "Lisa Nguyen");
});

const rt = await import("../src/lib/blog-ratings.ts");
test("chấm sao: mỗi người một lượt, chấm lại thì thay, đăng nhập thì gộp lượt khách, xoá tài khoản thì mất lượt", () => {
  const id = db.createUser({ email: "sao@example.com", name: "Sao", passwordHash: "x", role: "user" });
  const guest = rt.guestVoter("123e4567-e89b-12d3-a456-426614174000");
  assert.equal(rt.guestVoter("u:1"), null);
  assert.deepEqual(rt.ratingOf("r"), { avg: 0, count: 0 });
  const save = (userId, g, stars) => rt.saveRating({ slug: "r", userId, guest: g, stars });
  save(null, guest, 2);
  save(null, guest, 4);
  assert.deepEqual(rt.ratingOf("r"), { avg: 4, count: 1 });
  save(id, guest, 5);
  assert.deepEqual(rt.ratingOf("r"), { avg: 5, count: 1 });
  save(null, guest, 2);
  assert.deepEqual(rt.ratingBySlug().get("r"), { avg: 3.5, count: 2 });
  assert.throws(() => save(null, guest, 6));
  assert.equal(db.exportUserData(id).blogRatings.length, 1);
  db.deleteUser(id);
  assert.deepEqual(rt.ratingOf("r"), { avg: 2, count: 1 });
});
