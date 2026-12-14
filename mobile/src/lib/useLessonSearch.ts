import { useEffect, useState } from "react";
import { api } from "@/lib/api";

/** GET /lessons/search: các bài có từ này trong lời thoại (`de` bọc **…** quanh từ tìm được, `idx` = số thứ tự câu từ 0) */
export type LessonMatch = { lessonId: number; slug: string; title: string; level: string; idx: number; de: string; count: number; more: { idx: number; de: string }[] };
/** Server trả 20 bài đầu; `params` để tải tiếp (&offset=) */
export type LessonMatches = { word: string; lessons: number; sentences: number; items: LessonMatch[]; params: string };

const cache = new Map<string, LessonMatches>();
const MAX_CACHE = 100;

/** q rỗng = chưa tìm. `lemma` = dạng từ điển đã biết, `not` = bài đang mở (không gợi ý lại) */
export function useLessonSearch(
  q: string,
  { lemma = "", not, delay = 0, attempt = 0 }: { lemma?: string; not?: number; delay?: number; attempt?: number } = {},
): { data?: LessonMatches; error?: string } {
  const params = `q=${encodeURIComponent(q)}${lemma ? `&lemma=${encodeURIComponent(lemma)}` : ""}${not ? `&not=${not}` : ""}`;
  const [res, setRes] = useState<{ key: string; attempt: number; data?: LessonMatches; error?: string } | null>(null);
  useEffect(() => {
    if (!q || cache.has(params)) return;
    let alive = true;
    const timer = setTimeout(() => {
      api<LessonMatches>(`/lessons/search?${params}`)
        .then((r) => {
          const data = { ...r, params };
          if (cache.size >= MAX_CACHE) cache.delete(cache.keys().next().value!);
          cache.set(params, data);
          if (alive) setRes({ key: params, attempt, data });
        })
        .catch((e: Error) => alive && setRes({ key: params, attempt, error: e.message }));
    }, delay);
    return () => {
      alive = false;
      clearTimeout(timer);
    };
  }, [q, params, delay, attempt]);
  if (!q) return {};
  const data = cache.get(params) ?? (res?.key === params ? res.data : undefined);
  return { data, error: !data && res?.key === params && res.attempt === attempt ? res.error : undefined };
}
