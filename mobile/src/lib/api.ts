import type { LessonAccess } from "@shared/lesson-lock";
import type { Mastery } from "@shared/srs";
import { File } from "expo-file-system";
import type { Segment } from "@shared/subtitles";
import { serverError, t } from "./i18n";

/** Gọi API /api/v1 của server web (Next.js). Lỗi → ném Error với thông báo tiếng Việt của server. */

const DEFAULT_API_URL = __DEV__ ? "http://localhost:3000" : "https://hallovn.de";
export const API_URL = (process.env.EXPO_PUBLIC_API_URL || DEFAULT_API_URL).replace(/\/$/, "");

export type User = {
  id: number;
  name: string;
  email: string;
  role: "user" | "admin";
  lang: string | null; // ngôn ngữ giao diện lưu theo tài khoản
  hasPassword?: boolean; // false = tài khoản Google / Apple chưa đặt mật khẩu (server cũ không gửi → coi như có)
  fixedAdmin?: boolean; // admin chính: không đổi email / mật khẩu, không xoá được tài khoản
  avatarUrl?: string | null; // "/api/v1/avatar/<id>?v=…" — xem cần token (dùng avatarSource)
  vocabAutoSave?: boolean; // cài đặt cá nhân: chạm tra từ trong bài học là tự lưu vào sổ (server cũ không gửi → tắt)
  createdAt: string;
};

export type LessonSummary = {
  id: number;
  slug?: string;
  title: string;
  videoId: string;
  description: string;
  level: string;
  published: boolean;
  dictation: boolean; // luôn true: bài nào cũng có Chính tả + Shadowing
  ownerId?: number | null;
  channel?: string;
  channelUrl?: string | null;
  channelAvatar?: string | null;
  // Bài podcast (videoId = "pod:…"): phát audio thay video YouTube — server chỉ gửi bài podcast khi app gọi kèm ?podcast=1
  audioUrl?: string | null;
  coverUrl?: string | null;
  sourceUrl?: string | null;
  createdAt: string;
  segmentCount: number; // số dòng phụ đề thô
  sentenceCount?: number; // số câu sau khi gộp, như màn học đếm (server cũ không gửi → dùng segmentCount)
  dictSentenceCount?: number; // số câu có chữ chép được chính tả
  wordCount?: number;
  duration?: number;
  open?: boolean; // ai cũng học được (admin mở / khoá từng bài)
  added?: boolean; // đã thêm vào thư viện (chỉ có trong danh sách bài)
  addedAt?: number; // lúc thêm vào thư viện, ms (server cũ không gửi)
  access?: LessonAccess; // với người đang dùng — "locked" = phải trả Exp (chỉ có trong danh sách bài)
};
/** Bài riêng từ link YouTube chưa học được — working: đang lấy phụ đề · polish: đang soát phụ đề, canh giờ · error: chưa trừ Exp */
export type OwnPending = { videoId: string; title: string; state: "working" | "polish" | "error"; error: string };
/** GET /lessons/own: price = giá tạo một bài riêng (admin: 0) */
export type OwnStatus = { pending: OwnPending[]; price: number; points: number };

export type Lesson = Omit<LessonSummary, "segmentCount"> & { segments: Segment[] };

/** Tiến độ học 1 bài (GET/PUT /progress) — source: "/lesson/3" */
export type DictResult = { correct: number; total: number };

