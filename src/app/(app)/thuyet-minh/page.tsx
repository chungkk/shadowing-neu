import { isPodcastId } from "@/lib/media";
import { Suspense } from "react";
import type { Metadata } from "next";
import { connection } from "next/server";
import { Puzzle } from "lucide-react";
import { ChristmasChannelIcon } from "@/components/FestiveIcons";
import PageHeader from "@/components/PageHeader";
import { ListSkeleton } from "@/components/Skeleton";
import { buttonVariants } from "@/components/ui/Button";
import YouTubeDubClient, { type DubSuggestion } from "@/components/YouTubeDubClient";
import { getCurrentUser } from "@/lib/auth";
import { listLessons } from "@/lib/db";
import {
  DEFAULT_DUB_CHANNEL_LIMIT,
  getCachedDubChannelVideos,
  listDubChannels,
  resolveChannelVideosUrl,
} from "@/lib/dub-channels";
import { pageMeta } from "@/lib/page-meta";
import { CHROME_EXTENSION_URL } from "@/lib/site";

// Công cụ dán link YouTube bên thứ ba để dịch/thuyết minh → noindex (tránh AdSense đánh giá là nội dung bên thứ ba)
export const metadata: Metadata = {
  ...pageMeta({
    title: "Xem YouTube thuyết minh tiếng Việt miễn phí",
    description:
      "Dán link YouTube bất kỳ ngôn ngữ nào để tự động dịch và nghe thuyết minh tiếng Việt trực tiếp ngay trên trình duyệt. Hỗ trợ phụ đề song ngữ, tua nhanh và chỉnh âm lượng gốc.",
    path: "/thuyet-minh",
  }),
  robots: { index: false, follow: false },
};

async function DubPageContent() {
  await connection();
  const user = await getCurrentUser();
  const isAdmin = user?.role === "admin";
  // Gợi ý vài bài miễn phí từ thư viện HalloVN để người mới bấm nghe thử ngay
  const seen = new Set<string>();
  const suggestions: DubSuggestion[] = [];
  for (const lesson of listLessons()) {
    if (seen.has(lesson.videoId) || isPodcastId(lesson.videoId)) continue; // thuyết minh chỉ cho video YouTube
    seen.add(lesson.videoId);
    suggestions.push({
      videoId: lesson.videoId,
      title: lesson.title,
      meta: lesson.level,
    });
    if (suggestions.length >= 4) break;
  }

  const channels = listDubChannels();
  const firstChannel = channels[0];
  const firstUrl = firstChannel ? resolveChannelVideosUrl(firstChannel) : null;
  const cachedFirst = firstUrl ? getCachedDubChannelVideos(firstUrl, DEFAULT_DUB_CHANNEL_LIMIT) : null;
  const initialChannelVideos = firstChannel && cachedFirst ? { key: firstChannel.key, videos: cachedFirst.videos } : null;

  return (
    <YouTubeDubClient
      suggestions={suggestions}
      channels={channels}
      initialChannelVideos={initialChannelVideos}
      isAdmin={isAdmin}
      isSignedIn={Boolean(user)}
    />
  );
}

export default function ThuyetMinhPage() {
  return (
    <main className="page gap-6 md:gap-8" data-sec="dub">
      <PageHeader
        sec="dub"
        icon={ChristmasChannelIcon}
        title="Xem YouTube thuyết minh tiếng Việt"
        sub="Dán link YouTube bất kỳ ngôn ngữ — tự dịch và đọc thuyết minh tiếng Việt."
        actions={
          <a
            href={CHROME_EXTENSION_URL}
            target="_blank"
            rel="noopener"
            className={buttonVariants({ size: "sm", className: "max-sm:w-full" })}
            title="Thuyết minh tiếng Việt ngay trên YouTube và các trang video khác"
          >
            <Puzzle className="size-4" aria-hidden /> Cài tiện ích Chrome
          </a>
        }
      />

      <Suspense fallback={<ListSkeleton />}>
        <DubPageContent />
      </Suspense>
    </main>
  );
}
