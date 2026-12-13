import type { Metadata } from "next";
import type { Deck, DeckTopic } from "@/lib/decks";

type PageMetaInput = {
  /** Tiêu đề trang (template của layout tự thêm tên thương hiệu); dùng `absolute` khi đã tự ghi tên thương hiệu */
  title: string | { absolute: string };
  description: string;
  /** Đường dẫn tương đối, vd "/tieng-duc" — metadataBase của layout ghép thành URL đầy đủ */
  path: string;
  image?: { url: string; width?: number; height?: number; alt?: string };
  type?: "website" | "article" | "video.other";
};

/**
 * Metadata SEO chung cho trang công khai: canonical + Open Graph + Twitter.
 * openGraph của trang THAY HẲN openGraph của layout (gộp nông) → ghi lại siteName / locale.
 * Không ghi og:title / og:description: Next tự lấy từ title (đã qua template, có tên thương hiệu) và description.
 */
/** Ảnh chia sẻ mặc định (src/app/og/hoc-tieng-duc.png): openGraph của trang thay hẳn của layout nên opengraph-image.tsx không được kế thừa */
export const DEFAULT_OG_IMAGE = {
  url: "/og/hoc-tieng-duc.png",
  width: 1200,
  height: 630,
  alt: "HalloVN – Học tiếng Đức, thi lái xe & Leben in Deutschland cho người Việt",
};

export function pageMeta({ title, description, path, image, type = "website" }: PageMetaInput): Metadata {
  const img = image ?? DEFAULT_OG_IMAGE;
  return {
    title,
    description: clip(description), // Google cắt mô tả sau ~160 ký tự
    alternates: { canonical: path },
    openGraph: { type, url: path, siteName: "HalloVN", locale: "vi_VN", images: [img] },
    twitter: { card: "summary_large_image", images: [img.url] },
  };
}

/** Ảnh thumbnail YouTube (hqdefault luôn có, 480×360) */
export const youtubeThumb = (videoId: string, alt?: string) => ({ url: `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`, width: 480, height: 360, alt });

/** Cắt mô tả về ≤160 ký tự (gọn một dòng) ở ranh giới từ, cắt thì thêm "…" */
export function clip(text: string, max = 160) {
  const t = text.replace(/\s+/g, " ").trim();
  if (t.length <= max) return t;
  const cut = t.slice(0, max); // dư 1 ký tự để biết từ cuối có trọn không
  const end = cut.lastIndexOf(" ");
  return `${cut.slice(0, end > max * 0.6 ? end : max - 1).replace(/[\s,:;–-]+$/, "")}…`;
}

/** Metadata trang 1 bộ từ (/vocab/decks/<slug>) hoặc 1 chủ đề trong bộ (/vocab/decks/<slug>/<chủ đề>) */
export function deckMeta(deck: Pick<Deck, "slug" | "title" | "description" | "level" | "words">, topic?: DeckTopic): Metadata {
  const name = deck.level && !deck.title.includes(deck.level) ? `${deck.title} ${deck.level}` : deck.title;
  if (topic) {
    return {
      ...pageMeta({
        title: `${topic.title} – ${name}`,
        description: clip(
          `Học từ vựng tiếng Đức chủ đề “${topic.title}” trong bộ ${name}: nghĩa tiếng Việt, phát âm, der die das, câu ví dụ và ôn lặp lại ngắt quãng. Miễn phí.`,
        ),
        path: `/vocab/decks/${deck.slug}`,
      }),
      robots: { index: false, follow: true },
    };
  }
  return pageMeta({
    title: `${name} – ${deck.words.length.toLocaleString("vi-VN")} từ kèm nghĩa tiếng Việt`,
    description: clip(deck.description || `Học ${deck.words.length} từ vựng tiếng Đức ${name} kèm nghĩa tiếng Việt, phát âm, câu ví dụ và ôn lặp lại ngắt quãng.`),
    path: `/vocab/decks/${deck.slug}`,
  });
}

/** Đoạn "rác" hay gặp trong tên video YouTube (tên kênh, "mit Untertiteln", số tập…) — bỏ khỏi tiêu đề SEO */
const VIDEO_TITLE_NOISE =
  /^(deutsch lernen mit videos|mit( deutschen)? untertiteln|deutsche untertitel|dw deutsch lernen|deutsch im job|easy german( \d+)?|deine märchenwelt|[abc][12]|dw reporter)$/i;

/**
 * Tên video gọn cho <title> / mô tả: bỏ các đoạn rác giữa dấu "|", cắt ở ranh giới từ ≤ max ký tự.
 * "Deutsch lernen mit Videos | Winnetou: zwischen Kult und Kritik | mit deutschen Untertiteln" → "Winnetou: zwischen Kult und Kritik"
 */
export function shortVideoTitle(title: string, max = 60) {
  const parts = title.split(/\s+\|\s+/).map((p) => p.trim()).filter((p) => p && !VIDEO_TITLE_NOISE.test(p));
  const t = (parts.length ? parts.join(" – ") : title).replace(/\s+/g, " ").trim();
  if (t.length <= max) return t;
  const cut = t.slice(0, max - 1);
  return `${cut.slice(0, cut.lastIndexOf(" ") > max * 0.6 ? cut.lastIndexOf(" ") : cut.length).replace(/[\s,:;–-]+$/, "")}…`;
}
