import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowRight, BookOpen, ChevronDown, GraduationCap, PlayCircle } from "lucide-react";
import { getCurrentUser } from "@/lib/auth";
import { listLessons } from "@/lib/db";
import { deckMarks, getDeck, markWord, type DeckTopic } from "@/lib/decks";
import { levelCatalogPath, parseCefrLevel } from "@/lib/lesson-seo";
import { ORGANIZATION_ID, WEBSITE_ID, serializeJsonLd } from "@/lib/seo";
import { SITE_URL } from "@/lib/site";
import { lessonPath } from "@/lib/slug";
import DeckStudy from "./DeckStudy";

const ALL = "tat-ca"; // bộ không chia chủ đề → 1 "chủ đề" gồm mọi từ
const GENDER_TEXT: Record<"der" | "die" | "das", string> = {
  der: "text-link",
  die: "text-coral-text",
  das: "text-ok-text",
};
const SSR_PREVIEW_PER_TOPIC = 15;

/** Dữ liệu màn học 1 bộ từ (đọc phiên đăng nhập → đặt trong <Suspense>). topic: chủ đề mở sẵn (không có → chủ đề đầu chưa học xong) */
export default async function DeckStudyPage({ slug, topic }: { slug: string; topic?: string }) {
  const deck = getDeck(slug);
  if (!deck || (topic && !deck.topics.some((t) => t.id === topic))) notFound();
  const user = await getCurrentUser();
  const marks = deckMarks(user?.id ?? null);
  const topics: DeckTopic[] = deck.topics.length ? deck.topics : [{ id: ALL, title: deck.title, icon: "📘" }];
  const words = deck.words.map((w) => ({ ...markWord(deck, w, marks), topic: deck.topics.length ? w.topic : ALL }));
  const first = topics.find((t) => words.some((w) => w.topic === t.id && !w.learned)) ?? topics[0];

  // Thống kê giống danh từ thật trong bộ từ (render trên SSR cho người học & công cụ tìm kiếm)
  let derCount = 0;
  let dieCount = 0;
  let dasCount = 0;
  for (const w of deck.words) {
    if (w.gender === "der") derCount++;
    else if (w.gender === "die") dieCount++;
    else if (w.gender === "das") dasCount++;
  }
  const nounTotal = derCount + dieCount + dasCount;

  // Nhóm từ theo chủ đề cho bảng tra cứu SSR
  const wordsByTopic = new Map<string, typeof words>();
  for (const w of words) {
    const list = wordsByTopic.get(w.topic);
    if (list) list.push(w);
    else wordsByTopic.set(w.topic, [w]);
  }

  // Liên kết nội bộ 2 chiều: từ bộ từ vựng trình độ A1–B2 sang các bài luyện nghe video cùng trình độ
  const lv = parseCefrLevel(deck.level);
  const levelLessons = lv ? listLessons().filter((l) => l.level === lv).slice(0, 3) : [];
  const deckUrl = `${SITE_URL}/vocab/decks/${deck.slug}`;

  const jsonLd = !topic
    ? {
        "@context": "https://schema.org",
        "@graph": [
          {
            "@type": "LearningResource",
            name: deck.title,
            description:
              deck.description ||
              `Bộ ${deck.words.length.toLocaleString("vi-VN")} từ vựng tiếng Đức ${deck.title} kèm nghĩa tiếng Việt, mạo từ der/die/das, câu ví dụ và ôn lặp lại ngắt quãng (SRS).`,
            url: deckUrl,
            inLanguage: ["de", "vi"],
            ...(deck.level ? { educationalLevel: deck.level } : {}),
            learningResourceType: "Vocabulary deck",
            isAccessibleForFree: true,
            isPartOf: { "@id": WEBSITE_ID },
            provider: { "@id": ORGANIZATION_ID },
          },
          {
            "@type": "BreadcrumbList",
            itemListElement: [
              { "@type": "ListItem", position: 1, name: "Trang chủ", item: SITE_URL },
              { "@type": "ListItem", position: 2, name: "Kho từ vựng", item: `${SITE_URL}/vocab` },
              { "@type": "ListItem", position: 3, name: deck.title, item: deckUrl },
            ],
          },
        ],
      }
    : null;

  return (
    <div className="flex flex-col gap-8">
      {jsonLd && <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: serializeJsonLd(jsonLd) }} />}

      <DeckStudy slug={deck.slug} title={deck.title} topics={topics} words={words} initialTopic={topic ?? first.id} loggedIn={!!user} />

      {/* Tài liệu tra cứu & hướng dẫn học render trực tiếp trên SSR (không phụ thuộc mount phía trình duyệt) */}
      <article aria-labelledby="deck-guide-title" className="flex flex-col gap-6">
        <section className="card flex flex-col gap-4 p-5 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 id="deck-guide-title" className="section-title flex items-center gap-2 text-lg">
              <BookOpen className="size-5 text-sec-text" aria-hidden /> Tổng quan &amp; cách học bộ {deck.title}
            </h2>
            {deck.level && <span className="badge badge-accent font-mono">{deck.level}</span>}
          </div>

          <p className="text-sm leading-relaxed text-muted">
            {deck.description ||
              `Bộ từ vựng ${deck.title} tập hợp ${deck.words.length.toLocaleString("vi-VN")} mục từ trọng tâm kèm nghĩa tiếng Việt, phát âm tiếng Đức và câu ví dụ theo ngữ cảnh để bạn ôn tập theo lịch lặp lại ngắt quãng (SRS).`}
          </p>

          <ul className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <li className="surface flex flex-col gap-0.5 p-3">
              <span className="font-display text-lg font-bold text-foreground tabular-nums">
                {deck.words.length.toLocaleString("vi-VN")}
              </span>
              <span className="text-xs text-muted">Tổng số mục từ</span>
            </li>
            <li className="surface flex flex-col gap-0.5 p-3">
              <span className="font-display text-lg font-bold text-foreground tabular-nums">{topics.length}</span>
              <span className="text-xs text-muted">Chủ đề phân nhóm</span>
            </li>
            {nounTotal > 0 ? (
              <>
                <li className="surface flex flex-col gap-0.5 p-3">
                  <span className="font-display text-lg font-bold text-foreground tabular-nums">
                    {nounTotal.toLocaleString("vi-VN")}
                  </span>
                  <span className="text-xs text-muted">Danh từ có mạo từ</span>
                </li>
                <li className="surface flex flex-col gap-0.5 p-3">
                  <span className="flex flex-wrap gap-x-2 text-xs font-bold tabular-nums">
                    <span className={GENDER_TEXT.der}>der {derCount}</span>
                    <span className={GENDER_TEXT.die}>die {dieCount}</span>
                    <span className={GENDER_TEXT.das}>das {dasCount}</span>
                  </span>
                  <span className="text-xs text-muted">Phân bố 3 giống danh từ</span>
                </li>
              </>
            ) : (
              <li className="surface col-span-2 flex flex-col gap-0.5 p-3">
                <span className="text-sm font-bold text-foreground">4 chế độ luyện tập</span>
                <span className="text-xs text-muted">Thẻ lật · Trắc nghiệm · Điền câu · Gõ chính tả &amp; lưu SRS</span>
              </li>
            )}
          </ul>

          <p className="text-sm leading-relaxed text-muted">
            <b>Mẹo học hiệu quả:</b> Hãy lướt nhanh chủ đề ở chế độ <b>Thẻ lật</b> hoặc <b>Danh sách</b>, luôn đọc to danh từ kèm mạo từ{" "}
            <span className={`font-semibold ${GENDER_TEXT.der}`}>der</span> /{" "}
            <span className={`font-semibold ${GENDER_TEXT.die}`}>die</span> /{" "}
            <span className={`font-semibold ${GENDER_TEXT.das}`}>das</span> và dạng số nhiều, sau đó chuyển sang <b>Trắc nghiệm</b> và{" "}
            <b>Điền từ</b> để đưa từ vào sổ ôn SRS tự động nhắc lại đúng lúc sắp quên.
          </p>
        </section>

        {/* Bảng tra cứu từ vựng tiêu biểu theo chủ đề (SSR crawlable) */}
        <section aria-labelledby="deck-preview-title" className="card overflow-hidden p-0">
          <div className="border-b border-line px-5 py-4 sm:px-6">
            <h2 id="deck-preview-title" className="section-title text-base sm:text-lg">
              Từ vựng tiêu biểu theo từng chủ đề
            </h2>
            <p className="mt-1 text-xs text-muted sm:text-sm">
              Hiển thị tối đa {SSR_PREVIEW_PER_TOPIC} mục từ mẫu cho mỗi chủ đề để tra cứu nhanh. Chọn chủ đề ở khung học phía trên để luyện toàn bộ{" "}
              {deck.words.length.toLocaleString("vi-VN")} từ có phát âm.
            </p>
          </div>
          <div>
            {topics.map((t, idx) => {
              const list = wordsByTopic.get(t.id) ?? [];
              const preview = list.slice(0, SSR_PREVIEW_PER_TOPIC);
              return (
                <details key={t.id} open={idx === 0} className="group border-b border-line last:border-b-0">
                  <summary className="flex cursor-pointer list-none items-center gap-3 px-5 py-3.5 transition-colors hover:bg-card-2/60 sm:px-6 [&::-webkit-details-marker]:hidden">
                    <span className="text-lg" aria-hidden>
                      {t.icon}
                    </span>
                    <span className="min-w-0 flex-1 text-sm font-semibold text-foreground sm:text-[0.9375rem]">
                      {t.title}
                    </span>
                    <span className="badge badge-muted shrink-0 tabular-nums">{list.length} từ</span>
                    <ChevronDown
                      className="size-4 shrink-0 text-muted transition-transform group-open:rotate-180 motion-reduce:transition-none"
                      aria-hidden
                    />
                  </summary>
                  <ul className="divide-y divide-line border-t border-line bg-background/50 px-5 sm:px-6">
                    {preview.map((w) => {
                      const art = w.gender === "der" || w.gender === "die" || w.gender === "das" ? w.gender : null;
                      return (
                        <li key={w.key} className="flex flex-col gap-0.5 py-2.5 text-sm">
                          <div className="flex flex-wrap items-baseline gap-x-2">
                            <span lang="de" className="font-semibold text-foreground">
                              {art && <span className={`mr-1 font-bold ${GENDER_TEXT[art]}`}>{art}</span>}
                              {w.word}
                            </span>
                            {w.plural && w.plural !== w.word && (
                              <span lang="de" className="text-xs text-muted">
                                (Pl. die {w.plural})
                              </span>
                            )}
                            <span className="text-muted">— {w.meaning}</span>
                          </div>
                          {w.example && (
                            <p lang="de" className="text-xs leading-relaxed text-muted italic">
                              {w.example}
                            </p>
                          )}
                        </li>
                      );
                    })}
                  </ul>
                </details>
              );
            })}
          </div>
        </section>
      </article>

      {/* Liên kết nội bộ sang Ngữ pháp & Video luyện nghe */}
      <div className="grid gap-4 lg:grid-cols-2">
        <Link href="/ngu-phap/danh-tu-va-giong-der-die-das" className="card card-link flex items-center gap-3.5 p-4 sm:p-5" data-sec="de">
          <span className="icon-bubble tint-accent size-10 shrink-0">
            <GraduationCap className="size-5" aria-hidden />
          </span>
          <span className="flex min-w-0 flex-1 flex-col gap-0.5">
            <span className="text-sm font-semibold text-foreground sm:text-base">
              Mẹo đoán giống der / die / das &amp; Ngữ pháp A1–B2
            </span>
            <span className="text-xs text-muted sm:text-sm">
              Hệ thống 58 bài ngữ pháp tiếng Đức bằng tiếng Việt giúp nhớ mạo từ, 4 Cách và cách đặt câu đúng.
            </span>
          </span>
          <ArrowRight className="size-4 shrink-0 text-accent-text" aria-hidden />
        </Link>

        {lv && (
          <Link href={levelCatalogPath(lv)} className="card card-link flex items-center gap-3.5 p-4 sm:p-5" data-sec="de">
            <span className="icon-bubble tint-sec size-10 shrink-0">
              <PlayCircle className="size-5" aria-hidden />
            </span>
            <span className="flex min-w-0 flex-1 flex-col gap-0.5">
              <span className="text-sm font-semibold text-foreground sm:text-base">
                Luyện nghe &amp; nói tiếng Đức {lv} qua video
              </span>
              <span className="text-xs text-muted sm:text-sm">
                Nghe lại từ vựng trình độ {lv} trong hội thoại bản xứ với Shadowing &amp; chép chính tả.
              </span>
            </span>
            <ArrowRight className="size-4 shrink-0 text-sec-text" aria-hidden />
          </Link>
        )}
      </div>

      {lv && levelLessons.length > 0 && (
        <section className="card flex flex-col gap-3 p-4 sm:p-5" data-sec="de">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="section-title flex items-center gap-2 text-base sm:text-lg">
              <PlayCircle className="size-5 text-accent-text" /> Bài video tiêu biểu trình độ {lv}
            </h2>
            <Link href={levelCatalogPath(lv)} className="inline-flex items-center gap-1 text-xs font-bold text-link hover:underline">
              Tất cả bài {lv} <ArrowRight className="size-3.5" />
            </Link>
          </div>
          <ul className="grid gap-2.5 sm:grid-cols-3">
            {levelLessons.map((l) => (
              <li key={l.id}>
                <Link href={lessonPath(l.slug)} className="surface card-link flex h-full flex-col gap-1 p-3">
                  <span className="line-clamp-2 text-sm font-bold">{l.title}</span>
                  <span className="mt-auto text-xs text-muted">
                    {l.sentenceCount ?? l.segmentCount} câu · Shadowing{l.dictation ? " & Dictation" : ""}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
