import type { MetadataRoute } from "next";
import { connection } from "next/server";
import { listLessons } from "@/lib/db";
import { listDecks } from "@/lib/decks";
import { ALL_GRAMMAR_LESSONS } from "@/lib/grammar";
import { CAM_NANG_CATEGORIES, camNangCategoryPath, listCamNangSummaries } from "@/lib/cam-nang";
import { listLetterTemplateSlugs } from "@/lib/mau-thu";
import { DIR_CATEGORIES, danhBaPath, dirCategoryPath, isThinProvider, listProviders, providerPath } from "@/lib/danh-ba";
import { CHANNEL_MIN_INDEX, INDEX_VIDEO_LESSONS, activeLessonLevels, lessonChannels, levelCatalogPath } from "@/lib/lesson-seo";
import { LID_UPDATED } from "@/lib/lid";
import { SITE_URL } from "@/lib/site";
import { channelPath, lessonPath } from "@/lib/slug";

// Trang thông tin / pháp lý chính thức của hallovn.de (các trang trùng lặp /shadowing, /shadowing/support, /refund đã noindex)
const LEGAL_LASTMOD = new Date("2026-11-01");
const legal = (path: string, priority = 0.3) => ({ url: SITE_URL + path, lastModified: LEGAL_LASTMOD, changeFrequency: "yearly" as const, priority });
const bizPages = (): MetadataRoute.Sitemap => [
  { url: `${SITE_URL}/about`, changeFrequency: "weekly", priority: 0.8 },
  { url: `${SITE_URL}/support`, changeFrequency: "monthly", priority: 0.6 },
  ...["/privacy", "/terms"].map((p) => legal(p)),
  legal("/impressum", 0.2),
];

/** sitemap.xml: chỉ gồm các trang công khai giàu nội dung tự viết (đọc DB lúc request — lúc build chưa có DB thật) */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  await connection();
  return [
    { url: SITE_URL, changeFrequency: "daily", priority: 1 },
    { url: `${SITE_URL}/tieng-duc`, changeFrequency: "daily", priority: 0.9 },
    ...activeLessonLevels().map(({ info }) => ({
      url: SITE_URL + levelCatalogPath(info.level),
      changeFrequency: "weekly" as const,
      priority: 0.85,
    })),
    ...lessonChannels()
      .filter((c) => INDEX_VIDEO_LESSONS && c.count >= CHANNEL_MIN_INDEX)
      .map((c) => ({ url: SITE_URL + channelPath(c.name), changeFrequency: "weekly" as const, priority: 0.8 })),
    { url: `${SITE_URL}/ngu-phap`, changeFrequency: "monthly", priority: 0.9 },
    ...ALL_GRAMMAR_LESSONS.map((l) => ({
      url: `${SITE_URL}/ngu-phap/${l.slug}`,
      changeFrequency: "monthly" as const,
      priority: 0.8,
    })),
    { url: `${SITE_URL}/cam-nang`, changeFrequency: "weekly", priority: 0.9 },
    ...CAM_NANG_CATEGORIES.map((c) => ({
      url: SITE_URL + camNangCategoryPath(c.id),
      changeFrequency: "weekly" as const,
      priority: 0.85,
    })),
    ...listCamNangSummaries().map((a) => ({
      url: `${SITE_URL}/cam-nang/${a.id}`,
      lastModified: new Date(a.updated),
      changeFrequency: "monthly" as const,
      priority: 0.8,
    })),
    { url: `${SITE_URL}/cam-nang/moi-den`, changeFrequency: "monthly", priority: 0.88 },
    { url: `${SITE_URL}/cam-nang/mau-thu`, changeFrequency: "weekly", priority: 0.88 },
    { url: `${SITE_URL}/cam-nang/hoi-dap`, changeFrequency: "weekly", priority: 0.8 },
    { url: `${SITE_URL}/cam-nang/cap-nhat`, changeFrequency: "weekly", priority: 0.75 },
    { url: `${SITE_URL}/cam-nang/nhac-han`, changeFrequency: "monthly", priority: 0.7 },
    { url: `${SITE_URL}/cam-nang/tro-ly`, changeFrequency: "monthly", priority: 0.7 },
    ...listLetterTemplateSlugs().map((slug) => ({
      url: `${SITE_URL}/cam-nang/mau-thu/${slug}`,
      changeFrequency: "monthly" as const,
      priority: 0.8,
    })),
    // Danh bạ: trang chính, trang ngành, hồ sơ đủ nội dung (hồ sơ tổng hợp mỏng đã noindex → không đưa vào)
    { url: SITE_URL + danhBaPath, changeFrequency: "daily", priority: 0.85 },
    ...DIR_CATEGORIES.map((c) => ({ url: SITE_URL + dirCategoryPath(c.id), changeFrequency: "weekly" as const, priority: 0.75 })),
    ...listProviders()
      .filter((p) => !isThinProvider(p))
      .map((p) => ({
        url: SITE_URL + providerPath(p.slug),
        lastModified: new Date(p.updatedAt.replace(" ", "T") + "Z"),
        changeFrequency: "monthly" as const,
        priority: 0.6,
      })),
    { url: `${SITE_URL}/vocab`, changeFrequency: "monthly", priority: 0.8 },
    ...listDecks().map((d) => ({ url: `${SITE_URL}/vocab/decks/${d.slug}`, changeFrequency: "monthly" as const, priority: 0.75 })),
    { url: `${SITE_URL}/lai-xe`, changeFrequency: "monthly", priority: 0.9 },
    { url: `${SITE_URL}/lai-xe/hoc`, changeFrequency: "monthly", priority: 0.75 },
    { url: `${SITE_URL}/leben-in-deutschland`, lastModified: LID_UPDATED, changeFrequency: "monthly", priority: 0.9 },
    { url: `${SITE_URL}/leben-in-deutschland/chu-de`, lastModified: LID_UPDATED, changeFrequency: "monthly", priority: 0.75 },
    // Các trang công cụ mỏng (/thuyet-minh, /lai-xe/thi-thu, /lai-xe/de-mau, /lai-xe/hang, /leben-in-deutschland/thi-thu),
    // trang từng chương lái xe / từng bộ LiD và trang chủ đề con /vocab/decks/<slug>/<topic> đều noindex → không đưa vào sitemap
    ...bizPages(),
    // Bài video chưa index (phụ đề của người khác chiếm phần lớn trang) — xem INDEX_VIDEO_LESSONS
    ...(INDEX_VIDEO_LESSONS ? listLessons() : []).map((l) => ({
      url: SITE_URL + lessonPath(l.slug),
      lastModified: new Date(l.createdAt.replace(" ", "T") + "Z"),
      changeFrequency: "monthly" as const,
      priority: 0.8,
    })),
  ];
}
