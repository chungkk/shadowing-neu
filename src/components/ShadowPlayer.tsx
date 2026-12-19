"use client";

import { Fragment, useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import {
  ArrowRight,
  Check,
  CircleCheck,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  Eye,
  EyeOff,
  Film,
  Headphones,
  Keyboard,
  Languages,
  Layers,
  Lock,
  Maximize2,
  Minimize2,
  Mic,
  Pause,
  Pencil,
  Play,
  RotateCcw,
  Settings2,
  Square,
  Star,
  TriangleAlert,
  VideoOff,
  Volume2,
  VolumeX,
  X,
} from "lucide-react";
import { formatTime, mergeIntoSentences, type Segment } from "@/lib/subtitles";
import { checkSlots, comboGain, dictationWordCount, hasWords, hasWrongSlot, normalizeDictLevel, pickDictation, slotsFromInput, type DictationLevel } from "@/lib/dictation";
import { tokenize, type Phrase } from "@/lib/phrase-match";
import type { PlayerHandle } from "@/lib/player";
import { clientApi } from "@/lib/client-api";
import { isSentence } from "@/lib/review";
import { emitPoints } from "@/lib/points";
import { prefetchGerman } from "@/lib/speak";
import { lessonPath } from "@/lib/slug";
import {
  DICTATION_IDLE_DAYS,
  DICTATION_LIMITS,
  DICTATION_MAX_CONCURRENT,
  DICTATION_MIN_PERCENT,
  calcDictationPercent,
  hasStartedDictation,
  isDictationUnlocked,
  isIdleDictation,
  lessonsNeededToUnlock,
  minDictationSentences,
  pickClosestBlocker,
  readGuestDictSession,
  remainingToUnlock,
  removeDictationBlocker,
  resetGuestDictSession,
  saveGuestDictSession,
  upsertDictationBlocker,
  writeUserDictationBlockers,
  type DictationBlocker,
} from "@/lib/lesson-lock";
import { useActiveDictationBlockers } from "@/hooks/useDictationLock";
import { useRecorder } from "@/hooks/useRecorder";
import { useLocalStorage } from "@/hooks/useLocalStorage";
import { CUES_KEY } from "@/lib/cues";
import { SHADOW_MIN_DURATION_MS } from "@/lib/milestones";
import { useBackHref } from "@/hooks/useBackHref";
import { useConfirm } from "./ConfirmDialog";
import YouTubePlayer, { type YouTubePlayState } from "./YouTubePlayer";
import PodcastAudioPlayer from "./PodcastAudioPlayer";
import { lessonThumb } from "@/lib/media";
import LevelBadge from "./LevelBadge";
import DictationPanel, { type DictDraft } from "./DictationPanel";
import Mascot from "./Mascot";
import StudyTimer from "./StudyTimer";
import { GuestTrialNote, GuestWall, useGuestQuota } from "./GuestQuota";
import { ExpIcon } from "./PointsBadge";
import { SoundMark } from "./SoundBars";
import WordPopup from "./WordPopup";
import { Button, ButtonLink, IconButton, IconButtonLink, buttonVariants, iconButtonClass } from "@/components/ui/Button";

type Settings = {
  mode: "segment" | "free"; // dừng sau mỗi câu | phát liên tục
  rate: number;
  repeat: number; // số lần phát mỗi câu
  autoNext: boolean;
  hideText: boolean;
  hideMedia: boolean; // thu gọn khung video (vẫn phát tiếng)
  dictHideMedia: boolean; // như hideMedia nhưng riêng cho Chính tả bài podcast (bật / tắt độc lập với Shadowing)
  dictHideVideo: boolean; // Chính tả bài video YouTube: ẩn video — mặc định bật (khoá mới, không lấy lựa chọn cũ của dictHideMedia)
  practice: "shadow" | "dictation"; // nói theo | nghe chép chính tả
  dictLevel: DictationLevel;
  showTranslation: boolean; // hiện bản dịch tiếng Việt dưới mỗi câu
};

const DEFAULTS: Settings = {
  mode: "segment",
  rate: 1,
  repeat: 1,
  autoNext: false,
  hideText: false,
  hideMedia: false,
  dictHideMedia: false,
  dictHideVideo: true,
  practice: "shadow",
  dictLevel: "easy",
  showTranslation: false,
};

const SETTINGS_KEY = "shadow-settings";
const NO_SETTINGS: Partial<Settings> = {};
/** Các bài người học đã bấm "Bỏ qua" để vào Shadowing khi chưa chép xong Chính tả (lưu trên trình duyệt) */
const SHADOW_SKIP_KEY = "hallovn-shadow-skip";
const NO_SKIPS: number[] = [];
const RATES = [0.5, 0.75, 0.85, 1, 1.25];
const LANG = "vi"; // ngôn ngữ nghĩa cụm từ (giao diện web chỉ có tiếng Việt)

type DictResult = { correct: number; total: number };
/** Tiến độ 1 bài (GET /progress?source=…) — dùng chung với app */
type Progress = {
  idx: number;
  mode: "shadow" | "dictation";
  dictLevel: string;
  dictDone: Record<string, DictResult>;
  seen?: number[];
  dictPick?: number[];
  dictRoundPts?: Record<number, number>;
  dictRoundSpent?: Record<number, number>;
  dictDrafts?: Record<string, DictDraft>;
  completed?: number;
  dictAt?: number;
};
type VocabItem = { id: number; word: string; meaning: string; context: string };

/** Nút bật/tắt gọn nằm trong 1 nhóm `.tabs` (thanh tuỳ chọn hiển thị ở đầu bài): bật → nền xanh nhạt */
function ViewToggle({
  on,
  onToggle,
  icon: Icon,
  label,
  title,
  iconOnly,
}: {
  on: boolean;
  onToggle: () => void;
  icon: typeof Star;
  label: string;
  title?: string;
  iconOnly?: boolean; // header cột: chỉ icon, tên nằm ở tooltip + aria-label
}) {
  return (
    <button role="switch" aria-checked={on} onClick={onToggle} title={title ?? label} aria-label={iconOnly ? label : undefined} className="tab tab-toggle">
      <Icon className="size-4" aria-hidden />
      {!iconOnly && label}
    </button>
  );
}

/** Nhóm nút chọn 1 trong nhiều (Shadowing/Chính tả, Điền từ/Dễ/Khó…) */
function Segmented<T extends string>({
  options,
  value,
  onChange,
  className = "",
  label,
  small,
}: {
  options: readonly (readonly [T, ReactNode, string?])[]; // [giá trị, nhãn, tooltip]
  value: T;
  onChange: (v: T) => void;
  className?: string;
  label?: string; // tên nhóm cho trình đọc màn hình
  small?: boolean; // cỡ gọn cho header cột
}) {
  return (
    <div role="tablist" aria-label={label} className={`tabs ${small ? "tabs-sm" : ""} ${className}`}>
      {options.map(([v, text, title]) => (
        <button key={v} role="tab" aria-selected={value === v} title={title} onClick={() => onChange(v)} className={`tab ${small ? "" : "px-4"}`}>
          {text}
        </button>
      ))}
    </div>
  );
}

const DICT_LEVELS = [
  ["cloze", "Điền từ", "Ẩn các từ mang nghĩa, hiện sẵn từ dễ (ich, du, der, und…) và tên riêng, không gợi ý"],
  ["easy", "Dễ", "Hiện từ đầu câu và tên riêng, gợi ý chữ cái đầu"],
  ["hard", "Khó", "Hiện từ đầu câu và tên riêng, không gợi ý"],
] as const;

/** "Kamera," → "Kamera" (bỏ dấu câu quanh từ) */
const cleanWord = (w: string) => w.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, "");

/** "Guten Tag!" → "****** ***!" (chế độ ẩn chữ) */
const mask = (s: string) => s.replace(/[\p{L}\p{N}]/gu, "*");

/**
 * 1 câu tách theo từ: cụm từ cố định tô xanh + gạch chân (bấm → bảng tra cả cụm), từ đã lưu tô vàng.
 * Không truyền onWord → từ thường chỉ hiện chữ (bấm vào khung câu để phát).
 */
function SentenceText({
  text,
  phrases,
  saved,
  onWord,
  onPhrase,
}: {
  text: string;
  phrases: Phrase[];
  saved?: Map<string, number>;
  onWord?: (word: string) => void;
  onPhrase?: (p: Phrase) => void;
}) {
  const tokens = tokenize(text, phrases);
  return tokens.map(({ word: w, phrase: p }, k) => {
    const joined = p >= 0 && tokens[k + 1]?.phrase === p; // gạch chân liền giữa các từ cùng cụm
    const cw = cleanWord(w);
    const cls =
      p >= 0 ? "font-semibold text-phrase underline decoration-phrase/60 underline-offset-4" : saved?.has(cw.toLowerCase()) ? "text-amber" : "";
    const click = p >= 0 ? onPhrase && (() => onPhrase(phrases[p])) : onWord && cw ? () => onWord(cw) : undefined;
    return (
      <Fragment key={k}>
        {click ? (
          <button
            title={p >= 0 ? "Xem cụm từ" : "Tra từ / lưu từ"}
            onClick={(e) => {
              e.stopPropagation();
              click();
            }}
            className={`cursor-pointer rounded-md px-0.5 transition-colors hover:bg-accent-soft ${cls}`}
          >
            {w}
          </button>
        ) : (
          <span className={cls}>{w}</span>
        )}
        {joined ? <span className={cls}> </span> : " "}
      </Fragment>
    );
  });
}

/** Các trang được coi là "danh sách" để nút ← của bài học quay về */
const BACK_FROM = ["/tieng-duc", "/tieng-duc/kenh/", "/tieng-duc/trinh-do/", "/vocab/notebook"] as const;

const EMPTY_SERVER_BLOCKERS: DictationBlocker[] = [];

/** Câu Chính tả đang chép dở: từ đã gõ đúng / đã bấm xem / cho sẵn → chữ; từ chưa có → null. Chưa lộ từ nào → null (giữ "Đang chép…") */
function draftWords(text: string, draft: DictDraft, level: DictationLevel): (string | null)[] | null {
  const r = checkSlots(text, slotsFromInput(text, draft.input), new Set(draft.revealed), level);
  const words = r.words.map((w) => (w.state === "correct" || w.state === "revealed" || w.state === "given" ? w.text : null));
  return r.words.some((w) => w.state === "correct" || w.state === "revealed") ? words : null;
}