/** Số câu Chính tả đã xong = đã chép (luyện nói không bắt buộc, giống server) */
export const dictCompleteCount = (dictDone: Record<string, DictResult>) => Object.keys(dictDone).length;
export type Progress = {
  source: string;
  title: string;
  idx: number;
  total: number;
  mode: "shadow" | "dictation";
  dictLevel: string;
  dictDone: Record<string, DictResult>;
  seen?: number[]; // các câu đã thực sự nghe (server cũ không gửi)
  spoken?: number[]; // Chính tả: các câu đã luyện nói đạt, chỉ để hiện dấu Đạt (server cũ không gửi)
  dictPick?: number[]; // Chính tả: các câu của lượt đang làm (server cũ không gửi)
  dictRoundPts?: Record<number, number>; // điểm được của từng câu trong lượt đang làm (server cũ không gửi)
  dictRoundSpent?: Record<number, number>; // số từ đã xem của từng câu trong lượt đang làm (server cũ không gửi)
  dictDrafts?: Record<string, { input: string; revealed: number[] }>;
  completed?: number;
  dictAt?: number; // lần cuối chép Chính tả (ms) — luật tạm gác 7 ngày (server cũ không gửi)
  updatedAt: number;
};
/** Mục trong danh sách tiến độ (GET /progress không có source) */
export type ProgressSummary = Omit<Progress, "dictDone" | "seen" | "spoken" | "dictPick" | "dictDrafts"> & {
  dictCount: number; // số câu Chính tả đã xong (= đã chép)
  dictWrittenCount?: number; // số câu đã chép (server cũ không gửi → dictCount)
  dictDraftCount?: number;
  seenCount?: number;
};
/** Thống kê học tập (GET /stats?tz=…) — ok = số lần nhớ được trên n lần ôn */
export type Rate = { n: number; ok: number };
export type Stats = {
  dueToday: number;
  streak: number;
  recall30: Rate;
  retention7: Rate;
  retention30: Rate;
  days: { day: string; reviews: number }[]; // 14 ngày, cũ → mới, "YYYY-MM-DD" theo giờ máy
  mastery: Record<Mastery, number>;
  forgotten: { id: number; word: string; meaning: string; lapses: number }[];
  points?: Points; // server cũ không gửi
  finished?: number; // số bài đã học xong (server cũ không gửi)
  sentences?: number;
  activity?: Activity; // server cũ không gửi
};
/** Lịch ngày đã học + số liệu cột mốc (giống Activity trong src/lib/db.ts) */
export type Activity = {
  calendar: { day: string; exp: number; reviews: number; spoken?: number }[]; // ngày có học trong 53 tuần gần nhất, cũ → mới
  activeDays: number;
  bestStreak: number;
  typedWords: number;
};
/** Điểm chính tả (GET/POST /points): gõ đúng 1 từ → +1 ngay, mỗi từ của câu chỉ tính 1 lần; từ bấm xem không được Exp · today theo giờ máy (Exp cũ có thể âm) */
export type Points = { total: number; today: number; dayStreak?: number; studiedToday?: boolean };


/** Nghĩa 1 từ theo ngữ cảnh câu, kiểu nói hằng ngày (POST /word) */
/** GET /leaderboard: xếp theo tổng Exp kiếm được; tên người khác chỉ còn từ đầu. rank = null: chưa có điểm, hoặc là admin */
export type LeaderboardEntry = { rank: number; id: number; name: string; total: number };
export type Leaderboard = { top: LeaderboardEntry[]; me: { rank: number | null; total: number }; players: number };

export type WordInfo = { word: string; meaning: string };
/** Chi tiết cho tab Ví dụ / Giải thích (POST /word { detail: true }); từ cần học trong ví dụ được bọc **…** */
export type WordDetail = {
  lemma: string;
  ipa?: string;
  pos: string;
  grammar: string;
  explanation: string;
  examples: { de: string; tr: string }[];
  synonyms?: { word: string; note?: string }[];
  // Các nghĩa phổ biến (nghĩa trong câu đứng đầu, current = true) — server cũ không gửi
  senses?: { meaning: string; use: string; de: string; tr: string; current: boolean }[];
  forms?: { form: string; note: string }[]; // các dạng quan trọng
  tip?: string; // mẹo nhớ
  cues?: { cue: string; meaning: string }[]; // từ đi kèm → nghĩa
  idiom?: { de: string; note: string } | null; // câu nói hay gặp
};

