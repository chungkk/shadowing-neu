import type { CSSProperties } from "react";
import { coverEmojis, emojiSrc, type BlogKind, type BlogPost } from "@/lib/blog-meta";

/** Hình dùng khi bài chưa chọn hình */
const KIND_EMOJI: Record<BlogKind, string> = { "cum-tu": "💬", "phan-biet": "🧩", "tu-nho": "🔍", "tinh-huong": "👋", "loi-hay-gap": "💡" };

/** Cỡ chữ (% bề ngang bìa) để từ dài nhất vẫn nằm gọn trong `room`% */
function fontSize(text: string, room: number, max: number) {
  const longest = Math.max(1, ...text.split(/[\s-]+/).map((w) => w.length));
  const cap = text.length > 30 ? max * 0.55 : text.length > 14 ? max * 0.75 : max;
  return `${Math.min(cap, room / (longest * 0.6)).toFixed(2)}cqw`;
}

/** Ảnh bìa của bài: cụm tiếng Đức + hình 3D trên nền màu theo dạng bài. Chỉ để trang trí, tiêu đề luôn đứng cạnh */
export default function BlogCover({ post, eager = false, className = "" }: { post: Pick<BlogPost, "kind" | "title" | "cover">; eager?: boolean; className?: string }) {
  const text = post.cover?.text || post.title;
  const sides = text.split("|").map((s) => s.trim()).filter(Boolean).slice(0, 2);
  const emojis = coverEmojis(post.cover?.emoji ?? "");
  if (!emojis.length) emojis.push(KIND_EMOJI[post.kind]);
  const pair = sides.length === 2;
  // Hai vế cùng một cỡ chữ
  const size = pair ? sides.map((s) => fontSize(s, 40, 12)).sort((a, b) => parseFloat(a) - parseFloat(b))[0] : fontSize(text, 48, 15);
  return (
    <span aria-hidden className={`blog-cover ${className}`} data-kind={post.kind} data-pair={pair || undefined}>
      {(pair ? sides : [text]).map((s, i) => (
        <span key={i} className="blog-cover-side" style={{ "--cover-size": size } as CSSProperties}>
          <span className="blog-cover-text">{s}</span>
          {emojis[i] && (
            // eslint-disable-next-line @next/next/no-img-element -- hình tĩnh 160px đã nén sẵn
            <img src={emojiSrc(emojis[i])} alt="" width={160} height={160} loading={eager ? "eager" : "lazy"} className="blog-cover-img" />
          )}
        </span>
      ))}
    </span>
  );
}
