import { unfinishedDictation } from "@/lib/progress";
import ContinueLearningCards, { type ContinueItem } from "./ContinueLearningCards";

const QUEUE_LIMIT = 12;

function loadContinueItems(userId: number): { items: ContinueItem[]; activeDictCount: number; renderedAt: number } {
  const renderedAt = Date.now();
  const { items: raw, activeDictCount } = unfinishedDictation(userId, QUEUE_LIMIT, renderedAt);
  const items: ContinueItem[] = raw.map(
    ({ p, href, title, videoId, coverUrl, level, dictDone, dictTotal, dictPercent, dictBlocking, dictNeedMore, dictAt }) => ({
      source: p.source,
      href: `${href}?mode=dictation`,
      title,
      videoId,
      coverUrl,
      level,
      completedRounds: p.completed,
      done: dictDone,
      total: dictTotal,
      percent: dictPercent,
      updatedAt: dictAt,
      dictBlocking,
      dictNeedMore,
    }),
  );
  return { items, activeDictCount, renderedAt };
}

/** Các bài Chính tả đang làm dở của người đang đăng nhập, mới nhất trước */
export default function ContinueLearning({ userId }: { userId: number }) {
  const { items, activeDictCount, renderedAt } = loadContinueItems(userId);
  if (!items.length) return null;

  return <ContinueLearningCards items={items} activeDictCount={activeDictCount} renderedAt={renderedAt} />;
}