export type VocabItem = {
  id: number;
  word: string;
  meaning: string;
  context: string;
  sourceUrl: string | null;
  sourceTitle: string;
  createdAt: string;
  // Lịch ôn (lặp lại ngắt quãng) — server cũ không gửi → coi như từ mới
  stage?: number; // mức nhớ 0 (mới) … 8
  dueAt?: number | null; // ms, null = từ mới
  lapses?: number;
  mastery?: Mastery; // thành thạo suy ra từ lịch sử ôn (server cũ không gửi)
  examples?: VocabExample[]; // câu ví dụ thêm ngoài câu chính `context` (server cũ không gửi)
  // Danh từ (AI xác định dần qua POST /vocab/nouns): mạo từ, "-" = không phải danh từ, "" = chưa xác định, undefined = server cũ
  gender?: "der" | "die" | "das" | "-" | "";
  singular?: string;
  plural?: string;
};
export type VocabExample = { id: number; context: string; sourceUrl: string | null; sourceTitle: string };

/** Bộ từ vựng có sẵn (GET /vocab/decks) — saved = số từ đã có trong sổ, learned = số từ đã học trong bộ (chỉ khi đăng nhập) */
export type DeckSummary = {
  slug: string;
  title: string;
  description: string;
  category: string; // các bộ cùng category hiện chung 1 mục
  level: string;
  cover: string | null; // "/decks/…" trên server hoặc URL đầy đủ; null = app tự vẽ bìa
  order: number;
  wordCount: number;
  topicCount?: number; // > 0: bấm vào bộ ra danh sách chủ đề
  saved?: number;
  learned?: number;
};
/** Chủ đề trong bộ ("an-uong" · "Ăn uống" · "🍽️") kèm số từ / số từ đã có trong sổ / số từ đã học */
export type DeckTopic = { id: string; title: string; icon: string; wordCount: number; saved: number; learned: number };
export type DeckWord = {
  key: string; // khoá mục trong bộ — phân biệt từ đồng âm
  word: string; // không kèm mạo từ
  gender: "der" | "die" | "das" | "-" | "";
  plural: string;
  meaning: string;
  example: string;
  topic: string;
  image?: string | null; // hình minh hoạ "/emoji/<mã>.webp" trên server (deckCover → URL đầy đủ); null = dùng biểu tượng chủ đề
  saved: boolean; // đã có trong sổ
  learned: boolean; // đã học trong bộ này
};
/**
 * GET /vocab/decks/<slug>[?topic=<id>] — bộ chia chủ đề: chưa có từ (words rỗng) tới khi chọn chủ đề;
 * có ?topic → chỉ từ của chủ đề đó
 */
