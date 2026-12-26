import {
  RecordingPresets,
  requestRecordingPermissionsAsync,
  setAudioModeAsync,
  useAudioPlayer,
  useAudioRecorder,
  useAudioRecorderState,
} from "expo-audio";
import { File } from "expo-file-system";
import { ExpoSpeechRecognitionModule, useSpeechRecognitionEvent } from "@/lib/speech-recognition";
import { Stack, router, useFocusEffect } from "expo-router";
import { useHeaderHeight } from "expo-router/react-navigation";
import * as SecureStore from "expo-secure-store";
import { SymbolView, type SFSymbol } from "expo-symbols";
import { Fragment, useCallback, useEffect, useMemo, useRef, useState, type ComponentRef, type ReactNode } from "react";
import {
  ActivityIndicator,
  Alert,
  Animated,
  AppState,
  Easing,
  FlatList,
  type GestureResponderEvent,
  Keyboard,
  Linking,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useYtHidden } from "@/lib/videoPref";
import YoutubePlayer, { PLAYER_STATES, type YoutubeIframeRef } from "react-native-youtube-iframe";
import { comboGain, comboMilestone, comboPoints, dictationWordCount, hasWords, hasWrongSlot, normalizeDictLevel, pickDictation, slotsFromInput, type DictationLevel } from "@shared/dictation";
import { SHADOW_MIN_DURATION_MS } from "@shared/milestones";
import { calcDictationPercent, dictSections, hardSentences, hasStartedDictation } from "@shared/dictation-progress";
import { tokenize, type Phrase } from "@shared/phrase-match";
import { isSentence } from "@shared/review";
import { SHADOW_PICK_COUNT } from "@shared/shadow-pick";
import { formatTime, mergeIntoSentences, playFrom, type Segment } from "@shared/subtitles";
import { api, fileForm, type DictResult, type Points, type VocabItem } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { askLogin, micDenied, showError } from "@/lib/dialogs";
import { haptic } from "@/lib/haptics";
import { closeFirstLesson } from "@/lib/onboarding";
import { useI18n } from "@/lib/i18n";
import { CONTENT_MAX, useLayout } from "@/lib/layout";
import { addPoints, reportDayStreak, setPointsTotal, syncDayStreak, usePoints } from "@/lib/points";
import type { OfflineText } from "@/lib/offline";
import { loadPoints, loadProgress, persistStudy, postQueued, rememberPoints, resetProgress, saveProgress, type PointsSnapshot, type ProgressBody } from "@/lib/study-sync";
import { noteProgress, progressSaved, readMobileGuestDictSession, resetMobileGuestDictSession, saveMobileGuestDictSession } from "@/lib/progress";
import { prefetchGerman } from "@/lib/speak";
import { SPEAK_PASS_SCORE, compareSpeech, liveMatch, speechPassed, type SpeechCheck } from "@/lib/speech-check";
import { C, R, alpha, isDark } from "@/lib/theme";
import { CoachLine, CoachStrip, coachDone, useCoach } from "./CoachHint";
import { DictationList } from "./DictationList";
import { DictationPanel, type DictDraft } from "./DictationPanel";
import { KeyboardAvoid } from "./KeyboardAvoid";
import { Mascot } from "./Mascot";
import { PODCAST_PLAYER_HEIGHT, PodcastPlayer, type MediaHandle } from "./PodcastPlayer";
import { ExpIcon, PointsPill, useReduceMotion } from "./Points";
import LiveSpeech from "./LiveSpeech";
import { ShadowDrill, type DrillPlayEvent, type SpeakCheck } from "./ShadowDrill";
import { Text } from "./Text";
import { WordSheet } from "./WordSheet";
import { Button, Label, Segmented } from "./ui";

/**
 * Chip chuỗi Chính tả "🔥 n · +Exp" trên đầu màn. Vượt mốc 5 / 10 / 20 → chip nảy mạnh một nhịp + rung,
 * ngay tại chỗ — không phủ khung nào lên câu đang làm.
 */
function StreakChip({ streak, bonus }: { streak: number; bonus: number }) {
  const { t } = useI18n();
  const reduce = useReduceMotion();
  const [pop] = useState(() => new Animated.Value(1));
  const prev = useRef(streak);
  useEffect(() => {
    const m = comboMilestone(prev.current, streak);
    prev.current = streak;
    if (!m) return;
    haptic.success();
    if (reduce) return;
    pop.setValue(0.85);
    Animated.sequence([
      Animated.timing(pop, { toValue: 1.35, duration: 150, easing: Easing.out(Easing.quad), useNativeDriver: true }),
      Animated.spring(pop, { toValue: 1, friction: 4, tension: 160, useNativeDriver: true }),
    ]).start();
  }, [streak, pop, reduce]);
  const tone = streak >= 10 ? C.gem : streak >= 5 ? C.coral : C.goldDark;
  return (
    <Animated.View
      accessibilityLabel={t("dict.combo", { n: streak })}
      style={{
        flexDirection: "row",
        alignItems: "center",
        borderRadius: 999,
        paddingHorizontal: 8,
        paddingVertical: 4,
        borderWidth: 1,
        borderColor: alpha(tone, 0.5),
        backgroundColor: streak >= 10 ? C.gemSoft : streak >= 5 ? alpha(tone, 0.12) : C.goldSoft,
        transform: [{ scale: pop }],
      }}
    >
      <Text style={{ fontSize: 12, fontWeight: "800", fontVariant: ["tabular-nums"], color: streak >= 10 ? C.gem : streak >= 5 ? C.coralText : C.amber }}>
        🔥 {streak}
        {bonus > 0 ? ` · +${bonus}` : ""}
      </Text>
    </Animated.View>
  );
}

const RATES = [0.5, 0.75, 0.85, 1, 1.25] as const;
/** Sau khi bấm phát, bỏ qua tin "paused" đến trễ trong khoảng này */
const START_GRACE_MS = 1500;
const SETTINGS_KEY = "player-settings";

type PlayerSettings = {
  rate: number;
  hideText: boolean;
  autoStop: boolean;
  trOn: boolean;
  dictTrOn: boolean;
  autoNext: boolean;
  hideMedia: boolean; // chỉ podcast — video YouTube dùng useYtHidden (chung cả app, mặc định ẩn)
  dictLevel: DictationLevel;
};

const DEFAULT_SETTINGS: PlayerSettings = {
  rate: 1,
  hideText: false,
  autoStop: true,
  trOn: false,
  dictTrOn: true,
  autoNext: false,
  hideMedia: false,
  dictLevel: "cloze",
};

const YT_COMMAND_SHIM = `
window.addEventListener("message", function (e) {
  try {
    var m = JSON.parse(e.data);
    if (!window.player || !m || !m.eventName) return;
    switch (m.eventName) {
      case "playVideo": player.playVideo(); break;
      case "pauseVideo": player.pauseVideo(); break;
      case "setPlaybackRate": player.setPlaybackRate(m.meta.playbackRate); break;
    }
  } catch (_) {}
});
(function hideCaptions() {
  if (!window.player || typeof player.getPlayerState !== "function") return setTimeout(hideCaptions, 300);
  player.addEventListener("onStateChange", function (e) {
    if (e.data !== 1) return;
    try {
      player.unloadModule("captions");
      player.unloadModule("cc");
    } catch (_) {}
  });
})();
true;
`;

function NavButton({ icon, onPress, disabled, label, size }: { icon: SFSymbol; onPress: () => void; disabled?: boolean; label: string; size: number }) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: !!disabled }}
      hitSlop={6}
      style={({ pressed }) => ({ width: size, height: size, borderRadius: size / 2, backgroundColor: C.raised, borderWidth: 1, borderColor: C.border, alignItems: "center", justifyContent: "center", opacity: disabled ? 0.35 : pressed ? 0.6 : 1 })}
    >
      <SymbolView name={icon} size={Math.round(size * 0.38)} tintColor={C.text} weight="semibold" />
    </Pressable>
  );
}

/** Nút bật / tắt chỉ có biểu tượng (thanh công cụ Shadowing): tắt = biểu tượng mờ, bật = nền xanh nhạt + biểu tượng xanh */
function ToolIcon({ icon, iconOn, on, onPress, hint, badge }: { icon: SFSymbol; iconOn?: SFSymbol; on: boolean; onPress: () => void; hint: string; badge?: string }) {
  return (
    <Pressable
      onPress={() => {
        haptic.select();
        onPress();
      }}
      hitSlop={4}
      accessibilityRole="switch"
      accessibilityLabel={hint}
      accessibilityState={{ checked: on }}
      style={({ pressed }) => ({
        height: 36,
        minWidth: 36,
        paddingHorizontal: badge ? 10 : 0,
        gap: 4,
        borderRadius: 18,
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "center",
        backgroundColor: on ? C.accentSoft : "transparent",
        opacity: pressed ? 0.6 : 1,
      })}
    >
      <SymbolView name={on && iconOn ? iconOn : icon} size={17} tintColor={on ? C.accentText : C.muted} weight="semibold" />
      {!!badge && (
        <Text maxFontSizeMultiplier={1.2} style={{ color: C.accentText, fontSize: 12.5, fontWeight: "800", fontVariant: ["tabular-nums"] }}>
          {badge}
        </Text>
      )}
    </Pressable>
  );
}

function SwitchRow({ label, sub, value, onChange }: { label: string; sub?: string; value: boolean; onChange: () => void }) {
  return (
    <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 12, minHeight: 36 }}>
      <View style={{ flex: 1, gap: 2 }}>
        <Text style={{ color: C.text, fontSize: 15, fontWeight: "600" }}>{label}</Text>
        {!!sub && <Text style={{ color: C.muted, fontSize: 12 }}>{sub}</Text>}
      </View>
      <Switch value={value} onValueChange={onChange} trackColor={{ true: C.accent }} style={{ alignSelf: "center" }} />
    </View>
  );
}

/** Nhóm trong khay Cài đặt: tiêu đề nhỏ + thẻ chứa các dòng */
function SettingsSection({ title, children }: { title: string; children: ReactNode }) {
  return (
    <View style={{ gap: 8 }}>
      <Text style={{ color: C.muted, fontSize: 14, fontWeight: "600" }}>{title}</Text>
      <View style={{ gap: 14, padding: 14, borderRadius: R.lg, backgroundColor: C.card2, borderWidth: 1, borderColor: C.line }}>{children}</View>
    </View>
  );
}

const mask = (s: string) => s.replace(/[\p{L}\p{N}]/gu, "*");
const cleanWord = (w: string) => w.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, "");

/** Bản ghi ngắn hơn mức này (lỡ tay bấm) thì không gửi đi chấm */
const SPEECH_CHECK_MIN_MS = 800;

/**
 * Dưới câu Shadowing vừa ghi: % nói đúng, câu gốc tô xanh (đúng) / đỏ gạch chân (sai, thiếu), và câu máy nghe được.
 * `inline` (Chính tả): từ nói sai đã gạch đỏ ngay trên các ô từ của thẻ câu → chỉ còn "Nói đúng c/n từ" (cùng kiểu với điểm viết),
 * không in lại câu; "Máy nghe được" chỉ hiện khi điểm thấp (máy hay "sửa" thành từ có thật nên dễ gây hiểu nhầm).
 */
function SpeechResult({
  check,
  fs,
  hidden,
  inline = false,
  target = "",
}: {
  check: { loading: true } | { result: SpeechCheck } | { error: string };
  fs: (n: number) => number;
  hidden: boolean;
  inline?: boolean;
  target?: string; // câu gốc — để tô từ máy nghe được (inline)
}) {
  const { t } = useI18n();
  if ("loading" in check)
    return (
      <View style={{ flexDirection: "row", alignItems: "center", gap: 8, paddingTop: 4 }}>
        <ActivityIndicator size="small" color={C.muted} />
        <Text style={{ color: C.muted, fontSize: fs(13) }}>{t("player.speechChecking")}</Text>
      </View>
    );
  if ("error" in check) return <Text style={{ color: C.muted, fontSize: fs(13), lineHeight: fs(18), paddingTop: 4 }}>⚠ {check.error}</Text>;
  const { score, words, heard } = check.result;
  const passed = speechPassed(check.result);
  const tone = (inline ? passed : score >= 90) ? C.okText : score >= 60 ? C.amber : C.redText;
  const wrong = words.filter((w) => !w.ok).length;
  if (inline) {
    const counted = words.filter((w) => /[\p{L}\p{N}]/u.test(w.word));
    const right = counted.filter((w) => w.ok).length;
    return (
      <View style={{ gap: 4 }}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
          <Text style={{ color: tone, fontSize: fs(14), fontWeight: "800", fontVariant: ["tabular-nums"] }}>
            {!heard ? t("player.speechNothing") : t("player.speechScore", { c: right, n: counted.length })}
          </Text>
          {!!heard &&
            (!passed ? (
              <Text style={{ color: C.muted, fontSize: fs(12.5), flexShrink: 1 }}>
                {score < SPEAK_PASS_SCORE ? t("player.speechRetry", { n: SPEAK_PASS_SCORE }) : t("player.speechNegation")}
              </Text>
            ) : (
              wrong > 0 && <Text style={{ color: C.muted, fontSize: fs(12.5), flexShrink: 1 }}>{t("player.speechMarked")}</Text>
            ))}
        </View>
        {/* "Bạn nói": câu máy nghe được, đặt ngay dưới để so với câu gốc — từ không khớp câu gốc tô đỏ */}
        {!!heard && (
          <Text style={{ color: C.muted, fontSize: fs(14), lineHeight: fs(20) }}>
            {t("player.speechYou")}{" "}
            {liveMatch(target, heard).words.map((w, k) => (
              <Fragment key={k}>
                <Text style={w.ok || !wrong ? { color: C.text } : { color: C.redText, fontWeight: "700" }}>{w.word}</Text>
                {" "}
              </Fragment>
            ))}
          </Text>
        )}
      </View>
    );
  }
  return (
    <View style={{ gap: 6, marginTop: 4, paddingTop: 8, borderTopWidth: 1, borderTopColor: C.line }}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
        <SymbolView name="waveform" size={14} tintColor={tone} />
        <Text style={{ color: tone, fontSize: fs(15), fontWeight: "800", fontVariant: ["tabular-nums"] }}>{score}%</Text>
        <Text style={{ color: C.muted, fontSize: fs(13) }}>
          {!heard ? t("player.speechNothing") : wrong ? t("player.speechWrong", { n: wrong }) : t("player.speechPerfect")}
        </Text>
      </View>
      {!hidden && !!heard && wrong > 0 && (
        <Text style={{ fontSize: fs(15), lineHeight: fs(22) }} accessibilityLabel={t("player.speechA11yWords", { n: wrong })}>
          {words.map((w, k) => (
            <Fragment key={k}>
              <Text style={w.ok ? { color: C.okText } : { color: C.redText, fontWeight: "700", textDecorationLine: "underline" }}>{w.word}</Text>
              {k < words.length - 1 && " "}
            </Fragment>
          ))}
        </Text>
      )}
      {!!heard && (
        <Text style={{ color: C.muted, fontSize: fs(13), lineHeight: fs(18) }}>
          {t("player.speechHeard")} <Text style={{ color: C.text, fontStyle: "italic" }}>“{heard}”</Text>
        </Text>
      )}
    </View>
  );
}

