"use client";

import { useDeferredValue, useEffect, useMemo, useState, useTransition, type ReactNode } from "react";
import { Check, CircleAlert } from "lucide-react";
import BlogCover from "@/components/blog/BlogCover";
import BlogPostView from "@/components/blog/BlogPostView";
import { Button } from "@/components/ui/Button";
import { BLOG_LEVELS, parseBlogForm, type BlogForm } from "@/lib/blog-form";
import { BLOG_KINDS, blogWordCount, type BlogPost, type BlogStatus } from "@/lib/blog-meta";
import { slugify } from "@/lib/slug";
import { savePost, type SaveResult } from "./actions";

const BODY_HELP = `## Tiêu đề mục

Đoạn văn. Cách nhau một dòng trống. **đậm**, *nghiêng*, {dat:màu Dativ}, [chữ có link](/ngu-phap/cach-3-dativ)

> Câu tiếng Đức. | Nghĩa tiếng Việt. | ghi chú (không bắt buộc)

- ý một
- ý hai

### Tên bảng
| Cột 1 | Cột 2 |
| ô | ô |

1. bước | giải thích | ví dụ tiếng Đức

!congthuc Tên | công thức | ghi chú

!meo Tên khung
Nội dung khung. Đổi !meo thành !luuy (cảnh báo) hoặc !ghichu.

!sosanh Tên trái | Tên phải
- ý trái | ý phải`;