export default function ShadowPlayer({
  lessonId,
  lessonSlug,
  userId = null,
  title,
  level,
  videoId,
  podcast = null,
  segments: rawSegments,
  backHref: defaultBack = "/tieng-duc", // danh sách bài học (trang chủ "/" chỉ là trang giới thiệu)
  loggedIn = false,
  vocabAutoSave = false,
  sourceUrl = null,
  allowDictation = false,
  earnPoints = true,
  enforceDictationLock = false,
  serverBlockers = EMPTY_SERVER_BLOCKERS,
  serverAt = 0,
  initialDictPercent = 0,
  initialCompleted = 0,
  editHref,
  peekAt,
  children,
}: {
  lessonId?: number;
  peekAt?: number; // mở từ kết quả tra từ: chỉ xem câu này (số thứ tự từ 0), không đụng tới tiến độ đang học
  lessonSlug?: string;
  userId?: number | null;
  title: string;
  level?: string;
  loggedIn?: boolean; // đã đăng nhập → tra từ, cụm từ, lưu từ / đánh dấu câu, đồng bộ tiến độ
  vocabAutoSave?: boolean; // cài đặt cá nhân: bấm tra từ là tự lưu vào sổ từ vựng
  sourceUrl?: string | null; // trang hiện tại (/lesson/1), lưu kèm từ vựng để mở lại
  allowDictation?: boolean; // bài admin bật Chính tả; video tự dán chỉ Shadowing
  earnPoints?: boolean; // false: bài riêng — chép chính tả không được / không mất Exp
  enforceDictationLock?: boolean; // true: bài công khai bật Chính tả → áp dụng khoá tối đa 3 bài đồng thời / ≥ 90%
  serverBlockers?: DictationBlocker[];
  serverAt?: number;
  initialDictPercent?: number;
  initialCompleted?: number;
  videoId: string;
  podcast?: { audioUrl: string; coverUrl: string | null; channel: string | null; sourceHref: string | null } | null; // bài podcast → phát audio thay video YouTube
  segments: Segment[];
  backHref?: string;
  editHref?: string; // chỉ admin: nút ✎ mở thẳng trang sửa bài
  children?: ReactNode; // thông tin thêm hiển thị dưới video
}) {
  // ← về đúng danh sách vừa rời (trang kênh, trình độ, danh sách đang lọc, sổ tay từ); mở thẳng thì về danh sách bài học
  const backHref = useBackHref(defaultBack, BACK_FROM);
  // Đọc cài đặt qua useSyncExternalStore: server và lần hydrate đầu dùng DEFAULTS, không lệch HTML
  const [stored, setStored] = useLocalStorage(SETTINGS_KEY, NO_SETTINGS);
  const settings = useMemo<Settings>(
    () => ({
      ...DEFAULTS,
      ...stored,
      dictLevel: normalizeDictLevel(stored.dictLevel, DEFAULTS.dictLevel),
      ...(allowDictation ? {} : { practice: "shadow" as const }),
    }),
    [stored, allowDictation],
  );
  const segments = useMemo(
    // Luôn gộp thành câu: tiến độ / điểm Dictation lưu theo số thứ tự câu đã gộp (web và app giống nhau)
    () => mergeIntoSentences(rawSegments),
    [rawSegments],
  );
  const texts = useMemo(() => segments.map((s) => s.text), [segments]);
  const dictTotal = useMemo(() => texts.filter(hasWords).length, [texts]); // số câu chép được (bỏ câu chỉ có ký hiệu)
  // Đang "xem câu" (?cau=): hiện chữ như Shadowing dù bài chưa chép Chính tả, không lưu tiến độ cho tới khi bấm học bài này
  const [peek, setPeek] = useState(peekAt !== undefined && peekAt < segments.length);
  const resumeIdx = useRef(0); // câu đang học dở — quay về khi thôi xem câu
  const [idx, setIdx] = useState(peek ? peekAt! : 0);
  const [playing, setPlaying] = useState(false);
  const [panel, setPanel] = useState<"settings" | null>(null);
  // Điện thoại đang gõ chính tả (bàn phím mở) → thu video về 0 (vẫn phát tiếng) để nhường chỗ cho ô gõ
  const [typing, setTyping] = useState(false);
  const [picked, setPicked] = useState<{ word: string; context: string; marks?: string[] } | null>(null); // bảng tra từ đang mở
  // Chế độ tập trung: ẩn thanh trên / thanh dưới / chân trang của cả web (html[data-focus], styles/pages/lesson-focus.css);
  // Chính tả còn ẩn cột "Lượt chính tả", đồng hồ, nhãn trình độ — chỉ còn video, ô gõ và thanh tiến độ. Nhớ cho các bài sau
  const [focus, setFocus] = useLocalStorage<boolean>("lesson-focus", false);
  const [sound, setSound] = useLocalStorage<boolean>(CUES_KEY, true); // âm thanh + rung khi chép chính tả (lib/cues.ts)
  useEffect(() => {
    document.documentElement.toggleAttribute("data-focus", focus);
    return () => document.documentElement.removeAttribute("data-focus");
  }, [focus]);
  const [saved, setSaved] = useState<Map<string, number>>(new Map()); // từ đã lưu (chữ thường) → id trong sổ từ vựng
  const [stars, setStars] = useState<Map<string, number>>(new Map()); // câu ⭐ (chữ thường) → id
  const [starFilter, setStarFilter] = useState(false); // Shadowing: chỉ hiện các câu ⭐
  const [revealed, setRevealed] = useState<Set<number>>(new Set()); // câu đã bấm 👁 xem chữ khi đang ẩn
  const [seen, setSeen] = useState<Set<number>>(new Set()); // câu đã thực sự nghe (Shadowing) — % tiến độ tính theo số này
  const [dictDone, setDictDone] = useState<Record<number, DictResult>>({}); // câu chính tả đã xong
  const [dictDrafts, setDictDrafts] = useState<Record<number, DictDraft>>({}); // chữ đã gõ / từ đã xem của từng câu (quay lại vẫn còn)
  const [localCompleted, setLocalCompleted] = useState(initialCompleted);
  const [askConfirm, confirmDialog] = useConfirm();
  const [unlockedToast, setUnlockedToast] = useState(false); // vừa vượt mốc 90% trong phiên này
  const [shadowLockBannerDismissed, setShadowLockBannerDismissed] = useState(false);
  const [guestLoadedFor, setGuestLoadedFor] = useState<number | null>(null);
  const forcedDictModeRef = useRef(false); // mở qua link ?mode=dictation → ưu tiên vào thẳng Chính tả
  const [dictEpoch, setDictEpoch] = useState(0); // "Học lại từ đầu" → dựng lại ô chính tả
  const [dictPick, setDictPick] = useState<number[]>([]); // lượt chính tả đang làm: các câu chưa chép, lần lượt từ đầu đến cuối bài
  const [pointIdx, setPointIdx] = useState<Set<number>>(new Set()); // câu đã được tính điểm (server + vừa được) — mỗi câu chỉ 1 lần
  const [openPointIdx, setOpenPointIdx] = useState<Set<number>>(new Set()); // câu mới tính điểm một phần (Điền từ) — sang Dễ/Khó kiếm nốt
  const awardedWords = useRef<Record<number, number>>({}); // số từ đúng đã tính điểm của các câu chưa khép — đọc ngay khi gõ nhanh
  const hintedWords = useRef<Record<number, number>>({}); // số từ đã bấm xem của từng câu — không cho làm lại để kiếm lại
  const streakRef = useRef(0); // chuỗi từ đúng liên tiếp hiện tại
  const pointsLoaded = useRef(false); // đã tải streak & điểm ban đầu từ server chưa
  const streakSynced = useRef(false); // streakRef đã được đồng bộ từ server ít nhất 1 lần chưa
  const streakBrokenLocally = useRef(false); // đã làm đứt chuỗi trước khi GET /points về
  const pointsQueue = useRef<Promise<unknown>>(Promise.resolve()); // xếp hàng POST /points tuần tự (FIFO)
  const pendingPointsOps = useRef(0);
  const [dictStreak, setDictStreak] = useState(0);
  const draftsRef = useRef<Record<number, DictDraft>>({});
  const [earned, setEarned] = useState<Record<number, number>>({}); // điểm được của từng câu trong lượt này
  const [tr, setTr] = useState<Record<string, string>>({}); // câu gốc → bản dịch tiếng Việt
  const [trShown, setTrShown] = useState<Set<number>>(new Set()); // câu bấm "Dịch câu này" khi chưa bật bản dịch
  const [trError, setTrError] = useState("");
  const trPending = useRef<Set<string>>(new Set());
  const showPhr = loggedIn; // luôn tô sáng cụm từ cố định (AI phân tích, cần tài khoản)
  const [phr, setPhr] = useState<Record<string, Phrase[]>>({}); // câu → cụm từ trong câu
  const [phrError, setPhrError] = useState("");
  const phrPending = useRef<Set<string>>(new Set());
  const recorder = useRecorder((recKey, durationMs) => {
    if (!loggedIn || !sourceUrl || durationMs < SHADOW_MIN_DURATION_MS) return;
    clientApi<{ dayStreak: number; studiedToday: boolean }>("/progress/shadow", {
      method: "POST",
      body: { source: sourceUrl, idx: recKey, durationMs, tz: new Date().getTimezoneOffset() },
    })
      .then((r) => emitPoints({ dayStreak: r.dayStreak, studiedToday: r.studiedToday }))
      .catch(() => {});
  });

  const handleRef = useRef<PlayerHandle | null>(null);
  const playingRef = useRef(false);
  const stopAtRef = useRef<number | null>(null);
  // Sau khi seek, YouTube còn trả về vị trí cũ (vd. cuối câu vừa phát) một lúc trong khi tải → chỉ kiểm tra điểm dừng
  // khi đã thấy thời gian nằm trong câu mới (hoặc quá hạn chờ), tránh dừng ngay khiến phải bấm phát lần nữa
  const armAtRef = useRef<{ start: number; since: number } | null>(null);
  const seekTargetRef = useRef<{ time: number; at: number } | null>(null);
  const repeatCountRef = useRef(0);
  const listRef = useRef<HTMLDivElement>(null);

  const activeBlockers = useActiveDictationBlockers({
    userId,
    serverBlockers,
    serverAt,
  });
  const activeBlockersRef = useRef(activeBlockers);
  const peekRef = useRef(peek);
  const doneCount = Object.keys(dictDone).length;
  // Bài Chính tả tạm gác (> 7 ngày) mở lại mà chưa chép thêm gì → chưa chiếm lại suất (giống server, tính theo dict_at)
  const [idleSnap, setIdleSnap] = useState<{ done: number; drafts: string } | null>(null);
  const dictPaused = !!idleSnap && idleSnap.done === doneCount && idleSnap.drafts === JSON.stringify(dictDrafts);
  const dictStartedNow = hasStartedDictation(doneCount, Object.keys(dictDrafts).length);
  const localDictPercent = calcDictationPercent(doneCount, dictTotal);
  const effectiveCompleted = Math.max(initialCompleted, localCompleted);
  const syncProgress = loggedIn && !!sourceUrl;
  const loadKey = `${sourceUrl}|${segments.length}`;
  const [loadedKey, setLoadedKey] = useState<string | null>(null);
  const ready = !syncProgress || loadedKey === loadKey; // đã tải xong tiến độ (hoặc không cần tải)
  const effectiveDictPercent = ready ? localDictPercent : Math.max(initialDictPercent, localDictPercent);
  const otherBlockers = useMemo(
    () => activeBlockers.filter((b) => b.lessonId !== lessonId),
    [activeBlockers, lessonId],
  );
  const isCurrentSlotActive =
    !!enforceDictationLock &&
    effectiveCompleted === 0 &&
    dictStartedNow &&
    !dictPaused &&
    localDictPercent < DICTATION_MIN_PERCENT;
  const liveActiveCount = otherBlockers.length + (isCurrentSlotActive ? 1 : 0);
  const closestBlocker = useMemo(() => pickClosestBlocker(activeBlockers), [activeBlockers]);
  const needLessons = lessonsNeededToUnlock(activeBlockers);
  const dictationLocked =
    !!enforceDictationLock &&
    lessonId !== undefined &&
    !isDictationUnlocked({
      lessonId,
      dictPercent: effectiveDictPercent,
      completed: effectiveCompleted,
      blockers: activeBlockers,
    });
  // Quy trình học: Chính tả trước (phụ đề hiện dần từng câu) → chép xong cả bài (sub hiện hết) mới sang Shadowing.
  // Ai muốn vẫn bấm "Bỏ qua" để vào Shadowing ngay (nhớ theo bài). Chính tả đang bị khoá (đầy 3 bài) → Shadowing mở tự do.
  const [shadowSkips, setShadowSkips] = useLocalStorage(SHADOW_SKIP_KEY, NO_SKIPS);
  const shadowSkipped = lessonId !== undefined && shadowSkips.includes(lessonId);
  const dictFinishedOnce = effectiveCompleted > 0 || effectiveDictPercent >= 100;
  const dictFirst = DICTATION_LIMITS && allowDictation && !dictationLocked && !dictFinishedOnce && !shadowSkipped;
  const shadowGated = dictFirst && !peek;
  const practice: Settings["practice"] = peek ? "shadow" : shadowGated ? "dictation" : settings.practice;
  const dictationRequested = practice === "dictation";
  const dictation = dictationRequested && !dictationLocked;
  const dictKey = podcast ? "dictHideMedia" : "dictHideVideo";
  const mediaHidden = dictation ? settings[dictKey] : settings.hideMedia;
  const starredOnly = starFilter && loggedIn && !dictation; // Chính tả luôn theo lượt (lần lượt cả bài), không lọc câu ⭐
  // Chỉ câu ⭐: chuyển câu nhảy giữa các câu đã đánh dấu · Chính tả: chỉ các câu của lượt đang làm
  const starredIdx = useMemo(() => segments.flatMap((s, i) => (stars.has(s.text.toLowerCase()) ? [i] : [])), [segments, stars]);
  const queue = starredOnly ? starredIdx : dictation ? dictPick : null; // null = mọi câu
  const inQueue = useMemo(() => queue && new Set(queue), [queue]);
  const nextIdx = queue ? queue.find((i) => i > idx) : idx < segments.length - 1 ? idx + 1 : undefined;
  const prevIdx = queue ? queue.findLast((i) => i < idx) : idx > 0 ? idx - 1 : undefined;

  // Ref luôn giữ giá trị mới nhất để dùng trong interval/timer
  const live = useRef({ settings, stored, segments, idx, recorder, nextIdx, prevIdx, picked, dictation });
  useEffect(() => {
    live.current = { settings, stored, segments, idx, recorder, nextIdx, prevIdx, picked, dictation };
    draftsRef.current = dictDrafts;
    activeBlockersRef.current = activeBlockers;
    peekRef.current = peek;
  });

  const enqueuePoints = useCallback((fn: () => Promise<void>) => {
    pendingPointsOps.current++;
    pointsQueue.current = pointsQueue.current
      .then(fn, fn)
      .catch(() => {})
      .finally(() => {
        pendingPointsOps.current--;
      });
  }, []);

  const dictBreakStreak = useCallback(() => {
    const hadStreak = streakRef.current !== 0;
    streakBrokenLocally.current = true;
    streakRef.current = 0;
    setDictStreak(0);
    if (loggedIn && sourceUrl && earnPoints && (hadStreak || !pointsLoaded.current)) {
      enqueuePoints(() => clientApi("/points", { method: "POST", body: { resetStreak: true, tz: new Date().getTimezoneOffset() } }).then(() => {}));
    }
  }, [loggedIn, sourceUrl, earnPoints, enqueuePoints]);

  const checkLeaveDraft = useCallback(
    (fromIdx: number) => {
      const d = draftsRef.current[fromIdx];
      const text = live.current.segments[fromIdx]?.text;
      if (d && text && hasWrongSlot(text, slotsFromInput(text, d.input), new Set(d.revealed), live.current.settings.dictLevel)) dictBreakStreak();
    },
    [dictBreakStreak],
  );

  const update = useCallback(
    // Ghi lên cài đặt đã lưu (không phải bản đã ép Shadowing) → video không có Chính tả không làm mất lựa chọn ở bài khác
    (patch: Partial<Settings>) => setStored({ ...live.current.stored, ...patch }),
    [setStored],
  );

  // Khách: học thử có giới hạn số câu mỗi ngày — phát câu mới khi hết lượt thì dừng video, hiện popup mời đăng nhập
  const quota = useGuestQuota("shadow", loggedIn);
  const guestOpen = quota.open;

  // Câu vừa được phát → tính là đã nghe (chỉ chọn câu mà không phát thì không tính)
  const markSeen = useCallback((i: number) => {
    if (!live.current.dictation) setSeen((s) => (s.has(i) ? s : new Set(s).add(i)));
  }, []);

  const playSegment = useCallback(
    (i: number) => {
      const h = handleRef.current;
      const { segments, settings } = live.current;
      const s = segments[i];
      if (!h || !s) return;
      live.current.recorder.stopPlay();
      if (!guestOpen(`${videoId}:${i}`)) {
        h.pause();
        stopAtRef.current = null;
        playingRef.current = false;
        setPlaying(false);
        return;
      }
      setIdx(i);
      markSeen(i);
      live.current.idx = i;
      h.setRate(settings.rate);
      h.seek(s.start);
      armAtRef.current = { start: s.start, since: Date.now() };
      seekTargetRef.current = null;
      // Chính tả luôn dừng sau mỗi câu
      stopAtRef.current = settings.mode === "free" && !live.current.dictation ? null : s.end;
      playingRef.current = true;
      setPlaying(true);
      h.play();
    },
    [markSeen, guestOpen, videoId],
  );

  /** Người dùng chủ động chọn câu → reset bộ đếm lặp */
  const go = useCallback(
    (i: number) => {
      if (i !== live.current.idx && live.current.dictation) checkLeaveDraft(live.current.idx);
      repeatCountRef.current = 0;
      playSegment(i);
    },
    [playSegment, checkLeaveDraft],
  );

  const pause = useCallback(() => {
    handleRef.current?.pause();
    stopAtRef.current = null;
    armAtRef.current = null;
    seekTargetRef.current = null;
    playingRef.current = false;
    setPlaying(false);
  }, []);

  /** Tua đoạn audio của câu hiện tại tiến / lùi `delta` giây (kẹp trong [s.start, s.end]) */
  const seekBy = useCallback(
    (delta: number) => {
      const h = handleRef.current;
      const { segments, settings, idx } = live.current;
      const s = segments[idx];
      if (!h || !s) return;
      const now = Date.now();
      const rawTime = h.getTime();
      // Gõ ← / → liên tiếp khi YouTube chưa kịp cập nhật getTime → cộng dồn từ mốc vừa tua
      const recent = seekTargetRef.current && (now - seekTargetRef.current.at < 450 || armAtRef.current !== null) ? seekTargetRef.current : null;
      const base = recent ? recent.time : Math.min(s.end, Math.max(s.start, rawTime));
      const target = Math.min(s.end, Math.max(s.start, base + delta));
      // Giữ phím ở biên đầu/cuối câu → tránh gọi seek liên tục làm đứng tiếng
      if (recent && Math.abs(target - recent.time) < 0.01 && now - recent.at < 150) return;

      // Tua tới/vượt cuối câu → dừng tại cuối câu, không lọt sang câu sau
      if (target >= s.end - 0.05) {
        if (playingRef.current) {
          h.seek(s.end);
          pause();
          seekTargetRef.current = { time: s.end, at: now };
        }
        return;
      }

      live.current.recorder.stopPlay();
      if (!guestOpen(`${videoId}:${idx}`)) {
        pause();
        return;
      }
      markSeen(idx);
      h.setRate(settings.rate);
      h.seek(target);
      seekTargetRef.current = { time: target, at: now };
      // Chỉ chặn kiểm tra điểm dừng khi getTime() trước lúc tua ở cuối/ngoài câu (chưa kịp cập nhật về target)
      armAtRef.current = rawTime >= s.end - 0.03 || rawTime < s.start - 0.5 ? { start: target, since: now } : null;
      stopAtRef.current = settings.mode === "free" && !live.current.dictation ? null : s.end;
      playingRef.current = true;
      setPlaying(true);
      h.play();
    },
    [guestOpen, markSeen, pause, videoId],
  );

  // Khi một câu phát xong: lặp lại / sang câu tiếp
  const onSegmentEnd = useCallback(() => {
    const { settings, idx, nextIdx } = live.current;
    // Chính tả: chỉ lặp lại câu theo cài đặt, không nghỉ / tự sang câu (người học đang gõ)
    if (live.current.dictation) {
      if (repeatCountRef.current + 1 < settings.repeat) {
        repeatCountRef.current++;
        playSegment(idx);
      }
      return;
    }
    let target: number | null = null;
    if (repeatCountRef.current + 1 < settings.repeat) {
      repeatCountRef.current++;
      target = idx;
    } else if (settings.autoNext && nextIdx !== undefined) {
      repeatCountRef.current = 0;
      target = nextIdx;
    }

    if (target !== null) playSegment(target);
  }, [playSegment]);

  // Theo dõi thời gian phát
  useEffect(() => {
    const timer = setInterval(() => {
      const h = handleRef.current;
      if (!h) return;
      const t = h.getTime();
      const { settings, segments, idx } = live.current;
      const arm = armAtRef.current;
      if (arm) {
        // Chưa thấy thời gian về đầu câu → chưa tin getTime (quá 3 giây thì thôi chờ)
        if (t >= arm.start - 0.5 && (stopAtRef.current === null || t < stopAtRef.current - 0.03)) armAtRef.current = null;
        else if (Date.now() - arm.since > 3000) armAtRef.current = null;
        else return;
      }
      if (stopAtRef.current !== null) {
        if (t >= stopAtRef.current - 0.03) {
          h.pause();
          stopAtRef.current = null;
          playingRef.current = false;
          setPlaying(false);
          onSegmentEnd();
        }
      } else if (settings.mode === "free") {
        let i = segments.findIndex((s, k) => t >= s.start && t < (segments[k + 1]?.start ?? Infinity));
        if (i === -1) i = 0;
        if (i !== idx) {
          if (!guestOpen(`${videoId}:${i}`)) {
            h.pause();
            playingRef.current = false;
            setPlaying(false);
            return;
          }
          setIdx(i);
          markSeen(i);
        }
      }
    }, 40);
    return () => clearInterval(timer);
  }, [onSegmentEnd, markSeen, guestOpen, videoId]);

  /** Dịch câu i và ~20 câu kế tiếp (chỉ những câu chưa có / chưa đang dịch); server có kho bản dịch dùng chung */
  const translateFrom = useCallback(
    async (i: number) => {
      const list = segments
        .slice(i, i + 20)
        .map((s) => s.text)
        .filter((t) => !(t in tr) && !trPending.current.has(t));
      if (!list.length) return;
      list.forEach((t) => trPending.current.add(t));
      try {
        const data = await clientApi<{ translations: string[] }>("/translate", { method: "POST", body: { sentences: list } });
        setTrError("");
        setTr((prev) => ({ ...prev, ...Object.fromEntries(list.map((t, k) => [t, data.translations[k]])) }));
      } catch (e) {
        setTrError((e as Error).message);
      } finally {
        list.forEach((t) => trPending.current.delete(t));
      }
    },
    [segments, tr],
  );

  // Bật bản dịch → dịch trước các câu sắp học
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- gọi API; setState chỉ chạy sau khi có kết quả
    if (settings.showTranslation) void translateFrom(idx);
  }, [settings.showTranslation, idx, translateFrom]);

  /** Tìm cụm từ cố định cho câu i và ~30 câu kế tiếp (server phân tích 1 lần mỗi câu, dùng chung mọi người) */
  const phrasesFrom = useCallback(
    async (i: number) => {
      const list = segments
        .slice(i, i + 30)
        .map((s) => s.text)
        .filter((x) => !(x in phr) && !phrPending.current.has(x));
      if (!list.length) return;
      list.forEach((x) => phrPending.current.add(x));
      try {
        const r = await clientApi<{ phrases: Phrase[][] }>("/phrases", { method: "POST", body: { sentences: list, lang: LANG } });
        setPhrError("");
        setPhr((prev) => ({ ...prev, ...Object.fromEntries(list.map((x, k) => [x, r.phrases[k] ?? []])) }));
      } catch (e) {
        setPhrError((e as Error).message);
      } finally {
        list.forEach((x) => phrPending.current.delete(x));
      }
    },
    [segments, phr],
  );
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- gọi API; setState chỉ chạy sau khi có kết quả
    if (showPhr) void phrasesFrom(idx);
  }, [showPhr, idx, phrasesFrom]);

  // Cuộn danh sách tới câu đang học
  useEffect(() => {
    const list = listRef.current;
    const el = list?.querySelector<HTMLElement>(`[data-idx="${idx}"]`);
    if (!list || !el) return;
    // Điện thoại: danh sách không tự cuộn (cả trang cuộn) → chỉ cuộn trang khi câu nằm ngoài vùng nhìn thấy
    // (giữa video dính trên cùng và thanh điều khiển dưới đáy)
    if (list.scrollHeight <= list.clientHeight + 1) {
      const top = document.querySelector("[data-sticky-video]")?.getBoundingClientRect().bottom ?? 0;
      const bottom = window.innerHeight - 72;
      const r = el.getBoundingClientRect();
      if (r.top < top + 8 || r.bottom > bottom)
        window.scrollTo({ top: window.scrollY + r.top - top - Math.max(12, (bottom - top - r.height) / 4), behavior: "smooth" });
      return;
    }
    list.scrollTo({
        top: el.offsetTop - list.clientHeight / 2 + el.clientHeight / 2,
        behavior: "smooth",
      });
  }, [idx]);

  const toggleHideText = useCallback(() => {
    update({ hideText: !live.current.settings.hideText });
    setRevealed(new Set());
  }, [update]);

  // Phím tắt (tắt khi đang mở bảng tra từ)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement).closest("input, select, textarea")) return;
      if (e.ctrlKey || e.metaKey || e.altKey) return; // Ctrl/⌘+R (tải lại trang), ⌘+← … là phím của trình duyệt
      // Space / Enter trên nút đang được focus → để nút tự xử lý (không phát video thay vì bấm nút)
      if (e.code === "Space" && (e.target as HTMLElement).closest("button, a, [role=button]")) return;
      const { idx, recorder, nextIdx, prevIdx, picked } = live.current;
      if (picked) return;
      const dictating = live.current.dictation; // chính tả: ↑ ↓ đổi câu, ← → tua ±1 giây
      if (e.code === "Space") {
        e.preventDefault();
        if (playing) pause();
        else go(idx);
      } else if (dictating && (e.key === "ArrowLeft" || e.key === "ArrowRight")) {
        e.preventDefault();
        seekBy(e.key === "ArrowRight" ? 1 : -1);
      } else if (e.key === (dictating ? "ArrowUp" : "ArrowLeft")) {
        if (dictating) e.preventDefault();
        if (prevIdx !== undefined) go(prevIdx);
      } else if (e.key === (dictating ? "ArrowDown" : "ArrowRight")) {
        if (dictating) e.preventDefault();
        if (nextIdx !== undefined) go(nextIdx);
      } else if (e.key === "r" || e.key === "R") {
        if (recorder.recordingKey !== null) recorder.stop();
        else {
          handleRef.current?.pause();
          stopAtRef.current = null;
          armAtRef.current = null;
          seekTargetRef.current = null;
          playingRef.current = false;
          setPlaying(false);
          void recorder.start(idx);
        }
      } else if (e.key === "p" || e.key === "P") {
        if (recorder.recordings[idx]) {
          pause();
          recorder.play(idx);
        }
      }
      else if ((e.key === "h" || e.key === "H") && !live.current.dictation) toggleHideText();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [playing, pause, go, seekBy, toggleHideText]);

  const onReady = useCallback((h: PlayerHandle) => {
    handleRef.current = h;
  }, []);

  /** Đồng bộ khi người học bấm phát/dừng trực tiếp trên khung YouTube (hoặc video chạy tới hết) */
  const onPlayerState = useCallback(
    (state: YouTubePlayState) => {
      if (state === "ended") {
        const hadStop = stopAtRef.current !== null;
        stopAtRef.current = null;
        armAtRef.current = null;
        seekTargetRef.current = null;
        playingRef.current = false;
        setPlaying(false);
        if (hadStop) onSegmentEnd();
        return;
      }
      if (state === "paused") {
        // Đang seek sang câu mới YouTube có thể báo PAUSED thoáng qua trước khi phát → bỏ qua
        if (
          (armAtRef.current && Date.now() - armAtRef.current.since < 800) ||
          (seekTargetRef.current && Date.now() - seekTargetRef.current.at < 800)
        )
          return;
        if (!playingRef.current) return;
        stopAtRef.current = null;
        playingRef.current = false;
        setPlaying(false);
        return;
      }
      if (playingRef.current) return;
      const h = handleRef.current;
      const { segments, settings, idx, recorder } = live.current;
      if (!h || !segments.length) return;
      recorder.stopPlay();
      const t = h.getTime();
      // Xem câu từ kết quả tra từ mà bấm thẳng nút ▶ của YouTube: video còn ở 0:00 → phát đúng câu đang xem
      if (peekRef.current && t < 1 && (segments[idx]?.start ?? 0) > 1) return playSegment(idx);
      let i = segments.findIndex((s, k) => t >= s.start - 0.5 && t < (segments[k + 1]?.start ?? Infinity));
      if (i === -1) i = idx;
      if (!guestOpen(`${videoId}:${i}`)) {
        h.pause();
        stopAtRef.current = null;
        playingRef.current = false;
        setPlaying(false);
        return;
      }
      setIdx(i);
      markSeen(i);
      live.current.idx = i;
      h.setRate(settings.rate);
      const end = segments[i]?.end ?? null;
      stopAtRef.current =
        (settings.mode === "free" && !live.current.dictation) || (end !== null && t >= end - 0.05) ? null : end;
      playingRef.current = true;
      setPlaying(true);
    },
    [guestOpen, markSeen, onSegmentEnd, playSegment, videoId],
  );

  const current = segments[idx];

  // ---- Bấm vào từ / cụm từ: bảng tra từ + lưu từ ----
  const pickWord = (raw: string, context = current?.text ?? "") => {
    const word = cleanWord(raw); // ô Chính tả gửi cả dấu câu ("galoppierten.")
    if (!word) return;
    pause(); // dừng video để xem nghĩa / nghe phát âm; bấm ▶ để phát tiếp
    setPicked({ word, context });
  };
  const pickPhrase = (p: Phrase, context: string) => {
    pause();
    setPicked({ word: p.base, context, marks: p.parts });
  };
  const closePicked = useCallback(() => setPicked(null), []);

  // Ở lại câu một chút → tải sẵn giọng đọc mọi từ / cụm bấm được trong câu, bấm vào là phát ngay
  const curHidden = dictation ? !dictDone[idx] : settings.hideText && !revealed.has(idx);
  const curPhrases = current && showPhr && !curHidden ? phr[current.text] : undefined;
  useEffect(() => {
    if (!loggedIn || !current || curHidden) return;
    const timer = setTimeout(() => {
      const phrases = curPhrases ?? [];
      const words = tokenize(current.text, phrases).flatMap(({ word, phrase }) => (phrase >= 0 ? [] : [cleanWord(word)]));
      new Set([...words, ...phrases.map((p) => p.base)]).forEach((w) => w && prefetchGerman(w));
    }, 600);
    return () => clearTimeout(timer);
  }, [loggedIn, current, curHidden, curPhrases]);

  // Mở bài → tải sổ từ vựng để tô màu từ đã lưu, tải câu ⭐ để hiện sao
  useEffect(() => {
    if (!loggedIn) return;
    let alive = true;
    clientApi<{ vocab: VocabItem[] }>("/vocab")
      .then(({ vocab }) => alive && setSaved(new Map(vocab.filter((v) => !isSentence(v)).map((v) => [v.word.toLowerCase(), v.id]))))
      .catch(() => { });
    clientApi<{ stars: { id: number; text: string }[] }>("/stars")
      .then(({ stars: list }) => alive && setStars(new Map(list.map((s) => [s.text.toLowerCase(), s.id]))))
      .catch(() => { });
    return () => {
      alive = false;
    };
  }, [loggedIn]);

  const saveWord = async (word: string, context: string, meaning: string, opts?: { silent?: boolean }) => {
    try {
      const r = await clientApi<{ item?: VocabItem; vocab: VocabItem[] }>("/vocab", {
        method: "POST",
        body: { word, context, sourceUrl, sourceTitle: title },
      });
      const item = r.item ?? r.vocab.find((v) => v.word.toLowerCase() === word.toLowerCase());
      if (item) setSaved((s) => new Map(s).set(word.toLowerCase(), item.id));
      // Điền sẵn nghĩa AI vừa giải thích nếu từ chưa có nghĩa
      if (item && !item.meaning && meaning) await clientApi(`/vocab/${item.id}`, { method: "PATCH", body: { meaning } }).catch(() => { });
    } catch (e) {
      if (!opts?.silent) alert(`Không lưu được: ${(e as Error).message}`);
    }
  };
  /** Bỏ từ khỏi sổ từ vựng (bỏ ngay trên màn hình, xoá trên server sau) */
  const unsave = async (text: string) => {
    const id = saved.get(text.toLowerCase());
    if (id === undefined) return;
    setSaved((s) => {
      const m = new Map(s);
      m.delete(text.toLowerCase());
      return m;
    });
    await clientApi(`/vocab/${id}`, { method: "DELETE" }).catch(() => { });
  };
  // Sao trên mỗi câu: đánh dấu câu để lọc ở Shadowing (không vào sổ từ vựng); bấm lại để bỏ
  const toggleStar = async (text: string) => {
    const key = text.toLowerCase();
    const id = stars.get(key);
    try {
      if (id === undefined) {
        const { star } = await clientApi<{ star: { id: number } }>("/stars", { method: "POST", body: { text, sourceUrl, sourceTitle: title } });
        setStars((s) => new Map(s).set(key, star.id));
      } else {
        const nextStars = new Map(stars);
        nextStars.delete(key);
        setStars(nextStars);
        if (starredOnly && current?.text.toLowerCase() === key) {
          const remaining = segments.flatMap((s, i) => (nextStars.has(s.text.toLowerCase()) ? [i] : []));
          const next = remaining.find((k) => k > idx) ?? remaining.at(-1);
          if (next !== undefined) select(next);
          else setStarFilter(false);
        }
        await clientApi("/stars", { method: "DELETE", body: { id } });
      }
    } catch (e) {
      if (id !== undefined) setStars((s) => new Map(s).set(key, id));
      alert(`Không lưu được: ${(e as Error).message}`);
    }
  };

  /** Chọn câu `i` mà không phát (bấm ▶ để nghe) */
  const select = (i: number) => {
    if (i !== idx && dictation) checkLeaveDraft(idx);
    pause();
    setIdx(i);
    if (segments[i]) handleRef.current?.seek(segments[i].start);
  };
  const prev = () => prevIdx !== undefined && go(prevIdx);
  const next = () => nextIdx !== undefined && go(nextIdx);
  // Chính tả: hết câu phía sau mà lượt còn câu chưa chép (đã bỏ qua) → quay lại câu đó
  const dictNextIdx = nextIdx ?? dictPick.find((k) => !dictDone[k] && k !== idx);
  /** Câu đang chọn không có sao → về câu ⭐ gần nhất */
  const toNearestStarred = () => {
    const i = starredIdx.find((k) => k >= idx) ?? starredIdx.at(-1);
    if (i !== undefined && i !== idx) select(i);
  };
  const toggleStarredOnly = () => {
    setStarFilter(!starFilter);
    if (!starFilter) toNearestStarred();
  };

  // ---- Lượt chính tả ----
  /** Câu nên mở khi vào lượt: câu đang chọn nếu thuộc lượt, không thì câu đầu tiên chưa chép */
  const roundStart = (round: number[]) => (round.includes(idx) ? idx : (round.find((k) => !dictDone[k]) ?? round[0]));
  /** Lượt chính tả đang làm; chưa có → chọn lượt mới */
  const ensureRound = () => {
    if (dictPick.length) return dictPick;
    const round = pickDictation(texts, dictDone);
    setDictPick(round);
    return round;
  };
  const newRound = () => {
    const round = pickDictation(texts, dictDone);
    setDictPick(round);
    setDictDrafts({});
    setEarned({});
    if (round.length) select(round[0]);
  };
  /** Thôi xem câu → vào học bài: về câu đang dở, chế độ `p` */
  const leavePeek = (p: Settings["practice"]) => {
    setPeek(false);
    let i = resumeIdx.current;
    if (p === "dictation" && !dictationLocked) {
      const round = ensureRound();
      if (round.length && !round.includes(i)) i = round.find((k) => !dictDone[k]) ?? round[0];
    }
    update({ practice: p });
    select(i);
    if (i > 0) setResumed(i);
  };
  const changePractice = async (p: Settings["practice"]) => {
    if (peek) {
      if (p === "dictation") leavePeek(p);
      return;
    }
    if (p === "shadow" && shadowGated) {
      const ok = await askConfirm({
        title: "Chép Chính tả trước rồi hãy Shadowing nhé?",
        text: (
          <>
            Cách học gợi ý: <b>chép Chính tả hết bài</b> (phụ đề hiện dần từng câu bạn chép xong), sau đó mới <b>Shadowing</b> nói theo khi đã hiểu từng câu.
            Bạn vẫn có thể bỏ qua để vào Shadowing ngay với phụ đề đầy đủ.
          </>
        ),
        ok: "Bỏ qua, vào Shadowing",
        cancel: "Học Chính tả trước",
        icon: <Mic className="size-5" />,
      });
      if (!ok || lessonId === undefined) return;
      setShadowSkips([...shadowSkips.filter((id) => id !== lessonId), lessonId].slice(-200));
    }
    pause();
    update({ practice: p });
    // Về Shadowing đang lọc câu ⭐ → về câu ⭐ gần nhất
    if (p !== "dictation") return starFilter && toNearestStarred();
    // Nếu Chính tả bài này đang khoá → chỉ chuyển tab để hiện thẻ khoá, không tạo lượt chính tả
    if (dictationLocked) return;
    // Vào Chính tả → mở câu của lượt đang làm (chưa có lượt thì lấy mọi câu chưa chép)
    const i = roundStart(ensureRound());
    if (i !== undefined && i !== idx) select(i);
  };

  // Mở bài qua link ?mode=dictation (vd. bấm "Học tiếp bài đang dở") → ưu tiên vào thẳng Chính tả
  useEffect(() => {
    if (!allowDictation || typeof window === "undefined") return;
    const modeParam = new URLSearchParams(window.location.search).get("mode");
    if (modeParam === "dictation") {
      forcedDictModeRef.current = true;
      update({ practice: "dictation" });
    }
  }, [allowDictation, update]);

  // Khách chưa đăng nhập: khôi phục tiến độ Chính tả từ localStorage (để quay lại bài đang dở không mất câu đã chép)
  useEffect(() => {
    if (loggedIn || !allowDictation || lessonId === undefined || !segments.length) return;
    const savedSession = readGuestDictSession(lessonId);
    if (savedSession) {
      const done = Object.fromEntries(Object.entries(savedSession.done ?? {}).filter(([k]) => Number(k) < segments.length));
      const drafts = Object.fromEntries(Object.entries(savedSession.drafts ?? {}).filter(([k]) => Number(k) < segments.length));
      const round = pickDictation(texts, done);
      /* eslint-disable react-hooks/set-state-in-effect -- khôi phục tiến độ khách từ localStorage 1 lần khi mở bài */
      setDictDone(done);
      setDictDrafts(drafts);
      setLocalCompleted(savedSession.completed ?? 0);
      if (Object.keys(done).length || Object.keys(drafts).length) {
        setDictPick(round);
        const startIdx = round.length
          ? (round.includes(savedSession.idx) ? savedSession.idx : (round.find((k) => !done[k]) ?? round[0]))
          : Math.min(savedSession.idx ?? 0, segments.length - 1);
        resumeIdx.current = startIdx;
        if (!peekRef.current) setIdx(startIdx);
        setDictEpoch((e) => e + 1);
      }
    }
    setGuestLoadedFor(lessonId);
    /* eslint-enable react-hooks/set-state-in-effect */
  }, [loggedIn, allowDictation, lessonId, segments.length, texts]);

  // ---- Tiến độ học: lưu theo tài khoản, đồng bộ với app (chỉ khi gộp câu — app luôn gộp nên số câu mới khớp) ----
  const syncPoints = syncProgress && earnPoints;
  const [resumed, setResumed] = useState<number | null>(null);
  const progressLoaded = useRef(false);
  const pendingSave = useRef<object | null>(null);

  useEffect(() => {
    progressLoaded.current = false;
    if (!syncProgress || !segments.length) return;
    let alive = true;
    clientApi<{ progress: Progress | null; dictationBlockers?: DictationBlocker[] }>(`/progress?source=${encodeURIComponent(sourceUrl!)}`)
      .then((res) => {
        if (!alive) return;
        if (userId !== null && Array.isArray(res.dictationBlockers)) {
          writeUserDictationBlockers(userId, res.dictationBlockers);
        }
        const p = res.progress;
        if (!p) return;
        const done = Object.fromEntries(Object.entries(p.dictDone).filter(([k]) => Number(k) < segments.length));
        const dict = allowDictation && (forcedDictModeRef.current || p.mode === "dictation");
        // Lượt chính tả đã lưu (chưa có mà đang ở Chính tả → chọn lượt mới)
        const pick = (p.dictPick ?? []).filter((k) => k < segments.length && hasWords(texts[k]));
        // Lượt cũ (5–10 câu ngẫu nhiên) → nối thêm mọi câu chưa chép để làm lần lượt tới cuối bài
        const round = pick.length || dict ? [...new Set([...pick, ...pickDictation(texts, done)])].sort((a, b) => a - b) : pick;
        let i = Math.min(p.idx, segments.length - 1);
        if (dict && round.length && !round.includes(i)) i = round.find((k) => !done[k]) ?? round[0];
        resumeIdx.current = i;
        if (!peekRef.current) setIdx(i);
        setDictPick(round);
        if (typeof p.completed === "number") setLocalCompleted(p.completed);
        // Chế độ + mức chính tả học lần trước (trên web hay app) — 1 lần ghi để không đè nhau
        const patch: Partial<Settings> = {};
        if (allowDictation && !forcedDictModeRef.current) patch.practice = p.mode;
        if (p.dictLevel) patch.dictLevel = normalizeDictLevel(p.dictLevel, DEFAULTS.dictLevel);
        if (Object.keys(patch).length) update(patch);
        setDictDone(done);
        setEarned(p.dictRoundPts ?? {});
        // Chữ đã gõ dở của lượt này (F5 / vào lại không phải gõ lại) → dựng lại ô chính tả đang mở
        const drafts = Object.fromEntries(Object.entries(p.dictDrafts ?? {}).filter(([k]) => Number(k) < segments.length && round.includes(Number(k))));
        if (Object.keys(drafts).length) {
          setDictDrafts(drafts);
          setDictEpoch((e) => e + 1);
        }
        setIdleSnap(isIdleDictation(p.dictAt) ? { done: Object.keys(done).length, drafts: JSON.stringify(Object.keys(drafts).length ? drafts : {}) } : null);
        // Gộp (không ghi đè): có thể đã phát vài câu trong lúc chờ tải
        setSeen((s) => new Set([...s, ...(p.seen ?? []).filter((k) => k < segments.length)]));
        if (!peekRef.current && (i > 0 || Object.keys(done).length)) setResumed(i);
      })
      .catch(() => { })
      .finally(() => {
        if (!alive) return;
        progressLoaded.current = true;
        setLoadedKey(`${sourceUrl}|${segments.length}`);
      });
    return () => {
      alive = false;
    };
  }, [syncProgress, sourceUrl, segments.length, texts, allowDictation, update, userId]);

  // ---- Điểm chính tả: đúng 1 từ +1 cơ bản, chuỗi đúng liên tiếp thưởng tới +4/từ; sai / bấm xem reset chuỗi; bấm xem −2 ----
  useEffect(() => {
    pointsLoaded.current = false;
    streakSynced.current = false;
    streakBrokenLocally.current = false;
    if (!syncPoints) return;
    let alive = true;
    clientApi<{ idx: number[]; open: Record<number, number>; openWords?: Record<number, number>; hinted?: Record<number, number>; streak?: number }>(`/points?source=${encodeURIComponent(sourceUrl!)}`)
      .then((r) => {
        if (!alive) return;
        pointsLoaded.current = true;
        const openMap = r.openWords ?? r.open;
        awardedWords.current = { ...openMap, ...awardedWords.current };
        setOpenPointIdx(
          new Set(
            Object.entries(awardedWords.current)
              .filter(([, w]) => w > 0)
              .map(([k]) => Number(k)),
          ),
        );
        if (r.hinted) {
          for (const [k, n] of Object.entries(r.hinted)) {
            const idxNum = Number(k);
            hintedWords.current[idxNum] = Math.max(hintedWords.current[idxNum] ?? 0, n);
          }
        }
        if (typeof r.streak === "number" && pendingPointsOps.current === 0 && !streakBrokenLocally.current && streakRef.current === 0) {
          streakSynced.current = true;
          streakRef.current = r.streak;
          setDictStreak(r.streak);
        }
        setPointIdx((s) => new Set([...s, ...r.idx]));
      })
      .catch(() => { });
    return () => {
      alive = false;
    };
  }, [syncPoints, sourceUrl]);
  /** Số từ đúng của câu i vừa tăng quá mốc từ đã tính → cộng điểm kèm thưởng combo (hiện ngay, gửi server tuần tự) */
  const dictEarn = (i: number, correct: number, total: number, input: string, revealed: number[]) => {
    if (pointIdx.has(i)) return 0;
    const prevWords = awardedWords.current[i] ?? 0;
    const hinted = hintedWords.current[i] ?? 0;
    const maxWords = dictationWordCount(texts[i] ?? "", "easy");
    const levelCap = Math.max(prevWords, total);
    const sentenceCap = Math.max(prevWords, maxWords - hinted);
    const effectiveCorrect = Math.min(correct, levelCap, sentenceCap);
    const newWords = effectiveCorrect - prevWords;
    if (newWords <= 0) return 0;
    const prevStreak = streakRef.current;
    const nextStreak = prevStreak + newWords;
    awardedWords.current[i] = effectiveCorrect;
    streakRef.current = nextStreak;
    setDictStreak(nextStreak);
    if (effectiveCorrect >= sentenceCap) {
      setPointIdx((s) => new Set(s).add(i));
      setOpenPointIdx((s) => (s.has(i) ? new Set([...s].filter((k) => k !== i)) : s));
    } else if (effectiveCorrect > 0) {
      setOpenPointIdx((s) => new Set(s).add(i));
    }
    if (!syncPoints) return 0;
    const gain = comboGain(prevStreak, newWords);
    const sendStreak = streakSynced.current || streakBrokenLocally.current ? nextStreak : undefined;
    setEarned((e) => ({ ...e, [i]: (e[i] ?? 0) + gain }));
    enqueuePoints(() =>
      clientApi<{ total: number; streak?: number; gain?: number; dayStreak?: number; studiedToday?: boolean }>("/points", {
        method: "POST",
        body: {
          source: sourceUrl,
          idx: i,
          input,
          revealed,
          level: settings.dictLevel,
          ...(settings.dictLevel === "cloze" ? { clozeV: 2 } : {}),
          ...(sendStreak !== undefined ? { streak: sendStreak } : {}),
          tz: new Date().getTimezoneOffset(),
        },
      })
        .then((r) => {
          if (typeof r.gain === "number" && r.gain !== gain) {
            const diff = r.gain - gain;
            setEarned((e) => ({ ...e, [i]: Math.max((e[i] ?? 0) + diff, 0) }));
          }
          if (r.studiedToday !== undefined) {
            emitPoints({ dayStreak: r.dayStreak, studiedToday: r.studiedToday });
          }
          if (pendingPointsOps.current === 1) {
            emitPoints({ total: r.total });
            if (typeof r.streak === "number") {
              streakSynced.current = true;
              streakRef.current = r.streak;
              setDictStreak(r.streak);
            }
          }
        })
        .catch(() => {
          // Chưa lưu được → bỏ điểm tạm tính, từ đúng tiếp theo của câu này sẽ tính lại cả phần này
          const rolledBack = Math.max(0, (awardedWords.current[i] ?? effectiveCorrect) - newWords);
          awardedWords.current[i] = rolledBack;
          streakRef.current = Math.max(0, streakRef.current - newWords);
          setDictStreak(streakRef.current);
          setPointIdx((s) => new Set([...s].filter((k) => k !== i)));
          if (rolledBack === 0) setOpenPointIdx((s) => new Set([...s].filter((k) => k !== i)));
          setEarned((e) => ({ ...e, [i]: Math.max((e[i] ?? 0) - gain, 0) }));
          emitPoints({ delta: -gain });
        }),
    );
    return gain;
  };
  /** Làm xong câu chính tả → lưu kết quả */
  const dictFinished = (i: number, correct: number, total: number) => setDictDone((d) => ({ ...d, [i]: { correct, total } }));
  /** Bấm xem n từ của câu i → đứt chuỗi, các từ đó không được Exp nữa (không trừ điểm); gửi server tuần tự */
  const dictHint = (i: number, n: number) => {
    streakBrokenLocally.current = true;
    streakRef.current = 0;
    setDictStreak(0);
    hintedWords.current[i] = (hintedWords.current[i] ?? 0) + n;
    enqueuePoints(() =>
      clientApi<{ total: number }>("/points", { method: "POST", body: { source: sourceUrl, idx: i, hints: n, tz: new Date().getTimezoneOffset() } })
        .then((r) => {
          if (pendingPointsOps.current === 1) emitPoints({ total: r.total });
        })
        .catch(() => {
          // Chưa lưu được → bỏ ghi nhận từ đã xem
          hintedWords.current[i] = Math.max(0, (hintedWords.current[i] ?? n) - n);
        }),
    );
  };

  // Đang ở cổng Chính tả → ghi lựa chọn là Chính tả (chép xong câu cuối không tự nhảy sang Shadowing; người học tự bấm)
  useEffect(() => {
    if (shadowGated && settings.practice !== "dictation") update({ practice: "dictation" });
  }, [shadowGated, settings.practice, update]);

  // Mở bài đang ở Chính tả mà chưa có lượt → chọn lượt đầu tiên
  const roundInit = useRef(false);
  useEffect(() => {
    if (!dictation || !ready || roundInit.current || dictPick.length) return;
    roundInit.current = true;
    const round = pickDictation(texts, dictDone);
    /* eslint-disable react-hooks/set-state-in-effect -- chọn lượt 1 lần khi mở bài ở chế độ Chính tả */
    setDictPick(round);
    if (round.length && !round.includes(idx)) setIdx(round.find((k) => !dictDone[k]) ?? round[0]);
    /* eslint-enable react-hooks/set-state-in-effect */
  }, [dictation, ready, dictPick.length, texts, dictDone, idx]);

  const flushProgress = useCallback(() => {
    const b = pendingSave.current;
    pendingSave.current = null;
    // keepalive: vẫn gửi được khi đang đóng tab / chuyển trang
    if (b) {
      clientApi<{ dictationBlockers?: DictationBlocker[] }>("/progress", { method: "PUT", body: b, keepalive: true })
        .then((res) => {
          if (userId !== null && Array.isArray(res.dictationBlockers)) {
            writeUserDictationBlockers(userId, res.dictationBlockers);
          }
        })
        .catch(() => { });
    }
  }, [userId]);

  // Theo dõi mốc bắt đầu Chính tả & mốc vượt 90% để đồng bộ tức thì (không bị race condition khi quay lại danh sách)
  const prevDictMilestoneRef = useRef<{ started: boolean; pct: number } | null>(null);

  // Lưu sau 1,5 giây kể từ thay đổi cuối (đổi câu, đổi chế độ, làm xong câu chính tả…).
  // Không lưu khi đang xem màn hình khoá Chính tả để tránh ghi đè updated_at hoặc tạo tiến độ giả.
  useEffect(() => {
    if (!syncProgress || !progressLoaded.current || !segments.length || peek) return;
    if (dictationRequested && dictationLocked) return;
    pendingSave.current = {
      source: sourceUrl,
      title,
      idx,
      total: segments.length,
      mode: dictation ? "dictation" : "shadow",
      dictLevel: settings.dictLevel,
      dictDone,
      seen: [...seen],
      dictPick,
      dictDrafts,
    };

    const prev = prevDictMilestoneRef.current;
    const hitStart = !!prev && !prev.started && dictStartedNow;
    const crossedMinPct = !!prev && prev.pct < DICTATION_MIN_PERCENT && localDictPercent >= DICTATION_MIN_PERCENT;
    prevDictMilestoneRef.current = { started: dictStartedNow, pct: localDictPercent };

    if (enforceDictationLock && userId !== null && lessonId !== undefined && lessonSlug) {
      if (effectiveCompleted === 0 && dictStartedNow && !dictPaused && localDictPercent < DICTATION_MIN_PERCENT && dictTotal > 0) {
        writeUserDictationBlockers(
          userId,
          upsertDictationBlocker(activeBlockersRef.current, {
            lessonId,
            slug: lessonSlug,
            title,
            level: level ?? "",
            videoId,
            done: Math.min(dictTotal, doneCount),
            total: dictTotal,
            need: minDictationSentences(dictTotal),
            percent: localDictPercent,
          }),
        );
      } else if (
        (crossedMinPct || effectiveCompleted > 0 || !dictStartedNow) &&
        activeBlockersRef.current.some((item) => item.lessonId === lessonId)
      ) {
        writeUserDictationBlockers(userId, removeDictationBlocker(activeBlockersRef.current, lessonId));
      }
    }

    if (crossedMinPct && effectiveCompleted === 0) {
      setUnlockedToast(true);
    }

    if (hitStart || crossedMinPct) {
      flushProgress();
      return;
    }

    const id = setTimeout(flushProgress, 1500);
    return () => clearTimeout(id);
  }, [
    syncProgress,
    sourceUrl,
    title,
    idx,
    segments.length,
    dictation,
    dictationRequested,
    dictationLocked,
    settings.dictLevel,
    dictDone,
    seen,
    dictPick,
    dictDrafts,
    flushProgress,
    dictStartedNow,
    dictPaused,
    localDictPercent,
    enforceDictationLock,
    userId,
    lessonId,
    lessonSlug,
    level,
    videoId,
    doneCount,
    dictTotal,
    effectiveCompleted,
    peek,
  ]);

  // Khách chưa đăng nhập: lưu tiến độ Chính tả vào localStorage mỗi khi thay đổi
  useEffect(() => {
    if (loggedIn || !allowDictation || !enforceDictationLock || lessonId === undefined || !lessonSlug || guestLoadedFor !== lessonId || peek) return;
    if (dictationLocked) return;
    const prev = prevDictMilestoneRef.current;
    const crossedMinPct = !!prev && prev.pct < DICTATION_MIN_PERCENT && localDictPercent >= DICTATION_MIN_PERCENT;
    prevDictMilestoneRef.current = { started: dictStartedNow, pct: localDictPercent };
    if (crossedMinPct && effectiveCompleted === 0) {
      setUnlockedToast(true);
    }
    if (!dictStartedNow && effectiveCompleted === 0) return;
    saveGuestDictSession({
      lessonId,
      slug: lessonSlug,
      title,
      level: level ?? "",
      videoId,
      total: dictTotal,
      idx,
      dictLevel: settings.dictLevel,
      done: dictDone,
      drafts: dictDrafts,
      completed: effectiveCompleted,
    });
  }, [
    loggedIn,
    allowDictation,
    enforceDictationLock,
    lessonId,
    lessonSlug,
    guestLoadedFor,
    dictationLocked,
    title,
    level,
    videoId,
    dictTotal,
    idx,
    settings.dictLevel,
    dictDone,
    dictDrafts,
    effectiveCompleted,
    dictStartedNow,
    localDictPercent,
    peek,
  ]);
  useEffect(() => {
    window.addEventListener("pagehide", flushProgress);
    return () => {
      window.removeEventListener("pagehide", flushProgress);
      flushProgress(); // rời trang trong app (chuyển route)
    };
  }, [flushProgress]);
  // Thông báo "tiếp tục từ câu …" tự ẩn sau 8 giây
  useEffect(() => {
    if (resumed === null) return;
    const id = setTimeout(() => setResumed(null), 8000);
    return () => clearTimeout(id);
  }, [resumed]);

  const restartProgress = () => {
    pause();
    pendingSave.current = null;
    // Đã làm hết cả bài (chép hết các câu chép được / nghe hết các câu) → báo server giữ là "đã hoàn thành"
    const finished = dictation ? dictTotal > 0 && doneCount >= dictTotal : seenCount >= segments.length;
    if (syncProgress) {
      clientApi<{ dictationBlockers?: DictationBlocker[] }>(`/progress?source=${encodeURIComponent(sourceUrl!)}${finished ? "&done=1" : ""}`, { method: "DELETE" })
        .then((res) => {
          if (userId !== null && Array.isArray(res.dictationBlockers)) {
            writeUserDictationBlockers(userId, res.dictationBlockers);
          }
        })
        .catch(() => { });
    } else if (!loggedIn && lessonId !== undefined) {
      resetGuestDictSession(lessonId, finished);
    }
    if (finished) setLocalCompleted((c) => c + 1);
    const round = dictation ? pickDictation(texts, {}) : [];
    setIdx(round.length ? round[0] : 0);
    setSeen(new Set());
    setDictDone({});
    setDictPick(round);
    setDictDrafts({});
    setEarned({});
    setDictEpoch((e) => e + 1);
    setResumed(null);
  };

  const isRecording = recorder.recordingKey !== null;
  const seenCount = new Set(seen).add(idx).size; // server cũng tính câu đang học là đã nghe
  const progressTotal = dictation ? dictTotal : segments.length;
  const progress = dictation
    ? calcDictationPercent(doneCount, dictTotal)
    : progressTotal
      ? Math.round((seenCount / progressTotal) * 100)
      : 0;
  const dictNeedCount = minDictationSentences(dictTotal);
  const practiceOptions = useMemo(
    () =>
      [
        [
          "shadow",
          "Shadowing",
          undefined,
        ],
        [
          "dictation",
          dictationLocked ? (
            <span className="inline-flex items-center gap-1">
              <Lock className="size-3.5" aria-hidden /> Chính tả
            </span>
          ) : (
            "Chính tả"
          ),
          dictationLocked
            ? `Đã mở tối đa ${DICTATION_MAX_CONCURRENT}/${DICTATION_MAX_CONCURRENT} bài Chính tả cùng lúc — hoàn thành ≥ ${DICTATION_MIN_PERCENT}% 1 bài đang dở để mở bài này`
            : undefined,
        ],
      ] as const,
    [dictationLocked],
  );
  const togglePlay = () => (playing ? pause() : go(idx));
  const trLoading = (text: string) => !(text in tr) && !trError;
  const trText = (text: string) =>
    tr[text] || (text in tr ? "⚠ Chưa dịch được câu này." : trError ? `⚠ ${trError}` : "Đang dịch…");
  /** Bản dịch câu hiện tại: đang tải → dải lấp lánh (vẫn đọc được "Đang dịch…" cho trình đọc màn hình) */
  const trBlock = (text: string, cls: string) =>
    trLoading(text) ? (
      <span className={`flex flex-col gap-1.5 py-1 ${cls}`} role="status">
        <span className="skeleton block h-3.5 w-4/5" aria-hidden />
        <span className="skeleton block h-3.5 w-1/2" aria-hidden />
        <span className="sr-only">Đang dịch…</span>
      </span>
    ) : (
      <p className={`${cls} ${tr[text] ? "text-muted" : "text-red-400"}`}>{trText(text)}</p>
    );

  // Xong lượt chính tả (hoặc đã chép hết bài) → điểm của lượt + chọn lượt mới
  const roundDone = dictation && dictPick.length > 0 && dictPick.every((k) => dictDone[k]);
  const roundScore = dictPick.reduce((a, k) => ({ c: a.c + (dictDone[k]?.correct ?? 0), n: a.n + (dictDone[k]?.total ?? 0) }), { c: 0, n: 0 });
  const roundPoints = dictPick.reduce((p, k) => p + (earned[k] ?? 0), 0);
  const left = dictTotal - doneCount;

  const starButton = (text: string, size = "size-5") => {
    const on = stars.has(text.toLowerCase());
    return (
      <button
        title={on ? "Bỏ đánh dấu câu" : "Đánh dấu câu"}
        aria-label={on ? "Bỏ đánh dấu câu" : "Đánh dấu câu"}
        aria-pressed={on}
        className={`hit-44 -m-1.5 inline-flex size-8 shrink-0 cursor-pointer items-center justify-center rounded-full transition-[color,background-color,transform] hover:bg-card-2 duration-200 ease-spring hover:scale-110 motion-reduce:transition-none motion-reduce:hover:scale-100 ${on ? "text-amber" : "text-muted hover:text-foreground"}`}
        onClick={(e) => {
          e.stopPropagation();
          void toggleStar(text);
        }}
      >
        <Star className={`${size} ${on ? "fill-current" : ""}`} />
      </button>
    );
  };
  const revealButton = (i: number) => (
    <button
      title="Xem / ẩn chữ câu này"
      aria-label={revealed.has(i) ? "Ẩn chữ câu này" : "Xem chữ câu này"}
      className="hit-44 -m-1.5 inline-flex size-8 shrink-0 cursor-pointer items-center justify-center rounded-full text-muted transition-colors hover:bg-card-2 hover:text-foreground"
      onClick={(e) => {
        e.stopPropagation();
        setRevealed((r) => {
          const s = new Set(r);
          if (!s.delete(i)) s.add(i);
          return s;
        });
      }}
    >
      {revealed.has(i) ? <EyeOff className="size-5" /> : <Eye className="size-5" />}
    </button>
  );
  /** Cụm từ trong câu: dạng từ điển — nghĩa; bấm để xem giải thích, ví dụ, lưu */
  const phraseRows = (phrases: Phrase[], context: string, small = false) =>
    phrases.map((p, k) => (
      <button
        key={k}
        onClick={(e) => {
          e.stopPropagation();
          pickPhrase(p, context);
        }}
        className={`block cursor-pointer rounded-md text-left text-muted transition-colors hover:text-foreground ${small ? "text-xs" : "text-sm"}`}
      >
        <b className="text-phrase">{p.base}</b> — {p.meaning}
      </button>
    ));

  // Bước của câu đang học → chỉ 1 nút chính: chưa ghi âm thì "Ghi âm", ghi xong thì "Câu tiếp theo"
  const hasRec = !!recorder.recordings[idx];
  const toggleRecord = () => {
    if (isRecording) {
      recorder.stop();
      return;
    }
    // Dừng video YouTube trước khi thu
    handleRef.current?.pause();
    stopAtRef.current = null;
    armAtRef.current = null;
    seekTargetRef.current = null;
    playingRef.current = false;
    setPlaying(false);
    void recorder.start(idx);
  };
  const playRecording = (i: number) => {
    if (!recorder.recordings[i]) return;
    pause();
    recorder.play(i);
  };
  const recordLabel = isRecording ? "Dừng ghi" : hasRec ? "Ghi lại" : "Ghi âm";
  const step = dictation ? "dict" : isRecording ? "speak" : playing ? "listen" : recorder.recordings[idx] ? "compare" : seen.has(idx) ? "speak" : "listen";
  // Mỗi bước chỉ 1 nút tô màu: nghe → "Phát" xanh · nói → "Ghi âm" hồng · so sánh → "Câu tiếp theo" xanh
  const recordVariant = isRecording ? "recording" : hasRec ? undefined : step === "speak" ? "record" : "soft";
  const playVariant = !dictation && step === "listen" ? "primary" : "soft";
  // Đang ở câu cuối (của cả bài, không lọc ⭐) và đã nghe câu đó → hiện thẻ "Xong bài"
  const atEnd = !dictation && !starredOnly && segments.length > 0 && idx === segments.length - 1 && seen.has(idx) && !playing;
  // "Xong bài" khi đã nói theo ≥ một nửa số câu — shadowing là nói, không chỉ nghe
  const spokenCount = Object.keys(recorder.recordings).length;
  const spokenNeed = Math.ceil(segments.length / 2);
  const lessonDone = atEnd && spokenCount >= spokenNeed;
  const lessonAlmost = atEnd && !lessonDone;

  // Tuỳ chọn hiển thị gom vào 1 nhóm. Ẩn chữ / Câu đánh dấu chỉ có ở Shadowing (Chính tả không hiện thay vì để nút mờ)
  // Từng nút dùng ở 2 chỗ: header mỗi cột (chỉ icon, màn ≥ md) và nhóm đầy đủ có chữ (điện thoại)
  const videoToggle = (iconOnly?: boolean) => (
    <ViewToggle
      on={mediaHidden}
      onToggle={() => update(dictation ? { [dictKey]: !mediaHidden } : { hideMedia: !mediaHidden })}
      icon={VideoOff}
      label="Ẩn video"
      title="Ẩn video — chỉ nghe tiếng"
      iconOnly={iconOnly}
    />
  );
  const hideTextToggle = (iconOnly?: boolean) =>
    !dictation && (
      <ViewToggle on={settings.hideText} onToggle={toggleHideText} icon={EyeOff} label="Ẩn chữ" title="Ẩn chữ — chỉ nghe rồi nói theo (H)" iconOnly={iconOnly} />
    );
  const translationToggle = (iconOnly?: boolean) => (
    <ViewToggle
      on={settings.showTranslation}
      onToggle={() => update({ showTranslation: !settings.showTranslation })}
      icon={Languages}
      label="Bản dịch"
      title="Hiện bản dịch tiếng Việt dưới mỗi câu"
      iconOnly={iconOnly}
    />
  );
  const starredToggle = (iconOnly?: boolean) =>
    loggedIn &&
    !dictation && (
      <ViewToggle on={starredOnly} onToggle={toggleStarredOnly} icon={Star} label="Câu đánh dấu" title="Chỉ hiện câu đã đánh dấu ⭐" iconOnly={iconOnly} />
    );
  const toggles = (
    <div role="group" aria-label="Tuỳ chọn hiển thị" className="tabs">
      {videoToggle()}
      {hideTextToggle()}
      {translationToggle()}
      {starredToggle()}
    </div>
  );
  // Số gốc "#n" chỉ hiện khi khác vị trí trong lượt (lượt lọc câu ⭐ / chọn ngẫu nhiên), tránh "Câu 14/186 · #14"
  const queuePos = queue ? queue.indexOf(idx) : -1;
  // Chính tả: lượt = mọi câu chưa chép → đánh số theo cả bài (câu chép được thứ n / tổng), cùng mẫu số với "cần 110/122 câu"
  // thay vì "Câu 3/121 · #4" (vị trí trong lượt + số gốc)
  const sentenceLabel = dictation
    ? `Câu ${texts.slice(0, idx + 1).filter(hasWords).length}/${dictTotal}`
    : queuePos >= 0
      ? `Câu ${queuePos + 1}/${queue!.length}${queuePos !== idx ? ` · #${idx + 1}` : ""}`
      : `Câu ${idx + 1}/${segments.length}`;
  // Luật 3 bài / mốc 90% chỉ nói với tài khoản — khách học thử 15 câu/ngày, mốc 110 câu vô nghĩa
  const showDictRule = !!enforceDictationLock && loggedIn;
  // Dòng mốc mở bài mới (dưới thanh "Cả bài %"): từng vế không xuống dòng giữa chừng.
  // Bài dở mở từ trước khi có giới hạn có thể vượt tối đa → ghi "đang dở n bài (tối đa 3)" thay vì "19/3"
  const overLimit = liveActiveCount > DICTATION_MAX_CONCURRENT;
  const dictMilestone = (
    <>
      <span className="whitespace-nowrap">
        Mở bài mới: cần {dictNeedCount}/{dictTotal} câu ({DICTATION_MIN_PERCENT}%) · còn {Math.max(1, dictNeedCount - doneCount)}
      </span>
      {overLimit ? (
        <span
          className="whitespace-nowrap text-gold"
          title={`Các bài mở trước khi có giới hạn vẫn giữ nguyên. Chép 1 bài đạt ≥ ${DICTATION_MIN_PERCENT}% để giảm số bài đang dở.`}
        >
          Đang dở {liveActiveCount} bài (tối đa {DICTATION_MAX_CONCURRENT})
        </span>
      ) : (
        <span className="whitespace-nowrap">
          Đang học {Math.max(1, liveActiveCount)}/{DICTATION_MAX_CONCURRENT} bài
        </span>
      )}
    </>
  );
  const cycleRate = () => {
    const r = RATES[(RATES.indexOf(settings.rate) + 1) % RATES.length] ?? 1;
    update({ rate: r });
    handleRef.current?.setRate(r);
  };
  const settingsOpen = panel === "settings";
  const toggleSettings = () => setPanel(settingsOpen ? null : "settings");

  // Dòng đang học trong transcript đổi màu theo việc người học cần làm lúc này (tắc kè đổi màu) — `step` tính ở trên

  return (
    <div data-step={step} data-sec="de" className="lesson share-wide mx-auto flex w-full max-w-[1800px] flex-col gap-3 p-3 sm:gap-4 sm:p-4 md:p-6">
      {/* Dòng tiêu đề — điện thoại: nút quay lại chỉ còn icon, các nút bật/tắt thành 1 hàng cuộn ngang */}
      <div className="flex flex-wrap items-center gap-2 sm:gap-3">
        <ButtonLink href={backHref} variant="ghost" className="shrink-0 max-sm:px-2.5" title="Quay lại">
          <ChevronLeft className="size-4" /> <span className="max-sm:hidden">Quay lại</span>
        </ButtonLink>
        <h1 className="min-w-[min(100%,12rem)] flex-1 font-display text-lg leading-snug font-bold tracking-[-0.02em] text-foreground max-sm:line-clamp-2 sm:truncate sm:text-xl" title={title}>
          {title}
        </h1>
        {/* Tập trung + Chính tả: ẩn bằng CSS chứ không gỡ — đồng hồ vẫn phải tiếp tục tính giờ học */}
        <div className={focus && dictation ? "hidden" : "contents"}>
          <StudyTimer source={syncProgress ? sourceUrl : null} busy={playing || isRecording} />
          {level && <LevelBadge level={level} />}
        </div>
        <div className="flex shrink-0 items-center gap-1">
          {editHref && (
            <IconButtonLink href={editHref} title="Sửa bài (admin)" aria-label="Sửa bài">
              <Pencil className="size-5" />
            </IconButtonLink>
          )}
          {dictation && (
            <IconButton
              title={sound ? "Tắt âm thanh & rung khi gõ" : "Bật âm thanh & rung khi gõ"}
              aria-label="Âm thanh & rung khi gõ"
              aria-pressed={sound}
              onClick={() => setSound(!sound)}
            >
              {sound ? <Volume2 className="size-5" /> : <VolumeX className="size-5 text-muted" />}
            </IconButton>
          )}
          <IconButton
            className="max-md:hidden"
            title={focus ? "Thoát chế độ tập trung" : "Chế độ tập trung — ẩn menu, chỉ còn phần học"}
            aria-label="Chế độ tập trung"
            aria-pressed={focus}
            onClick={() => setFocus(!focus)}
          >
            {focus ? <Minimize2 className="size-5" /> : <Maximize2 className="size-5" />}
          </IconButton>
        </div>
        {/* Màn ≥ md: tuỳ chọn hiển thị nằm ở header từng cột (Ẩn video → cột Video, Bản dịch / Ẩn chữ / Câu đánh dấu → cột Transcript).
            Điện thoại: Chính tả để nhóm tuỳ chọn xuống hàng dưới tiêu đề; Shadowing thì tuỳ chọn nằm trong ⚙ */}
        {/* Chính tả trên điện thoại: Ẩn video / Bản dịch thành 2 nút icon cạnh công tắc chế độ (không chiếm 1 hàng riêng) */}
        {/* Chưa chép xong Chính tả → chưa có Shadowing: ẩn công tắc, chép xong thì nút Shadowing hiện ở cột "Lượt chính tả" */}
        {((allowDictation && !shadowGated) || dictation) && (
          <div className="flex items-center gap-2 max-sm:w-full">
            {allowDictation && !shadowGated && (
              <Segmented options={practiceOptions} value={practice} onChange={changePractice} label="Chế độ luyện" className="max-sm:flex-1 max-sm:*:flex-1" />
            )}
            {dictation && (
              <div role="group" aria-label="Tuỳ chọn hiển thị" className="tabs shrink-0 md:hidden">
                {videoToggle(true)}
                {translationToggle(true)}
              </div>
            )}
          </div>
        )}
      </div>

      {!loggedIn && (
        <GuestTrialNote
          area="shadow"
          quota={quota}
          extra={
            allowDictation && earnPoints ? "tra từ, lưu tiến độ và nhận Exp" : "tra từ và lưu tiến độ"
          }
        />
      )}
      <GuestWall area="shadow" quota={quota} backHref={backHref} onBack={quota.dismiss} />

      <div className={`grid grid-cols-1 gap-4 lg:grid-cols-2 ${focus && dictation ? "" : "xl:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)_minmax(0,0.9fr)]"}`}>
        {/* Cột 1: video + điều khiển */}
        {/* Điện thoại: bỏ khung (contents) để video dính trên cùng suốt khi cuộn xuống câu / transcript */}
        <div className="card flex flex-col gap-3 self-start max-md:contents sm:gap-4 xl:self-stretch">
          <div className="pane-head max-md:hidden">
            <h2 className="label flex min-w-0 items-center gap-1.5 truncate text-foreground">
              {podcast ? (
                <>
                  <Headphones className="size-4 shrink-0 text-muted" aria-hidden /> Audio
                </>
              ) : (
                <>
                  <Film className="size-4 shrink-0 text-muted" aria-hidden /> Video
                </>
              )}
            </h2>
            <div role="group" aria-label="Tuỳ chọn video" className="tabs tabs-sm">
              <button
                type="button"
                className={`tab tabular-nums ${settings.rate !== 1 ? "tab-on" : ""}`}
                title={`Tốc độ phát ${settings.rate}× — bấm để đổi (${RATES.map((r) => `${r}×`).join(" · ")})`}
                aria-label={`Tốc độ phát ${settings.rate}×, bấm để đổi`}
                onClick={cycleRate}
              >
                {settings.rate}×
              </button>
              {videoToggle(true)}
              {!dictation && (
                <button
                  type="button"
                  className={`tab ${settingsOpen ? "tab-on" : ""}`}
                  title="Cài đặt (tốc độ, lặp câu, nghỉ để nói…)"
                  aria-label="Cài đặt"
                  aria-expanded={settingsOpen}
                  onClick={toggleSettings}
                >
                  <Settings2 className="size-4" aria-hidden />
                </button>
              )}
            </div>
          </div>
          <div
            data-sticky-video
            className={
              mediaHidden || typing
                ? "h-0 overflow-hidden"
                : "overflow-hidden rounded-ui border border-line bg-background max-md:sticky max-md:top-14 max-md:z-20 max-sm:-mx-3 max-md:rounded-none max-md:border-x-0 sm:max-md:-mx-4"
            }
          >
          {podcast ? (
            <PodcastAudioPlayer
              key={podcast.audioUrl}
              audioUrl={podcast.audioUrl}
              title={title}
              channel={podcast.channel}
              coverUrl={podcast.coverUrl}
              sourceHref={podcast.sourceHref}
              lessonId={lessonId}
              onReady={onReady}
              onStateChange={onPlayerState}
            />
          ) : (
            /* Chính tả: tắt phụ đề YouTube (phụ đề = đáp án) */
            <YouTubePlayer videoId={videoId} onReady={onReady} onStateChange={onPlayerState} captions={!dictation} />
          )}
        </div>
        {mediaHidden && (
          <p className="surface flex items-center justify-center gap-2 text-center text-sm font-semibold text-muted">
            <VideoOff className="size-4 shrink-0" aria-hidden /> {podcast ? "Trình phát đang ẩn" : "Video đang ẩn"} — chỉ nghe tiếng.
          </p>
        )}
        {/* Thanh điều khiển ngay dưới video: phát / nghe lại (Shadowing thêm ⚙ cho tốc độ, lặp, nghỉ…) */}
        {/* Chính tả trên điện thoại cảm ứng: ô chép đã có "Nghe lại" ngay dưới → bỏ hàng này cho ô gõ lên cao */}
        <div className={`flex gap-2 sm:gap-3 ${dictation ? "max-md:pointer-coarse:hidden" : ""}`}>
          {/* Điện thoại (Shadowing): nút phát nằm ở thanh dưới đáy */}
          <Button size="lg" variant={playVariant} className={`flex-1 ${dictation ? "" : "max-md:hidden"}`} title="Phát / dừng (Space)" onClick={togglePlay}>
            {playing ? <Pause className="size-5" /> : <Play className="size-5" />} {playing ? "Dừng" : "Phát"}
          </Button>
          <Button size="lg" className="flex-1" title={dictation ? "Nghe lại câu (Shift+Space)" : "Nghe lại câu"} onClick={() => go(idx)}>
            <RotateCcw className="size-5" /> Nghe lại
          </Button>
          {/* ⚙ — điện thoại để cạnh nút Nghe lại; màn ≥ md nằm ở header cột Video */}
          {!dictation && (
            <Button
              size="lg"
              variant={settingsOpen ? "soft" : undefined}
              className="size-12 shrink-0 p-0 md:hidden"
              title="Cài đặt (tốc độ, lặp câu, nghỉ để nói…)"
              aria-label="Cài đặt"
              aria-expanded={settingsOpen}
              onClick={toggleSettings}
            >
              <Settings2 className="size-5" />
            </Button>
          )}
        </div>

        {!dictation && panel === "settings" && (
          <div className="surface rise-in grid grid-cols-1 gap-3 text-sm min-[400px]:grid-cols-2 sm:p-4">
            <p className="label text-muted min-[400px]:col-span-2">Cài đặt luyện nói</p>
            {/* Điện thoại: các nút bật/tắt của đầu màn chuyển vào đây */}
            <div className="min-w-0 md:hidden min-[400px]:col-span-2 [&_.tabs]:grid [&_.tabs]:w-full [&_.tabs]:grid-cols-2">{toggles}</div>
            <label className="field">
              Tốc độ phát
              <select
                value={settings.rate}
                onChange={(e) => {
                  const r = Number(e.target.value);
                  update({ rate: r });
                  handleRef.current?.setRate(r);
                }}
              >
                {RATES.map((r) => (
                  <option key={r} value={r}>
                    {r}×
                  </option>
                ))}
              </select>
            </label>
            <label className="field">
              Lặp mỗi câu
              <select value={settings.repeat} onChange={(e) => update({ repeat: Number(e.target.value) })}>
                {[1, 2, 3, 5].map((r) => (
                  <option key={r} value={r}>
                    {r} lần
                  </option>
                ))}
              </select>
            </label>
            <label className="check">
              <input
                type="checkbox"
                checked={settings.autoNext}
                onChange={(e) => update({ autoNext: e.target.checked })}
              />
              Tự sang câu tiếp
            </label>
            <label className="check">
              <input
                type="checkbox"
                checked={settings.mode === "free"}
                onChange={(e) => update({ mode: e.target.checked ? "free" : "segment" })}
              />
              Phát liên tục (không dừng sau mỗi câu)
            </label>
            {/* Điện thoại không có bàn phím → ẩn phím tắt */}
            <p className="leading-7 text-muted max-md:hidden min-[400px]:col-span-2">
              <kbd>Space</kbd> phát/dừng · <kbd>←</kbd> <kbd>→</kbd> câu trước/sau · <kbd>R</kbd> ghi âm · <kbd>P</kbd>{" "}
              nghe bản ghi · <kbd>H</kbd> ẩn chữ · <kbd>Esc</kbd> đóng bảng tra từ. Nên đeo tai nghe khi ghi âm.
            </p>
          </div>
        )}

        {children}
      </div>

      {/* Cột 2: luyện tập câu hiện tại */}
      {/* Điện thoại (Shadowing): bỏ khung, ẩn header + câu hiện tại — câu đang học hiện ngay trong transcript (dạng thẻ) */}
      <div className={`card flex flex-col gap-3 self-start max-sm:p-3 sm:gap-4 xl:self-stretch ${dictationRequested ? "" : "max-md:contents"}`}>
        {/* Header cột: trái = câu đang học (‹ Câu x/y ›), phải = mức chính tả / công tắc Shadow + đánh dấu câu */}
        <div className={`pane-head ${dictationRequested ? "max-sm:gap-x-1.5" : "max-md:hidden"}`}>
          {(dictation && current && dictPick.length > 0) || (!dictationRequested && current) ? (
            <div className="flex min-w-0 items-center gap-0.5">
              <IconButton className={dictation ? "max-sm:size-7" : "max-md:hidden"} title="Câu trước (↑)" aria-label="Câu trước" onClick={prev} disabled={prevIdx === undefined}>
                <ChevronLeft className="size-5" />
              </IconButton>
              <span className="label whitespace-nowrap text-link max-sm:text-xs">{sentenceLabel}</span>
              <IconButton className={dictation ? "max-sm:size-7" : "max-md:hidden"} title="Câu sau (↓)" aria-label="Câu sau" onClick={next} disabled={nextIdx === undefined}>
                <ChevronRight className="size-5" />
              </IconButton>
              {!dictation && current && <span className="ml-1.5 text-xs text-muted tabular-nums">{formatTime(current.start)}</span>}
            </div>
          ) : (
            <h2 className="label flex min-w-0 items-center gap-1.5 truncate text-foreground">
              {dictationRequested && dictationLocked && <Lock className="size-4 shrink-0 text-muted" aria-hidden />}
              {dictationRequested ? "Chính tả" : "Shadowing"}
            </h2>
          )}
          <div className="flex items-center gap-2 sm:gap-3">
            {/* Nghỉ để nói / lặp câu / phát liên tục: chỉnh trong ⚙ (bỏ công tắc "Chế độ Shadow") */}
            {dictation && <Segmented small options={DICT_LEVELS} value={settings.dictLevel} onChange={(l) => update({ dictLevel: l })} label="Mức chính tả" />}
            {!dictationRequested && current && settings.hideText && revealButton(idx)}
            {current && loggedIn && (dictation ? dictPick.length > 0 : !dictationRequested && !curHidden) && starButton(current.text, "size-[18px]")}
          </div>
        </div>

        {!dictationRequested && dictationLocked && !shadowLockBannerDismissed && activeBlockers.length > 0 && (
          <div className="surface flex items-start gap-2.5 border-accent/35 bg-accent-soft/25 p-3 text-xs leading-relaxed text-muted" role="status">
            <Lock className="mt-0.5 size-4 shrink-0 text-accent-text" aria-hidden />
            <div className="flex min-w-0 flex-1 flex-col gap-1.5">
              <p className="text-foreground">
                <b>Shadowing mở tự do</b> — bạn cứ nghe, xem phụ đề và ghi âm bài này thoải mái. Riêng phần{" "}
                <b>Chính tả</b> đang tạm khoá vì bạn đang học đồng thời{" "}
                <b>{activeBlockers.length}/{DICTATION_MAX_CONCURRENT} bài</b> chưa đạt <b>{DICTATION_MIN_PERCENT}%</b>.
              </p>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => changePractice("dictation")}
                  className="inline-flex cursor-pointer items-center gap-1 font-semibold text-accent-text hover:underline"
                >
                  Xem chi tiết {activeBlockers.length} bài đang dở <ArrowRight className="size-3.5" aria-hidden />
                </button>
              </div>
            </div>
            <IconButton
              className="size-7 shrink-0 text-muted hover:text-foreground"
              onClick={() => setShadowLockBannerDismissed(true)}
              title="Đóng thông báo"
              aria-label="Đóng thông báo"
            >
              <X className="size-3.5" />
            </IconButton>
          </div>
        )}

        {dictation &&
          enforceDictationLock &&
          effectiveCompleted === 0 &&
          !dictStartedNow &&
          localDictPercent < DICTATION_MIN_PERCENT &&
          otherBlockers.length === DICTATION_MAX_CONCURRENT - 1 && (
            <div className="surface flex items-start gap-2.5 border-accent/35 bg-accent-soft/25 p-3 text-xs leading-relaxed text-muted" role="status">
              <Keyboard className="mt-0.5 size-4 shrink-0 text-accent-text" aria-hidden />
              <p className="flex-1 text-foreground">
                Đây là suất Chính tả <b>{DICTATION_MAX_CONCURRENT}/{DICTATION_MAX_CONCURRENT}</b> cùng lúc của bạn (hiện đã có{" "}
                <b>{otherBlockers.length} bài</b> đang dở dưới {DICTATION_MIN_PERCENT}%). Khi bắt đầu chép câu đầu tiên ở bài này, các bài mới khác sẽ tạm khoá Chính tả cho tới khi 1 trong {DICTATION_MAX_CONCURRENT} bài đạt ≥ <b>{DICTATION_MIN_PERCENT}%</b> (Shadowing vẫn mở tự do).
              </p>
            </div>
          )}

        {dictationRequested && dictationLocked && activeBlockers.length > 0 && closestBlocker && (
          <div className="rise-in flex flex-col items-center gap-4 py-2 text-center">
            <Mascot animated className="size-20" />
            <div className="flex flex-col items-center gap-1.5">
              <span className="badge badge-accent badge-wrap gap-1.5">
                <Lock className="size-3.5 shrink-0" aria-hidden />
                {activeBlockers.length > DICTATION_MAX_CONCURRENT
                  ? `Đang dở ${activeBlockers.length} bài Chính tả (tối đa ${DICTATION_MAX_CONCURRENT} cùng lúc)`
                  : `Đã mở tối đa ${DICTATION_MAX_CONCURRENT}/${DICTATION_MAX_CONCURRENT} bài Chính tả cùng lúc`}{" "}
                · Mốc mở bài mới: {DICTATION_MIN_PERCENT}%
              </span>
              <h2 className="font-display text-lg leading-snug font-bold text-foreground sm:text-xl">
                Hoàn thành ≥ {DICTATION_MIN_PERCENT}% {needLessons === 1 ? `1 trong ${DICTATION_MAX_CONCURRENT} bài đang học` : `${needLessons} bài đang dở`} để mở Chính tả bài này
              </h2>
              <p className="max-w-md text-sm leading-relaxed text-muted">
                Để tránh học lan man nhiều bài cùng lúc, mỗi người chỉ luyện <b className="text-foreground">Chính tả tối đa {DICTATION_MAX_CONCURRENT} bài đồng thời</b>. Bạn{" "}
                <b className="text-foreground">vẫn xem và luyện Shadowing bài này tự do</b>; muốn mở Chính tả bài này, hãy chép đạt tối thiểu{" "}
                <b className="text-foreground">{DICTATION_MIN_PERCENT}% số câu</b> ở ít nhất{" "}
                <b className="text-foreground">{needLessons === 1 ? "1 bài" : `${needLessons} bài`}</b> dưới đây. Bài dở để yên quá{" "}
                {DICTATION_IDLE_DAYS} ngày sẽ tự nhả suất (vẫn giữ tiến độ).
              </p>
            </div>

            <div className="flex w-full flex-col gap-2.5 text-left">
              {activeBlockers.map((b, i) => {
                const remain = remainingToUnlock(b);
                const isClosest = closestBlocker.lessonId === b.lessonId;
                return (
                  <div
                    key={b.lessonId}
                    className={`surface flex flex-col gap-2.5 p-3.5 ${isClosest ? "border-accent/45" : ""}`}
                  >
                    <div className="flex items-center gap-3">
                      <div className="relative aspect-video w-20 shrink-0 overflow-hidden rounded-lg border border-line bg-sidebar">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={lessonThumb(b)}
                          alt=""
                          className="size-full object-cover"
                        />
                      </div>
                      <div className="flex min-w-0 flex-1 flex-col gap-1">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="badge badge-muted px-1.5 py-0 text-[11px] font-mono tabular-nums">
                            Bài {i + 1}/{activeBlockers.length}
                          </span>
                          {b.level && <LevelBadge level={b.level} className="px-1.5 py-0 text-[11px]" />}
                          {isClosest && (
                            <span className="badge badge-accent px-1.5 py-0 text-[11px]">
                              Gần đạt {DICTATION_MIN_PERCENT}% nhất · còn {remain} câu
                            </span>
                          )}
                        </div>
                        <p className="line-clamp-2 text-sm leading-snug font-bold text-foreground">{b.title}</p>
                      </div>
                    </div>

                    <div className="flex flex-col gap-1.5">
                      <div className="flex items-center gap-2 text-xs font-semibold tabular-nums">
                        <div className="relative h-2 flex-1 overflow-hidden rounded-full bg-card">
                          <div className="progress-bar h-full" style={{ width: `${b.percent}%` }} />
                          <span
                            className="pointer-events-none absolute top-0 bottom-0 w-0.5 bg-foreground/45"
                            style={{ left: `${DICTATION_MIN_PERCENT}%` }}
                            aria-hidden
                          />
                        </div>
                        <span className="shrink-0 font-mono text-accent-text">
                          {b.percent}% / {DICTATION_MIN_PERCENT}%
                        </span>
                      </div>
                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted tabular-nums">
                        <span>
                          Đã chép <b className="text-foreground">{b.done}/{b.total}</b> câu · cần thêm{" "}
                          <b className="text-foreground">{remain} câu</b> để đạt {DICTATION_MIN_PERCENT}% ({b.need}/{b.total} câu)
                        </span>
                        <ButtonLink
                          href={`${lessonPath(b.slug)}?mode=dictation`}
                          variant={isClosest ? "primary" : "soft"}
                          size="sm"
                          className="shrink-0"
                        >
                          Học tiếp <ArrowRight className="size-3.5" aria-hidden />
                        </ButtonLink>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="flex w-full flex-col gap-2">
              <ButtonLink
                href={`${lessonPath(closestBlocker.slug)}?mode=dictation`}
                variant="primary"
                size="lg"
                className="w-full justify-center"
              >
                Học tiếp bài nhanh mở khoá nhất (còn {remainingToUnlock(closestBlocker)} câu) <ArrowRight className="size-4" aria-hidden />
              </ButtonLink>
              <Button type="button" variant="soft" size="lg" className="w-full justify-center" onClick={() => changePractice("shadow")}>
                <Mic className="size-4" aria-hidden /> Luyện Shadowing bài này ngay (mở tự do)
              </Button>
            </div>
          </div>
        )}

        {unlockedToast && dictation && (
          <div className="alert alert-ok items-start py-2 pr-1.5" role="status">
            <CircleCheck className="mt-0.5 size-4 shrink-0" aria-hidden />
            <span className="flex-1 text-sm">
              {otherBlockers.length < DICTATION_MAX_CONCURRENT ? (
                <>
                  Đã đạt <b>{progress}%</b> ({doneCount}/{dictTotal} câu) — vượt mốc <b>{DICTATION_MIN_PERCENT}%</b>! Bài này đã giải phóng 1 suất Chính tả (hiện còn <b>{otherBlockers.length}/{DICTATION_MAX_CONCURRENT}</b> bài đang dở, bạn đã mở được Chính tả bài tiếp theo).
                  {left > 0 ? ` Chép nốt ${left} câu còn lại để hoàn thành trọn vẹn 100% nhé.` : ""}
                </>
              ) : (
                <>
                  Đã đạt <b>{progress}%</b> ({doneCount}/{dictTotal} câu) — vượt mốc <b>{DICTATION_MIN_PERCENT}%</b>! Hiện vẫn còn <b>{otherBlockers.length}</b> bài đang dở dưới {DICTATION_MIN_PERCENT}%, hoàn thành thêm <b>{otherBlockers.length - DICTATION_MAX_CONCURRENT + 1}</b> bài nữa để mở bài mới.
                </>
              )}
            </span>
            <IconButton
              className="size-8 shrink-0 text-muted hover:text-foreground"
              onClick={() => setUnlockedToast(false)}
              title="Đóng"
              aria-label="Đóng"
            >
              <X className="size-4" />
            </IconButton>
          </div>
        )}

        {peek && (
          <div className="alert alert-ok items-center py-1.5 pr-1.5">
            <span className="flex-1">
              Đang xem câu {idx + 1}/{segments.length}
            </span>
            <Button variant="ghost" size="sm" className="shrink-0 text-link" onClick={() => leavePeek(dictFirst ? "dictation" : settings.practice)}>
              Học bài này
            </Button>
          </div>
        )}

        {resumed !== null && !(dictationRequested && dictationLocked) && (
          <div className="alert alert-ok items-center py-1.5 pr-1.5">
            <span className="flex-1">
              Tiếp tục từ câu {resumed + 1}/{segments.length}
            </span>
            {!(enforceDictationLock && dictStartedNow && localDictPercent < DICTATION_MIN_PERCENT && effectiveCompleted === 0) && (
              <Button variant="ghost" size="sm" className="shrink-0 text-link" onClick={restartProgress}>
                Học lại từ đầu
              </Button>
            )}
            <IconButton className="size-8 shrink-0 text-muted hover:text-foreground" onClick={() => setResumed(null)} title="Đóng" aria-label="Đóng">
              <X className="size-4" />
            </IconButton>
          </div>
        )}

        {dictation && current && dictPick.length > 0 && (
          <>
            {/* Màn rộng: tiến độ nằm ở cột "Lượt chính tả" — chế độ tập trung ẩn cột đó nên hiện thanh này ở mọi cỡ màn */}
            <div className={`flex flex-col gap-1 ${focus ? "" : "md:hidden"}`} title="Số câu đã chép trong cả bài">
              <div className="flex items-center gap-2 text-xs text-muted">
                <div className="relative h-1.5 flex-1 overflow-hidden rounded-full bg-card-2">
                  <div className="progress-bar h-full" style={{ width: `${progress}%` }} />
                  {showDictRule && effectiveCompleted === 0 && progress < DICTATION_MIN_PERCENT && (
                    <span
                      className="pointer-events-none absolute top-0 bottom-0 w-0.5 bg-foreground/40"
                      style={{ left: `${DICTATION_MIN_PERCENT}%` }}
                      aria-hidden
                    />
                  )}
                </div>
                <span className="shrink-0 font-semibold text-foreground tabular-nums">Cả bài {progress}%</span>
              </div>
              {showDictRule && effectiveCompleted === 0 && progress < DICTATION_MIN_PERCENT && dictNeedCount > 0 && (
                <p className="flex flex-wrap gap-x-2 text-[11px] text-muted tabular-nums">{dictMilestone}</p>
              )}
            </div>
            <DictationPanel
              key={`${idx}-${settings.dictLevel}-${dictEpoch}`}
              text={current.text}
              level={settings.dictLevel}
              onReplay={() => go(idx)}
              onTogglePlay={togglePlay}
              onSeek={seekBy}
              onNext={() => dictNextIdx !== undefined && go(dictNextIdx)}
              onPrevSentence={prev}
              onNextSentence={next}
              onDone={(correct, total) => dictFinished(idx, correct, total)}
              onEarn={(correct, total, input, revealed) => dictEarn(idx, correct, total, input, revealed)}
              streak={dictStreak}
              onBreakStreak={dictBreakStreak}
              onHint={syncPoints ? (n) => dictHint(idx, n) : undefined}
              hasNext={dictNextIdx !== undefined}
              draft={dictDrafts[idx]}
              saved={dictDone[idx]}
              onWord={(w) => pickWord(w)}
              onTyping={setTyping}
              translation={settings.showTranslation ? trText(current.text) : undefined}
              onDraft={(d) =>
                setDictDrafts((prev) => {
                  const drafts = { ...prev };
                  if (d) drafts[idx] = d;
                  else delete drafts[idx];
                  return drafts;
                })
              }
            />
          </>
        )}

        {dictation && ready && (roundDone || !dictPick.length) && (
          <div className="flex flex-col gap-2.5 rounded-[var(--radius-lg)] border border-[color-mix(in_srgb,var(--ok)_35%,transparent)] bg-ok-soft p-4">
            {roundDone && (
              <p className="flex items-start gap-2 font-display text-lg leading-snug font-bold text-ok-text">
                <CircleCheck className="mt-0.5 size-5 shrink-0" /> Xong lượt {dictPick.length} câu — đúng {roundScore.n ? Math.round((roundScore.c / roundScore.n) * 100) : 0}% số từ
              </p>
            )}
            {roundDone && roundPoints !== 0 && (
              <p className="badge badge-gem gap-2 self-start py-1 pr-3 pl-1.5 text-sm">
                <ExpIcon className="size-5" /> {roundPoints > 0 ? `+${roundPoints}` : `−${-roundPoints}`} Exp lượt này
              </p>
            )}
            {enforceDictationLock && effectiveCompleted === 0 && dictTotal > 0 && (
              <p className={`text-sm font-semibold tabular-nums ${localDictPercent < DICTATION_MIN_PERCENT ? "text-accent-text" : "text-ok-text"}`}>
                {localDictPercent < DICTATION_MIN_PERCENT
                  ? `Bài này ${localDictPercent}% → còn ${Math.max(1, dictNeedCount - doneCount)} câu tới ${DICTATION_MIN_PERCENT}%`
                  : `Bài này ${localDictPercent}% — đã đạt mốc ${DICTATION_MIN_PERCENT}%`}
              </p>
            )}
            <p className="text-sm text-muted">
              {left > 0
                ? `Cả bài: đã chép ${doneCount}/${dictTotal} câu. Chép tiếp các câu còn lại theo thứ tự.`
                : `Bạn đã chép hết ${dictTotal} câu — phụ đề cả bài đã hiện đầy đủ. Giờ sang Shadowing để nghe và nói theo từng câu.`}
            </p>
            {left > 0 ? (
              <Button variant="primary" size="lg" onClick={newRound}>
                Lượt mới <ChevronRight className="size-5" />
              </Button>
            ) : (
              <div className="grid gap-2 sm:grid-cols-2">
                <Button variant="primary" size="lg" onClick={() => changePractice("shadow")}>
                  <Mic className="size-5" /> Luyện Shadowing
                </Button>
                <Button variant="soft" size="lg" onClick={restartProgress}>
                  Chép lại từ đầu
                </Button>
              </div>
            )}
          </div>
        )}

        {!dictationRequested && (
          <>
            {/* Câu hiện tại: bấm vào từ để tra / lưu, bấm cụm từ (xanh) để xem cả cụm */}
            <div className="flex min-h-40 flex-col gap-3 max-md:hidden sm:min-h-48">
              {current && (
                // Đang ẩn chữ: di chuột để xem; bấm (hoặc chạm trên điện thoại) để hiện hẳn câu này — chưa tra từ được khi còn mờ
                <p
                  className={`font-display text-[1.375rem] leading-snug font-bold tracking-[-0.01em] transition sm:text-[1.65rem] ${curHidden ? "cursor-pointer blur-md select-none hover:blur-none [&_button]:pointer-events-none" : ""
                    }`}
                  title={curHidden ? "Di chuột để xem · bấm để hiện câu này" : undefined}
                  onClick={curHidden ? () => setRevealed((r) => new Set(r).add(idx)) : undefined}
                >
                  <SentenceText
                    text={current.text}
                    phrases={curPhrases ?? []}
                    saved={saved}
                    onWord={(w) => pickWord(w)}
                    onPhrase={(p) => pickPhrase(p, current.text)}
                  />
                </p>
              )}
              {current && !curHidden && curPhrases && <div className="flex flex-col gap-1">{phraseRows(curPhrases, current.text)}</div>}
              {current && !curHidden && showPhr && !curPhrases && (
                <p className="flex items-center gap-1.5 text-sm text-muted">
                  {phrError ? (
                    <>
                      <TriangleAlert className="size-4 shrink-0 text-amber" /> {phrError}
                    </>
                  ) : (
                    "Đang tìm cụm từ…"
                  )}
                </p>
              )}
              {current && (settings.showTranslation || trShown.has(idx)) && trBlock(current.text, "text-base")}
              <div className="mt-auto flex flex-wrap items-center gap-x-3 gap-y-1">
                {current && !settings.showTranslation && !trShown.has(idx) && (
                  <button
                    className="inline-flex cursor-pointer items-center gap-1 text-xs font-bold text-link hover:underline"
                    onClick={() => {
                      setTrShown((s) => new Set(s).add(idx));
                      void translateFrom(idx);
                    }}
                  >
                    <Languages className="size-4" /> Dịch câu này
                  </button>
                )}
                {current && (trError || tr[current.text] === "") && (
                  <a
                    className="inline-flex items-center gap-1 text-xs font-bold text-link hover:underline"
                    target="_blank"
                    rel="noreferrer"
                    href={`https://translate.google.com/?sl=de&tl=vi&text=${encodeURIComponent(current.text)}`}
                    title={trError}
                  >
                    Mở Google Dịch <ExternalLink className="size-3.5" />
                  </a>
                )}
              </div>
            </div>

            {/* Ghi âm — máy tính; điện thoại dùng thanh dưới đáy. Nút chính đổi theo bước: Ghi âm → Câu tiếp theo */}
            <div className="grid grid-cols-2 gap-3 max-md:hidden">
              <Button size="lg" variant={recordVariant} onClick={toggleRecord}>
                {isRecording ? <Square className="size-5" /> : <Mic className="size-5" />}
                {recordLabel}
              </Button>
              <Button size="lg" disabled={!hasRec} onClick={() => playRecording(idx)}>
                <Volume2 className="size-5" /> Nghe bản ghi
              </Button>
            </div>

            {lessonDone ? (
              // Câu cuối đã nghe → khép vòng học: chép chính tả bài này / ôn từ đã lưu / chọn bài khác
              <div className="rise-in flex flex-col items-center gap-3 rounded-[var(--radius-lg)] border border-[color-mix(in_srgb,var(--ok)_35%,transparent)] bg-ok-soft p-4 text-center">
                <Mascot animated className="size-20" />
                <div>
                  <p className="font-display text-xl font-bold text-ok-text">Xong bài rồi!</p>
                  <p className="text-sm text-muted">
                    Đã nghe {seenCount}/{segments.length} câu · nói theo {spokenCount} câu
                    {seenCount < segments.length ? " — còn vài câu bạn chưa phát" : ""}.
                  </p>
                </div>
                <div className="grid w-full gap-2 sm:grid-cols-2">
                  {allowDictation && (
                    <Button variant="primary" size="lg" className="sm:col-span-2" onClick={() => changePractice("dictation")}>
                      {dictationLocked ? (
                        <>
                          <Lock className="size-4" /> Chép chính tả bài này (đang đầy {DICTATION_MAX_CONCURRENT}/{DICTATION_MAX_CONCURRENT} bài)
                        </>
                      ) : (
                        <>
                          <Keyboard className="size-5" /> Chép chính tả bài này
                        </>
                      )}
                    </Button>
                  )}
                  {loggedIn && (
                    <ButtonLink href="/vocab/notebook?review=1" size="lg" variant={allowDictation ? undefined : "primary"}>
                      <Layers className="size-5" /> Ôn từ vựng
                    </ButtonLink>
                  )}
                  <ButtonLink href={backHref} size="lg" className={`${loggedIn ? "" : "sm:col-span-2"}`}>
                    Chọn bài khác <ChevronRight className="size-5" />
                  </ButtonLink>
                </div>
              </div>
            ) : lessonAlmost ? (
              <div className="surface flex flex-col gap-1 text-sm">
                <p className="flex items-center gap-1.5 font-bold">
                  <Headphones className="size-4 shrink-0 text-sec-text" /> Bạn đã nghe hết bài
                </p>
                <p className="text-muted">
                  Mới nói theo {spokenCount}/{segments.length} câu. Nói thêm {spokenNeed - spokenCount} câu nữa (bấm câu bất kỳ trong transcript rồi Ghi âm) để hoàn thành bài.
                </p>
              </div>
            ) : (
              <Button size="lg" variant={hasRec ? "primary" : undefined} className="max-md:hidden" disabled={nextIdx === undefined} onClick={next}>
                Câu tiếp theo <ChevronRight className="size-5" />
              </Button>
            )}
          </>
        )}
      </div>

        {/* Điện thoại: thanh điều khiển dưới đáy (thay thanh điều hướng) — ngón cái với tới, không phải cuộn tìm nút */}
        {!dictationRequested && (
          <div data-lesson-bar className="fixed inset-x-0 bottom-0 z-40 flex h-[calc(4rem+env(safe-area-inset-bottom))] items-center gap-1 border-t border-line bg-sidebar/95 px-2 pb-[env(safe-area-inset-bottom)] backdrop-blur-md md:hidden">
            <IconButton className="shrink-0" aria-label="Câu trước" onClick={prev} disabled={prevIdx === undefined}>
              <ChevronLeft className="size-6" />
            </IconButton>
            <IconButton className="shrink-0" aria-label={playing ? "Dừng" : "Phát câu"} onClick={togglePlay}>
              {playing ? <Pause className="size-6" /> : <Play className="size-6" />}
            </IconButton>
            <Button variant={recordVariant} className="min-w-0 flex-1" onClick={toggleRecord}>
              {isRecording ? <Square className="size-5" /> : <Mic className="size-5" />}
              {recordLabel}
            </Button>
            <IconButton className="shrink-0" aria-label="Nghe bản ghi" disabled={!hasRec} onClick={() => playRecording(idx)}>
              <Volume2 className="size-6" />
            </IconButton>
            <button
              className={hasRec ? buttonVariants({ variant: "primary", className: "shrink-0 size-10 p-0" }) : iconButtonClass("shrink-0")}
              aria-label="Câu tiếp theo"
              disabled={nextIdx === undefined}
              onClick={next}
            >
              <ChevronRight className="size-6" />
            </button>
          </div>
        )}

        {/* Cột 3: transcript sạch, dính gọn dưới header sticky.
            Màn rộng: khung ngoài không góp chiều cao (contain: size) → cao bằng 2 cột kia (tối thiểu 30rem), danh sách cuộn bên trong,
            thay vì kéo dài theo số câu / chiều cao màn hình */}
        <div className={focus && dictation ? "hidden" : `min-w-0 lg:col-span-2 xl:col-span-1 xl:flex xl:min-h-[30rem] xl:flex-col xl:[contain:size] ${dictation ? "max-md:hidden" : ""}`}>
          <div className={`card flex max-h-[75dvh] min-h-0 min-w-0 flex-col gap-2.5 max-md:max-h-none max-sm:p-3 ${dictation ? "" : "max-md:border-0 max-md:bg-transparent max-md:p-0 max-md:shadow-none"} xl:sticky xl:top-20 xl:max-h-[calc(100vh-6.5rem)]`}>
          {/* Header cột: tên danh sách + số câu đã xong (Chính tả) / tuỳ chọn hiển thị (Bản dịch, Ẩn chữ, Câu đánh dấu) */}
          <div className="pane-head">
            <h2 className="label flex min-w-0 items-center gap-1.5 truncate text-foreground">
              <SoundMark className="text-base" />
              {dictation ? "Lượt chính tả" : starredOnly ? "Câu đã đánh dấu" : "Transcript"}
            </h2>
            <div className="flex items-center gap-2">
              {/* Lượt = cả bài thì "Cả bài %" bên dưới đã đủ; chỉ hiện khi lượt là một phần bài */}
              {dictation && queue && queue.length < dictTotal && (
                <span className="text-xs whitespace-nowrap text-muted tabular-nums" title="Số câu đã chép trong lượt này">
                  Xong {queue ? queue.filter((k) => dictDone[k]).length : doneCount}/{queue ? queue.length : segments.length}
                </span>
              )}
              {dictation && allowDictation && !shadowGated && (
                <Button type="button" variant="primary" size="sm" title="Đã chép xong — sang Shadowing nghe và nói theo" onClick={() => changePractice("shadow")}>
                  <Mic className="size-3.5" aria-hidden /> Shadowing
                </Button>
              )}
              {/* Điện thoại (Shadowing): các nút này nằm trong ⚙ */}
              <div role="group" aria-label="Tuỳ chọn hiển thị" className="tabs tabs-sm max-md:hidden">
                {translationToggle(true)}
                {hideTextToggle(true)}
                {starredToggle(true)}
              </div>
            </div>
          </div>
          {/* Chính tả: % tính trên cả bài (không phải lượt) — ghi rõ để khỏi lẫn với "Đã xong x/y câu" của lượt */}
          <div className="flex flex-col gap-1" title={dictation ? "Số câu đã chép trong cả bài" : "Số câu đã nghe"}>
            <div className="flex items-center gap-2">
              <div className="relative h-2 flex-1 overflow-hidden rounded-full bg-card-2">
                <div className="progress-bar h-full" style={{ width: `${progress}%` }} />
                {dictation && showDictRule && effectiveCompleted === 0 && progress < DICTATION_MIN_PERCENT && (
                  <span
                    className="pointer-events-none absolute top-0 bottom-0 w-0.5 bg-foreground/40"
                    style={{ left: `${DICTATION_MIN_PERCENT}%` }}
                    aria-hidden
                  />
                )}
              </div>
              <span className="text-sm font-bold whitespace-nowrap tabular-nums">{dictation ? `Cả bài ${progress}%` : `${progress}%`}</span>
            </div>
            {dictation && showDictRule && effectiveCompleted === 0 && progress < DICTATION_MIN_PERCENT && dictNeedCount > 0 && (
              <p className="flex flex-wrap gap-x-2 text-xs text-muted tabular-nums">{dictMilestone}</p>
            )}
          </div>
          <div
            ref={listRef}
            className="relative -mx-1 flex flex-1 flex-col overflow-y-auto overscroll-contain px-1 py-1 max-md:overflow-visible md:pb-8 md:[mask-image:linear-gradient(to_bottom,black_calc(100%-2.5rem),transparent)]"
          >
            {segments.map((s, i) => {
              if (inQueue && !inQueue.has(i)) return null;
              // Chính tả: câu chưa làm thì che chữ; Shadowing: theo nút "Ẩn chữ" (bấm mắt để xem từng câu)
              const hidden = dictation ? !dictDone[i] : settings.hideText && !revealed.has(i);
              // Chính tả: câu đang chép dở → hiện ngay các từ đã gõ đúng / đã xem / cho sẵn, từ chưa có để "···"
              const partial = dictation && hidden && dictDrafts[i] ? draftWords(s.text, dictDrafts[i], settings.dictLevel) : null;
              const phrases = showPhr && !hidden ? (phr[s.text] ?? []) : [];
              const passed = dictation ? !!dictDone[i] : seen.has(i);
              return (
                // Bàn phím: Tab tới dòng, Enter / Space để phát câu đó
                <div
                  key={i}
                  data-idx={i}
                  role="button"
                  tabIndex={0}
                  aria-current={i === idx ? "true" : undefined}
                  aria-label={`Câu ${i + 1}${hidden ? "" : `: ${s.text}`}`}
                  onClick={() => go(i)}
                  onKeyDown={(e) => {
                    if (e.target !== e.currentTarget || (e.key !== "Enter" && e.key !== " ")) return;
                    e.preventDefault();
                    go(i);
                  }}
                  className={`trow ${dictation ? "" : "trow-m"} ${i === idx ? "trow-on" : ""}`}
                >
                  <span className={`trow-dot ${i === idx ? "!border-accent !bg-accent !text-on-accent" : passed ? "trow-passed" : ""}`}>{i + 1}</span>
                  <div className="min-w-0 flex-1">
                    {/* Chính tả: câu chưa chép không hiện "****" — dấu sao lộ số từ, độ dài từ, dấu câu (mức Khó thành vô nghĩa) */}
                    <p className={`text-[15px] leading-snug ${dictation ? "" : "max-md:text-lg max-md:leading-normal"} ${i === idx ? "font-bold" : ""} ${hidden ? (dictation ? "text-muted italic" : "font-mono tracking-wider text-muted") : ""}`}>
                      {hidden ? (
                        dictation ? (
                          partial ? (
                            <span className="not-italic text-foreground">
                              {partial.map((w, k) => (
                                <span key={k} className={w ? "" : "text-muted"}>
                                  {k > 0 && " "}
                                  {w ?? "···"}
                                </span>
                              ))}
                            </span>
                          ) : i === idx ? (
                            "Đang chép…"
                          ) : (
                            "Chưa chép"
                          )
                        ) : (
                          mask(s.text)
                        )
                      ) : (
                        <SentenceText
                          text={s.text}
                          phrases={phrases}
                          saved={i === idx ? saved : undefined}
                          onWord={i === idx ? (w) => pickWord(w) : undefined}
                          onPhrase={(p) => pickPhrase(p, s.text)}
                        />
                      )}
                    </p>
                    {phrases.length > 0 && <div className="mt-1 flex flex-col gap-0.5">{phraseRows(phrases, s.text, true)}</div>}
                    {/* Bản dịch: ẩn chữ (Shadowing) vẫn cho xem nghĩa; Chính tả chưa chép thì không lộ */}
                    {(settings.showTranslation || (!dictation && trShown.has(i))) && tr[s.text] && !(dictation && hidden) && (
                      <span className={`mt-1 block text-xs text-muted ${dictation ? "" : "max-md:text-sm"}`}>{tr[s.text]}</span>
                    )}
                    {/* Điện thoại (Shadowing): câu đang học có "Dịch câu này" + lượt nói, thay cho ô câu hiện tại đã ẩn */}
                    {!dictation && i === idx && (
                      <div className="mt-2 flex flex-col gap-2 md:hidden">
                        {!settings.showTranslation && !trShown.has(i) ? (
                          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                            {(
                              <button
                                className="inline-flex cursor-pointer items-center gap-1 text-xs font-bold text-link"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setTrShown((t) => new Set(t).add(i));
                                  void translateFrom(i);
                                }}
                              >
                                <Languages className="size-4" /> Dịch câu này
                              </button>
                            )}
                          </div>
                        ) : null}
                      </div>
                    )}
                    {dictation && dictDone[i] && (
                      <span className="mt-1 inline-flex items-center gap-1 text-xs font-bold text-ok-text">
                        <Check className="size-3.5" /> {dictDone[i].correct}/{dictDone[i].total}
                        {pointIdx.has(i) ? (
                          <span title="Câu này đã được tính đủ Exp">
                            <ExpIcon className="ml-1 size-4" />
                          </span>
                        ) : openPointIdx.has(i) ? (
                          <span title="Đã tính Exp phần Điền từ — sang Dễ/Khó để nhận nốt">
                            <ExpIcon className="ml-1 size-4 opacity-55" />
                          </span>
                        ) : null}
                      </span>
                    )}
                  </div>
                  <div className="flex shrink-0 flex-col items-end gap-1">
                    <span className="font-mono text-xs leading-5 text-muted tabular-nums">{formatTime(s.start)}</span>
                    <div className="flex items-center gap-1.5">
                      {recorder.recordings[i] && (
                        <button
                          className="cursor-pointer text-link hover:text-foreground"
                          title="Nghe bản ghi của bạn"
                          aria-label="Nghe bản ghi của bạn"
                          onClick={(e) => {
                            e.stopPropagation();
                            playRecording(i);
                          }}
                        >
                          <Volume2 className="size-[18px]" />
                        </button>
                      )}
                      {!dictation && settings.hideText && revealButton(i)}
                      {loggedIn && !hidden && starButton(s.text, "size-[18px]")}
                    </div>
                  </div>
                </div>
              );
            })}
            {starredOnly && !starredIdx.length && (
              <div className="flex flex-col items-center gap-2 py-6 text-center">
                <Mascot className="size-20" />
                <p className="text-sm text-muted">Chưa có câu nào được đánh dấu sao trong bài này.</p>
              </div>
            )}
          </div>
          </div>
        </div>
      </div>

      <WordPopup
        word={picked?.word ?? null}
        context={picked?.context ?? ""}
        marks={picked?.marks}
        lessonId={lessonId}
        loggedIn={loggedIn}
        saved={!!picked && saved.has(picked.word.toLowerCase())}
        autoSave={vocabAutoSave}
        onSave={(meaning, opts) => (picked ? saveWord(picked.word, picked.context, meaning, opts) : Promise.resolve())}
        onRemove={() => (picked ? unsave(picked.word) : Promise.resolve())}
        onClose={closePicked}
      />
      {confirmDialog}
    </div>
  );
}
