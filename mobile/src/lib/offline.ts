import { Directory, File, Paths } from "expo-file-system";
import { useMemo, useSyncExternalStore } from "react";
import { hasWords } from "@shared/dictation";
import type { Phrase } from "@shared/phrase-match";
import { mergeIntoSentences } from "@shared/subtitles";
import { api, ApiError, type Lesson, type LessonSummary } from "./api";
import { currentLang, t } from "./i18n";
import { forgetStudy, loadPoints, loadProgress, rememberPoints, type PointsSnapshot } from "./study-sync";

/**
 * Bài học tải về máy để học không cần mạng: audio + ảnh bìa + phụ đề + bản dịch + cụm từ.
 * Chỉ bài podcast — video YouTube không được phép tải về.
 * Mỗi bài 1 thư mục Documents/offline/<chủ>-<id>; index chỉ lưu TÊN file vì đường dẫn Documents đổi sau mỗi lần cập nhật app.
 */

export type OfflineText = { tr: Record<string, string>; phr: Record<string, Phrase[]> };
/** Nội dung lesson.json; trAt = lần cuối lấy đủ bản dịch + cụm từ từ server */
type SavedLesson = OfflineText & { lesson: Lesson; trAt?: number };
type Item = {
  id: number;
  owner: number | null; // tài khoản đã tải (null = khách → ai dùng máy cũng thấy)
  summary: LessonSummary;
  audio: string;
  cover: string | null;
  size: number;
  at: number;
};
type State = { items: Record<string, Item>; active: Record<string, number> }; // active: khoá → % đang tải

const ROOT = new Directory(Paths.document, "offline");
const INDEX = new File(ROOT, "index.json");
const MIN_AUDIO_BYTES = 20_000; // nhỏ hơn là trang báo lỗi của máy chủ podcast, không phải audio

const keyOf = (id: number, owner: number | null) => `${owner ?? "guest"}-${id}`;
const dirOf = (key: string) => new Directory(ROOT, key);
const sourceOf = (id: number) => `/lesson/${id}`;

function load(): Record<string, Item> {
  try {
    if (!INDEX.exists) return {};
    const items = JSON.parse(INDEX.textSync()) as Record<string, Item>;
    return Object.fromEntries(Object.entries(items).filter(([key, it]) => new File(dirOf(key), it.audio).exists));
  } catch {
    return {};
  }
}

let state: State = { items: load(), active: {} };
const listeners = new Set<() => void>();
const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => void listeners.delete(l);
};
function update(next: Partial<State>) {
  state = { ...state, ...next };
  listeners.forEach((l) => l());
}
function setItems(items: Record<string, Item>) {
  ROOT.create({ idempotent: true, intermediates: true });
  INDEX.writeSync(JSON.stringify(items));
  update({ items });
}
function setActive(key: string, pct: number | null) {
  const active = { ...state.active };
  if (pct === null) delete active[key];
  else active[key] = pct;
  update({ active });
}
const removeDir = (key: string) => {
  try {
    const dir = dirOf(key);
    if (dir.exists) dir.delete();
  } catch {
    // Không xoá được thì bỏ qua — lần tải sau ghi đè
  }
};

/** Khoá bản tải mà `user` dùng được: của chính mình, hoặc của khách trên máy này */
function findKey(id: number, user: number | null): string | null {
  const own = keyOf(id, user);
  if (state.items[own]) return own;
  const guest = keyOf(id, null);
  return state.items[guest] ? guest : null;
}

export const canDownload = (l: Pick<LessonSummary, "audioUrl">) => !!l.audioUrl;

const withLocalMedia = <T extends LessonSummary | Lesson>(l: T, key: string, it: Item): T => ({
  ...l,
  audioUrl: new File(dirOf(key), it.audio).uri,
  coverUrl: it.cover ? new File(dirOf(key), it.cover).uri : null,
});

/** Bài đã tải (audio / ảnh trỏ vào file trên máy) — null = chưa tải */
export function readOffline(id: number, user: number | null): (OfflineText & { lesson: Lesson }) | null {
  const key = findKey(id, user);
  if (!key) return null;
  try {
    const it = state.items[key];
    if (!new File(dirOf(key), it.audio).exists) return null;
    const d = JSON.parse(new File(dirOf(key), "lesson.json").textSync()) as OfflineText & { lesson: Lesson };
    return { ...d, lesson: withLocalMedia(d.lesson, key, it) };
  } catch {
    return null;
  }
}

/** Vừa mở bài đã tải lúc có mạng → cập nhật phụ đề / tiêu đề / bản dịch mới cho lần mở sau (audio giữ nguyên) */
export function refreshOffline(lesson: Lesson, user: number | null) {
  const key = findKey(lesson.id, user);
  if (!key) return;
  refreshLesson(key, lesson);
  void refreshText(key, lesson, user);
}