/** Mẹo SEO: chỉ nhắc, không chặn lưu */
function seoChecks(form: BlogForm, post: BlogPost): { ok: boolean; text: string }[] {
  const seo = post.seoTitle.length;
  const desc = post.description.length;
  const words = blogWordCount(post);
  const links = post.links.length + (JSON.stringify([post.answer, post.sections, post.mistakes]).match(/\]\(\//g)?.length ?? 0);
  const answer = post.answer.split(/\s+/).filter(Boolean).length;
  const examples = post.sections.flatMap((s) => s.blocks).reduce((n, b) => n + (b.type === "examples" ? b.items.length : 0), 0);
  return [
    { ok: seo >= 25 && seo <= 58, text: `Tiêu đề Google ${seo} ký tự (nên 25–58)` },
    { ok: desc >= 90 && desc <= 160, text: `Mô tả Google ${desc} ký tự (nên 90–160)` },
    { ok: answer >= 25 && answer <= 90, text: `Trả lời ngắn ${answer} chữ (nên 25–90, Google hay trích đoạn này)` },
    { ok: words >= 500, text: `Cả bài ${words} chữ (nên từ 500, đừng viết dài cho đủ)` },
    { ok: post.sections.length >= 3, text: `${post.sections.length} mục có tiêu đề (nên từ 3)` },
    { ok: examples >= 4, text: `${examples} câu ví dụ có nút nghe (nên từ 4)` },
    { ok: links >= 2, text: `${links} link sang trang khác trong web (nên từ 2)` },
    { ok: !!form.queryText.trim(), text: "Có từ khoá tìm câu thật trong video" },
  ];
}

function Field({ label, hint, id, children }: { label: string; hint?: ReactNode; id: string; children: ReactNode }) {
  return (
    <div className="flex min-w-0 flex-col gap-1.5">
      <label htmlFor={id} className="text-sm font-semibold text-foreground">
        {label}
      </label>
      {children}
      {hint && <p className="text-xs leading-relaxed text-muted">{hint}</p>}
    </div>
  );
}

export default function BlogEditor({ slug, initial, status }: { slug: string | null; initial: BlogForm; status: BlogStatus }) {
  const [form, setForm] = useState(initial);
  const [saved, setSaved] = useState(initial);
  const [ownSlug, setOwnSlug] = useState(false); // admin tự sửa địa chỉ → thôi tạo theo tiêu đề
  const [bump, setBump] = useState(true);
  const [result, setResult] = useState<SaveResult>({});
  const [pending, start] = useTransition();
  const dirty = JSON.stringify(form) !== JSON.stringify(saved);

  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  const set = (k: keyof BlogForm, v: string) => setForm((f) => ({ ...f, [k]: v, ...(k === "title" && slug === null && !ownSlug ? { slug: slugify(v) } : {}) }));
  const text = (k: keyof BlogForm) => ({
    id: `f-${k}`,
    value: form[k],
    onChange: (e: { target: { value: string } }) => set(k, e.target.value),
    className: "input w-full",
  });

  const deferred = useDeferredValue(form);
  const { post, errors } = useMemo(() => parseBlogForm(deferred), [deferred]);
  const checks = useMemo(() => seoChecks(deferred, post), [deferred, post]);

  const save = (to: BlogStatus) =>
    start(async () => {
      const sent = form;
      const r = await savePost(slug, sent, to, bump).catch((e: unknown) => {
        // Bài mới lưu xong thì server chuyển trang: để Next xử lý
        if (e && typeof e === "object" && "digest" in e && String(e.digest).startsWith("NEXT_REDIRECT")) throw e;
        return { errors: ["Không lưu được, kiểm tra mạng rồi thử lại. Chữ bạn viết vẫn còn đây."] };
      });
      setResult(r ?? {});
      if (r && !r.errors) setSaved(sent);
    });

  return (
    <div className="grid items-start gap-6 xl:grid-cols-2">
      <div className="card flex min-w-0 flex-col gap-5 p-4 md:p-5">
        <Field id="f-title" label="Tiêu đề" hint="Viết giống câu người ta gõ tìm, ví dụ “Doch nghĩa là gì?”.">
          <input {...text("title")} />
        </Field>
        <Field id="f-slug" label="Địa chỉ" hint={slug === null ? `hallovn.de/blog/${form.slug || "…"} · lưu rồi thì không đổi được` : "Địa chỉ đã có thì giữ nguyên để link cũ không gãy."}>
          <input
            {...text("slug")}
            readOnly={slug !== null}
            onChange={(e) => {
              setOwnSlug(true);
              set("slug", e.target.value);
            }}
          />
        </Field>
        <div className="grid gap-4 sm:grid-cols-3">
          <Field id="f-kind" label="Dạng bài">
            <select {...text("kind")}>
              {BLOG_KINDS.map((k) => (
                <option key={k.id} value={k.id}>
                  {k.label}
                </option>
              ))}
            </select>
          </Field>
          <Field id="f-level" label="Trình độ">
            <select {...text("level")}>
              {BLOG_LEVELS.map((l) => (
                <option key={l}>{l}</option>
              ))}
            </select>
          </Field>
          <Field id="f-author" label="Người viết">
            <input {...text("author")} maxLength={60} />
          </Field>
        </div>
        <div className="grid gap-4 sm:grid-cols-[2fr_1fr]">
          <Field id="f-coverText" label="Chữ trên ảnh bìa" hint="Cụm tiếng Đức ngắn. Bài phân biệt viết hai vế: kennen | wissen. Bỏ trống thì dùng tiêu đề.">
            <input {...text("coverText")} maxLength={60} />
          </Field>
          <Field id="f-coverEmoji" label="Hình trên ảnh bìa" hint="Một emoji; hai vế thì hai emoji cách nhau dấu cách.">
            <input {...text("coverEmoji")} maxLength={30} />
          </Field>
        </div>
        <Field id="f-seoTitle" label="Tiêu đề trên Google" hint="Bỏ trống thì dùng tiêu đề ở trên.">
          <input {...text("seoTitle")} />
        </Field>
        <Field id="f-description" label="Mô tả trên Google">
          <textarea {...text("description")} rows={3} />
        </Field>
        <Field id="f-answer" label="Trả lời ngắn" hint="Hiện ngay đầu bài. Trả lời thẳng câu hỏi ở tiêu đề.">
          <textarea {...text("answer")} rows={4} />
        </Field>
        <Field
          id="f-body"
          label="Nội dung"
          hint={
            <details>
              <summary className="cursor-pointer font-semibold text-link">Cách viết bảng, ví dụ, khung chữ</summary>
              <pre className="mt-2 overflow-x-auto rounded-[var(--radius)] bg-card-2 p-3 font-mono text-xs leading-relaxed whitespace-pre-wrap text-foreground">{BODY_HELP}</pre>
            </details>
          }
        >
          <textarea {...text("body")} rows={24} className="input w-full resize-y font-mono leading-relaxed" />
        </Field>
        <Field id="f-mistakes" label="Lỗi người Việt hay mắc" hint="Mỗi dòng: câu sai | câu đúng | vì sao">
          <textarea {...text("mistakes")} rows={4} />
        </Field>
        <Field id="f-quiz" label="Tự kiểm tra" hint="Mỗi câu một khối, cách nhau dòng trống: dòng câu hỏi, các dòng “- đáp án sai”, một dòng “+ đáp án đúng”, một dòng “= giải thích”.">
          <textarea {...text("quiz")} rows={8} />
        </Field>
        <Field id="f-links" label="Đọc tiếp" hint="Mỗi dòng: /ngu-phap/cach-3-dativ | chữ hiện ra">
          <textarea {...text("links")} rows={3} />
        </Field>
        <div className="grid gap-4 sm:grid-cols-[1fr_2fr]">
          <Field id="f-queryText" label="Tìm câu thật với từ" hint="Thử ở trang Tra câu trước. Bỏ trống thì không có mục này.">
            <input {...text("queryText")} />
          </Field>
          <Field id="f-queryIntro" label="Câu dẫn cho phần nghe câu thật">
            <input {...text("queryIntro")} />
          </Field>
        </div>

        <div className="sticky bottom-0 -mx-4 flex flex-col gap-3 border-t border-line bg-card px-4 py-3 md:-mx-5 md:px-5">
          {result.errors && (
            <ul role="alert" className="flex list-disc flex-col gap-1 pl-5 text-sm text-red-400">
              {result.errors.map((e) => (
                <li key={e}>{e}</li>
              ))}
            </ul>
          )}
          <div className="flex flex-wrap items-center gap-2.5">
            <Button variant="primary" disabled={pending} onClick={() => save("published")}>
              {pending ? "Đang lưu…" : status === "published" ? "Lưu" : "Đăng bài"}
            </Button>
            <Button variant="ghost" disabled={pending} onClick={() => save("draft")}>
              {status === "published" ? "Ẩn, lưu làm nháp" : "Lưu nháp"}
            </Button>
            {status === "published" && (
              <label className="inline-flex min-h-10 cursor-pointer items-center gap-2 text-sm text-foreground">
                <input type="checkbox" checked={bump} onChange={(e) => setBump(e.target.checked)} className="size-4 accent-[var(--accent)]" />
                Ghi ngày sửa là hôm nay (sửa lỗi chính tả thì bỏ chọn)
              </label>
            )}
            <span aria-live="polite" className="text-sm text-muted">
              {dirty ? "Có thay đổi chưa lưu" : result.ok}
            </span>
          </div>
        </div>
      </div>

      <div className="flex min-w-0 flex-col gap-6">
        <section aria-labelledby="kiem-seo" className="card flex flex-col gap-3 p-4 md:p-5">
          <h2 id="kiem-seo" className="text-base font-bold text-foreground">
            Kiểm tra SEO
          </h2>
          <ul className="flex flex-col gap-1.5 text-sm text-foreground">
            {checks.map((c) => (
              <li key={c.text} className="flex items-start gap-2">
                {c.ok ? <Check className="mt-0.5 size-4 shrink-0 text-ok-text" aria-label="Đạt" /> : <CircleAlert className="mt-0.5 size-4 shrink-0 text-amber" aria-label="Nên sửa" />}
                {c.text}
              </li>
            ))}
          </ul>
        </section>
        <section aria-labelledby="xem-truoc" className="card flex min-w-0 flex-col gap-5 p-4 md:p-5" data-sec="de">
          <h2 id="xem-truoc" className="text-base font-bold text-foreground">
            Xem trước
          </h2>
          {errors.length > 0 && (
            <ul className="flex list-disc flex-col gap-1 pl-5 text-sm text-amber">
              {errors.map((e, i) => (
                <li key={i}>{e}</li>
              ))}
            </ul>
          )}
          <BlogCover post={post} className="rounded-[var(--radius)]" />
          {post.title && <p className="font-display text-2xl leading-tight font-bold text-foreground">{post.title}</p>}
          <BlogPostView post={{ ...post, realQuery: { q: "", intro: "" } }} />
        </section>
      </div>
    </div>
  );
}
