import { activeMode, doneCount, getDictationBlockers, lessonDictTotal, percent, unfinished } from "@/lib/progress";
import {
  DICTATION_MIN_PERCENT,
  calcDictationPercent,
  hasStartedDictation,
  isIdleDictation,
  minDictationSentences,
} from "@/lib/lesson-lock";
import ContinueLearningCards, { type ContinueItem } from "./ContinueLearningCards";

const QUEUE_LIMIT = 12;

function loadContinueItems(userId: number): { items: ContinueItem[]; activeDictCount: number; renderedAt: number } {
  const renderedAt = Date.now();
  const activeDictCount = getDictationBlockers(userId).length;
  const raw = unfinished(userId, QUEUE_LIMIT);
  const items: ContinueItem[] = raw.map(({ p, href, title, videoId, level, lesson }) => {
    const mode = activeMode(p);
    const dictTotal = lesson?.dictSentenceCount ?? lesson?.sentenceCount ?? p.total;
    const dictDoneCount = Math.min(dictTotal, Object.keys(p.dictDone).length);
    const dictStarted = hasStartedDictation(dictDoneCount, Object.keys(p.dictDrafts).length);
    const dictPct = calcDictationPercent(dictDoneCount, dictTotal);
    const dictBlocking =
      !!lesson?.dictation &&
      !lesson.ownerId &&
      p.completed === 0 &&
      dictStarted &&
      !isIdleDictation(p.dictAt, renderedAt) && // tạm gác > 7 ngày: đã nhả suất (như server) → không khoá, vẫn cho bỏ khỏi danh sách
      dictTotal > 0 &&
      dictPct < DICTATION_MIN_PERCENT;
    const dictNeedMore = dictBlocking ? Math.max(1, minDictationSentences(dictTotal) - dictDoneCount) : 0;
    const isDict = mode === "dictation";
    return {
      source: p.source,
      href: isDict ? `${href}?mode=dictation` : href,
      title,
      videoId,
      coverUrl: lesson?.coverUrl ?? null,
      level,
      mode,
      completedRounds: p.completed,
      done: isDict ? dictDoneCount : doneCount(p),
      total: isDict ? dictTotal : p.total,
      percent: isDict ? dictPct : percent(p, lessonDictTotal(lesson)),
      sentence: Math.min(p.total, Math.max(1, p.idx + 1)),
      updatedAt: p.updatedAt,
      dictBlocking,
      dictNeedMore,
    };
  });
  return { items, activeDictCount, renderedAt };
}

/** Các bài / video đang học dở của người đang đăng nhập, mới nhất trước */
export default function ContinueLearning({ userId }: { userId: number }) {
  const { items, activeDictCount, renderedAt } = loadContinueItems(userId);
  if (!items.length) return null;

  return <ContinueLearningCards items={items} activeDictCount={activeDictCount} renderedAt={renderedAt} />;
}