function refreshLesson(key: string, lesson: Lesson) {
  try {
    const file = new File(dirOf(key), "lesson.json");
    const d = JSON.parse(file.textSync()) as OfflineText & { lesson: Lesson };
    if (JSON.stringify(d.lesson) === JSON.stringify(lesson)) return;
    file.writeSync(JSON.stringify({ ...d, lesson }));
    setItems({ ...state.items, [key]: { ...state.items[key], summary: summarize(lesson) } });
  } catch {
    // Giữ bản cũ
  }
}

const TR_REFRESH_MS = 24 * 60 * 60_000;
const refreshingTr = new Set<string>();

/** Bản dịch + cụm từ trên server được soát / sửa sau khi tải → lấy lại, nhiều nhất 1 lần / ngày; câu nào không lấy được thì giữ bản cũ */
async function refreshText(key: string, lesson: Lesson, user: number | null) {
  const at = state.items[key]?.at;
  if (at === undefined || refreshingTr.has(key)) return;
  const gone = () => state.items[key]?.at !== at; // đã xoá hoặc tải lại giữa chừng
  refreshingTr.add(key);
  try {
    const file = new File(dirOf(key), "lesson.json");
    const read = () => JSON.parse(file.textSync()) as SavedLesson;
    if (Date.now() - (read().trAt ?? 0) < TR_REFRESH_MS) return;
    const texts = sentencesOf(lesson);
    const lang = currentLang();
    const got = await collect(texts, 40, gone, fetchTranslations);
    const phrases = user === null ? null : await collect(texts, 40, gone, (list) => fetchPhrases(list, lang));
    if (gone()) return;
    const fresh = Object.fromEntries(Object.entries(got).filter(([, v]) => v));
    const d = read();
    const done = texts.every((x) => x in got && (!phrases || x in phrases));
    file.writeSync(
      JSON.stringify({ ...d, tr: { ...d.tr, ...fresh }, phr: { ...d.phr, ...withLang(phrases ?? {}, lang) }, ...(done ? { trAt: Date.now() } : {}) }),
    );
  } catch {
    // Giữ bản cũ
  } finally {
    refreshingTr.delete(key);
  }
}

const sentencesOf = (lesson: Lesson) => [...new Set(mergeIntoSentences(lesson.segments).map((s) => s.text))].filter((x) => x.length <= 500);
const fetchTranslations = (sentences: string[]) =>
  api<{ translations: string[] }>("/translate", { method: "POST", body: { sentences } }).then((r) => r.translations);

const fetchPhrases = (sentences: string[], lang: string) =>
  api<{ phrases: Phrase[][] }>("/phrases", { method: "POST", body: { sentences, lang } }).then((r) => r.phrases);
const withLang = (phrases: Record<string, Phrase[]>, lang: string) => Object.fromEntries(Object.entries(phrases).map(([x, v]) => [`${lang}|${x}`, v]));

function summarize({ segments, ...l }: Lesson): LessonSummary {
  const texts = mergeIntoSentences(segments).map((s) => s.text);
  return { ...l, segmentCount: segments.length, sentenceCount: texts.length, dictSentenceCount: texts.filter(hasWords).length };
}

const aborts = new Map<string, AbortController>();
export const cancelDownload = (id: number, user: number | null) => aborts.get(keyOf(id, user))?.abort();

/** Gọi API theo từng mẻ câu; lỗi giữa chừng (hết lượt AI, mất mạng) → giữ phần đã có, không làm hỏng lượt tải */
async function collect<T>(texts: string[], size: number, stopped: () => boolean, fetchBatch: (list: string[]) => Promise<T[]>): Promise<Record<string, T>> {
  const out: Record<string, T> = {};
  try {
    for (let i = 0; i < texts.length && !stopped(); i += size) {
      const list = texts.slice(i, i + size);
      const got = await fetchBatch(list);
      list.forEach((x, k) => {
        if (got[k] !== undefined) out[x] = got[k];
      });
    }
  } catch {
    // Thiếu câu nào thì lúc học có mạng app tự lấy câu đó
  }
  return out;
}

