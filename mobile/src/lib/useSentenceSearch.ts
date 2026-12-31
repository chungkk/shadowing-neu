import { useEffect, useRef, useState } from "react";
import { api } from "@/lib/api";

/**
 * GET /sentences/search (như trang /tra-cau trên web): câu có từ / cụm từ trong bài học lẫn video / podcast của kho câu,
 * tính cả dạng chia (aufmachen → macht … auf, aufgemacht). `de` bọc **…** quanh chỗ khớp; mọi câu có `start` / `end` (giây);
 * `from` / `until` = đoạn cần phát, không lẫn câu kế bên (server tính).
 */
export type Timed = { start: number; end: number; from: number; until: number; de: string };
export type LessonSentence = Timed & { idx: number };
export type LessonSource = {
  type: "lesson";
  lessonId: number;
  slug: string;
  title: string;
  level: string;
  videoId: string;
  audioUrl: string | null;
  count: number;
  more: LessonSentence[];
} & LessonSentence;
export type CorpusSource = { type: "youtube" | "podcast"; sourceId: string; title: string; channel: string; audioUrl: string | null; count: number; more: Timed[] } & Timed;
export type SentenceSource = LessonSource | CorpusSource;
export type SentenceResult = { word: string; sources: number; sentences: number; items: SentenceSource[] };

/** Một câu trong danh sách phát: YouTube (`yt`) hoặc file audio (`audio`); `first` = câu đầu của nguồn (hiện tên nguồn) */
export type SentenceLine = { key: string; yt?: string; audio?: string; start: number; from: number; until: number; de: string; idx?: number; source: SentenceSource; first: boolean };

export const sourceKey = (s: SentenceSource) => (s.type === "lesson" ? `l${s.lessonId}` : s.sourceId);
export const lineKey = (s: SentenceSource, t: Timed) => `${sourceKey(s)}@${t.start}`;

/** Câu tiêu biểu của mỗi nguồn trước, rồi các câu khác cùng nguồn — đúng thứ tự trên web */
export function linesOf(items: SentenceSource[]): SentenceLine[] {
  return items.flatMap((s) => {
    const media = s.type === "lesson" ? (s.audioUrl ? { audio: s.audioUrl } : { yt: s.videoId }) : s.type === "podcast" ? { audio: s.audioUrl ?? "" } : { yt: s.sourceId };
    if (!media.yt && !media.audio) return []; // tập podcast mất file audio
    const all: (Timed & { idx?: number })[] = [s, ...s.more];
    // from / until thiếu: server chưa cập nhật
    return all.map((t, k) => ({ key: lineKey(s, t), ...media, start: t.start, from: t.from ?? t.start, until: t.until ?? t.end, de: t.de, idx: t.idx, source: s, first: k === 0 }));
  });
}

const cache = new Map<string, SentenceResult>();
const MAX_CACHE = 60;

/** Trang đầu (20 nguồn) cho từ khoá `q`; q rỗng = chưa tìm */
export function useSentenceSearch(q: string, delay = 0): { data?: SentenceResult; error?: string } {
  const [res, setRes] = useState<{ q: string; data?: SentenceResult; error?: string } | null>(null);
  useEffect(() => {
    if (!q || cache.has(q)) return;
    let alive = true;
    const timer = setTimeout(() => {
      api<SentenceResult>(`/sentences/search?q=${encodeURIComponent(q)}`)
        .then((data) => {
          if (cache.size >= MAX_CACHE) cache.delete(cache.keys().next().value!);
          cache.set(q, data);
          if (alive) setRes({ q, data });
        })
        .catch((e: Error) => alive && setRes({ q, error: e.message }));
    }, delay);
    return () => {
      alive = false;
      clearTimeout(timer);
    };
  }, [q, delay]);
  if (!q) return {};
  const data = cache.get(q) ?? (res?.q === q ? res.data : undefined);
  return { data, error: !data && res?.q === q ? res.error : undefined };
}

/** Trang sau (`offset` = số nguồn đã có) */
export const fetchSentencePage = (q: string, offset: number) => api<SentenceResult>(`/sentences/search?q=${encodeURIComponent(q)}&offset=${offset}`);

const AHEAD = 6; // dịch sẵn câu đang phát + vài câu sau (một lần gọi, server lưu bản dịch theo câu)
export const plain = (de: string) => de.replace(/\*\*/g, "");

/** Bản dịch tiếng Việt của câu `at` (POST /translate — câu đã dịch rồi server trả ngay, không tính hạn mức). `on` = false thì không gọi */
export function useLineTranslation(lines: SentenceLine[], at: number, on: boolean): { all: Record<string, string>; error?: string } {
  const [tr, setTr] = useState<Record<string, string>>({});
  const [failed, setFailed] = useState<Record<string, string>>({});
  const asked = useRef(new Set<string>());
  useEffect(() => {
    if (!on || at < 0) return;
    const want = [...new Set(lines.slice(at, at + AHEAD).map((l) => plain(l.de)))].filter((x) => !asked.current.has(x));
    if (!want.length) return;
    want.forEach((x) => asked.current.add(x));
    api<{ translations: string[] }>("/translate", { method: "POST", body: { sentences: want } })
      .then((r) => setTr((prev) => ({ ...prev, ...Object.fromEntries(want.map((x, k) => [x, r.translations[k] ?? ""])) })))
      .catch((e: Error) => {
        want.forEach((x) => asked.current.delete(x)); // để lần chuyển câu sau thử lại
        setFailed((prev) => ({ ...prev, ...Object.fromEntries(want.map((x) => [x, e.message])) }));
      });
  }, [lines, at, on]);
  const key = at >= 0 && lines[at] ? plain(lines[at].de) : "";
  return { all: tr, error: tr[key] === undefined ? failed[key] : undefined };
}
