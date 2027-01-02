import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowRight, ChevronLeft, Play } from "lucide-react";
import { connection } from "next/server";
import { lockInfo } from "@/lib/access";
import { getCurrentUser } from "@/lib/auth";
import { fillLessonChannels } from "@/lib/channels";
import { lessonGridItems, storeItems } from "@/lib/lesson-items";
import { unfinished } from "@/lib/progress";
import { CHANNEL_MIN_INDEX, INDEX_VIDEO_LESSONS, lessonChannels } from "@/lib/lesson-seo";
import { clip, pageMeta, shortVideoTitle } from "@/lib/page-meta";
import { ORGANIZATION_ID, serializeJsonLd } from "@/lib/seo";
import { SITE_URL } from "@/lib/site";
import { channelPath, channelSlug, lessonPath } from "@/lib/slug";
import LessonGrid from "@/components/LessonGrid";
import LessonStore from "@/components/LessonStore";
import PageHeader from "@/components/PageHeader";
import { LessonGridSkeleton } from "@/components/Skeleton";
import { ButtonLink } from "@/components/ui/Button";

const findChannel = (slug: string) => lessonChannels().find((c) => c.slug === slug) ?? null;
const shortChannelName = (name: string) => name.split(/\s+[|｜]\s+/)[0]?.trim() || name;

const levelRange = (levels: string[]) => (levels.length > 1 ? `${levels[0]}–${levels[levels.length - 1]}` : (levels[0] ?? ""));

export async function generateMetadata({ params }: PageProps<"/tieng-duc/kenh/[channel]">): Promise<Metadata> {
  const ch = findChannel((await params).channel);
  if (!ch) return { title: "Không tìm thấy kênh", robots: { index: false, follow: false } };
  const range = levelRange(ch.levels);
  const isPodcast = ch.kind === "podcast";
  const unit = isPodcast ? "tập" : "video";
  const meta = pageMeta({
    title: `Học tiếng Đức với ${shortVideoTitle(shortChannelName(ch.name), 28)} – ${ch.count} ${unit}${range ? ` ${range}` : ""}`,
    description: clip(
      isPodcast
        ? `${ch.count} tập podcast ${ch.name} kèm phụ đề từng câu, dịch tiếng Việt, luyện nghe chép chính tả và shadowing${range ? `, trình độ ${range}` : ""}.`
        : `${ch.count} video của kênh ${ch.name} thành bài học tiếng Đức: phụ đề từng câu kèm dịch tiếng Việt, shadowing, ghi âm và chép chính tả${range ? `, trình độ ${range}` : ""}.`,
    ),
    path: channelPath(ch.name),
  });
  // Kênh mới có 1–2 bài: chưa cho index (nội dung mỏng), vẫn theo link để Google tìm thấy từng bài
  return INDEX_VIDEO_LESSONS && ch.count >= CHANNEL_MIN_INDEX ? meta : { ...meta, robots: { index: false, follow: true } };
}

