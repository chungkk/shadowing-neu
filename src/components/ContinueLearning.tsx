import { activeMode, doneCount, percent, unfinished } from "@/lib/progress";
import ContinueLearningCards, { type ContinueItem } from "./ContinueLearningCards";

const QUEUE_LIMIT = 12;

function loadContinueItems(userId: number): { items: ContinueItem[]; renderedAt: number } {
  const renderedAt = Date.now();
  const raw = unfinished(userId, QUEUE_LIMIT);
  const items: ContinueItem[] = raw.map(({ p, href, title, videoId, level }) => ({
    source: p.source,
    href,
    title,
    videoId,
    level,
    mode: activeMode(p),
    completedRounds: p.completed,
    done: doneCount(p),
    total: p.total,
    percent: percent(p),
    sentence: Math.min(p.total, Math.max(1, p.idx + 1)),
    updatedAt: p.updatedAt,
  }));
  return { items, renderedAt };
}

/** Các bài / video đang học dở của người đang đăng nhập, mới nhất trước */
export default function ContinueLearning({ userId }: { userId: number }) {
  const { items, renderedAt } = loadContinueItems(userId);
  if (!items.length) return null;

  return <ContinueLearningCards items={items} renderedAt={renderedAt} />;
}