/** Tải bài về máy. Người dùng huỷ → im lặng; lỗi → ném Error */
export async function downloadLesson(id: number, user: number | null): Promise<void> {
  const key = keyOf(id, user);
  if (aborts.has(key) || state.items[key]) return;
  const abort = new AbortController();
  const stopped = () => abort.signal.aborted;
  aborts.set(key, abort);
  setActive(key, 0);
  let saved = false;
  try {
    const { lesson } = await api<{ lesson: Lesson }>(`/lessons/${id}?podcast=1`);
    if (!lesson.audioUrl) throw new Error(t("offline.failed"));
    removeDir(key);
    const dir = dirOf(key);
    dir.create({ idempotent: true, intermediates: true });

    const ext = /\.(mp3|m4a|aac|mp4|ogg|wav)(?=$|[?#])/i.exec(lesson.audioUrl)?.[1]?.toLowerCase() ?? "mp3";
    const audio = new File(dir, `audio.${ext}`);
    const getAudio = async (url: string) => {
      await File.downloadFileAsync(url, audio, {
        idempotent: true,
        signal: abort.signal,
        onProgress: ({ bytesWritten, totalBytes }) => {
          if (totalBytes <= 0 || stopped()) return;
          const pct = Math.min(90, Math.floor((bytesWritten / totalBytes) * 90));
          if (pct > (state.active[key] ?? 0)) setActive(key, pct);
        },
      });
      if (!audio.exists || audio.size < MIN_AUDIO_BYTES) throw new Error(t("offline.failed"));
    };
    try {
      await getAudio(lesson.audioUrl);
    } catch (e) {
      if (stopped()) return;
      // Link audio hết hạn → xin link mới từ RSS 1 lần, như lúc phát
      const r = await api<{ audioUrl: string }>(`/lessons/${id}/refresh-audio`, { method: "POST" }).catch(() => null);
      if (!r || r.audioUrl === lesson.audioUrl) throw e;
      await getAudio(r.audioUrl);
    }
    if (stopped()) return;
    setActive(key, 90);

    let cover: File | null = null;
    if (lesson.coverUrl) {
      cover = new File(dir, "cover.img");
      try {
        await File.downloadFileAsync(lesson.coverUrl, cover, { idempotent: true, signal: abort.signal });
      } catch {
        cover = null;
      }
    }

    const texts = sentencesOf(lesson);
    const lang = currentLang();
    const [tr, phrases] = await Promise.all([
      collect(texts, 40, stopped, fetchTranslations),
      user === null
        ? ({} as Record<string, Phrase[]>)
        : collect(texts, 40, stopped, (list) => fetchPhrases(list, lang)),
    ]);
    if (stopped()) return;
    setActive(key, 97);

    // Tiến độ + Exp hiện có của bài → mở lúc không có mạng vẫn học tiếp đúng chỗ
    if (user !== null) {
      await loadProgress(user, sourceOf(id), true);
      const p = await loadPoints<Partial<PointsSnapshot>>(user, sourceOf(id), true);
      rememberPoints(user, sourceOf(id), { idx: p.idx ?? [], openWords: p.openWords ?? {}, hinted: p.hinted ?? {} });
    }
    if (stopped()) return;

    const text: OfflineText = { tr, phr: withLang(phrases, lang) };
    new File(dir, "lesson.json").writeSync(JSON.stringify({ lesson, ...text }));
    setItems({
      ...state.items,
      [key]: {
        id,
        owner: user,
        summary: summarize(lesson),
        audio: audio.name,
        cover: cover?.name ?? null,
        size: audio.size + (cover?.size ?? 0),
        at: Date.now(),
      },
    });
    saved = true;
  } catch (e) {
    if (stopped()) return;
    throw e instanceof ApiError ? e : new Error(t("api.noConnection"));
  } finally {
    if (!saved) {
      removeDir(key);
      if (user !== null) forgetStudy(user, sourceOf(id));
    }
    aborts.delete(key);
    setActive(key, null);
  }
}

export function removeOffline(id: number, user: number | null) {
  const key = findKey(id, user);
  if (!key) return;
  const items = { ...state.items };
  delete items[key];
  setItems(items);
  removeDir(key);
  if (user !== null) forgetStudy(user, sourceOf(id));
}

/** Xoá tài khoản → xoá các bài tài khoản đó đã tải */
export function purgeOffline(user: number) {
  const mine = Object.entries(state.items).filter(([, it]) => it.owner === user);
  if (!mine.length) return;
  setItems(Object.fromEntries(Object.entries(state.items).filter(([, it]) => it.owner !== user)));
  mine.forEach(([key]) => removeDir(key));
}

/** Trạng thái tải của 1 bài: số = đang tải (%), true = đã tải, false = chưa */
export const useOffline = (id: number, user: number | null): number | boolean =>
  useSyncExternalStore(subscribe, () => state.active[keyOf(id, user)] ?? findKey(id, user) !== null);

/** Các bài `user` mở được khi không có mạng, tải sau đứng trước */
export function useOfflineLessons(user: number | null): { lessons: LessonSummary[]; size: number } {
  const items = useSyncExternalStore(subscribe, () => state.items);
  return useMemo(() => {
    const mine = Object.entries(items)
      .filter(([key, it]) => it.owner === user || (it.owner === null && !items[keyOf(it.id, user)] && key === keyOf(it.id, null)))
      .sort(([, a], [, b]) => b.at - a.at);
    return {
      lessons: mine.map(([key, it]) => withLocalMedia({ ...it.summary, access: undefined }, key, it)),
      size: mine.reduce((n, [, it]) => n + it.size, 0),
    };
  }, [items, user]);
}