async function ChannelView({ params }: PageProps<"/tieng-duc/kenh/[channel]">) {
  await connection();
  const ch = findChannel((await params).channel);
  if (!ch) notFound();

  const user = await getCurrentUser();
  const admin = user?.role === "admin";
  fillLessonChannels();
  const ofChannel = (l: { channel: string | null }) => !!l.channel?.trim() && channelSlug(l.channel) === ch.slug;
  const lessons = lessonGridItems(user, ofChannel);
  const grid = <LessonGrid lessons={storeItems(user, ofChannel)} admin={admin} channel={ch.name} userId={user?.id ?? null} />;
  const first = lessons[0];
  // Đang chép Chính tả dở 1 bài của kênh này → nút chính là "Học tiếp" bài chép gần nhất — cùng luật với khối "Tiếp tục học"
  // (chỉ tính Chính tả; bỏ bài đã chép hết / bỏ dở quá 30 ngày), mở thẳng Chính tả
  const byId = new Map(lessons.map((l) => [String(l.id), l]));
  const resumeItem = user ? unfinished(user.id, 50).find((x) => x.lesson && byId.has(String(x.lesson.id))) : undefined;
  const resume = resumeItem?.lesson ? byId.get(String(resumeItem.lesson.id)) : undefined;
  const resumeHref = resume ? `${lessonPath(resume.slug)}?mode=dictation` : null;
  const isPodcast = ch.kind === "podcast";
  const others = lessonChannels()
    .filter((c) => c.slug !== ch.slug && c.kind === ch.kind)
    .slice(0, 12);
  const rawAvatar = lessons.find((l) => l.channelAvatar)?.channelAvatar ?? null;
  const avatar = isPodcast ? (rawAvatar ?? ch.cover ?? first?.coverUrl ?? null) : rawAvatar;
  const range = levelRange(ch.levels);
  const url = `${SITE_URL}${channelPath(ch.name)}`;

  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "CollectionPage",
        name: `Học tiếng Đức với ${ch.name}`,
        url,
        inLanguage: ["vi", "de"],
        isPartOf: { "@id": `${SITE_URL}/#website` },
        publisher: { "@id": ORGANIZATION_ID },
        ...(ch.url && { about: { "@type": "Organization", name: ch.name, url: ch.url } }),
        mainEntity: {
          "@type": "ItemList",
          numberOfItems: lessons.length,
          itemListElement: lessons.slice(0, 20).map((l, i) => ({
            "@type": "ListItem",
            position: i + 1,
            url: `${SITE_URL}${lessonPath(l.slug)}`,
            name: l.title,
          })),
        },
      },
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "Trang chủ", item: SITE_URL },
          { "@type": "ListItem", position: 2, name: "Tiếng Đức", item: `${SITE_URL}/tieng-duc` },
          { "@type": "ListItem", position: 3, name: ch.name, item: url },
        ],
      },
    ],
  };

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: serializeJsonLd(jsonLd) }} />

      <div className="flex flex-col gap-4 max-sm:gap-3">
        {/* Điện thoại: chỉ giữ "‹ Tiếng Đức" để quay lại đúng khu vực — tên kênh đã là tiêu đề ngay dưới */}
        <nav aria-label="Đường dẫn" className="flex items-center gap-1.5 text-sm text-muted">
          <Link href={`/tieng-duc${user ? "/kho" : ""}${isPodcast ? "?nguon=podcast" : ""}`} className="inline-flex items-center gap-1 font-bold hover:text-foreground">
            <ChevronLeft className="size-4" /> {user ? "Kho bài" : isPodcast ? "Podcast tiếng Đức" : "Tiếng Đức"}
          </Link>
          <span aria-hidden className="max-sm:hidden">/</span>
          <span className="min-w-0 truncate font-semibold text-foreground max-sm:hidden">{shortChannelName(ch.name)}</span>
        </nav>

        <PageHeader
          sec="de"
          compact
          title={
            <span className="flex items-center gap-3">
              {avatar && (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={avatar}
                  alt=""
                  className={`shrink-0 border border-line bg-card-2 object-cover ${isPodcast ? "size-11 rounded-xl" : "size-10 rounded-full"}`}
                />
              )}
              <span className="min-w-0">
                <span className="block text-xs font-semibold tracking-normal text-muted">
                  {isPodcast ? "Podcast tiếng Đức" : "Kênh YouTube tiếng Đức"}
                </span>
                {shortChannelName(ch.name)}
              </span>
            </span>
          }
          sub={
            <span className="max-sm:line-clamp-2">
              {isPodcast
                ? `Các tập podcast ${shortChannelName(ch.name)} kèm phụ đề từng câu, bản dịch tiếng Việt, chép chính tả và luyện nói theo (shadowing).`
                : `Các video của kênh YouTube ${ch.name} đã thành bài học: nghe từng câu, nói theo (shadowing), ghi âm so sánh và chép chính tả cùng bản dịch tiếng Việt.`}
            </span>
          }
          meta={
            <>
              <span className="badge badge-accent tabular-nums">
                {lessons.length} {isPodcast ? "tập" : "video"}
              </span>
              {range && <span className="badge badge-muted">{range}</span>}
            </>
          }
          actions={
            (resume ?? first) && (
              <ButtonLink href={resumeHref ?? lessonPath(first!.slug)} variant="primary" className="max-sm:w-full" title={resume ? resume.title : undefined}>
                {resume ? (
                  <>
                    <Play className="size-4 fill-current" /> <span className="min-w-0 truncate">Học tiếp: {resume.title}</span>
                  </>
                ) : (
                  <>
                    {isPodcast ? "Nghe tập đầu tiên" : "Học bài đầu tiên"} <ArrowRight className="size-4" />
                  </>
                )}
              </ButtonLink>
            )
          }
        >
          {others.length > 0 && (
            // Điện thoại: 1 hàng cuộn ngang cùng loại nguồn (chỉ gợi ý Podcast khác hoặc Kênh video khác)
            <nav
              aria-label={isPodcast ? "Podcast khác" : "Kênh video khác"}
              className="scroll-row flex items-center gap-2 pt-1 max-sm:-mx-3 max-sm:px-3 sm:flex-wrap"
            >
              <span className="text-xs font-semibold whitespace-nowrap text-muted">{isPodcast ? "Podcast khác:" : "Kênh video khác:"}</span>
              {others.map((c) => (
                <Link key={c.slug} href={channelPath(c.name)} className="chip hit-44 max-w-[14rem] text-xs">
                  <span className="truncate">{shortChannelName(c.name)}</span>
                  <span className="tabular-nums opacity-75">{c.count}</span>
                </Link>
              ))}
            </nav>
          )}
        </PageHeader>
      </div>

      {user ? <LessonStore lock={lockInfo(user)}>{grid}</LessonStore> : grid}
    </>
  );
}

export default function Page(props: PageProps<"/tieng-duc/kenh/[channel]">) {
  return (
    <main className="page gap-8 md:gap-10" data-sec="de">
      <Suspense fallback={<LessonGridSkeleton head wide />}>
        <ChannelView {...props} />
      </Suspense>
    </main>
  );
}