export default function Player({
  lessonId,
  lessonSlug,
  lessonLevel,
  title,
  videoId,
  podcast = null,
  segments: rawSegments,
  sourceUrl,
  headerRight,
  topBanner,
  allowDictation = false,
  earnPoints = true,
  peekAt,
  downloaded = false,
  offlineText = null,
}: {
  lessonId?: number;
  lessonSlug?: string;
  lessonLevel?: string;
  title: string;
  videoId: string;
  podcast?: { audioUrl: string; coverUrl: string | null; channel: string | null } | null; // bài podcast → phát audio thay YouTube
  segments: Segment[];
  sourceUrl: string;
  headerRight?: ReactNode;
  topBanner?: ReactNode;
  allowDictation?: boolean;
  earnPoints?: boolean;
  initialMode?: "shadow" | "dictation";
  peekAt?: number; // mở từ kết quả tra từ / Tra câu: vào thẳng câu này (số thứ tự từ 0) và học được nó ngay — câu được thêm vào lượt Chính tả
  downloaded?: boolean; // bài đã tải về máy → giữ tiến độ + Exp trên máy để mở lại khi không có mạng
  offlineText?: OfflineText | null; // bản dịch + cụm từ tải kèm bài
}) {
  const { user } = useAuth();
  const { lang, t } = useI18n();
  const { width, tablet, split, fs } = useLayout();
  const headerHeight = useHeaderHeight();
  const insets = useSafeAreaInsets();
  const segments = useMemo(() => mergeIntoSentences(rawSegments), [rawSegments]);
  const texts = useMemo(() => segments.map((s) => s.text), [segments]);
  const dictTotal = useMemo(() => texts.filter(hasWords).length, [texts]);
  const initialGuest = useMemo(
    () => (!user && allowDictation && lessonId !== undefined && segments.length ? readMobileGuestDictSession(lessonId) : null),
    // eslint-disable-next-line react-hooks/exhaustive-deps -- chỉ đọc bản lưu khách 1 lần lúc mở bài (Player remount theo key lessonId-userId)
    [],
  );
  const initialGuestDone = useMemo(
    () => (initialGuest ? Object.fromEntries(Object.entries(initialGuest.done ?? {}).filter(([k]) => Number(k) < segments.length)) : {}),
    [initialGuest, segments.length],
  );
  const initialGuestDrafts = useMemo(
    () => (initialGuest ? Object.fromEntries(Object.entries(initialGuest.drafts ?? {}).filter(([k]) => Number(k) < segments.length)) : {}),
    [initialGuest, segments.length],
  );
  // Câu được mở từ tra từ / Tra câu: học được ngay dù đã chép hay chưa (thêm vào lượt Chính tả), các câu khác vẫn như thường
  const [focus] = useState(() => (peekAt !== undefined && peekAt >= 0 && peekAt < segments.length ? peekAt : undefined));
  const withFocus = useCallback(
    (round: number[]) =>
      focus === undefined || !allowDictation || !hasWords(texts[focus]) || round.includes(focus) ? round : [...round, focus].sort((a, b) => a - b),
    [focus, allowDictation, texts],
  );
  const initialGuestRound = useMemo(() => {
    if (user || !allowDictation) return [];
    return withFocus(pickDictation(texts, initialGuestDone));
  }, [user, allowDictation, initialGuestDone, texts, withFocus]);

  const peekUnplayed = useRef(focus !== undefined); // chưa phát lần nào: trình phát còn ở 0:00 → phải tua tới câu được mở
  const [studyIdx] = useState(() => {
    if (!initialGuest || !segments.length) return initialGuestRound[0] ?? 0;
    if (initialGuestRound.length) {
      return initialGuestRound.includes(initialGuest.idx)
        ? initialGuest.idx
        : (initialGuestRound.find((k) => !initialGuestDone[k]) ?? initialGuestRound[0]);
    }
    return Math.min(initialGuest.idx ?? 0, segments.length - 1);
  });
  const [idx, setIdx] = useState(focus ?? studyIdx);
  const [playing, setPlaying] = useState(false);
  const [rate, setRate] = useState<number>(DEFAULT_SETTINGS.rate);
  const [hideText, setHideText] = useState<boolean>(DEFAULT_SETTINGS.hideText);
  const [autoStop, setAutoStop] = useState<boolean>(DEFAULT_SETTINGS.autoStop);
  const [trOn, setTrOn] = useState<boolean>(DEFAULT_SETTINGS.trOn);
  const [dictTrOn, setDictTrOn] = useState<boolean>(DEFAULT_SETTINGS.dictTrOn);
  const [autoNext, setAutoNext] = useState<boolean>(DEFAULT_SETTINGS.autoNext);
  const [hideMedia, setHideMedia] = useState<boolean>(DEFAULT_SETTINGS.hideMedia);
  const [ytHidden, setYtHidden] = useYtHidden();
  const [dictLevel, setDictLevel] = useState<DictationLevel>(DEFAULT_SETTINGS.dictLevel);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [settingsLoaded, setSettingsLoaded] = useState(false);

  useEffect(() => {
    SecureStore.getItemAsync(SETTINGS_KEY)
      .then((raw) => {
        if (!raw) return;
        const s = JSON.parse(raw) as Partial<PlayerSettings>;
        if (typeof s.rate === "number" && (RATES as readonly number[]).includes(s.rate)) setRate(s.rate);
        if (typeof s.hideText === "boolean") setHideText(s.hideText);
        if (typeof s.autoStop === "boolean") setAutoStop(s.autoStop);
        if (typeof s.trOn === "boolean") setTrOn(s.trOn);
        if (typeof s.dictTrOn === "boolean") setDictTrOn(s.dictTrOn);
        if (typeof s.autoNext === "boolean") setAutoNext(s.autoNext);
        if (typeof s.hideMedia === "boolean") setHideMedia(s.hideMedia);
        if (s.dictLevel) setDictLevel(normalizeDictLevel(s.dictLevel));
      })
      .catch(() => {})
      .finally(() => setSettingsLoaded(true));
  }, []);

  useEffect(() => {
    if (!settingsLoaded) return;
    const payload: PlayerSettings = { rate, hideText, autoStop, trOn, dictTrOn, autoNext, hideMedia, dictLevel };
    SecureStore.setItemAsync(SETTINGS_KEY, JSON.stringify(payload)).catch(() => {});
  }, [settingsLoaded, rate, hideText, autoStop, trOn, dictTrOn, autoNext, hideMedia, dictLevel]);

  const [dictDone, setDictDone] = useState<Record<number, DictResult>>(() => initialGuestDone);
  // Chính tả: các câu đã luyện nói đạt (≥ SPEAK_PASS_SCORE %) — chỉ để hiện dấu Đạt, câu chép xong là xong.
  // null = không xét phần nói (khách: không chấm nói được; tiến độ cũ chưa có spoken)
  const [spoken, setSpoken] = useState<number[] | null>(() => (user ? [] : null));
  const dictComplete = dictDone;
  const [dictEpoch, setDictEpoch] = useState(0);
  const [dictDrafts, setDictDraftsState] = useState<Record<number, DictDraft>>(() => initialGuestDrafts);
  // Nháp câu đang gõ: mỗi phím chỉ ghi vào ref, gom lại rồi mới đẩy lên state (đẩy state từng phím → cả màn Player vẽ lại + lưu tiến độ → gõ bị trễ)
  const pendingDraft = useRef<{ idx: number; d: DictDraft | null } | null>(null);
  const pendingDraftTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const commitDraft = useCallback(() => {
    clearTimeout(pendingDraftTimer.current);
    const p = pendingDraft.current;
    if (!p) return;
    pendingDraft.current = null;
    setDictDraftsState((prev) => {
      const drafts = { ...prev };
      if (p.d) drafts[p.idx] = p.d;
      else delete drafts[p.idx];
      return drafts;
    });
  }, []);
  const setDictDrafts: typeof setDictDraftsState = useCallback((v) => {
    clearTimeout(pendingDraftTimer.current);
    pendingDraft.current = null;
    setDictDraftsState(v);
  }, []);
  const queueDraft = (i: number, d: DictDraft | null) => {
    if (pendingDraft.current && pendingDraft.current.idx !== i) commitDraft();
    const first = !d || !(i in dictDrafts); // câu mới bắt đầu / xoá nháp → đẩy ngay (đếm "đã bắt đầu chép")
    pendingDraft.current = { idx: i, d };
    if (first) return commitDraft();
    clearTimeout(pendingDraftTimer.current);
    pendingDraftTimer.current = setTimeout(commitDraft, 350);
  };
  useEffect(() => commitDraft, [commitDraft]);
  const [dictPick, setDictPick] = useState<number[]>(() => initialGuestRound);
  const [localCompleted, setLocalCompleted] = useState(() => initialGuest?.completed ?? 0);
  const loadKey = `${sourceUrl}|${segments.length}`;
  const [loadedKey, setLoadedKey] = useState<string | null>(null);
  const progressLoadedState = !user || loadedKey === loadKey;
  const [seen, setSeen] = useState<Set<number>>(new Set());
  const points = usePoints(user?.id);
  const [pointsEarned, setPointsEarned] = useState(0);
  const [pointsGain, setPointsGain] = useState(0);
  const [pointIdx, setPointIdx] = useState<Set<number>>(new Set());
  const [openPointIdx, setOpenPointIdx] = useState<Set<number>>(new Set());
  const awardedWords = useRef<Record<number, number>>({});
  const hintedWords = useRef<Record<number, number>>({});
  const streakRef = useRef(0);
  const pointsLoaded = useRef(false);
  const streakSynced = useRef(false);
  const streakBrokenLocally = useRef(false);
  const pointsQueue = useRef<Promise<unknown>>(Promise.resolve());
  const pendingPointsOps = useRef(0);
  const [dictStreak, setDictStreak] = useState(0);
  const [earned, setEarned] = useState<Record<number, number>>({});
  const [recordings, setRecordings] = useState<Record<number, string>>({});
  const recordingsRef = useRef<Record<number, string>>({});
  // Máy nghe lại câu vừa ghi (Whisper trên server) → so với câu gốc: đang chấm / kết quả / lỗi
  const [checks, setChecks] = useState<Record<number, SpeakCheck>>({});
  // Nhận dạng trực tiếp trên máy lúc đang ghi: chữ nghe được của câu đang ghi (hiện ngay từng từ)
  const [liveHeard, setLiveHeard] = useState<{ idx: number; text: string } | null>(null);
  const [srOn, setSrOn] = useState(false);
  const srOnRef = useRef(false);
  const [micLevel] = useState(() => new Animated.Value(0));
  // Shadowing "Luyện 5 câu" mở đè lên màn học: câu đang chép, bản nháp và tiến độ giữ nguyên bên dưới
  const [drill, setDrill] = useState<{ scope: { name: string; ids: number[] } | null } | null>(null);
  const [drillRate, setDrillRate] = useState(1);
  const [drillCover, setDrillCover] = useState(false);
  const drillPlay = useRef<{ i: number; from: number; moved: boolean; onEvent: (e: DrillPlayEvent) => void } | null>(null); // câu ShadowDrill đang nhờ phát
  const drillQueue = useRef<(() => void) | null>(null); // bấm phát khi trình phát chưa tải xong → onReady phát ngay
  const [cardTop, setCardTop] = useState<number | null>(null); // câu vừa chép làm xong cả đoạn → thẻ mời luyện nói hiện ngay trên đầu
  const [ytErrState, setYtErrState] = useState<{ videoId: string; msg: string } | null>(null);
  const ytErr = ytErrState?.videoId === videoId ? ytErrState.msg : "";
  const ytReadyRef = useRef(false);
  useEffect(() => {
    ytReadyRef.current = false;
  }, [videoId]);
  const [revealed, setRevealed] = useState<Set<number>>(new Set());
  const [saved, setSaved] = useState<Map<string, VocabItem>>(new Map());
  const [stars, setStars] = useState<Map<string, number>>(new Map());
  const [starFilter, setStarFilter] = useState(false);

  // Cho phép khách dùng bản dịch & nút dịch lẻ từng câu
  const showTr = trOn;
  const [trShown, setTrShown] = useState<Set<number>>(new Set());
  const [tr, setTr] = useState<Record<string, string>>(() => offlineText?.tr ?? {});
  const [trError, setTrError] = useState("");
  const trPending = useRef<Set<string>>(new Set());

  const showPhr = !!user;
  const [phr, setPhr] = useState<Record<string, Phrase[]>>(() => offlineText?.phr ?? {});
  const [phrError, setPhrError] = useState("");
  const phrPending = useRef<Set<string>>(new Set());
  const phrasesOf = (text: string) => phr[`${lang}|${text}`];

  const [lessonEnded, setLessonEnded] = useState(false);
  const [serverCompleted, setServerCompleted] = useState(false);

  const ytRef = useRef<YoutubeIframeRef | MediaHandle | null>(null);
  const listRef = useRef<FlatList<Segment>>(null);
  const stopAt = useRef<number | null>(null);
  const armAtRef = useRef(0);
  const armDelay = useRef(0);
  // Vừa bấm phát: tới mốc này mà trình phát báo "paused" thì là tin trễ (lần dừng trước / tua lúc đang dừng) → không tắt lệnh phát
  const startingUntil = useRef(0);
  const mediaPaused = useRef(false);
  const startTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(startTimer.current), []);

  const recorder = useAudioRecorder({ ...RecordingPresets.HIGH_QUALITY, directory: "cache" });
  const recState = useAudioRecorderState(recorder);
  const recording = recState.isRecording || srOn;
  const playback = useAudioPlayer(null);

  const current = segments[idx];
  const writtenCount = Object.keys(dictDone).length; // câu đã chép
  const doneCount = Object.keys(dictComplete).length; // câu đã xong = đã chép — % bài tính theo số này
  const dictStartedNow = hasStartedDictation(writtenCount, Object.keys(dictDrafts).length);
  // Chỉ còn 1 chế độ: Chính tả. Câu chép xong hiện chữ + nút mic để luyện nói (Shadowing) ngay dưới câu.
  // Màn nghe – nói cũ chỉ còn cho bài chưa bật Chính tả
  const curPractice: "shadow" | "dictation" = !allowDictation ? "shadow" : "dictation";
  const dictation = curPractice === "dictation";
  // Video YouTube: cài đặt chung cả app (mặc định ẩn — khung video nạp chậm) · podcast: cài đặt riêng (mặc định hiện)
  const mediaHidden = podcast ? hideMedia : ytHidden;
  const toggleMedia = () => (podcast ? setHideMedia((v) => !v) : setYtHidden((v) => !v));
  const starredOnly = !!user && starFilter && !dictation;
  // Hai cột chỉ khi cột trái có gì để hiện: Chính tả luôn có danh sách câu, còn bài chỉ nghe – nói mà ẩn video thì gộp một cột
  const cols = split && (drill ? !mediaHidden : dictation || !mediaHidden);
  // Không phụ thuộc mediaHidden → ẩn / hiện video không đổi cỡ WebView
  const mediaW = Math.round(width * (split ? (dictation ? 0.55 : 0.58) : tablet && dictation ? 0.6 : 1));
  const leftW = dictation && mediaHidden ? Math.min(480, Math.max(360, Math.round(width * 0.4))) : mediaW;
  // iPad: thẻ câu to hơn theo bề rộng cột chứa nó (điện thoại = 1)
  const cardScale = !tablet ? 1 : (split ? width - leftW : width) >= 480 ? 1.3 : 1.15;
  const [kbOpen, setKbOpen] = useState(false);
  const playingRef = useRef(false);
  // Số câu đang có trong danh sách: đang ở Chính tả — kể cả khi bị khoá — thì danh sách rỗng, scrollToIndex sẽ ném lỗi làm hỏng cả màn
  const listCount = dictation ? 0 : segments.length;
  const live = useRef({ dictation, autoStop, starredOnly, split, tablet, autoNext, rate: drill ? drillRate : rate, idx, kbOpen, listCount, drill: !!drill });
  useEffect(() => {
    playingRef.current = playing;
    live.current = { dictation, autoStop, starredOnly, split, tablet, autoNext, rate: drill ? drillRate : rate, idx, kbOpen, listCount, drill: !!drill };
  });

  const heardNow = useRef(new Set<number>()); // câu nghe từ lần gửi trước, kể cả câu cũ nghe lại
  const markSeen = useCallback((i: number) => {
    if (live.current.dictation) return;
    heardNow.current.add(i);
    setSeen((s) => (s.has(i) ? s : new Set(s).add(i)));
  }, []);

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
    if (user && earnPoints && (hadStreak || !pointsLoaded.current)) {
      const sent = postQueued(user.id, "/points", { resetStreak: true, tz: new Date().getTimezoneOffset() });
      enqueuePoints(() => sent.then(() => {}));
    }
  }, [user, earnPoints, enqueuePoints]);

  const checkLeaveDraft = useCallback(
    (leavingIdx: number) => {
      if (!live.current.dictation) return;
      const d = pendingDraft.current?.idx === leavingIdx ? (pendingDraft.current.d ?? undefined) : dictDrafts[leavingIdx];
      const txt = texts[leavingIdx];
      if (!d || !txt || dictDone[leavingIdx]) return;
      const slots = slotsFromInput(txt, d.input);
      if (hasWrongSlot(txt, slots, new Set(d.revealed), dictLevel)) {
        dictBreakStreak();
      }
    },
    [dictDrafts, texts, dictDone, dictLevel, dictBreakStreak],
  );

  const endDrillPlay = useCallback((e: "done" | "stopped") => {
    const d = drillPlay.current;
    drillPlay.current = null;
    drillQueue.current = null;
    if (!d) return;
    stopAt.current = null;
    d.onEvent(e);
  }, []);
  const stopsAtEnd = autoStop || dictation;
  const startPlaying = useCallback(() => {
    playingRef.current = true;
    mediaPaused.current = false;
    startingUntil.current = Date.now() + START_GRACE_MS;
    clearTimeout(startTimer.current);
    // Hết thời gian chờ mà vẫn đang dừng thật → trả nút về ▶
    startTimer.current = setTimeout(() => {
      if (!mediaPaused.current) return;
      setPlaying(false);
      endDrillPlay("stopped");
    }, START_GRACE_MS);
    setPlaying(true);
  }, [endDrillPlay]);
  const onMediaPlaying = () => {
    coachDone("play"); // tiếng chạy thật rồi mới tính, video bị chặn thì gợi ý còn nguyên
    mediaPaused.current = false;
    startingUntil.current = 0;
    armAtRef.current = Math.min(armAtRef.current, Date.now() + armDelay.current);
    setPlaying(true);
  };
  const onMediaPaused = () => {
    mediaPaused.current = true;
    if (playingRef.current && Date.now() < startingUntil.current) return;
    setPlaying(false);
    endDrillPlay("stopped");
  };
  const playSegment = useCallback(
    (i: number, stop = stopsAtEnd) => {
      const s = segments[i];
      if (!s) return;
      peekUnplayed.current = false;
      if (i !== live.current.idx) checkLeaveDraft(live.current.idx);
      setLessonEnded(false);
      setIdx(i);
      markSeen(i);
      const durMs = Math.max(0, ((s.end - s.start) / Math.max(0.5, live.current.rate)) * 1000);
      armDelay.current = Math.min(900, Math.max(200, durMs * 0.45));
      // Đang dừng: chờ trình phát chạy thật rồi mới xét hết câu — trước đó giờ đọc được còn là mốc cũ ở cuối câu
      armAtRef.current = Date.now() + (playingRef.current ? armDelay.current : 4000);
      ytRef.current?.seekTo(playFrom(segments, i), true);
      stopAt.current = stop ? s.end : null;
      startPlaying();
    },
    [segments, stopsAtEnd, markSeen, checkLeaveDraft, startPlaying],
  );

  const pause = useCallback(() => {
    playingRef.current = false;
    setPlaying(false);
    endDrillPlay("stopped");
  }, [endDrillPlay]);
  /** Phát 1 câu cho ShadowDrill: như playSegment nhưng không đổi câu đang học, không tính là đã nghe */
  const playDrill = useCallback(
    (i: number, r: number, onEvent: (e: DrillPlayEvent) => void) => {
      const s = segments[i];
      if (!s) return false;
      peekUnplayed.current = false;
      const from = playFrom(segments, i);
      const d = { i, from, moved: false, onEvent };
      drillPlay.current = d;
      setDrillRate(r);
      const go = () => {
        ytRef.current?.seekTo(from, true);
        stopAt.current = s.end;
        startPlaying();
      };
      drillQueue.current = null;
      if (ytReadyRef.current) go();
      else drillQueue.current = go;
      // Quảng cáo / mạng chậm: báo cho người học, lượt phát vẫn chờ chạy tiếp
      setTimeout(() => {
        if (drillPlay.current === d && !d.moved) onEvent("blocked");
      }, 5000);
      return true;
    },
    [segments, startPlaying],
  );
  const onMediaReady = () => {
    ytReadyRef.current = true;
    const go = drillQueue.current;
    drillQueue.current = null;
    go?.();
  };
  const togglePlay = () => {
    if (playing) pause();
    else if (!peekUnplayed.current && (stopAt.current !== null || !stopsAtEnd)) {
      markSeen(idx);
      startPlaying();
    } else playSegment(idx);
  };

  const toggleTranslation = () => setTrOn((v) => !v);
  const toggleAutoStop = () => {
    const on = !autoStop;
    setAutoStop(on);
    stopAt.current = on && playing && current ? current.end : null;
  };

  const dictPanelY = useRef({ block: 0, panel: 0 });
  const scrollToDictPanel = useCallback(() => {
    if (live.current.dictation && !live.current.tablet)
      listRef.current?.scrollToOffset({ offset: Math.max(0, dictPanelY.current.block + dictPanelY.current.panel - 8), animated: true });
  }, []);
  useEffect(() => {
    const subs = [
      Keyboard.addListener("keyboardWillShow", () => setKbOpen(true)),
      Keyboard.addListener("keyboardWillHide", () => setKbOpen(false)),
      Keyboard.addListener("keyboardDidShow", () => {
        setKbOpen(true);
        scrollToDictPanel();
      }),
      Keyboard.addListener("keyboardDidHide", () => setKbOpen(false)),
    ];
    return () => subs.forEach((s) => s.remove());
  }, [scrollToDictPanel]);
  const typing = kbOpen && dictation && !split;

  // iPad: bàn phím mở thì cuộn khung chứa thẻ vừa đủ để ô đang gõ + hàng phím ä/ö/ü/ß không bị che
  const rightRef = useRef<ComponentRef<typeof ScrollView>>(null);
  const paneY = useRef(0);
  const onPaneScroll = useCallback((e: { nativeEvent: { contentOffset: { y: number } } }) => {
    paneY.current = e.nativeEvent.contentOffset.y;
  }, []);
  const paneTop = headerHeight + 8;
  const showActiveBox = useCallback(
    (y: number, h: number) => {
      const kbTop = Keyboard.metrics()?.screenY;
      if (!live.current.kbOpen || !kbTop) return;
      const below = y + h + 76 - (kbTop - (split ? 0 : 60)); // màn dọc: thanh điều khiển nằm ngay trên bàn phím
      const above = y - paneTop;
      const by = above < 0 ? above : below > 0 ? Math.min(below, above) : 0;
      if (!by) return;
      const offset = Math.max(0, paneY.current + by);
      if (split) rightRef.current?.scrollTo({ y: offset, animated: true });
      else listRef.current?.scrollToOffset({ offset, animated: true });
    },
    [split, paneTop],
  );

  useEffect(() => {
    if (!segments.length) return;
    if (dictation) {
      if (tablet) {
        paneY.current = 0;
        if (split) rightRef.current?.scrollTo({ y: 0, animated: false });
        else listRef.current?.scrollToOffset({ offset: 0, animated: false });
      } else {
        const offset = live.current.kbOpen ? Math.max(0, dictPanelY.current.block + dictPanelY.current.panel - 8) : 0;
        listRef.current?.scrollToOffset({ offset, animated: true });
      }
      return;
    }
    if (idx < listCount) listRef.current?.scrollToIndex({ index: idx, viewPosition: 0.3, animated: true });
  }, [idx, dictation, split, cols, tablet, segments.length, listCount]);

  const starredIdx = useMemo(() => segments.flatMap((s, i) => (stars.has(s.text.toLowerCase()) ? [i] : [])), [segments, stars]);
  // Chính tả: mọi câu chép được (cả câu đã chép ở lượt trước — vuốt / bấm tới để nghe lại, luyện nói)
  const dictAll = useMemo(() => texts.flatMap((x, i) => (hasWords(x) ? [i] : [])), [texts]);
  // Bài dài chia đoạn ~10 câu: xong mỗi đoạn thì mời luyện nói các câu khó của đoạn đó
  const sections = useMemo(() => dictSections(dictAll), [dictAll]);
  const sectionNo = Math.max(0, sections.findIndex((s) => s.includes(idx)));
  const section = sections[sectionNo] ?? [];
  const sectionDone = section.length > 0 && section.every((k) => dictDone[k]);
  const nextSectionIdx = dictAll.find((k) => k > (section.at(-1) ?? -1) && !dictDone[k]) ?? dictAll.find((k) => !dictDone[k]);
  const hard = useMemo(() => hardSentences(dictDone), [dictDone]);
  const starredSet = useMemo(() => new Set(starredIdx), [starredIdx]);
  // Đã bắt đầu chép → Shadowing tránh các câu chưa chép (bước 1 hiện nguyên câu = lộ đáp án)
  const untyped = useMemo(() => (dictation && writtenCount ? new Set(dictAll.filter((k) => !dictDone[k])) : undefined), [dictation, writtenCount, dictAll, dictDone]);
  // Danh sách câu trên iPad: chỉ hiện chữ câu đã chép ở mức này (cùng luật với thẻ câu — đổi sang mức khó hơn thì che lại)
  const dictShown = useMemo(
    () => new Set(dictAll.filter((i) => dictDone[i] && dictDone[i].total >= dictationWordCount(texts[i], dictLevel))),
    [dictAll, dictDone, texts, dictLevel],
  );
  const playRef = useRef(playSegment);
  useEffect(() => {
    playRef.current = playSegment;
  });
  const pickRow = useCallback((i: number) => playRef.current(i), []);
  const queue = starredOnly ? starredIdx : dictation ? dictAll : null;
  const inQueue = useMemo(() => queue && new Set(queue), [queue]);
  const nextIdx = queue ? queue.find((i) => i > idx) : idx < segments.length - 1 ? idx + 1 : undefined;
  const prevIdx = queue ? queue.findLast((i) => i < idx) : idx > 0 ? idx - 1 : undefined;
  const dictNextIdx = nextIdx ?? dictAll.find((k) => !dictComplete[k] && k !== idx);
  // Chính tả: ⏭ / vuốt đi giống Return trong thẻ — hết bài thì quay về câu chưa làm gần nhất
  const goNextIdx = dictation ? dictNextIdx : nextIdx;
  const next = () => goNextIdx !== undefined && playSegment(goNextIdx);
  const prev = () => prevIdx !== undefined && playSegment(prevIdx);

  const nextIdxRef = useRef(nextIdx);
  useEffect(() => {
    nextIdxRef.current = nextIdx;
  }, [nextIdx]);

  const onSegmentEnd = useCallback(() => {
    stopAt.current = null;
    playingRef.current = false;
    setPlaying(false);
    if (drillPlay.current) return endDrillPlay("done");
    if (live.current.drill || live.current.dictation) return;
    const nIdx = nextIdxRef.current;
    if (nIdx === undefined && !live.current.starredOnly) setLessonEnded(true);
    if (live.current.autoNext && nIdx !== undefined) {
      playSegment(nIdx);
    }
  }, [playSegment, endDrillPlay]);

  // Theo dõi thời gian & xử lý Shadowing autoNext
  useEffect(() => {
    if (!playing) return;
    let stopped = false;
    let inFlight = false;
    const timer = setInterval(async () => {
      if (stopped || inFlight || !playingRef.current || !ytReadyRef.current) return;
      inFlight = true;
      try {
        const askedAt = Date.now();
        const raw = await Promise.race([
          ytRef.current?.getCurrentTime() ?? Promise.resolve(undefined),
          new Promise<undefined>((resolve) => setTimeout(() => resolve(undefined), 1000)),
        ]);
        if (stopped || raw === undefined || !Number.isFinite(raw) || !playingRef.current) return;
        // YouTube trong WebView trả thời gian qua cầu nối (trễ vài chục ms) → cộng nửa thời gian hỏi-đáp để bù,
        // cắt câu sát mốc như web (web đọc thời gian tức thì, 40ms/lần)
        const now = raw + (Math.min(400, Date.now() - askedAt) / 2000) * live.current.rate;
        if (stopAt.current !== null) {
          const d = drillPlay.current;
          const curSeg = segments[d ? d.i : live.current.idx];
          if (curSeg && now >= curSeg.start - 0.3 && now < stopAt.current - 0.15) {
            armAtRef.current = 0;
            if (d && raw > d.from + 0.1) d.moved = true;
          }
          // Lượt của ShadowDrill: chờ tiếng chạy thật trong câu — không tính một lần phát im lặng là đã nghe
          if (d) {
            if (d.moved && now >= stopAt.current - 0.03) {
              stopped = true;
              onSegmentEnd();
            }
            return;
          }
          if (Date.now() < armAtRef.current) return;
          if (now > stopAt.current + 1) {
            stopAt.current = null;
          } else if (now >= stopAt.current - 0.03) {
            stopped = true;
            onSegmentEnd();
          }
          return;
        }
        if (live.current.drill) return;
        // Giống web: khoảng lặng giữa 2 câu vẫn tính cho câu trước
        const i = segments.findIndex((s, k) => now >= s.start && now < (segments[k + 1]?.start ?? Infinity));
        if (i >= 0 && i !== live.current.idx) {
          setIdx(i);
          markSeen(i);
        }
      } catch {
      } finally {
        inFlight = false;
      }
    }, 50);
    return () => {
      stopped = true;
      clearInterval(timer);
    };
  }, [playing, segments, markSeen, onSegmentEnd]);

  // ---- Ghi âm (Shadowing) ----
  const recIdx = useRef(0);
  const recStartedAt = useRef(0);
  const recBusy = useRef(false);
  // Lưu bản ghi của câu i: thay bản cũ, gửi máy chấm (Whisper), tính tiến độ nói theo
  const scoreRecording = (i: number, uri: string) => {
    const target = segments[i]?.text;
    if (!target) return;
    setChecks((c) => ({ ...c, [i]: { loading: true } }));
    api<{ text: string }>("/speech", { method: "POST", body: fileForm(uri), timeoutMs: 60_000 })
      .then(({ text }) => {
        // Ghi lại câu này trong lúc chờ → bỏ kết quả của bản ghi cũ
        if (recordingsRef.current[i] !== uri) return;
        const result = compareSpeech(target, text);
        setChecks((c) => ({ ...c, [i]: { result } }));
        if (speechPassed(result)) setSpoken((s) => (s && !s.includes(i) ? [...s, i] : s));
      })
      .catch((e: Error) => {
        if (recordingsRef.current[i] === uri) setChecks((c) => ({ ...c, [i]: { error: e.message } }));
      });
  };
  /** Bỏ bản ghi + kết quả chấm của các câu (ShadowDrill bắt đầu nói lại) */
  const clearSpeech = (ids: number[]) => {
    const drop = <V,>(m: Record<number, V>) => Object.fromEntries(Object.entries(m).filter(([k]) => !ids.includes(Number(k)))) as Record<number, V>;
    try {
      playback.pause();
    } catch {}
    for (const i of ids) {
      const uri = recordingsRef.current[i];
      if (!uri) continue;
      try {
        new File(uri).delete();
      } catch {}
    }
    recordingsRef.current = drop(recordingsRef.current);
    setRecordings(drop);
    setChecks(drop);
    setLiveHeard((h) => (h && ids.includes(h.idx) ? null : h));
  };
  const saveRecording = (i: number, uri: string, durationMs: number) => {
    if (live.current.drill && durationMs < SPEECH_CHECK_MIN_MS) {
      try {
        new File(uri).delete();
      } catch {}
      setLiveHeard(null);
      setChecks((c) => ({ ...c, [i]: { error: t("drill.tooShort") } }));
      return;
    }
    const prevUri = recordingsRef.current[i];
    if (prevUri && prevUri !== uri) {
      try {
        new File(prevUri).delete();
      } catch {}
    }
    recordingsRef.current = { ...recordingsRef.current, [i]: uri };
    setRecordings((r) => ({ ...r, [i]: uri }));
    coachDone("speak");
    if (user && durationMs >= SPEECH_CHECK_MIN_MS) scoreRecording(i, uri);
    else
      setChecks((c) => {
        const { [i]: _old, ...rest } = c;
        return rest;
      });
    if (user && durationMs >= SHADOW_MIN_DURATION_MS) {
      postQueued<{ dayStreak: number; studiedToday: boolean }>(user.id, "/progress/shadow", {
        source: sourceUrl,
        idx: i,
        durationMs,
        tz: new Date().getTimezoneOffset(),
      })
        .then((r) => r && reportDayStreak(user.id, r.dayStreak, r.studiedToday))
        .catch(() => {});
    }
  };
  const saveRecordingRef = useRef(saveRecording);
  // Dừng ghi & lưu bản ghi của câu đang ghi
  const stopRecording = async () => {
    // Nhận dạng trực tiếp: dừng → máy gửi nốt chữ cuối + file ghi ("audioend") → lưu ở đó
    if (srOnRef.current) {
      try {
        ExpoSpeechRecognitionModule.stop();
      } catch {}
      return;
    }
    if (recBusy.current || !recorder.isRecording) return;
    recBusy.current = true;
    try {
      await recorder.stop();
      const durationMs = Date.now() - recStartedAt.current;
      await setAudioModeAsync({ allowsRecording: false, playsInSilentMode: true, interruptionMode: "mixWithOthers" });
      if (recorder.uri) saveRecording(recIdx.current, recorder.uri, durationMs);
    } catch {
      setAudioModeAsync({ allowsRecording: false, playsInSilentMode: true, interruptionMode: "mixWithOthers" }).catch(() => {});
    } finally {
      recBusy.current = false;
    }
  };
  const stopRecordingRef = useRef(stopRecording);
  useEffect(() => {
    stopRecordingRef.current = stopRecording;
    saveRecordingRef.current = saveRecording;
  });

  // ---- Nhận dạng giọng nói trực tiếp (giống Google Dịch: nói tới đâu hiện chữ tới đó) ----
  const srText = useRef(""); // phần đã chốt (các đoạn isFinal) của lượt ghi này
  const srStartedAt = useRef(0);
  const srAudioMode = () => setAudioModeAsync({ allowsRecording: false, playsInSilentMode: true, interruptionMode: "mixWithOthers" }).catch(() => {});
  const srEnd = () => {
    if (!srOnRef.current) return;
    srOnRef.current = false;
    setSrOn(false);
    micLevel.setValue(0);
    void srAudioMode();
  };
  useSpeechRecognitionEvent("result", (e) => {
    if (!srOnRef.current) return;
    const part = e.results[0]?.transcript?.trim() ?? "";
    const text = [srText.current, part].filter(Boolean).join(" ");
    if (e.isFinal) srText.current = text;
    setLiveHeard({ idx: recIdx.current, text });
  });
  useSpeechRecognitionEvent("audiostart", (e) => {
    if (srOnRef.current) srStartedAt.current = e.timestamp;
  });
  useSpeechRecognitionEvent("audioend", (e) => {
    if (!srOnRef.current || !e.uri) return;
    saveRecordingRef.current(recIdx.current, e.uri, Math.max(0, e.timestamp - srStartedAt.current));
  });
  useSpeechRecognitionEvent("volumechange", (e) => {
    if (!srOnRef.current) return;
    Animated.timing(micLevel, { toValue: Math.max(0, Math.min(1, e.value / 10)), duration: 90, useNativeDriver: true }).start();
  });
  useSpeechRecognitionEvent("error", (e) => {
    if (e.error !== "aborted" && e.error !== "no-speech") console.warn("speech", e.error, e.message);
  });
  useSpeechRecognitionEvent("end", srEnd);
  const liveSpeechReady = () => {
    try {
      return ExpoSpeechRecognitionModule.isRecognitionAvailable() && ExpoSpeechRecognitionModule.supportsRecording();
    } catch {
      return false;
    }
  };

  const toggleRecord = async (i = idx) => {
    if (recState.isRecording || recorder.isRecording || srOnRef.current) return stopRecording();
    if (recBusy.current) return;
    recBusy.current = true;
    try {
      // Máy có nhận dạng giọng nói + được phép → vừa ghi vừa hiện chữ; không thì ghi âm thường như cũ
      if (liveSpeechReady()) {
        const perm = await ExpoSpeechRecognitionModule.requestPermissionsAsync().catch(() => null);
        if (perm?.granted) {
          pause();
          try {
            playback.pause();
          } catch {}
          recIdx.current = i;
          srText.current = "";
          srStartedAt.current = Date.now();
          setLiveHeard({ idx: i, text: "" });
          srOnRef.current = true;
          setSrOn(true);
          ExpoSpeechRecognitionModule.start({
            lang: "de-DE",
            interimResults: true,
            continuous: true,
            maxAlternatives: 1,
            addsPunctuation: false,
            iosTaskHint: "dictation",
            iosCategory: { category: "playAndRecord", categoryOptions: ["defaultToSpeaker", "allowBluetooth"], mode: "default" },
            androidAudioFocus: true,
            recordingOptions: { persist: true, outputSampleRate: 16000, outputEncoding: "pcmFormatInt16" },
            volumeChangeEventOptions: { enabled: true, intervalMillis: 100 },
          });
          return;
        }
      }
      const { granted } = await requestRecordingPermissionsAsync();
      if (!granted) return micDenied();
      // Chỉ một tiếng tại một thời điểm: dừng video và bản ghi đang nghe trước khi ghi
      pause();
      try {
        playback.pause();
      } catch {}
      recIdx.current = i;
      setLiveHeard(null);
      await setAudioModeAsync({ allowsRecording: true, playsInSilentMode: true });
      await recorder.prepareToRecordAsync();
      recStartedAt.current = Date.now();
      recorder.record();
    } catch {
      srEnd();
      setAudioModeAsync({ allowsRecording: false, playsInSilentMode: true, interruptionMode: "mixWithOthers" }).catch(() => {});
    } finally {
      recBusy.current = false;
    }
  };

  useEffect(
    () => () => {
      try {
        if (recorder.isRecording) recorder.stop().catch(() => {});
      } catch {}
      if (srOnRef.current) {
        srOnRef.current = false;
        try {
          ExpoSpeechRecognitionModule.abort();
        } catch {}
      }
      for (const uri of Object.values(recordingsRef.current)) {
        try {
          new File(uri).delete();
        } catch {}
      }
      recordingsRef.current = {};
      setAudioModeAsync({ allowsRecording: false, playsInSilentMode: true, interruptionMode: "mixWithOthers" }).catch(() => {});
    },
    [recorder],
  );

  // Phát video (bấm câu, nút phát, chạm vào video) → dừng bản ghi đang nghe và đang ghi âm
  useEffect(() => {
    if (!playing) return;
    try {
      playback.pause();
    } catch {}
    if (recorder.isRecording || srOnRef.current) void stopRecordingRef.current();
  }, [playing, playback, recorder]);

  const playRecording = async (i: number) => {
    pause();
    // Đang ghi thì dừng ghi trước (lưu lại), rồi mới phát
    if (recorder.isRecording) await stopRecording();
    // Đang nhận dạng trực tiếp: file ghi chỉ có sau khi máy chốt → lần này chỉ dừng ghi
    if (srOnRef.current) return stopRecording();
    const uri = recordingsRef.current[i];
    if (!uri) return;
    try {
      playback.replace({ uri });
      playback.play();
    } catch {}
  };

  // ---- Chạm vào từ ----
  const [picked, setPicked] = useState<{ word: string; context: string; marks?: string[] } | null>(null);
  // Bảng tra từ đọc to và có micro riêng → dừng lượt ghi đang chạy (vẫn lưu) để không lẫn tiếng
  const quiet = () => {
    pause();
    if (recorder.isRecording || srOnRef.current) void stopRecording();
  };
  const pickWord = (w: string, context = current?.text) => {
    const word = cleanWord(w);
    if (!word || !context) return;
    coachDone("tap");
    quiet();
    setPicked({ word, context });
  };
  const pickPhrase = (p: Phrase, context: string) => {
    coachDone("tap");
    quiet();
    setPicked({ word: p.base, context, marks: p.parts });
  };

  const curHidden = dictation ? !dictDone[idx] : hideText && !revealed.has(idx);
  const curPhrases = current && showPhr && !curHidden ? phrasesOf(current.text) : undefined;
  useEffect(() => {
    if (!user || !current || curHidden) return;
    const timer = setTimeout(() => {
      const phrases = curPhrases ?? [];
      const words = tokenize(current.text, phrases).flatMap(({ word, phrase }) => (phrase >= 0 ? [] : [cleanWord(word)]));
      new Set([...words, ...phrases.map((p) => p.base)]).forEach((w) => w && prefetchGerman(w));
    }, 600);
    return () => clearTimeout(timer);
  }, [user, current, curHidden, curPhrases]);

  const saveWord = useCallback(
    async (word: string, context: string, meaning: string, silent = false): Promise<boolean> => {
      if (!user) {
        if (!silent) askLogin(t("player.needLogin"), t("player.needLoginBody"));
        return false;
      }
      try {
        const r = await api<{ vocab: VocabItem[] }>("/vocab", {
          method: "POST",
          body: { word, context, sourceUrl, sourceTitle: title, meaning },
        });
        const item = r.vocab.find((v) => v.word.toLowerCase() === word.toLowerCase());
        if (item) {
          const nextItem = !item.meaning && meaning ? { ...item, meaning } : item;
          setSaved((s) => new Map(s).set(word.toLowerCase(), nextItem));
        }
        return true;
      } catch (e) {
        if (!silent) showError(e, t("player.saveFailed"));
        return false;
      }
    },
    [user, sourceUrl, title, t],
  );

  const unsave = async (text: string) => {
    const key = text.toLowerCase();
    const prev = saved.get(key);
    if (!prev) return;
    setSaved((s) => {
      const m = new Map(s);
      m.delete(key);
      return m;
    });
    await api(`/vocab/${prev.id}`, { method: "DELETE" }).catch((e) => {
      setSaved((s) => new Map(s).set(key, prev));
      showError(e, t("vocab.deleteFailed"));
    });
  };

  const toggleStar = async (text: string) => {
    if (!user) return askLogin(t("player.needLogin"), t("player.needLoginBody"));
    const key = text.toLowerCase();
    const id = stars.get(key);
    try {
      if (id === undefined) {
        const { star } = await api<{ star: { id: number } }>("/stars", { method: "POST", body: { text, sourceUrl, sourceTitle: title } });
        setStars((s) => new Map(s).set(key, star.id));
      } else {
        setStars((s) => {
          const m = new Map(s);
          m.delete(key);
          if (starredOnly && current && current.text.toLowerCase() === key) {
            const rem = segments.flatMap((seg, i) => (m.has(seg.text.toLowerCase()) ? [i] : []));
            if (!rem.length) setStarFilter(false);
            else setIdx(rem.find((i) => i > idx) ?? rem[0]);
          }
          return m;
        });
        await api("/stars", { method: "DELETE", body: { id } });
      }
    } catch (e) {
      if (id !== undefined) setStars((s) => new Map(s).set(key, id));
      showError(e, t("player.saveFailed"));
    }
  };

  const [prevUserId, setPrevUserId] = useState(user?.id ?? null);
  if (prevUserId !== (user?.id ?? null)) {
    setPrevUserId(user?.id ?? null);
    if (!user) {
      setSaved(new Map());
      setStars(new Map());
      setStarFilter(false);
    }
  }

  useEffect(() => {
    if (!user) return;
    let alive = true;
    api<{ vocab: VocabItem[] }>("/vocab")
      .then(({ vocab }) => alive && setSaved(new Map(vocab.filter((v) => !isSentence(v)).map((v) => [v.word.toLowerCase(), v]))))
      .catch(() => {});
    api<{ stars: { id: number; text: string }[] }>("/stars")
      .then(({ stars: list }) => alive && setStars(new Map(list.map((s) => [s.text.toLowerCase(), s.id]))))
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [user]);

  const select = (i: number) => {
    pause();
    if (i !== idx) checkLeaveDraft(idx);
    stopAt.current = null;
    setIdx(i);
    ytRef.current?.seekTo(playFrom(segments, i), true);
  };
  const roundStart = (round: number[]) => (round.includes(idx) ? idx : (round.find((k) => !dictComplete[k]) ?? round[0]));
  // Vào thẳng Chính tả mà chưa có lượt (bài chưa học lần nào, hoặc lần trước ở Shadowing rồi bị cổng Chính tả đưa về) → tự tạo lượt, không bắt bấm "Lượt mới"
  if (dictation && progressLoadedState && !dictPick.length) {
    const round = withFocus(pickDictation(texts, dictComplete));
    if (round.length) {
      setDictPick(round);
      setIdx(roundStart(round));
    }
  }
  const toNearestStarred = () => {
    const i = starredIdx.find((k) => k >= idx) ?? starredIdx.at(-1);
    if (i !== undefined && i !== idx) select(i);
  };
  const toggleStarredOnly = () => {
    setStarFilter(!starFilter);
    if (!starFilter) toNearestStarred();
  };

  const openDrill = (scope: { name: string; ids: number[] } | null) => {
    commitDraft();
    Keyboard.dismiss();
    quiet();
    stopAt.current = null;
    try {
      playback.pause();
    } catch {}
    setDrill({ scope });
  };
  /** Luyện nói xong → về bài; câu vừa chép đã xong thì chép tiếp câu chưa chép */
  const closeDrill = () => {
    quiet();
    try {
      playback.pause();
    } catch {}
    setDrill(null);
    setCardTop(null);
    select(dictation && dictDone[idx] && nextSectionIdx !== undefined ? nextSectionIdx : idx);
  };

  const [swipeX] = useState(() => new Animated.Value(0));
  const swipeStart = useRef({ x: 0, y: 0 });
  const swipeDelta = (e: GestureResponderEvent) => ({ dx: e.nativeEvent.pageX - swipeStart.current.x, dy: e.nativeEvent.pageY - swipeStart.current.y });
  const swipeBack = () => Animated.spring(swipeX, { toValue: 0, useNativeDriver: true }).start();
  const swipe = {
    onTouchStart: (e: GestureResponderEvent) => (swipeStart.current = { x: e.nativeEvent.pageX, y: e.nativeEvent.pageY }),
    onMoveShouldSetResponder: (e: GestureResponderEvent) => {
      const { dx, dy } = swipeDelta(e);
      return Math.abs(dx) > 20 && Math.abs(dx) > Math.abs(dy) * 2;
    },
    onResponderMove: (e: GestureResponderEvent) => swipeX.setValue(swipeDelta(e).dx * 0.4),
    onResponderRelease: (e: GestureResponderEvent) => {
      const { dx } = swipeDelta(e);
      if (dx < -60) next();
      else if (dx > 60) prev();
      swipeBack();
    },
    onResponderTerminate: swipeBack,
  };
  const roundDone = dictation && dictPick.length > 0 && dictPick.every((k) => dictComplete[k]);

  // ---- Tiến độ học ----
  const keepRef = useRef(downloaded);
  useEffect(() => {
    keepRef.current = downloaded;
  }, [downloaded]);
  const [resumed, setResumed] = useState<number | null>(null);
  const progressLoaded = useRef(false);
  const pendingSave = useRef<{ user: number; seq: number; body: ProgressBody } | null>(null);
  const lastSave = useRef<typeof pendingSave.current>(null); // nghe lại câu cũ không đổi tiến độ → gửi lại bản này kèm câu vừa nghe

  useEffect(() => {
    progressLoaded.current = false;
    if (!user || !segments.length) return;
    let alive = true;
    loadProgress(user.id, sourceUrl, keepRef.current)
      .then((res) => {
        if (!alive) return;
        const p = res.progress;
        if (!p) {
          if (allowDictation) {
            const round = withFocus(pickDictation(texts, {}));
            setDictPick(round);
            if (round.length) setIdx(focus ?? round[0]);
          }
          return;
        }
        setServerCompleted(Boolean(p.completed));
        const done = Object.fromEntries(Object.entries(p.dictDone).filter(([k]) => Number(k) < segments.length));
        const said = p.spoken ? p.spoken.filter((k) => k < segments.length) : null;
        const dict = allowDictation;
        const pick = (p.dictPick ?? []).filter((k) => k < segments.length && hasWords(texts[k]));
        const round = withFocus(pick.length || dict ? [...new Set([...pick, ...pickDictation(texts, done)])].sort((a, b) => a - b) : pick);
        let i = Math.min(p.idx, segments.length - 1);
        if (dict && round.length && !round.includes(i)) i = round.find((k) => !done[k]) ?? round[0];
        if (focus !== undefined) i = focus;
        setIdx(i);
        setDictPick(round);
        if (p.dictLevel) setDictLevel(normalizeDictLevel(p.dictLevel));
        setDictDone(done);
        setSpoken(said);
        if (p.dictDrafts) {
          const restored: Record<number, DictDraft> = {};
          for (const [k, v] of Object.entries(p.dictDrafts)) {
            const n = Number(k);
            if (Number.isInteger(n) && n < segments.length) restored[n] = v;
          }
          setDictDrafts(restored);
          setDictEpoch((e) => e + 1);
        }
        setEarned(p.dictRoundPts ?? {});
        setSeen((s) => new Set([...s, ...(p.seen ?? []).filter((k) => k < segments.length)]));
        if (focus === undefined && (i > 0 || Object.keys(done).length)) setResumed(i);
      })
      .catch(() => {})
      .finally(() => {
        if (!alive) return;
        progressLoaded.current = true;
        setLoadedKey(`${sourceUrl}|${segments.length}`);
      });
    return () => {
      alive = false;
    };
  }, [user, sourceUrl, segments.length, texts, allowDictation, setDictDrafts, focus, withFocus]);

  // ---- Điểm chính tả ----
  useEffect(() => {
    pointsLoaded.current = false;
    streakSynced.current = false;
    streakBrokenLocally.current = false;
    if (!earnPoints || !user) return;
    let alive = true;
    loadPoints<Partial<Points> & { idx?: number[]; open?: Record<number, number>; openWords?: Record<number, number>; hinted?: Record<number, number>; streak?: number }>(
      user.id,
      sourceUrl,
      keepRef.current,
    )
      .then((res) => {
        const r: Partial<Points> & Partial<PointsSnapshot> & { open?: Record<number, number>; streak?: number } = res; // không có mạng → chỉ có Exp từng câu
        if (!alive || !r.idx) return;
        pointsLoaded.current = true;
        if (pendingPointsOps.current === 0 && r.total !== undefined) setPointsTotal(user.id, r.total);
        if (r.dayStreak !== undefined) syncDayStreak(user.id, r.dayStreak, !!r.studiedToday);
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
        setPointIdx((s) => new Set([...s, ...r.idx!]));
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [earnPoints, user, sourceUrl]);

  // Bài đã tải: giữ Exp từng câu trên máy để mở lại lúc không có mạng
  const keepPoints = () => {
    if (!downloaded || !user || !earnPoints || !pointsLoaded.current) return;
    rememberPoints(user.id, sourceUrl, {
      idx: [...pointIdx],
      openWords: Object.fromEntries(Object.entries(awardedWords.current).filter(([k, n]) => n > 0 && !pointIdx.has(Number(k)))),
      hinted: { ...hintedWords.current },
    });
  };
  const keepPointsRef = useRef(keepPoints);
  useEffect(() => {
    keepPointsRef.current = keepPoints;
  });
  useEffect(() => keepPointsRef.current(), [pointIdx, openPointIdx, downloaded]);

  const dictEarn = (i: number, correct: number, total: number, input: string, revealedArr: number[]) => {
    if (pointIdx.has(i)) return 0;
    const prevWords = awardedWords.current[i] ?? 0;
    const hinted = hintedWords.current[i] ?? 0;
    const maxWords = dictationWordCount(texts[i] ?? "", "hard");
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
    if (!earnPoints) return 0;
    if (effectiveCorrect >= sentenceCap) {
      setPointIdx((s) => new Set(s).add(i));
      setOpenPointIdx((s) => (s.has(i) ? new Set([...s].filter((k) => k !== i)) : s));
    } else if (effectiveCorrect > 0) {
      setOpenPointIdx((s) => new Set(s).add(i));
    }
    if (!user) return 0;
    const gain = comboGain(prevStreak, newWords);
    const sendStreak = streakSynced.current || streakBrokenLocally.current ? nextStreak : undefined;
    setEarned((e) => ({ ...e, [i]: (e[i] ?? 0) + gain }));
    addPoints(user.id, gain);
    setPointsGain(gain);
    setPointsEarned((n) => n + 1);
    const sent = postQueued<Points & { streak?: number; gain?: number }>(user.id, "/points", {
      source: sourceUrl,
      idx: i,
      input,
      revealed: revealedArr,
      level: dictLevel,
      ...(dictLevel === "cloze" ? { clozeV: 2 } : {}),
      ...(sendStreak !== undefined ? { streak: sendStreak } : {}),
      tz: new Date().getTimezoneOffset(),
    });
    enqueuePoints(() =>
      sent
        .then((r) => {
          if (!r) return; // chưa có mạng: Exp đã ghi trên máy, tự gửi sau
          if (typeof r.gain === "number" && r.gain !== gain) {
            const diff = r.gain - gain;
            setEarned((e) => ({ ...e, [i]: Math.max((e[i] ?? 0) + diff, 0) }));
          }
          if (r.dayStreak !== undefined) reportDayStreak(user.id, r.dayStreak, !!r.studiedToday);
          if (pendingPointsOps.current === 1) {
            setPointsTotal(user.id, r.total);
            if (typeof r.streak === "number") {
              streakSynced.current = true;
              streakRef.current = r.streak;
              setDictStreak(r.streak);
            }
          }
        })
        .catch(() => {
          const rolledBack = Math.max(0, (awardedWords.current[i] ?? effectiveCorrect) - newWords);
          awardedWords.current[i] = rolledBack;
          streakRef.current = Math.max(0, streakRef.current - newWords);
          setDictStreak(streakRef.current);
          setPointIdx((s) => new Set([...s].filter((k) => k !== i)));
          if (rolledBack === 0) setOpenPointIdx((s) => new Set([...s].filter((k) => k !== i)));
          setEarned((e) => ({ ...e, [i]: Math.max((e[i] ?? 0) - gain, 0) }));
          addPoints(user.id, -gain);
        }),
    );
    return gain;
  };

  const dictFinished = (i: number, correct: number, total: number) => {
    setDictDone((d) => ({ ...d, [i]: { correct, total } }));
    // Câu cuối của đoạn / của bài: cất bàn phím, đưa thẻ "Xong đoạn" lên đầu
    if (dictDone[i] || !section.every((k) => k === i || dictDone[k])) return;
    setCardTop(i);
    Keyboard.dismiss();
    if (split) rightRef.current?.scrollTo({ y: 0, animated: true });
    else listRef.current?.scrollToOffset({ offset: 0, animated: true });
  };
  const dictHint = (i: number, n: number) => {
    streakBrokenLocally.current = true;
    streakRef.current = 0;
    setDictStreak(0);
    if (!user || !earnPoints) return;
    hintedWords.current[i] = (hintedWords.current[i] ?? 0) + n; // các từ đã xem không được Exp nữa (không trừ điểm)
    keepPoints();
    const sent = postQueued<Points>(user.id, "/points", { source: sourceUrl, idx: i, hints: n, tz: new Date().getTimezoneOffset() });
    enqueuePoints(() =>
      sent
        .then((r) => {
          if (r && pendingPointsOps.current === 1) setPointsTotal(user.id, r.total);
        })
        .catch(() => {
          hintedWords.current[i] = Math.max(0, (hintedWords.current[i] ?? n) - n);
        }),
    );
  };

  const flushProgress = useCallback(() => {
    const heard = [...heardNow.current];
    const b = pendingSave.current ?? (heard.length ? lastSave.current : null);
    pendingSave.current = null;
    if (b) {
      heardNow.current.clear(); // mất mạng thì study-sync giữ lại, gửi sau
      saveProgress(b.user, { ...b.body, heard })
        .then((r) => {
          if (!r) return; // chưa có mạng: đã ghi trên máy, tự gửi sau
          progressSaved(b.user, b.body.source, b.seq, r.progress?.updatedAt ?? 0);
        })
        .catch(() => {});
    }
  }, []);

  useEffect(() => {
    if (!user || !progressLoaded.current || !segments.length) return;
    const mode = dictation ? "dictation" : "shadow";
    const total = segments.length;
    const seq = noteProgress(user.id, sourceUrl, {
      source: sourceUrl,
      title,
      idx,
      total,
      mode,
      dictLevel,
      dictCount: doneCount,
      dictWrittenCount: writtenCount,
      dictDraftCount: Object.keys(dictDrafts).length,
      seenCount: mode === "shadow" ? new Set(seen).add(idx).size : seen.size,
      completed: serverCompleted || lessonEnded || roundDone ? 1 : 0,
      updatedAt: 0,
    });
    lastSave.current = pendingSave.current = {
      user: user.id,
      seq,
      body: { source: sourceUrl, title, idx, total, mode, dictLevel, dictDone, seen: [...seen], ...(spoken && { spoken }), dictPick, dictDrafts },
    };

    const id = setTimeout(flushProgress, 1500);
    return () => clearTimeout(id);
  }, [
    user,
    sourceUrl,
    title,
    idx,
    segments.length,
    dictation,
    dictLevel,
    dictDone,
    spoken,
    writtenCount,
    seen,
    dictPick,
    dictDrafts,
    flushProgress,
    serverCompleted,
    lessonEnded,
    roundDone,
    doneCount,
  ]);

  // Khách chưa đăng nhập: lưu tiến độ Chính tả vào file cục bộ
  useEffect(() => {
    if (user || !allowDictation || lessonId === undefined) return;
    if (!dictStartedNow && localCompleted === 0) return;
    saveMobileGuestDictSession({
      lessonId,
      slug: lessonSlug ?? String(lessonId),
      title,
      level: lessonLevel ?? "",
      videoId,
      total: dictTotal,
      idx,
      dictLevel,
      done: dictDone,
      drafts: dictDrafts,
      completed: localCompleted,
    });
  }, [
    user,
    allowDictation,
    lessonId,
    lessonSlug,
    lessonLevel,
    title,
    videoId,
    dictTotal,
    idx,
    dictLevel,
    dictDone,
    dictDrafts,
    localCompleted,
    dictStartedNow,
  ]);

  useEffect(() => flushProgress, [flushProgress]);
  // Thoát app: ghi ngay câu vừa học (thường chờ 1,5 giây) để lúc mở lại đã được tính
  useEffect(() => {
    const sub = AppState.addEventListener("change", (s) => {
      if (s === "active") return;
      flushProgress();
      persistStudy();
    });
    return () => sub.remove();
  }, [flushProgress]);

  useFocusEffect(
    useCallback(() => {
      setAudioModeAsync({ allowsRecording: false, playsInSilentMode: true, interruptionMode: "mixWithOthers" }).catch(() => {});
      return () => {
        pause();
        playback.pause();
        try {
          if (recorder.isRecording) {
            recorder.stop().catch(() => {});
            setAudioModeAsync({ allowsRecording: false, playsInSilentMode: true, interruptionMode: "mixWithOthers" }).catch(() => {});
          }
          if (srOnRef.current) ExpoSpeechRecognitionModule.stop();
        } catch {}
        flushProgress();
      };
    }, [pause, playback, recorder, flushProgress]),
  );

  useEffect(() => {
    if (resumed === null) return;
    const id = setTimeout(() => setResumed(null), 8000);
    return () => clearTimeout(id);
  }, [resumed]);

  const restart = () => {
    pause();
    stopAt.current = null;
    pendingSave.current = null;
    lastSave.current = null;
    const finished = dictation ? dictTotal > 0 && doneCount >= dictTotal : new Set(seen).add(idx).size >= segments.length;
    if (user) {
      const seq = noteProgress(user.id, sourceUrl, null);
      resetProgress(user.id, sourceUrl, finished)
        .then((r) => {
          if (!r) return; // chưa có mạng: tự báo server sau
          progressSaved(user.id, sourceUrl, seq, r.at ?? 0);
        })
        .catch(() => {});
    } else if (lessonId !== undefined) {
      resetMobileGuestDictSession(lessonId, finished);
    }
    if (finished) setLocalCompleted((c) => c + 1);
    const round = dictation ? pickDictation(texts, {}) : [];
    const target = round.length ? round[0] : 0;
    setIdx(target);
    ytRef.current?.seekTo(segments[target] ? playFrom(segments, target) : 0, true);
    setSeen(new Set());
    setDictDone({});
    setSpoken((s) => (s ? [] : s));
    setDictPick(round);
    setDictDrafts({});
    setEarned({});
    setLessonEnded(false);
    setDictEpoch((e) => e + 1);
    setResumed(null);
  };

  const translateTexts = useCallback(
    async (wanted: string[]) => {
      const list = wanted.filter((x) => !(x in tr) && !trPending.current.has(x));
      if (!list.length) return;
      list.forEach((x) => trPending.current.add(x));
      try {
        const r = await api<{ translations: string[] }>("/translate", { method: "POST", body: { sentences: list } });
        setTrError("");
        setTr((prev) => ({ ...prev, ...Object.fromEntries(list.map((x, k) => [x, r.translations[k]])) }));
      } catch (e) {
        setTrError((e as Error).message);
      } finally {
        list.forEach((x) => trPending.current.delete(x));
      }
    },
    [tr],
  );
  /** Dịch câu i (hoặc batch 20 câu) — hoạt động cho cả khách */
  const translateFrom = useCallback(
    async (i: number, singleOnly = false) => {
      const missing = (from: number, n: number) =>
        segments.slice(from, from + n).map((s) => s.text).filter((x) => !(x in tr) && !trPending.current.has(x));
      // Còn đủ bản dịch cho 5 câu tới → chưa gọi; gọi thì lấy cả lô (không gọi 1 câu mỗi lần sang câu mới)
      if (!missing(i, singleOnly ? 1 : 6).length) return;
      await translateTexts(missing(i, 20));
    },
    [segments, tr, translateTexts],
  );
  useEffect(() => {
    const activeTr = dictation ? dictTrOn : showTr;
    if (!activeTr) return;
    let cancelled = false;
    void Promise.resolve().then(() => {
      if (!cancelled) void translateFrom(idx, dictation);
    });
    return () => {
      cancelled = true;
    };
  }, [dictation, dictTrOn, showTr, idx, translateFrom]);

  const phrasesFrom = useCallback(
    async (i: number) => {
      const missing = (n: number) =>
        segments.slice(i, i + n).map((s) => s.text).filter((x) => !(`${lang}|${x}` in phr) && !phrPending.current.has(`${lang}|${x}`));
      if (!missing(8).length) return;
      const list = missing(30);
      list.forEach((x) => phrPending.current.add(`${lang}|${x}`));
      try {
        const r = await api<{ phrases: Phrase[][] }>("/phrases", { method: "POST", body: { sentences: list, lang } });
        setPhrError("");
        setPhr((prev) => ({ ...prev, ...Object.fromEntries(list.map((x, k) => [`${lang}|${x}`, r.phrases[k] ?? []])) }));
      } catch (e) {
        setPhrError((e as Error).message);
      } finally {
        list.forEach((x) => phrPending.current.delete(`${lang}|${x}`));
      }
    },
    [segments, phr, lang],
  );
  useEffect(() => {
    if (!showPhr) return;
    let cancelled = false;
    void Promise.resolve().then(() => {
      if (!cancelled) void phrasesFrom(idx);
    });
    return () => {
      cancelled = true;
    };
  }, [showPhr, idx, phrasesFrom]);

  const resumeBanner = !dictation && resumed !== null && (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 10, marginHorizontal: 16, marginTop: 10, paddingVertical: 10, paddingHorizontal: 14, borderRadius: R.md, backgroundColor: C.card2, borderWidth: 1, borderColor: C.line }}>
      <Text style={{ flex: 1, color: C.text, fontSize: 14, fontWeight: "600" }}>{t("player.resumed", { i: resumed + 1, n: segments.length })}</Text>
      <Pressable onPress={restart} hitSlop={8}>
        <Text style={{ color: C.accentText, fontSize: 14, fontWeight: "700" }}>{t("player.restart")}</Text>
      </Pressable>
    </View>
  );

  /** Nút vuông cùng chiều cao với khung chọn mức (40) — dùng cho Ẩn video / Cài đặt cạnh nhau, chỉ icon cho gọn */
  const barBtn = (on: boolean) => ({ pressed }: { pressed: boolean }) => ({
    height: 40,
    minWidth: 40,
    paddingHorizontal: 0,
    borderRadius: R.md,
    alignItems: "center" as const,
    justifyContent: "center" as const,
    flexDirection: "row" as const,
    gap: 4,
    backgroundColor: on ? C.accentSoft : C.card2,
    opacity: pressed ? 0.7 : 1,
  });
  // Chính tả: [ Dễ | Khó ] giãn đều cả hàng · nút ẩn video / chỉ nghe · nút cài đặt (hiện tốc độ khi khác 1×)
  const mediaBtn = (
    <Pressable
      onPress={() => {
        haptic.select();
        toggleMedia();
      }}
      hitSlop={4}
      accessibilityRole="switch"
      accessibilityLabel={podcast ? (mediaHidden ? t("player.showPlayer") : t("player.hidePlayer")) : mediaHidden ? t("player.showMedia") : t("player.hideMedia")}
      accessibilityState={{ checked: mediaHidden }}
      style={barBtn(mediaHidden)}
    >
      <SymbolView
        name={podcast ? (mediaHidden ? "eye.slash" : "eye") : mediaHidden ? "video.slash" : "video"}
        size={16}
        tintColor={mediaHidden ? C.accentText : C.muted}
        weight="semibold"
      />
    </Pressable>
  );
  const practiceBar = (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 8, paddingHorizontal: 16, paddingTop: 10, backgroundColor: C.background }}>
      <Segmented
        fill
        options={[
          ["lesson", allowDictation ? t("drill.tabDict") : t("drill.tabAll")],
          ["drill", allowDictation ? t("today.shadow") : t("drill.title", { n: SHADOW_PICK_COUNT })],
        ]}
        value={drill ? "drill" : "lesson"}
        onChange={(v) => {
          if (v === "drill" && !drill) openDrill(null);
          else if (v === "lesson" && drill) closeDrill();
        }}
      />
      {!!drill && mediaBtn}
    </View>
  );
  const modeBar = dictation ? (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 8, paddingHorizontal: 16, paddingTop: 10, paddingBottom: 4, backgroundColor: C.background }}>
      <Segmented
        fill
        options={[
          ["cloze", t("player.easy")],
          ["hard", t("player.hard")],
        ]}
        value={dictLevel}
        onChange={(l) => {
          commitDraft();
          setDictLevel(l);
        }}
      />
      {mediaBtn}
      <Pressable
        onPress={() => setSettingsOpen(true)}
        hitSlop={4}
        accessibilityRole="button"
        accessibilityLabel={t("player.settings")}
        style={(st) => ({ ...barBtn(rate !== 1)(st), paddingHorizontal: rate !== 1 ? 10 : 0 })}
      >
        <SymbolView name="slider.horizontal.3" size={16} tintColor={rate !== 1 ? C.accentText : C.muted} weight="semibold" />
        {rate !== 1 && (
          <Text maxFontSizeMultiplier={1.2} style={{ color: C.accentText, fontSize: 12.5, fontWeight: "800", fontVariant: ["tabular-nums"] }}>
            {rate}×
          </Text>
        )}
      </Pressable>
    </View>
  ) : (
    <View style={{ backgroundColor: C.background }}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 6, paddingHorizontal: 12, paddingVertical: 6 }}>
        {!!user && <ToolIcon icon="star" iconOn="star.fill" on={starredOnly} hint={t("player.starredOnly")} onPress={toggleStarredOnly} />}
        <ToolIcon icon="pause.circle" iconOn="pause.circle.fill" on={autoStop} hint={t("player.autoStop")} onPress={toggleAutoStop} />
        <ToolIcon
          icon={podcast ? "eye" : "video"}
          iconOn={podcast ? "eye.slash" : "video.slash"}
          on={mediaHidden}
          hint={podcast ? (mediaHidden ? t("player.showPlayer") : t("player.hidePlayer")) : mediaHidden ? t("player.showMedia") : t("player.hideMedia")}
          onPress={toggleMedia}
        />
        <View style={{ flex: 1 }} />
        <ToolIcon
          icon="slider.horizontal.3"
          on={rate !== 1 || hideText || autoNext}
          badge={rate !== 1 ? `${rate}×` : undefined}
          hint={t("player.settings")}
          onPress={() => setSettingsOpen(true)}
        />
      </View>
    </View>
  );

  // Xong 1 đoạn / cả bài → điểm + mời luyện nói các câu khó
  const left = dictTotal - doneCount;
  const allTyped = dictTotal > 0 && left <= 0;
  const cardIds = allTyped ? dictAll : section;
  const cardScore = cardIds.reduce((a, k) => ({ c: a.c + (dictDone[k]?.correct ?? 0), n: a.n + (dictDone[k]?.total ?? 0) }), { c: 0, n: 0 });
  const cardPoints = cardIds.reduce((p, k) => p + (earned[k] ?? 0), 0);
  const cardHard = cardIds.filter((k) => hard.includes(k)).length;
  const sectionName = t("drill.section", { i: sectionNo + 1 });
  const sectionCard = dictation && progressLoadedState && (allTyped || sectionDone) && (
    <View style={{ gap: 10, padding: 16, borderRadius: R.lg, backgroundColor: C.okSoft, borderWidth: 1, borderColor: alpha(C.ok, 0.35) }}>
      <Text style={{ color: C.text, fontSize: 16, lineHeight: 22, fontWeight: "800" }}>
        {t(allTyped ? "dict.allDone" : "dict.sectionDone", {
          i: sectionNo + 1,
          n: allTyped ? dictTotal : sections.length,
          p: cardScore.n ? Math.round((cardScore.c / cardScore.n) * 100) : 100,
        })}
      </Text>
      {cardPoints > 0 && (
        <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
          <ExpIcon size={22} />
          <Text style={{ color: C.gem, fontSize: 15, fontWeight: "800" }}>+{cardPoints} Exp</Text>
        </View>
      )}
      <Text style={{ color: C.muted, fontSize: 14, lineHeight: 20 }}>{cardHard ? t("dict.hardInvite", { n: cardHard }) : t("dict.easyInvite")}</Text>
      <Button
        title={cardHard ? t("dict.speakHard") : t("dict.speakTitle")}
        variant="primary"
        icon={<SymbolView name="mic.fill" size={16} tintColor={C.onAccent} />}
        onPress={() => openDrill(allTyped ? null : { name: sectionName, ids: section })}
      />
      {allTyped ? (
        <View style={{ flexDirection: "row", gap: 8 }}>
          <Button title={t("player.goBack")} onPress={() => router.back()} style={{ flex: 1 }} />
          <Button title={t("player.restart")} onPress={restart} style={{ flex: 1 }} />
        </View>
      ) : (
        <Button title={t("dict.nextSection")} onPress={() => nextSectionIdx !== undefined && playSegment(nextSectionIdx)} />
      )}
    </View>
  );

  const spokenCount = Object.keys(recordings).length;
  const shadowDoneEnough = spokenCount >= Math.ceil(segments.length / 2);
  const completionCard = !dictation && !starredOnly && lessonEnded && segments.length > 0 && (
    <View style={{ marginTop: 10, gap: 10, padding: 16, borderRadius: R.lg, backgroundColor: shadowDoneEnough ? C.okSoft : C.goldSoft }}>
      <Text style={{ color: C.text, fontSize: 17, fontWeight: "800" }}>
        {shadowDoneEnough ? `🎉 ${t("player.doneTitle")}` : t("player.almostTitle")}
      </Text>
      <Text style={{ color: C.muted, fontSize: 14, lineHeight: 20 }}>
        {shadowDoneEnough
          ? t("player.doneBody", { spoken: spokenCount, total: segments.length })
          : t("player.almostBody", { spoken: spokenCount, total: segments.length })}
      </Text>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
        {!!user && <Button title={t("player.goVocab")} onPress={() => router.push("/review")} style={{ flex: 1 }} />}
        <Button title={t("player.goBack")} onPress={() => router.back()} style={{ flex: 1 }} />
      </View>
    </View>
  );

  // Xong trọn 1 bài → thẻ "Bắt đầu từ đây" ở trang chủ hết việc
  const lessonFinished = dictation && progressLoadedState && dictTotal > 0 && left <= 0;
  useEffect(() => {
    if (lessonFinished) closeFirstLesson();
  }, [lessonFinished]);

  const coachTap = useCoach("tap");
  const coachSpeak = useCoach("speak");
  // Khách ghi âm xong: máy chủ chỉ chấm cho tài khoản → nói rõ, đừng để tưởng app hỏng
  const guestNote = !user && !!recordings[idx] && !recording && (
    <Pressable
      onPress={() => router.push("/login")}
      hitSlop={6}
      accessibilityRole="button"
      style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", gap: 10, minHeight: 44, paddingVertical: 8, paddingHorizontal: 12, borderRadius: R.md, backgroundColor: C.accentSoft, opacity: pressed ? 0.7 : 1 })}
    >
      <Text style={{ flex: 1, color: C.text, fontSize: 13, lineHeight: 18 }}>{t("coach.guestSpeech")}</Text>
      <Text style={{ color: C.accentText, fontSize: 13, fontWeight: "800" }}>{t("login")}</Text>
    </Pressable>
  );

  const inDictQueue = !!queue?.includes(idx);
  const doneInQueue = queue ? queue.filter((k) => dictComplete[k]).length : 0;
  const dictPct = calcDictationPercent(doneCount, dictTotal);
  const curScored = pointIdx.has(idx) && !openPointIdx.has(idx);
  const curStarred = !!current && stars.has(current.text.toLowerCase());
  const comboBonus = earnPoints && user ? comboPoints(dictStreak) : 1;

  // Câu Chính tả đã chép xong → luyện nói ngay dưới câu: mic (nhận dạng trực tiếp nếu máy hỗ trợ), nghe bản ghi, chấm % nói đúng
  const speakCheck = checks[idx];
  const speakBlock = dictation && current && (
    <View
      style={{
        gap: 8,
        padding: 12,
        borderRadius: R.lg,
        backgroundColor: C.card,
        borderWidth: 1,
        borderColor: recording ? alpha(C.red, 0.55) : C.line,
      }}
    >
      <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
        <View style={{ flex: 1, gap: 2 }}>
          <Text style={{ color: C.text, fontSize: 14, fontWeight: "800" }}>
            {t("dict.speakTitle")}
            {spoken?.includes(idx) && <Text style={{ color: C.okText, fontSize: 12.5, fontWeight: "700" }}>{`  ✓ ${t("dict.speakPassed")}`}</Text>}
          </Text>
          {!!spoken && !spoken.includes(idx) && !speakCheck && !recording && (
            <Text style={{ color: C.muted, fontSize: 12, lineHeight: 17 }}>{t("dict.speakHint", { n: SPEAK_PASS_SCORE })}</Text>
          )}
        </View>
        {recordings[idx] && !recording && (
          <Pressable
            onPress={() => playRecording(idx)}
            hitSlop={6}
            accessibilityRole="button"
            accessibilityLabel={t("player.a11yPlayRecording")}
            style={({ pressed }) => ({ height: 36, paddingHorizontal: 12, borderRadius: 18, flexDirection: "row", gap: 6, backgroundColor: C.card2, borderWidth: 1, borderColor: C.line, alignItems: "center", justifyContent: "center", opacity: pressed ? 0.65 : 1 })}
          >
            <SymbolView name="play.fill" size={11} tintColor={C.text} />
            <Text maxFontSizeMultiplier={1.2} style={{ color: C.text, fontSize: 12.5, fontWeight: "700" }}>
              {t("dict.myVoice")}
            </Text>
          </Pressable>
        )}
        <Pressable
          onPress={() => {
            haptic.firm();
            Keyboard.dismiss();
            void toggleRecord();
          }}
          hitSlop={6}
          accessibilityRole="button"
          accessibilityLabel={recording ? t("player.a11yStopRecord") : t("player.a11yRecord")}
          style={({ pressed }) => ({
            width: 52,
            height: 52,
            borderRadius: 26,
            backgroundColor: recording ? (isDark() ? C.redDark : C.red) : C.coralBtn,
            alignItems: "center",
            justifyContent: "center",
            transform: [{ scale: pressed ? 0.92 : 1 }],
          })}
        >
          <SymbolView name={recording ? "stop.fill" : "mic.fill"} size={20} tintColor="#ffffff" />
        </Pressable>
      </View>
      {liveHeard?.idx === idx && (recording || !speakCheck || "loading" in speakCheck) ? (
        <LiveSpeech
          target={current.text}
          heard={liveHeard.text}
          level={micLevel}
          listening={recording}
          checking={!!speakCheck && "loading" in speakCheck}
          fs={fs}
        />
      ) : (
        speakCheck && <SpeechResult check={speakCheck} fs={fs} hidden={false} inline target={current.text} />
      )}
      {coachSpeak && !coachTap && !recording && <CoachLine icon="mic.fill" text={t("coach.speak")} />}
      {guestNote}
    </View>
  );

  const controls = (
    <View style={{ width: "100%", maxWidth: CONTENT_MAX, alignSelf: "center", paddingVertical: 14, gap: 14 }}>
      {cardTop === idx && sectionCard}
      {current && dictation && hasWords(current.text) && (dictPick.length > 0 || !!dictDone[idx]) && (
        <Animated.View {...swipe} onLayout={(e) => (dictPanelY.current.block = e.nativeEvent.layout.y)} style={{ gap: typing ? 10 : 12, transform: [{ translateX: swipeX }] }}>
          <View style={{ gap: 8 }}>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 8, overflow: "visible" }}>
              <View style={{ flexDirection: "row", alignItems: "center", gap: 5, flexShrink: 1 }}>
                <Text style={{ color: C.text, fontSize: Math.round(13 * cardScale), fontWeight: "700", fontVariant: ["tabular-nums"] }}>
                  {inDictQueue ? t("player.roundOf", { i: queue!.indexOf(idx) + 1, n: queue!.length }) : t("player.sentenceOf", { i: idx + 1, n: segments.length })}
                </Text>
                {curScored && (
                  <View accessible accessibilityLabel={t("dict.scored")}>
                    <SymbolView name="checkmark.circle.fill" size={13} tintColor={C.muted} />
                  </View>
                )}
              </View>

              {/* Khoảng đệm tối thiểu 44pt để chữ "+gain" bay bên trái PointsPill không bao giờ đè lên chữ */}
              <View style={{ flex: 1, minWidth: 44 }} />

              {earnPoints && points !== null && <PointsPill total={points} earned={pointsEarned} gain={pointsGain} />}
              {dictStreak >= 2 && <StreakChip streak={dictStreak} bonus={comboBonus > 1 ? comboBonus : 0} />}
              {!!user && (
                <Pressable
                  onPress={() => toggleStar(current.text)}
                  hitSlop={10}
                  accessibilityRole="button"
                  accessibilityLabel={t("player.starSentence")}
                  accessibilityState={{ checked: curStarred }}
                  style={{ minWidth: 26, minHeight: 26, alignItems: "center", justifyContent: "center" }}
                >
                  <SymbolView name={curStarred ? "star.fill" : "star"} size={18} tintColor={curStarred ? C.amber : C.muted} />
                </Pressable>
              )}
            </View>

            {inDictQueue && (
              <View
                style={{ height: 4, borderRadius: 2, backgroundColor: C.card2, overflow: "hidden" }}
                accessibilityRole="progressbar"
                accessibilityLabel={t("player.doneOf", { d: doneInQueue, n: queue!.length })}
                accessibilityValue={{ min: 0, max: 100, now: dictPct }}
              >
                <View style={{ width: `${dictPct}%`, height: "100%", borderRadius: 2, backgroundColor: doneInQueue === queue!.length ? C.ok : C.accent }} />
              </View>
            )}
            {!typing && sections.length > 1 && (
              <Text style={{ color: C.muted, fontSize: 12.5, fontWeight: "600", fontVariant: ["tabular-nums"] }}>
                {t("drill.sectionOf", { i: sectionNo + 1, n: sections.length, d: section.filter((k) => dictDone[k]).length, m: section.length })}
              </Text>
            )}
          </View>

          <View onLayout={(e) => (dictPanelY.current.panel = e.nativeEvent.layout.y)}>
            <DictationPanel
              key={`${idx}-${dictLevel}-${dictEpoch}`}
              autoFocus={kbOpen}
              compact={typing || (split && kbOpen)}
              scale={cardScale}
              onActiveBox={tablet ? showActiveBox : undefined}
              text={current.text}
              level={dictLevel}
              onTogglePlay={togglePlay}
              onNext={() => dictNextIdx !== undefined && playSegment(dictNextIdx)}
              onDone={(correct, total) => dictFinished(idx, correct, total)}
              onEarn={(correct, total, input, revealedArr) => dictEarn(idx, correct, total, input, revealedArr)}
              onBreakStreak={dictBreakStreak}
              onHint={user && earnPoints ? (n) => dictHint(idx, n) : undefined}
              onWord={pickWord}
              showTranslation={dictTrOn}
              onToggleTranslation={() => setDictTrOn((v) => !v)}
              translation={
                dictTrOn ? tr[current.text] || (current.text in tr ? t("player.trFailed") : trError ? `⚠ ${trError}` : t("player.translating")) : undefined
              }
              draft={dictDrafts[idx]}
              saved={dictDone[idx]}
              onDraft={(d) => queueDraft(idx, d)}
              speak={speakBlock}
              speech={speakCheck && "result" in speakCheck && speakCheck.result.heard ? speakCheck.result.words : undefined}
            />
          </View>
        </Animated.View>
      )}
      {cardTop !== idx && sectionCard}
      {!cols && !dictation && <Label>{t("player.transcript")}</Label>}
    </View>
  );

  const onYtError = (codeStr: string) => {
    const code = codeStr ? Number(codeStr) : NaN;
    pause();
    const msg =
      codeStr === "embed_not_allowed" || code === 101 || code === 150
        ? t("player.ytBlocked", { code: Number.isFinite(code) ? code : 150 })
        : codeStr === "video_not_found" || code === 100
          ? t("player.ytNotFound")
          : codeStr === "invalid_parameter" || code === 2
            ? t("player.ytInvalid")
            : codeStr === "HTML5_error" || code === 5
              ? t("player.ytHtml5")
              : t("player.ytGeneric", { code: Number.isFinite(code) ? code : codeStr || "?" });
    setYtErrState({ videoId, msg });
  };

  const videoHeight = mediaHidden ? 0 : podcast ? PODCAST_PLAYER_HEIGHT : (mediaW * 9) / 16;
  const video = podcast ? (
    <View style={{ alignSelf: "center", width: mediaW, height: videoHeight, overflow: "hidden" }}>
      <PodcastPlayer
        ref={ytRef as React.Ref<MediaHandle>}
        audioUrl={podcast.audioUrl}
        coverUrl={podcast.coverUrl}
        width={mediaW}
        play={playing}
        playbackRate={drill ? drillRate : rate}
        lessonId={lessonId}
        onReady={onMediaReady}
        onError={(msg) => {
          playingRef.current = false;
          setPlaying(false);
          showError(msg || t("player.ytGeneric", { code: "audio" }));
        }}
        onChangeState={(s) => {
          if (s === "playing") onMediaPlaying();
          else if (s === "paused") onMediaPaused();
          else onSegmentEnd();
        }}
      />
    </View>
  ) : (
    <View style={{ alignSelf: "center", width: mediaW, height: videoHeight, overflow: "hidden", backgroundColor: "#000" }}>
      <YoutubePlayer
        ref={ytRef as React.Ref<YoutubeIframeRef>}
        height={(mediaW * 9) / 16}
        width={mediaW}
        videoId={videoId}
        play={playing}
        playbackRate={drill ? drillRate : rate}
        initialPlayerParams={{ rel: false, controls: false, modestbranding: true, iv_load_policy: 3, showClosedCaptions: false, preventFullScreen: true }}
        webViewProps={{
          injectedJavaScript: YT_COMMAND_SHIM,
          injectedJavaScriptForMainFrameOnly: true,
          allowsInlineMediaPlayback: true,
          mediaPlaybackRequiresUserAction: false,
        }}
        onReady={onMediaReady}
        onError={onYtError}
        onChangeState={(s: PLAYER_STATES) => {
          if (s === PLAYER_STATES.PLAYING) {
            setYtErrState(null); // phát lại được → bỏ lớp báo lỗi
            if (peekUnplayed.current) coachDone("play");
            if (peekUnplayed.current) playSegment(idx); // chạm thẳng vào video khi vừa mở câu từ tra từ: không phát từ 0:00
            else onMediaPlaying();
          }
          else if (s === PLAYER_STATES.PAUSED) onMediaPaused();
          else if (s === PLAYER_STATES.ENDED) onSegmentEnd();
        }}
      />
      {/* Shadowing: chặn chạm vào video (phát ngoài lượt); bước ẩn chữ thì che hình vì nhiều video in sẵn phụ đề */}
      {!!drill && !mediaHidden && (
        <View style={[StyleSheet.absoluteFill, drillCover && { backgroundColor: "#09090b", alignItems: "center", justifyContent: "center" }]}>
          {drillCover && <SymbolView name="eye.slash" size={28} tintColor="#a1a1aa" />}
        </View>
      )}
      {!!ytErr && !mediaHidden && (
        <View style={[StyleSheet.absoluteFill, { backgroundColor: "rgba(9,9,11,0.92)", alignItems: "center", justifyContent: "center", padding: 16 }]}>
          <Text style={{ color: "#fafafa", fontSize: 13, textAlign: "center", lineHeight: 19 }}>{ytErr}</Text>
        </View>
      )}
    </View>
  );

  const transcript = (
    <FlatList
      ref={listRef}
      data={dictation ? [] : segments}
      onScrollToIndexFailed={({ index, averageItemLength }) => {
        listRef.current?.scrollToOffset({ offset: index * averageItemLength, animated: false });
        setTimeout(() => {
          if (index < live.current.listCount) listRef.current?.scrollToIndex({ index, viewPosition: 0.3, animated: true });
        }, 100);
      }}
      keyExtractor={(_, i) => String(i)}
      ListFooterComponent={
        <>
          {starredOnly && !starredIdx.length && <Text style={{ color: C.muted, fontSize: 15, textAlign: "center", marginTop: 24 }}>{t("player.noStarred")}</Text>}
          {completionCard}
        </>
      }
      ListHeaderComponent={cols ? <View style={{ paddingVertical: 16 }}><Label>{t("player.transcript")}</Label></View> : controls}
      keyboardShouldPersistTaps="handled"
      style={tablet && dictation ? { flexGrow: 0 } : undefined}
      onScroll={tablet && dictation ? onPaneScroll : undefined}
      scrollEventThrottle={16}
      contentContainerStyle={{ paddingHorizontal: tablet ? 20 : 16, paddingBottom: dictation ? 0 : 40 }}
      renderItem={({ item, index }) => {
        const stage = dictation ? C.sun : recording ? C.candy : recordings[idx] ? C.leaf : C.aqua;
        const hidden = hideText && !revealed.has(index);
        const starred = stars.has(item.text.toLowerCase());
        if (inQueue && !inQueue.has(index)) return null;
        const phrases = showPhr && !hidden ? (phrasesOf(item.text) ?? []) : [];
        const tokens = tokenize(item.text, phrases);
        const showSingleTr = showTr || trShown.has(index);
        const trVal = tr[item.text];
        const trFailed = (item.text in tr && !trVal) || (!!trError && !trVal);

        return (
          <Pressable
            onPress={() => playSegment(index)}
            style={{
              width: "100%",
              maxWidth: CONTENT_MAX,
              alignSelf: "center",
              marginBottom: 10,
              padding: tablet ? 16 : 14,
              borderRadius: R.lg,
              borderWidth: 1,
              borderColor: index === idx ? alpha(C.accent, 0.45) : C.line,
              backgroundColor: index === idx ? stage : "transparent",
              gap: 6,
            }}
          >
            <View style={{ flexDirection: "row", gap: 8, alignItems: "center" }}>
              {index === idx ? <Mascot size={30} style={{ marginVertical: -4 }} /> : <Text style={{ color: C.muted, fontSize: 13, fontWeight: "700" }}>{index + 1}</Text>}
              <Text style={{ color: C.muted, fontSize: 12 }}>{formatTime(item.start)}</Text>
              <View style={{ flex: 1 }} />
              {recordings[index] && (
                <Text onPress={() => playRecording(index)} style={{ fontSize: 18 }}>
                  🔊
                </Text>
              )}
              {!showTr && !hidden && (
                <Pressable
                  onPress={() => {
                    setTrShown((s) => new Set(s).add(index));
                    void translateFrom(index, true);
                  }}
                  hitSlop={8}
                  accessibilityLabel={t("player.translateOne")}
                >
                  <SymbolView name="translate" size={16} tintColor={showSingleTr ? C.accentText : C.muted} />
                </Pressable>
              )}
              {hideText && (
                <Pressable
                  onPress={() =>
                    setRevealed((r) => {
                      const s = new Set(r);
                      if (!s.delete(index)) s.add(index);
                      return s;
                    })
                  }
                  hitSlop={10}
                  accessibilityLabel={t("player.showText")}
                >
                  <SymbolView name={hidden ? "eye" : "eye.slash"} size={18} tintColor={C.muted} />
                </Pressable>
              )}
              {!hidden && (
                <Pressable onPress={() => toggleStar(item.text)} hitSlop={10} accessibilityLabel={t("player.starSentence")} accessibilityState={{ checked: starred }}>
                  <SymbolView name={starred ? "star.fill" : "star"} size={18} tintColor={starred ? C.amber : C.muted} />
                </Pressable>
              )}
            </View>
            {hidden ? (
              <Text style={{ color: C.muted, fontSize: fs(15), lineHeight: fs(22) }}>{mask(item.text)}</Text>
            ) : index === idx || phrases.length ? (
              <Text style={{ fontSize: fs(15), lineHeight: fs(22) }}>
                {tokens.map(({ word: w, phrase: p }, k) => {
                  const joined = p >= 0 && tokens[k + 1]?.phrase === p;
                  return (
                    <Fragment key={k}>
                      <Text
                        onPress={index === idx ? () => (p >= 0 ? pickPhrase(phrases[p], item.text) : pickWord(w)) : undefined}
                        style={
                          p >= 0
                            ? { color: C.phrase, fontWeight: "600", textDecorationLine: "underline" }
                            : { color: index === idx && saved.has(cleanWord(w).toLowerCase()) ? C.amber : C.text }
                        }
                      >
                        {joined ? `${w} ` : w}
                      </Text>
                      {!joined && " "}
                    </Fragment>
                  );
                })}
              </Text>
            ) : (
              <Text style={{ color: C.text, fontSize: fs(15), lineHeight: fs(22) }}>{item.text}</Text>
            )}
            {!dictation && liveHeard?.idx === index && (recording || !checks[index] || "loading" in checks[index]) ? (
              <LiveSpeech
                target={item.text}
                heard={liveHeard.text}
                level={micLevel}
                listening={recording && recIdx.current === index}
                checking={!!checks[index] && "loading" in checks[index]}
                fs={fs}
              />
            ) : (
              !dictation && checks[index] && <SpeechResult check={checks[index]} fs={fs} hidden={hidden} />
            )}
            {!hidden &&
              phrases.map((p, k) => (
                <Text key={k} onPress={() => pickPhrase(p, item.text)} style={{ color: C.muted, fontSize: fs(13), lineHeight: fs(18) }}>
                  <Text style={{ color: C.phrase, fontWeight: "700" }}>{p.base}</Text> — {p.meaning}
                </Text>
              ))}
            {!hidden && showPhr && index === idx && !phrasesOf(item.text) && (
              <Text style={{ color: C.muted, fontSize: fs(13), lineHeight: fs(18) }}>{phrError ? `⚠ ${phrError}` : t("player.phrasesFinding")}</Text>
            )}
            {showSingleTr && (trVal || index === idx || trShown.has(index)) && (
              <View style={{ gap: 4 }}>
                <Text style={{ color: C.muted, fontSize: fs(13), lineHeight: fs(18) }}>
                  {trVal || (item.text in tr ? t("player.trFailed") : trError ? `⚠ ${trError}` : t("player.translating"))}
                </Text>
                {trFailed && (
                  <Pressable onPress={() => Linking.openURL(`https://translate.google.com/?sl=de&tl=vi&text=${encodeURIComponent(item.text)}`).catch(() => {})}>
                    <Text style={{ color: C.link, fontSize: 12, fontWeight: "700" }}>{t("player.openGoogleTranslate")} ↗</Text>
                  </Pressable>
                )}
              </View>
            )}
          </Pressable>
        );
      }}
    />
  );

  const starButton = (i: number) => {
    const text = segments[i].text;
    const on = stars.has(text.toLowerCase());
    return (
      <Pressable onPress={() => toggleStar(text)} hitSlop={10} accessibilityRole="button" accessibilityLabel={t("player.starSentence")} accessibilityState={{ checked: on }}>
        <SymbolView name={on ? "star.fill" : "star"} size={18} tintColor={on ? C.amber : C.muted} />
      </Pressable>
    );
  };
  const drillView = drill && (
    <ShadowDrill
      key={drill.scope?.name ?? "all"}
      segments={segments}
      loggedIn={!!user}
      ready={progressLoadedState}
      starred={starredSet}
      hard={hard}
      avoid={untyped}
      scope={drill.scope}
      dictLabel={!allowDictation ? t("drill.toLesson") : allTyped ? undefined : !writtenCount ? t("drill.toDict") : drill.scope ? t("dict.nextSection") : t("drill.toDictMore")}
      bottomInset={insets.bottom}
      scale={cardScale}
      mediaError={mediaHidden ? ytErr : ""}
      translations={tr}
      translationError={trError}
      requestTranslations={(list) => void translateTexts(list)}
      renderText={(i, size) => (
        <Text style={{ color: C.text, fontSize: size, lineHeight: Math.round(size * 1.4), fontWeight: "700" }}>
          {segments[i].text.split(/\s+/).map((w, k) => (
            <Fragment key={k}>
              {k > 0 && " "}
              <Text onPress={() => pickWord(w, segments[i].text)} style={saved.has(cleanWord(w).toLowerCase()) ? { color: C.amber } : undefined}>
                {w}
              </Text>
            </Fragment>
          ))}
        </Text>
      )}
      renderStar={user ? starButton : undefined}
      renderSpeech={(i) => {
        const check = checks[i];
        return liveHeard?.idx === i && (recording || (!!check && "loading" in check)) ? (
          <LiveSpeech target={segments[i].text} heard={liveHeard.text} level={micLevel} listening={recording} checking={!recording} fs={fs} />
        ) : (
          check && <SpeechResult check={check} fs={fs} hidden={false} inline target={segments[i].text} />
        );
      }}
      play={playDrill}
      pause={pause}
      recording={recording}
      recordings={recordings}
      checks={checks}
      onRecord={(i) => void toggleRecord(i)}
      onPlayMine={(i) => void playRecording(i)}
      onRescore={(i) => recordingsRef.current[i] && scoreRecording(i, recordingsRef.current[i])}
      onClearSpeech={clearSpeech}
      onCover={setDrillCover}
      onExit={allowDictation && allTyped ? () => router.back() : closeDrill}
    />
  );

  const navSize = typing ? 40 : tablet ? 50 : 44;
  const replaySize = typing ? 42 : tablet ? 54 : 48;
  const playSize = dictation ? (typing ? 46 : tablet ? 62 : 52) : tablet ? 68 : 60;
  const dock = (
    <View style={{ backgroundColor: C.background, borderTopColor: C.line, borderTopWidth: 1, paddingHorizontal: 12, paddingTop: typing ? 6 : tablet ? 10 : 8, paddingBottom: kbOpen && !cols ? 6 : Math.max(insets.bottom, tablet ? 12 : 8) }}>
      {!dictation && guestNote ? (
        <View style={{ width: "100%", maxWidth: 460, alignSelf: "center", marginBottom: 8 }}>{guestNote}</View>
      ) : (
        !typing && (
          <CoachStrip
            dictation={dictation}
            busy={playing || recording}
            canType={progressLoadedState && dictPick.length > 0 && !dictDone[idx]}
            canTap={!hideText || revealed.has(idx)}
          />
        )
      )}
      <View style={{ width: "100%", maxWidth: tablet ? 460 : 380, alignSelf: "center", flexDirection: "row", alignItems: "center", justifyContent: "space-evenly" }}>
        <NavButton icon="backward.end.fill" label={t("player.a11yPrev")} onPress={prev} disabled={prevIdx === undefined} size={navSize} />
        <Pressable
          onPress={() => playSegment(idx)}
          hitSlop={6}
          accessibilityRole="button"
          accessibilityLabel={t("player.a11yReplay")}
          style={({ pressed }) => ({ width: replaySize, height: replaySize, borderRadius: replaySize / 2, backgroundColor: C.card2, alignItems: "center", justifyContent: "center", transform: [{ scale: pressed ? 0.92 : 1 }] })}
        >
          <SymbolView name="arrow.counterclockwise" size={typing ? 17 : tablet ? 22 : 19} weight="semibold" tintColor={C.text} />
        </Pressable>
        <Pressable
          onPress={togglePlay}
          hitSlop={4}
          accessibilityRole="button"
          accessibilityLabel={playing ? t("player.a11yPause") : t("player.a11yPlay")}
          style={({ pressed }) => ({
            width: playSize,
            height: playSize,
            borderRadius: playSize / 2,
            backgroundColor: dictation ? C.text : C.buttonBg,
            alignItems: "center",
            justifyContent: "center",
            transform: [{ scale: pressed ? 0.92 : 1 }],
          })}
        >
          <SymbolView
            name={playing ? "pause.fill" : "play.fill"}
            size={dictation ? (typing ? 20 : tablet ? 25 : 21) : tablet ? 28 : 24}
            tintColor={dictation ? C.background : C.onAccent}
          />
        </Pressable>
        {!dictation && (
          <Pressable
            onPress={() => {
              haptic.firm();
              toggleRecord();
            }}
            accessibilityRole="button"
            accessibilityLabel={recording ? t("player.a11yStopRecord") : t("player.a11yRecord")}
            style={({ pressed }) => ({ width: tablet ? 54 : 48, height: tablet ? 54 : 48, borderRadius: tablet ? 27 : 24, backgroundColor: recording ? (isDark() ? C.redDark : C.red) : C.coralBtn, alignItems: "center", justifyContent: "center", transform: [{ scale: pressed ? 0.92 : 1 }] })}
          >
            <SymbolView name={recording ? "stop.fill" : "mic.fill"} size={tablet ? 22 : 19} tintColor="#ffffff" />
            {recordings[idx] && !recording && (
              <Pressable
                onPress={() => playRecording(idx)}
                hitSlop={8}
                accessibilityRole="button"
                accessibilityLabel={t("player.a11yPlayRecording")}
                style={({ pressed }) => ({ position: "absolute", top: -6, right: -8, width: 26, height: 26, borderRadius: 13, backgroundColor: C.raised, borderWidth: 1, borderColor: C.card, alignItems: "center", justifyContent: "center", opacity: pressed ? 0.6 : 1 })}
              >
                <SymbolView name="speaker.wave.2.fill" size={11} tintColor={C.text} />
              </Pressable>
            )}
          </Pressable>
        )}
        <NavButton icon="forward.end.fill" label={t("player.a11yNext")} onPress={next} disabled={goNextIdx === undefined} size={navSize} />
      </View>
    </View>
  );

  const dictList = dictation && tablet && !drill && (
    <View style={{ flex: 1, minHeight: typing ? 0 : 144, width: "100%", maxWidth: CONTENT_MAX, alignSelf: "center" }}>
      <DictationList
        rows={dictAll}
        texts={texts}
        shown={dictShown}
        complete={dictComplete}
        idx={idx}
        doneLabel={t("player.doneOf", { d: doneCount, n: dictTotal })}
        bottomInset={split ? insets.bottom : 0}
        onPick={pickRow}
      />
    </View>
  );

  const hasProgressToRestart = dictation ? doneCount > 0 || Object.keys(dictDrafts).length > 0 : seen.size > 0 || idx > 0;

  const pickedItem = picked ? saved.get(picked.word.toLowerCase()) : undefined;

  return (
    <View style={{ flex: 1, backgroundColor: C.background, paddingTop: headerHeight }}>
      <Stack.Screen
        options={{
          title,
          headerRight: headerRight ? () => headerRight : undefined,
        }}
      />
      <KeyboardAvoid behavior="padding" enabled={!cols} style={{ flex: 1, flexDirection: cols ? "row" : "column" }}>
        <View style={cols ? { width: leftW, overflow: "hidden", borderRightWidth: 1, borderRightColor: C.border } : { flex: 1 }}>
          {topBanner}
          {video}
          {!drill && resumeBanner}
          {!typing && practiceBar}
          {!typing && !drill && modeBar}
          {!cols && (drillView || transcript)}
          {dictList}
          {cols && (!dictation || !!drill) && <View style={{ flex: 1 }} />}
          {!drill && !(cols && dictation) && dock}
        </View>
        {cols && (
          <View style={{ flex: 1 }}>
            {drill ? (
              drillView
            ) : dictation ? (
              <>
                <ScrollView
                  ref={rightRef}
                  style={{ flex: 1 }}
                  contentContainerStyle={{ flexGrow: 1, justifyContent: kbOpen ? "flex-start" : "center", paddingHorizontal: 20, paddingBottom: 24 }}
                  keyboardShouldPersistTaps="handled"
                  automaticallyAdjustKeyboardInsets
                  onScroll={onPaneScroll}
                  scrollEventThrottle={16}
                >
                  {controls}
                </ScrollView>
                {dock}
              </>
            ) : (
              transcript
            )}
          </View>
        )}
      </KeyboardAvoid>

      {/* Modal cài đặt Shadowing */}
      <Modal
        visible={settingsOpen}
        transparent
        animationType="fade"
        statusBarTranslucent
        supportedOrientations={["portrait", "portrait-upside-down", "landscape-left", "landscape-right"]}
        onRequestClose={() => setSettingsOpen(false)}
      >
        <View style={{ flex: 1, justifyContent: "flex-end" }}>
          <Pressable
            onPress={() => setSettingsOpen(false)}
            accessibilityRole="button"
            accessibilityLabel={t("close")}
            style={[StyleSheet.absoluteFill, { backgroundColor: "rgba(0,0,0,0.45)" }]}
          />
          <View
            style={{
              width: "100%",
              maxWidth: 640,
              alignSelf: "center",
              backgroundColor: C.card,
              borderTopLeftRadius: 24,
              borderTopRightRadius: 24,
              paddingTop: 20,
              paddingLeft: Math.max(insets.left, 20),
              paddingRight: Math.max(insets.right, 20),
              paddingBottom: Math.max(insets.bottom, 20),
            }}
          >
            <ScrollView bounces={false} contentContainerStyle={{ gap: 16 }}>
              <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
                <Text style={{ color: C.text, fontSize: 17, fontWeight: "800" }}>{t("player.settings")}</Text>
                <Pressable onPress={() => setSettingsOpen(false)} hitSlop={8} accessibilityRole="button">
                  <Text style={{ color: C.accentText, fontWeight: "700" }}>{t("close")}</Text>
                </Pressable>
              </View>

              <SettingsSection title={t("player.secPlayback")}>
                <View style={{ flexDirection: "row", gap: 8 }}>
                  {RATES.map((r) => {
                    const active = rate === r;
                    return (
                      <Pressable
                        key={r}
                        onPress={() => {
                          if (!active) haptic.select();
                          setRate(r);
                        }}
                        accessibilityRole="radio"
                        accessibilityLabel={t("player.a11yRate", { rate: r })}
                        accessibilityState={{ selected: active }}
                        style={({ pressed }) => ({
                          flex: 1,
                          height: 40,
                          borderRadius: R.md,
                          borderWidth: 1,
                          alignItems: "center",
                          justifyContent: "center",
                          backgroundColor: active ? C.accentSoft : C.card,
                          borderColor: active ? alpha(C.accent, 0.55) : C.border,
                          opacity: pressed ? 0.8 : 1,
                        })}
                      >
                        <Text style={{ color: active ? C.accentText : C.text, fontWeight: "800", fontSize: 14 }}>{r}×</Text>
                      </Pressable>
                    );
                  })}
                </View>
              </SettingsSection>

              <SettingsSection title={t("player.secDisplay")}>
                <SwitchRow
                  label={t("player.translation")}
                  value={dictation ? dictTrOn : showTr}
                  onChange={() => (dictation ? setDictTrOn((v) => !v) : toggleTranslation())}
                />
                {!dictation && (
                  <SwitchRow
                    label={t("player.chipHide")}
                    sub={t("player.hideTextHint")}
                    value={hideText}
                    onChange={() => {
                      setHideText((v) => !v);
                      setRevealed(new Set());
                    }}
                  />
                )}
              </SettingsSection>

              {!dictation && (
                <SettingsSection title={t("player.secShadow")}>
                  <SwitchRow label={t("player.autoStop")} value={autoStop} onChange={toggleAutoStop} />
                  <SwitchRow
                    label={t("player.autoNext")}
                    value={autoNext}
                    onChange={() => {
                      const v = !autoNext;
                      setAutoNext(v);
                      if (v) {
                        setAutoStop(true);
                        if (playing && current) stopAt.current = current.end;
                      }
                    }}
                  />
                </SettingsSection>
              )}

              {hasProgressToRestart && (
                <SettingsSection title={t("player.secLesson")}>
                  <Pressable
                    onPress={() => {
                      setSettingsOpen(false);
                      setTimeout(() => {
                        Alert.alert(t("player.restartConfirmTitle"), t("player.restartConfirmBody"), [
                          { text: t("cancel"), style: "cancel" },
                          { text: t("player.restart"), style: "destructive", onPress: restart },
                        ]);
                      }, 220);
                    }}
                    accessibilityRole="button"
                    style={({ pressed }) => ({
                      flexDirection: "row",
                      alignItems: "center",
                      gap: 10,
                      minHeight: 36,
                      opacity: pressed ? 0.7 : 1,
                    })}
                  >
                    <SymbolView
                      name="arrow.counterclockwise"
                      size={15}
                      tintColor={C.text}
                      weight="semibold"
                    />
                    <Text style={{ flex: 1, color: C.text, fontSize: 15, fontWeight: "600" }}>{t("player.restart")}</Text>
                  </Pressable>
                </SettingsSection>
              )}
            </ScrollView>
          </View>
        </View>
      </Modal>

      <WordSheet
        word={picked?.word ?? null}
        context={picked?.context ?? ""}
        marks={picked?.marks}
        saved={!!pickedItem}
        autoSave={!!user?.vocabAutoSave}
        initialMeaning={pickedItem?.meaning}
        extraExamples={pickedItem?.examples}
        lessonId={lessonId}
        onSave={(meaning, silent) => (picked ? saveWord(picked.word, picked.context, meaning, silent) : Promise.resolve(false))}
        onRemove={() => (picked ? unsave(picked.word) : Promise.resolve())}
        onClose={() => setPicked(null)}
      />
    </View>
  );
}