export type Deck = Omit<DeckSummary, "topicCount"> & {
  topics: DeckTopic[];
  topic: Omit<DeckTopic, "wordCount" | "saved" | "learned"> | null;
  words: DeckWord[];
  distractors?: DeckWord[];
};
/** Ảnh bìa bộ từ → URL đầy đủ */
export const deckCover = (cover: string) => (/^https?:\/\//.test(cover) ? cover : API_URL + cover);

let token: string | null = null;
export const setApiToken = (t: string | null) => {
  token = t;
};

export class ApiError extends Error {
  constructor(
    message: string,
    public status: number,
    public data: Record<string, unknown> = {}, // toàn bộ JSON lỗi server trả (vd. { error, id })
  ) {
    super(message);
  }
}

/**
 * Đếm số lần sổ từ thay đổi (lưu / sửa / xoá / ôn — mọi request không phải GET tới /vocab…).
 * Tab Từ vựng so số này để biết có cần tải lại sổ không, thay vì tải lại mỗi lần mở tab.
 */
let vocabVersion = 0;
export const getVocabVersion = () => vocabVersion;
/** Tương tự cho danh sách bài học (admin thêm / sửa / đăng / xoá bài) → tab Bài học tải lại */
let lessonsVersion = 0;
export const getLessonsVersion = () => lessonsVersion;

const API_TIMEOUT_MS = 30_000;
const UPLOAD_TIMEOUT_MS = 90_000;

export async function api<T>(path: string, init: { method?: string; body?: unknown; timeoutMs?: number } = {}): Promise<T> {
  let res: Response;
  // FormData (gửi file ghi âm) → fetch tự đặt Content-Type multipart
  const form = init.body instanceof FormData;
  // Mạng yếu: không để màn hình chờ ~60 giây (mặc định của iOS) — quá hạn → báo mất kết nối như lỗi mạng.
  // Gửi file (ghi âm / ảnh) hoặc Whisper cho lâu hơn. AbortSignal.timeout chưa chắc có trên Hermes → tự hẹn giờ.
  const abort = new AbortController();
  const timer = setTimeout(() => abort.abort(), init.timeoutMs ?? (form ? UPLOAD_TIMEOUT_MS : API_TIMEOUT_MS));
  try {
    res = await fetch(API_URL + "/api/v1" + path, {
      signal: abort.signal,
      method: init.method ?? "GET",
      headers: {
        ...(init.body !== undefined && !form ? { "Content-Type": "application/json" } : {}),
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: form ? (init.body as FormData) : init.body !== undefined ? JSON.stringify(init.body) : undefined,
    });
  } catch (e) {
    // Lỗi gốc chỉ in khi dev (vd. FormData sai kiểu cũng bị fetch ném ra như lỗi mạng)
    if (__DEV__) console.warn(`[api] không kết nối được ${API_URL}${path}`, e); // địa chỉ server chỉ hiện khi dev
    clearTimeout(timer);
    throw new ApiError(t("api.noConnection"), 0);
  }
  const data = await res.json().catch(() => ({}));
  clearTimeout(timer);
  // Hết giờ giữa lúc đọc nội dung: không trả về {} như thể thành công
  if (abort.signal.aborted) throw new ApiError(t("api.noConnection"), 0);
  if (!res.ok) throw new ApiError(data.error ? serverError(data.error) : t("api.serverError", { status: res.status }), res.status, data);
  if ((init.method ?? "GET") !== "GET" && /^\/vocab(\/|$)/.test(path)) vocabVersion++;
  if ((init.method ?? "GET") !== "GET" && /^\/lessons(\/|$)/.test(path)) lessonsVersion++;
  return data as T;
}

/**
 * FormData chỉ có 1 file (trường "file") từ file trên máy, để gửi lên server.
 * fetch của Expo (expo/fetch) KHÔNG nhận kiểu cũ của React Native { uri, name, type } → dùng File của expo-file-system
 * (đọc được bytes, tên file giữ đuôi .m4a / .jpg để server / Whisper nhận đúng định dạng).
 */
export function fileForm(uri: string): FormData {
  const body = new FormData();
  body.append("file", new File(uri) as unknown as Blob);
  return body;
}

/** Header đăng nhập cho request tự gọi ngoài api() (tải file, ảnh…) */
export const authHeaders = (): Record<string, string> | undefined => (token ? { Authorization: `Bearer ${token}` } : undefined);

/** Nguồn ảnh đại diện cho expo-image (kèm token — server chỉ cho chính chủ / admin xem) */
export const avatarSource = (url: string) => ({ uri: API_URL + url, headers: authHeaders() });

/** Ảnh bìa YouTube: mq 320×180 (ảnh nhỏ) · hq 480×360 (thẻ lớn trên iPad; có viền đen trên dưới, contentFit "cover" cắt đúng phần viền) */
export const isPodcastId = (videoId: string | null | undefined) => !!videoId && videoId.startsWith("pod:");
/** Ảnh bài học: ảnh bìa podcast → ảnh mặc định (podcast không có ảnh) → ảnh YouTube */
export const thumb = (videoId: string, size: "mq" | "hq" = "mq", coverUrl?: string | null) =>
  coverUrl || (isPodcastId(videoId) ? `${API_URL}/mascot.svg` : `https://i.ytimg.com/vi/${videoId}/${size}default.jpg`);
