import { Image } from "expo-image";
import { router, useFocusEffect } from "expo-router";
import { SymbolView, type SFSymbol } from "expo-symbols";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  FlatList,
  Pressable,
  RefreshControl,
  ScrollView,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import {
  DICTATION_MAX_CONCURRENT,
  DICTATION_MIN_PERCENT,
  FREE_PICKS,
  calcDictationPercent,
  hasStartedDictation,
  isDictationPoolFull,
  isDictationUnlocked,
  lessonsNeededToUnlock,
  pickClosestBlocker,
  remainingToUnlock,
  type DictationBlocker,
  type GuestDictSession,
} from "@shared/lesson-lock";
import { BrandBar } from "@/components/Brand";
import { Hero } from "@/components/Hero";
import { Mascot } from "@/components/Mascot";
import { DISPLAY, Text } from "@/components/Text";
import { Button, LevelBadge, styles } from "@/components/ui";
import {
  api,
  getLessonsVersion,
  isPodcastId,
  thumb,
  type LessonSummary,
  type LockInfo,
  type ProgressSummary,
} from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { setDueCount, useDueCount } from "@/lib/due";
import { haptic } from "@/lib/haptics";
import { useI18n, type TFn } from "@/lib/i18n";
import { useLayout } from "@/lib/layout";
import { usePoints } from "@/lib/points";
import {
  computeBlockersFromProgress,
  mergeProgress,
  rememberServerProgress,
  setServerDictationBlockers,
  useDictationBlockers,
  useLocalProgress,
  useMobileGuestDictMap,
} from "@/lib/progress";
import { C, LEVELS, STICKER, alpha, isDark } from "@/lib/theme";

const STALE_MS = 5 * 60_000;
const CONTINUE_SHOWN = 3;
const CONTINUE_MAX = 20;
const SHELF_MAX = 10;
const EMPTY_BLOCKERS: DictationBlocker[] = [];
type BlockerSlot = { blocker: DictationBlocker; slot: number };

/**
 * % đã học (giống web lib/progress percent). Quy trình là Chính tả trước rồi mới Shadowing → bài bật Chính tả chỉ tính
 * số câu đã chép / số câu chép được (dictTotal, bỏ câu chỉ có ♪ / [Musik]); bài không có Chính tả mới tính số câu đã nghe.
 */
const percent = (p?: ProgressSummary, dictTotal?: number) => {
  if (!p?.total) return 0;
  if (dictTotal && dictTotal > 0) return calcDictationPercent(Math.min(dictTotal, p.dictCount), dictTotal);
  const done = Math.min(p.total, Math.max(p.seenCount ?? p.idx + 1, p.dictCount));
  return done ? Math.max(1, Math.floor((done * 100) / p.total)) : 0;
};
/** Số câu chép được Chính tả của bài; undefined khi bài không bật Chính tả */
const dictTotalOf = (l?: LessonSummary) => (l?.dictation ? (l.dictSentenceCount ?? l.sentenceCount ?? l.segmentCount) : undefined);

const sentences = (l: LessonSummary) => l.sentenceCount ?? l.segmentCount;

const lessonLabel = (l: LessonSummary, p: ProgressSummary | undefined, t: TFn) =>
  [
    l.title,
    l.level,
    t("sentences", { n: sentences(l) }),
    percent(p, dictTotalOf(l)) >= 100 ? t("lessons.finished") : percent(p, dictTotalOf(l)) > 0 ? `${percent(p, dictTotalOf(l))}%` : "",
    l.published ? "" : t("lessons.draft"),
  ]
    .filter(Boolean)
    .join(", ");

function ProgressBar({ p, dt }: { p?: ProgressSummary; dt?: number }) {
  if (!p) return null;
  return (
    <View style={{ position: "absolute", left: 0, right: 0, bottom: 0, height: 4, backgroundColor: "rgba(0,0,0,0.55)" }}>
      <View style={{ width: `${percent(p, dt)}%`, height: "100%", backgroundColor: C.accent }} />
    </View>
  );
}

function ProgressText({ p, dt }: { p?: ProgressSummary; dt?: number }) {
  const { t } = useI18n();
  const n = percent(p, dt);
  if (!n && !p?.completed) return null;
  if (n >= 100) {
    return <Text style={{ color: C.okText, fontSize: 12, fontWeight: "800" }}>✓ {t("lessons.finished")}</Text>;
  }
  if (p?.completed) {
    return (
      <Text style={{ color: C.okText, fontSize: 12, fontWeight: "800" }}>
        ✓ {n ? t("lessons.relearning", { p: n }) : t("lessons.finished")}
      </Text>
    );
  }
  return <Text style={{ color: C.amber, fontSize: 12, fontWeight: "800" }}>{n}%</Text>;
}

function ContinueRow({
  p,
  title,
  dictation,
  dictTotal,
  videoId,
  coverUrl,
  slotInfo,
  first,
  onPress,
  last,
}: {
  p: ProgressSummary;
  title: string;
  dictation: boolean;
  dictTotal?: number;
  videoId: string;
  coverUrl?: string | null;
  slotInfo?: BlockerSlot;
  first?: boolean;
  onPress: () => void;
  last: boolean;
}) {
  const { t } = useI18n();
  const isDict = dictation; // "Tiếp tục học" chỉ còn bài Chính tả đang chép dở
  const effectiveDictTotal = dictTotal ?? p.total;
  const n = isDict ? calcDictationPercent(Math.min(effectiveDictTotal, p.dictCount), effectiveDictTotal) : percent(p, dictation ? dictTotal : undefined);
  const at = isDict
    ? t("lessons.progressDict", { d: Math.min(effectiveDictTotal, p.dictCount), n: effectiveDictTotal })
    : t("lessons.progressAt", { i: p.idx + 1, n: p.total });
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={[title, at, n ? `${n}%` : ""].filter(Boolean).join(", ")}
      style={({ pressed }) => ({
        flexDirection: "row",
        alignItems: "center",
        gap: 12,
        padding: 12,
        backgroundColor: pressed ? C.card2 : first ? alpha(C.accent, 0.08) : "transparent",
        borderBottomWidth: last ? 0 : 1,
        borderBottomColor: C.line,
      })}
    >
      <View style={{ borderRadius: 8, overflow: "hidden" }}>
        <Image source={thumb(videoId, "mq", coverUrl)} alt="" style={{ width: 96, aspectRatio: 16 / 9, backgroundColor: C.card2 }} contentFit="cover" transition={150} />
        <ProgressBar p={p} dt={dictation ? dictTotal : undefined} />
      </View>
      <View style={{ flex: 1, gap: 4 }}>
        <Text style={{ color: C.text, fontWeight: first ? "700" : "600", fontSize: 15, lineHeight: 20 }} numberOfLines={2}>
          {title}
        </Text>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 6, flexWrap: "wrap" }}>
          {first && (
            <View style={{ paddingHorizontal: 6, paddingVertical: 2, borderRadius: 6, backgroundColor: C.accentSoft }}>
              <Text style={{ color: C.accentText, fontSize: 11, fontWeight: "800" }}>{t("lessons.continueTopBadge")}</Text>
            </View>
          )}
          <Text style={{ color: C.muted, fontSize: 13 }}>{at}</Text>
          {!!n && <Text style={{ color: C.accentText, fontSize: 13, fontWeight: "700" }}>{n}%</Text>}
        </View>
        {slotInfo && (
          <View style={{ flexDirection: "row", alignItems: "center", gap: 4 }}>
            <SymbolView name="lock.fill" size={10} tintColor={C.accentText} />
            <Text style={{ color: C.accentText, fontSize: 11, fontWeight: "700", fontVariant: ["tabular-nums"] }}>
              {t("dict.continueSlotHint", {
                slot: slotInfo.slot,
                max: DICTATION_MAX_CONCURRENT,
                p: DICTATION_MIN_PERCENT,
                n: remainingToUnlock(slotInfo.blocker),
              })}
            </Text>
          </View>
        )}
      </View>
      <SymbolView name="play.circle.fill" size={28} tintColor={C.accentText} />
    </Pressable>
  );
}

function SectionTitle({ title, count }: { title: string; count?: number }) {
  return (
    <View style={{ flexDirection: "row", alignItems: "baseline", gap: 8, marginTop: 8 }}>
      <Text style={{ color: C.text, fontFamily: DISPLAY, fontSize: 21, fontWeight: "700", letterSpacing: -0.3 }} accessibilityRole="header">
        {title}
      </Text>
      {count !== undefined && <Text style={{ color: C.muted, fontSize: 15 }}>{count}</Text>}
    </View>
  );
}

const isNew = (l: LessonSummary) => {
  const d = new Date(l.createdAt.replace(" ", "T") + "Z");
  return !isNaN(+d) && Date.now() - +d < 3 * 86_400_000;
};

function NewBadge() {
  const { t } = useI18n();
  return (
    <View style={{ backgroundColor: C.goldSoft, borderWidth: 1, borderColor: alpha(C.gold, 0.3), borderRadius: 6, paddingHorizontal: 7, paddingVertical: 1 }}>
      <Text style={{ color: C.amber, fontWeight: "700", fontSize: 11 }}>{t("lessons.newest")}</Text>
    </View>
  );
}

function AccessBadge({ l, size, inset = 8 }: { l: LessonSummary; size: number; inset?: number }) {
  const { t } = useI18n();
  if (l.access === "locked")
    return (
      <View style={{ position: "absolute", inset: 0, alignItems: "center", justifyContent: "center", backgroundColor: "rgba(0,0,0,0.45)" }} pointerEvents="none">
        <SymbolView name="lock.fill" size={size} tintColor="#fff" />
      </View>
    );
  if (l.access === "free")
    return (
      <View style={{ position: "absolute", top: inset, left: inset, backgroundColor: C.okDark, borderRadius: 6, paddingHorizontal: inset, paddingVertical: 2 }} pointerEvents="none">
        <Text style={{ color: "#fff", fontWeight: "800", fontSize: 11 }}>{t("lock.free")}</Text>
      </View>
    );
  return null;
}

function DictationTag({
  l,
  p,
  blockers,
  slotInfo,
  guestSession,
}: {
  l: LessonSummary;
  p?: ProgressSummary;
  blockers?: readonly DictationBlocker[];
  slotInfo?: BlockerSlot;
  guestSession?: GuestDictSession;
}) {
  const { t } = useI18n();
  if (!l.dictation) return <Text style={{ color: C.muted, fontSize: 11, fontWeight: "700" }}>· {t("lessons.shadowOnly")}</Text>;
  const dictTotal = l.dictSentenceCount ?? l.sentenceCount ?? l.segmentCount;
  const serverPct = p ? calcDictationPercent(Math.min(dictTotal, p.dictCount), dictTotal) : 0;
  const guestDone = guestSession ? Math.min(guestSession.total, Object.keys(guestSession.done ?? {}).length) : 0;
  const guestPct = guestSession ? calcDictationPercent(guestDone, guestSession.total) : 0;
  const effectivePct = Math.max(serverPct, guestPct);
  const effectiveCompleted = Math.max(p?.completed ?? 0, guestSession?.completed ?? 0);

  if (slotInfo) {
    return (
      <Text style={{ color: C.accentText, fontSize: 11, fontWeight: "800", fontVariant: ["tabular-nums"] }}>
        {t("dict.cardSlotTag", {
          slot: slotInfo.slot,
          max: DICTATION_MAX_CONCURRENT,
          pct: slotInfo.blocker.percent,
          min: DICTATION_MIN_PERCENT,
        })}
      </Text>
    );
  }
  const unlocked =
    l.ownerId != null ||
    !l.published ||
    isDictationUnlocked({
      lessonId: l.id,
      dictPercent: effectivePct,
      completed: effectiveCompleted,
      blockers: blockers ?? EMPTY_BLOCKERS,
    });
  if (!unlocked) {
    return (
      <View style={{ flexDirection: "row", alignItems: "center", gap: 3 }}>
        <SymbolView name="lock.fill" size={10} tintColor={C.muted} />
        <Text style={{ color: C.muted, fontSize: 11, fontWeight: "700" }}>
          {t("dict.cardLockedTag", { max: DICTATION_MAX_CONCURRENT })}
        </Text>
      </View>
    );
  }
  // Bài nào cũng có Chính tả → không gắn nhãn "Chính tả" (không phân biệt được gì); % Chính tả hiện ở ProgressText
  return null;
}

function LessonRow({
  l,
  p,
  blockers,
  slotInfo,
  guestSession,
}: {
  l: LessonSummary;
  p?: ProgressSummary;
  blockers?: readonly DictationBlocker[];
  slotInfo?: BlockerSlot;
  guestSession?: GuestDictSession;
}) {
  const { t } = useI18n();
  const dur = fmtDuration(l.duration);
  return (
    <Pressable
      onPress={() => router.push(`/lesson/${l.id}`)}
      accessibilityRole="button"
      accessibilityLabel={lessonLabel(l, p, t)}
      style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", gap: 12, padding: 8, borderRadius: 16, backgroundColor: pressed ? C.card2 : "transparent" })}
    >
      <View style={{ borderRadius: 10, overflow: "hidden" }}>
        <Image source={thumb(l.videoId, "mq", l.coverUrl)} alt="" style={{ width: 128, aspectRatio: 16 / 9, backgroundColor: C.card2 }} contentFit="cover" transition={150} />
        {!!dur && (
          <View style={{ position: "absolute", right: 4, bottom: p ? 6 : 4, paddingHorizontal: 5, paddingVertical: 1, borderRadius: 4, backgroundColor: "rgba(0,0,0,0.75)" }}>
            <Text style={{ color: "#fff", fontSize: 10, fontWeight: "700", fontVariant: ["tabular-nums"] }}>{dur}</Text>
          </View>
        )}
        {isPodcastId(l.videoId) && (
          <View style={{ position: "absolute", left: 4, top: 4, flexDirection: "row", alignItems: "center", gap: 3, paddingHorizontal: 5, paddingVertical: 2, borderRadius: 5, backgroundColor: "rgba(0,0,0,0.75)" }}>
            <SymbolView name="headphones" size={10} tintColor="#fff" />
            <Text style={{ color: "#fff", fontSize: 10, fontWeight: "700" }}>Podcast</Text>
          </View>
        )}
        <ProgressBar p={p} dt={dictTotalOf(l)} />
        <AccessBadge l={l} size={18} inset={4} />
      </View>
      <View style={{ flex: 1, gap: 5 }}>
        <Text style={{ color: C.text, fontWeight: "700", fontSize: 15, lineHeight: 20 }} numberOfLines={2}>
          {l.title}
        </Text>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 6, flexWrap: "wrap" }}>
          <LevelBadge level={l.level} style={{ paddingHorizontal: 6, paddingVertical: 1 }} />
          <Text style={{ color: C.muted, fontSize: 12 }}>{t("sentences", { n: sentences(l) })}</Text>
          <DictationTag l={l} p={p} blockers={blockers} slotInfo={slotInfo} guestSession={guestSession} />
          {isNew(l) && !p && <NewBadge />}
          {!l.published && <Text style={{ color: C.amber, fontSize: 12, fontWeight: "800" }}>{t("lessons.draft")}</Text>}
          <ProgressText p={p} dt={dictTotalOf(l)} />
        </View>
      </View>
    </Pressable>
  );
}

/** Tên kênh hiển thị gọn: "Wort der Woche | Audios | DW Deutsch lernen" → "Wort der Woche" (giống web) */
const shortChannelName = (name: string) => name.split(/\s+[|｜]\s+/)[0]?.trim() || name;

function Shelf({
  title,
  avatar,
  badge,
  lessons,
  cardWidth,
  pad,
  progressOf,
  blockers,
  blockerMap,
  guestMap,
  onSeeAll,
}: {
  title?: string;
  avatar?: string | null;
  badge?: string;
  lessons: LessonSummary[];
  cardWidth: number;
  pad: number;
  progressOf: Map<string, ProgressSummary>;
  blockers?: readonly DictationBlocker[];
  blockerMap?: Map<number, BlockerSlot>;
  guestMap?: Record<string, GuestDictSession>;
  onSeeAll?: () => void;
}) {
  const { t } = useI18n();
  const more = onSeeAll && lessons.length > SHELF_MAX;
  return (
    <View style={{ gap: 10, marginTop: 4 }}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
        {!!avatar && <Image source={avatar} style={{ width: 24, height: 24, borderRadius: 12, backgroundColor: C.card2 }} contentFit="cover" />}
        {badge ? (
          <LevelBadge level={badge} style={{ paddingHorizontal: 8, paddingVertical: 2 }} />
        ) : (
          <Text style={{ color: C.text, fontSize: 16, fontWeight: "800", flexShrink: 1 }} numberOfLines={1}>
            {shortChannelName(title ?? "")}
          </Text>
        )}
        <Text style={{ color: C.muted, fontSize: 13, fontVariant: ["tabular-nums"] }}>{t("lessons.count", { n: lessons.length })}</Text>
        <View style={{ flex: 1 }} />
        {onSeeAll && (
          <Pressable onPress={onSeeAll} hitSlop={8} accessibilityRole="button" style={{ flexDirection: "row", alignItems: "center", gap: 4 }}>
            <Text style={{ color: C.accentText, fontSize: 14, fontWeight: "700" }}>{t("lessons.seeAll")}</Text>
            <SymbolView name="chevron.right" size={12} tintColor={C.accentText} weight="semibold" />
          </Pressable>
        )}
      </View>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        decelerationRate="fast"
        snapToInterval={cardWidth + 12}
        style={{ marginHorizontal: -pad, overflow: "visible" }}
        contentContainerStyle={{ paddingHorizontal: pad, paddingBottom: 6, gap: 12 }}
      >
        {(onSeeAll ? lessons.slice(0, SHELF_MAX) : lessons).map((l) => (
          <LessonCard
            key={l.id}
            l={l}
            width={cardWidth}
            p={progressOf.get(`/lesson/${l.id}`)}
            blockers={blockers}
            slotInfo={blockerMap?.get(l.id)}
            guestSession={guestMap?.[String(l.id)]}
          />
        ))}
        {more && (
          <Pressable
            onPress={onSeeAll}
            accessibilityRole="button"
            style={({ pressed }) => ({
              width: 120,
              borderRadius: 16,
              ...STICKER,
              backgroundColor: pressed ? C.card2 : C.card,
              alignItems: "center",
              justifyContent: "center",
              gap: 8,
            })}
          >
            <SymbolView name="arrow.right.circle.fill" size={32} tintColor={C.accentText} />
            <Text style={{ color: C.text, fontSize: 14, fontWeight: "700", textAlign: "center" }}>{t("lessons.showAll", { n: lessons.length })}</Text>
          </Pressable>
        )}
      </ScrollView>
    </View>
  );
}

function LessonCard({
  l,
  width,
  p,
  blockers,
  slotInfo,
  guestSession,
}: {
  l: LessonSummary;
  width: number;
  p?: ProgressSummary;
  blockers?: readonly DictationBlocker[];
  slotInfo?: BlockerSlot;
  guestSession?: GuestDictSession;
}) {
  const { t } = useI18n();
  const dur = fmtDuration(l.duration);
  const isBlocker = !!slotInfo;
  return (
    <Pressable
      onPress={() => router.push(`/lesson/${l.id}`)}
      accessibilityRole="button"
      accessibilityLabel={lessonLabel(l, p, t)}
      style={({ pressed }) => ({
        width,
        borderRadius: 16,
        backgroundColor: pressed ? C.card2 : C.card,
        ...STICKER,
        ...(isBlocker ? { borderColor: alpha(C.accent, 0.55) } : null),
        transform: [{ scale: pressed ? 0.97 : 1 }],
      })}
    >
      <View style={{ borderTopLeftRadius: 15, borderTopRightRadius: 15, overflow: "hidden" }}>
        <Image
          source={thumb(l.videoId, "hq", l.coverUrl)}
          alt=""
          style={{ width: "100%", aspectRatio: 16 / 9, backgroundColor: C.card2 }}
          contentFit="cover"
          transition={150}
        />
        {!!dur && (
          <View style={{ position: "absolute", right: 6, bottom: p ? 8 : 6, paddingHorizontal: 6, paddingVertical: 2, borderRadius: 5, backgroundColor: "rgba(0,0,0,0.75)" }}>
            <Text style={{ color: "#fff", fontSize: 11, fontWeight: "700", fontVariant: ["tabular-nums"] }}>{dur}</Text>
          </View>
        )}
        {isPodcastId(l.videoId) && (
          <View style={{ position: "absolute", left: 6, top: 6, flexDirection: "row", alignItems: "center", gap: 3, paddingHorizontal: 5, paddingVertical: 2, borderRadius: 5, backgroundColor: "rgba(0,0,0,0.75)" }}>
            <SymbolView name="headphones" size={11} tintColor="#fff" />
            <Text style={{ color: "#fff", fontSize: 11, fontWeight: "700" }}>Podcast</Text>
          </View>
        )}
        <ProgressBar p={p} dt={dictTotalOf(l)} />
        <AccessBadge l={l} size={30} />
        {!l.published && l.ownerId == null && (
          <View style={{ position: "absolute", bottom: 8, left: 8, backgroundColor: C.gold, borderRadius: 6, paddingHorizontal: 6 }}>
            <Text style={{ color: "#09090b", fontWeight: "800", fontSize: 12 }}>{t("lessons.draft")}</Text>
          </View>
        )}
      </View>
      <View style={{ padding: 10, gap: 6 }}>
        <Text style={{ color: C.text, fontWeight: "700", fontSize: 14, lineHeight: 19, minHeight: 38 }} numberOfLines={2}>
          {l.title}
        </Text>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 6, flexWrap: "wrap" }}>
          {l.ownerId == null && <LevelBadge level={l.level} style={{ paddingHorizontal: 6, paddingVertical: 1 }} />}
          <Text style={{ color: C.muted, fontSize: 12 }}>{t("sentences", { n: sentences(l) })}</Text>
          <DictationTag l={l} p={p} blockers={blockers} slotInfo={slotInfo} guestSession={guestSession} />
          {isNew(l) && !p && <NewBadge />}
          <ProgressText p={p} dt={dictTotalOf(l)} />
        </View>
      </View>
    </Pressable>
  );
}

function SkeletonRow() {
  return (
    <View style={{ flexDirection: "row", gap: 12, padding: 8, alignItems: "center" }}>
      <View style={{ width: 120, aspectRatio: 16 / 9, borderRadius: 10, backgroundColor: C.card2 }} />
      <View style={{ flex: 1, gap: 8 }}>
        <View style={{ height: 14, borderRadius: 4, backgroundColor: C.card2, width: "90%" }} />
        <View style={{ height: 14, borderRadius: 4, backgroundColor: C.card2, width: "60%" }} />
        <View style={{ height: 12, borderRadius: 4, backgroundColor: C.card2, width: "35%" }} />
      </View>
    </View>
  );
}

function EmptyState({ title, text, action }: { title: string; text?: string; action?: { label: string; onPress: () => void } }) {
  return (
    <View style={{ alignItems: "center", gap: 10, paddingVertical: 40, paddingHorizontal: 24 }}>
      <Mascot size={104} animated bob />
      <Text style={{ color: C.text, fontFamily: DISPLAY, fontWeight: "700", fontSize: 19, textAlign: "center" }}>{title}</Text>
      {!!text && <Text style={[styles.muted, { textAlign: "center", fontSize: 15, lineHeight: 21 }]}>{text}</Text>}
      {action && <Button title={action.label} variant="primary" onPress={action.onPress} style={{ marginTop: 6 }} />}
    </View>
  );
}

function Chip({
  label,
  icon,
  count,
  active,
  onPress,
}: {
  label: string;
  icon?: SFSymbol;
  count?: number;
  active: boolean;
  onPress: () => void;
}) {
  const dark = isDark();
  const activeBg = dark ? C.accentSoft : C.text;
  const activeBorder = dark ? alpha(C.accent, 0.55) : C.text;
  const activeFg = dark ? C.accentText : C.background;
  const fg = active ? activeFg : C.text;
  return (
    <Pressable
      onPress={() => {
        if (!active) haptic.select();
        onPress();
      }}
      accessibilityRole="button"
      accessibilityState={{ selected: active }}
      hitSlop={{ top: 5, bottom: 5 }}
      style={({ pressed }) => ({
        flexDirection: "row",
        alignItems: "center",
        gap: 6,
        height: 36,
        paddingHorizontal: 14,
        borderRadius: 10,
        borderWidth: 1,
        borderColor: active ? activeBorder : C.line,
        backgroundColor: active ? activeBg : pressed ? C.card2 : C.card,
      })}
    >
      {icon && <SymbolView name={icon} size={13} tintColor={fg} />}
      <Text style={{ color: fg, fontWeight: active ? "700" : "600", fontSize: 14 }}>{label}</Text>
      {count !== undefined && (
        <Text style={{ color: active ? alpha(activeFg, 0.75) : C.muted, fontWeight: "600", fontSize: 13, fontVariant: ["tabular-nums"] }}>
          {count}
        </Text>
      )}
    </Pressable>
  );
}

function LockNote({ lock, points }: { lock: LockInfo; points: number }) {
  const { t } = useI18n();
  const price = lock.price.toLocaleString("vi-VN");
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
      <SymbolView name="lock.fill" size={14} tintColor={C.muted} />
      <Text style={{ flex: 1, color: C.muted, fontSize: 14, lineHeight: 20 }}>
        {!lock.loggedIn
          ? t("lock.noteGuest", { n: FREE_PICKS })
          : lock.picksLeft > 0
            ? t("lock.notePicks", { n: lock.picksLeft, price })
            : t("lock.noteBuy", { price, points: points.toLocaleString("vi-VN") })}
      </Text>
    </View>
  );
}

type Item = {
  key: string;
  shelf?: { title?: string; avatar?: string | null; badge?: string; lessons: LessonSummary[]; seeAllLevel?: string };
  row?: LessonSummary[];
};

export default function LessonsScreen() {
  const { width, tablet } = useLayout();
  const { t } = useI18n();
  const PAD = tablet ? 20 : 16;
  const GAP = 16;
  const columns = tablet ? Math.min(4, Math.max(2, Math.floor((width - PAD * 2 + GAP) / (260 + GAP)))) : 1;
  const cardWidth = (width - PAD * 2 - GAP * (columns - 1)) / columns;
  const { user } = useAuth();
  const me = user?.id ?? null;

  const [lessons, setLessons] = useState<LessonSummary[] | null>(null);
  const [ownLessons, setOwnLessons] = useState<{ user: number | null; list: LessonSummary[] }>({ user: null, list: [] });
  const [lock, setLock] = useState<LockInfo | null>(null);
  const points = usePoints(user?.id);
  const [server, setServer] = useState<{ user: number | null; list: ProgressSummary[] }>({ user: null, list: [] });
  const local = useLocalProgress();
  const due = useDueCount();
  const hookBlockers = useDictationBlockers(me);
  const guestMap = useMobileGuestDictMap(me === null);

  const [media, setMedia] = useState<"all" | "video" | "podcast">("all");
  const [level, setLevel] = useState<string | null>(null);
  const [groupBy, setGroupBy] = useState<"level" | "channel">("channel"); // mặc định chia theo kênh giống web

  const [error, setError] = useState("");
  const [refreshing, setRefreshing] = useState(false);
  const listRef = useRef<FlatList<Item>>(null);
  const [showAll, setShowAll] = useState(false);
  const loaded = useRef<{ user: number | null; version: number; at: number } | null>(null);
  const loadSeq = useRef(0);

  const load = useCallback(async () => {
    const seq = ++loadSeq.current;
    const version = getLessonsVersion();
    try {
      setError("");
      const [l, pRes, own] = await Promise.all([
        api<{ lessons: LessonSummary[]; lock?: LockInfo }>("/lessons?podcast=1"),
        me !== null
          ? api<{ progress: ProgressSummary[]; dictationBlockers?: DictationBlocker[] }>("/progress").then(
              (r) => r,
              () => null,
            )
          : null,
        me !== null
          ? api<{ lessons: LessonSummary[] }>("/lessons/own").then(
              (r) => r.lessons,
              () => [] as LessonSummary[],
            )
          : ([] as LessonSummary[]),
        me !== null
          ? api<{ notebook: { due: number } | null }>("/vocab/decks").then(
              (r) => {
                if (seq === loadSeq.current) setDueCount(r.notebook?.due ?? 0);
              },
              () => {},
            )
          : null,
      ]);
      if (seq !== loadSeq.current) return;
      setLessons(l.lessons);
      setOwnLessons({ user: me, list: own });
      setLock(l.lock ?? null);
      setLevel((cur) => (cur && l.lessons.some((x) => x.level === cur) ? cur : null));
      if (me !== null && pRes) {
        rememberServerProgress(me, pRes.progress);
        if (Array.isArray(pRes.dictationBlockers)) setServerDictationBlockers(me, pRes.dictationBlockers);
      }
      setServer((s) => (pRes ? { user: me, list: pRes.progress } : s.user === me ? s : { user: me, list: [] }));
      loaded.current = { user: me, version, at: Date.now() };
    } catch (e) {
      if (seq === loadSeq.current) setError((e as Error).message);
    }
  }, [me]);

  const myOwnLessons = useMemo(() => (ownLessons.user === me ? ownLessons.list : []), [ownLessons, me]);
  const progress = useMemo(
    () => mergeProgress(server.user === me ? server.list : [], me ?? undefined, local),
    [server, me, local],
  );
  const progressOf = useMemo(() => new Map(progress.map((p) => [p.source, p])), [progress]);
  const lessonById = useMemo(
    () => new Map([...(lessons ?? []), ...myOwnLessons].map((l) => [String(l.id), l])),
    [lessons, myOwnLessons],
  );

  const continuing = useMemo(
    () =>
      progress
        .filter((p) => !p.source.startsWith("/watch/"))
        .map((p) => {
          const [, kind, id] = p.source.split("/");
          const lesson = kind === "lesson" ? lessonById.get(id) : undefined;
          return { p, id, lesson, videoId: lesson?.videoId };
        })
        // Chỉ tính Chính tả (quy trình: Chính tả trước, Shadowing sau): bài bật Chính tả, đã chép ≥ 1 câu / có bản nháp, chưa chép hết
        .filter(({ p, lesson }) => {
          if (!lesson?.dictation) return false;
          const total = lesson.dictSentenceCount ?? lesson.sentenceCount ?? p.total;
          return total > 0 && hasStartedDictation(p.dictCount, p.dictDraftCount ?? 0) && p.dictCount < total;
        })
        .filter((x): x is typeof x & { videoId: string } => !!x.videoId && (!level || x.lesson?.level === level))
        .sort((a, b) => (b.p.dictAt || b.p.updatedAt) - (a.p.dictAt || a.p.updatedAt))
        .slice(0, CONTINUE_MAX),
    [progress, lessonById, level],
  );

  useFocusEffect(
    useCallback(() => {
      const l = loaded.current;
      if (!l || l.user !== me || l.version !== getLessonsVersion() || Date.now() - l.at > STALE_MS) load();
    }, [load, me]),
  );

  const all = useMemo(() => lessons ?? [], [lessons]);
  const computedBlockers = useMemo(
    () => (me !== null && lessons !== null ? computeBlockersFromProgress(all, progress) : EMPTY_BLOCKERS),
    [me, lessons, all, progress],
  );
  useEffect(() => {
    if (me !== null && lessons !== null) setServerDictationBlockers(me, computedBlockers);
  }, [me, lessons, computedBlockers]);
  const activeBlockers = me !== null ? (lessons !== null ? computedBlockers : hookBlockers) : hookBlockers;
  const blockerMap = useMemo(
    () => new Map<number, BlockerSlot>(activeBlockers.map((b, i) => [b.lessonId, { blocker: b, slot: i + 1 }])),
    [activeBlockers],
  );
  const poolFull = isDictationPoolFull(activeBlockers);
  const closestBlocker = useMemo(() => pickClosestBlocker(activeBlockers), [activeBlockers]);
  const needLessons = lessonsNeededToUnlock(activeBlockers);
  const podcastCount = useMemo(() => all.filter((l) => isPodcastId(l.videoId)).length, [all]);
  const showMediaFilter = podcastCount > 0 && podcastCount < all.length;
  const mediaActive = showMediaFilter ? media : "all";
  const byMedia = useMemo(
    () => (mediaActive === "all" ? all : all.filter((l) => isPodcastId(l.videoId) === (mediaActive === "podcast"))),
    [all, mediaActive],
  );
  const baseMatching = byMedia;

  const levels = useMemo(
    () =>
      LEVELS.map((g) => ({ level: g.level, count: baseMatching.filter((l) => l.level === g.level).length })).filter(
        (g) => g.count > 0 || g.level === level,
      ),
    [baseMatching, level],
  );

  const shown = useMemo(
    () =>
      baseMatching
        .filter((l) => !level || l.level === level)
        .sort((a, b) => +(a.access === "locked") - +(b.access === "locked")),
    [baseMatching, level],
  );

  const items = useMemo((): Item[] => {
    if (!level) {
      if (groupBy === "channel") {
        const other = t("lessons.otherChannel");
        const map = new Map<string, { title: string; avatar: string | null; lessons: LessonSummary[] }>();
        for (const l of shown) {
          const ch = l.channel?.trim() || other;
          const cur = map.get(ch);
          if (cur) {
            cur.lessons.push(l);
            if (!cur.avatar && l.channelAvatar) cur.avatar = l.channelAvatar;
          } else {
            map.set(ch, { title: ch, avatar: l.channelAvatar ?? null, lessons: [l] });
          }
        }
        return [...map.values()]
          .sort((a, b) => {
            if (a.title === other && b.title !== other) return 1;
            if (b.title === other && a.title !== other) return -1;
            return b.lessons.length - a.lessons.length || a.title.localeCompare(b.title);
          })
          .map((g) => ({
            key: `ch-${g.title}`,
            shelf: { title: g.title, avatar: g.avatar, lessons: g.lessons },
          }));
      }
      const groups = new Map<string, LessonSummary[]>(LEVELS.map((g) => [g.level, []]));
      for (const l of shown) (groups.get(l.level) ?? groups.set(l.level, []).get(l.level)!).push(l);
      return [...groups]
        .filter(([, ls]) => ls.length)
        .map(([lv, ls]) => ({
          key: `shelf-${lv}`,
          shelf: { badge: lv, lessons: ls, seeAllLevel: lv },
        }));
    }
    const out: Item[] = [];
    for (let i = 0; i < shown.length; i += columns) {
      const row = shown.slice(i, i + columns);
      out.push({ key: row.map((l) => l.id).join("-"), row });
    }
    return out;
  }, [shown, columns, level, groupBy, t]);

  // Thẻ gọn như web: điện thoại thấy ~2 thẻ (thẻ thứ 2 lấp ló để biết vuốt được)
  const shelfCard = tablet ? 240 : Math.min(210, Math.round(width * 0.5));
  const seeLevel = (lv: string) => {
    setLevel(lv);
    listRef.current?.scrollToOffset({ offset: 0, animated: false });
  };

  const header = (
    <View style={{ gap: 14, paddingTop: tablet ? 20 : 12, paddingBottom: 4 }}>
      <Hero meta={lessons ? t("lessons.count", { n: all.length }) : undefined} />

      {!!error && lessons && (
        <View style={{ flexDirection: "row", alignItems: "center", gap: 10, paddingVertical: 10, paddingHorizontal: 14, borderRadius: 12, backgroundColor: alpha(C.red, 0.1), borderWidth: 1, borderColor: alpha(C.red, 0.35) }}>
          <SymbolView name="wifi.exclamationmark" size={16} tintColor={C.redText} />
          <Text style={{ flex: 1, color: C.text, fontSize: 14 }} numberOfLines={2}>{t("lessons.loadError")}</Text>
          <Pressable onPress={load} hitSlop={8} accessibilityRole="button">
            <Text style={{ color: C.amber, fontSize: 14, fontWeight: "800" }}>{t("retry")}</Text>
          </Pressable>
        </View>
      )}

      {/* Dải ưu tiên: ôn từ đến hạn */}
      {me !== null && due > 0 && (
        <Pressable
          onPress={() => router.push("/review")}
          accessibilityRole="button"
          accessibilityLabel={`${t("lessons.dueTitle", { n: due })}, ${t("lessons.dueAction")}`}
          style={({ pressed }) => ({
            flexDirection: "row",
            alignItems: "center",
            gap: 12,
            padding: 13,
            borderRadius: 16,
            backgroundColor: pressed ? alpha(C.accent, 0.2) : C.accentSoft,
            borderWidth: 1,
            borderColor: alpha(C.accent, 0.42),
          })}
        >
          <View
            style={{
              width: 38,
              height: 38,
              borderRadius: 11,
              alignItems: "center",
              justifyContent: "center",
              backgroundColor: alpha(C.accent, 0.16),
            }}
          >
            <SymbolView name="square.stack.3d.up.fill" size={18} tintColor={C.accentText} />
          </View>
          <View style={{ flex: 1, gap: 2 }}>
            <Text style={{ color: C.text, fontSize: 15, fontWeight: "800" }}>{t("lessons.dueTitle", { n: due })}</Text>
            <Text style={{ color: C.muted, fontSize: 12, lineHeight: 16 }} numberOfLines={2}>
              {t("lessons.dueSub")}
            </Text>
          </View>
          <View
            style={{
              flexDirection: "row",
              alignItems: "center",
              gap: 4,
              paddingHorizontal: 11,
              paddingVertical: 7,
              borderRadius: 10,
              backgroundColor: C.buttonBg,
            }}
          >
            <Text style={{ color: C.onAccent, fontSize: 13, fontWeight: "800" }}>{t("lessons.dueAction")}</Text>
            <SymbolView name="chevron.right" size={11} tintColor={C.onAccent} weight="bold" />
          </View>
        </Pressable>
      )}

      {/* Thông báo khi đã đầy 3/3 suất Chính tả (≥ 90% ở ít nhất 1 bài để mở bài mới) */}
      {activeBlockers.length > 0 && poolFull && (
        <View
          style={{
            gap: 12,
            padding: 14,
            borderRadius: 16,
            backgroundColor: C.accentSoft,
            borderWidth: 1,
            borderColor: alpha(C.accent, 0.4),
          }}
        >
          <View style={{ flexDirection: "row", alignItems: "center", gap: 6, flexWrap: "wrap" }}>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 5, paddingHorizontal: 8, paddingVertical: 3, borderRadius: 999, backgroundColor: alpha(C.accent, 0.16) }}>
              <SymbolView name="lock.fill" size={11} tintColor={C.accentText} />
              <Text style={{ color: C.accentText, fontSize: 11, fontWeight: "800" }}>
                {t("dict.lockBadgeFull", { count: activeBlockers.length, max: DICTATION_MAX_CONCURRENT, p: DICTATION_MIN_PERCENT })}
              </Text>
            </View>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 4, paddingHorizontal: 8, paddingVertical: 3, borderRadius: 999, backgroundColor: C.okSoft }}>
              <SymbolView name="mic.fill" size={10} tintColor={C.okText} />
              <Text style={{ color: C.okText, fontSize: 11, fontWeight: "800" }}>{t("dict.shadowFreeBadge")}</Text>
            </View>
          </View>
          <Text style={{ color: C.text, fontSize: 13, lineHeight: 19 }}>
            {t("dict.lockBody", { max: DICTATION_MAX_CONCURRENT, p: DICTATION_MIN_PERCENT, need: needLessons })}
          </Text>
          <View style={{ gap: 8 }}>
            {activeBlockers.map((b, i) => {
              const remain = remainingToUnlock(b);
              const isClosest = closestBlocker?.lessonId === b.lessonId;
              return (
                <Pressable
                  key={b.lessonId}
                  onPress={() => router.push(`/lesson/${b.lessonId}?mode=dictation`)}
                  accessibilityRole="button"
                  style={({ pressed }) => ({
                    gap: 7,
                    padding: 12,
                    borderRadius: 14,
                    backgroundColor: pressed ? C.card2 : C.card,
                    borderWidth: 1,
                    borderColor: isClosest ? alpha(C.accent, 0.5) : C.line,
                  })}
                >
                  <View style={{ flexDirection: "row", alignItems: "center", gap: 6, flexWrap: "wrap" }}>
                    <Text style={{ color: C.muted, fontSize: 11, fontWeight: "800", fontVariant: ["tabular-nums"] }}>
                      {t("dict.itemSlot", { i: i + 1, count: activeBlockers.length })}
                    </Text>
                    {!!b.level && <LevelBadge level={b.level} style={{ paddingHorizontal: 6, paddingVertical: 1 }} />}
                    {isClosest && (
                      <View style={{ marginLeft: "auto", paddingHorizontal: 7, paddingVertical: 2, borderRadius: 999, backgroundColor: C.accentSoft }}>
                        <Text style={{ color: C.accentText, fontSize: 11, fontWeight: "800", fontVariant: ["tabular-nums"] }}>
                          {t("dict.closestBadge", { n: remain })}
                        </Text>
                      </View>
                    )}
                  </View>
                  <Text style={{ color: C.text, fontSize: 14, fontWeight: "700", lineHeight: 19 }} numberOfLines={2}>
                    {b.title}
                  </Text>
                  <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                    <View style={{ flex: 1, height: 6, borderRadius: 3, backgroundColor: C.card2, overflow: "hidden" }}>
                      <View style={{ width: `${b.percent}%`, height: "100%", backgroundColor: C.accent }} />
                      <View
                        style={{
                          position: "absolute",
                          top: 0,
                          bottom: 0,
                          left: `${DICTATION_MIN_PERCENT}%`,
                          width: 2,
                          backgroundColor: alpha(C.text, 0.45),
                        }}
                      />
                    </View>
                    <Text style={{ color: C.accentText, fontSize: 12, fontWeight: "800", fontVariant: ["tabular-nums"] }}>
                      {b.percent}% / {DICTATION_MIN_PERCENT}%
                    </Text>
                  </View>
                  <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
                    <Text style={{ flex: 1, color: C.muted, fontSize: 12, lineHeight: 17, fontVariant: ["tabular-nums"] }}>
                      {t("dict.lockNeed", { done: b.done, total: b.total, n: remain, p: DICTATION_MIN_PERCENT, need: b.need })}
                    </Text>
                    <View style={{ flexDirection: "row", alignItems: "center", gap: 3 }}>
                      <Text style={{ color: C.accentText, fontSize: 12, fontWeight: "800" }}>{t("dict.lockContinueItem")}</Text>
                      <SymbolView name="chevron.right" size={11} tintColor={C.accentText} weight="semibold" />
                    </View>
                  </View>
                </Pressable>
              );
            })}
          </View>
        </View>
      )}

      {/* Tiếp tục học */}
      {continuing.length > 0 && (
        <View style={{ gap: 10 }}>
          <SectionTitle title={t("lessons.continueHeading")} />
          <View style={{ backgroundColor: C.card, borderRadius: 16, ...STICKER, overflow: "hidden" }}>
            {(showAll ? continuing : continuing.slice(0, CONTINUE_SHOWN)).map(({ p, id, lesson, videoId }, i, arr) => (
              <ContinueRow
                key={p.source}
                p={p}
                title={lesson?.title ?? p.title}
                dictation={!!lesson?.dictation}
                dictTotal={lesson?.dictSentenceCount ?? lesson?.sentenceCount ?? p.total}
                videoId={videoId}
                coverUrl={lesson?.coverUrl}
                slotInfo={lesson ? blockerMap.get(lesson.id) : undefined}
                first={i === 0}
                last={i === arr.length - 1 && continuing.length <= CONTINUE_SHOWN}
                onPress={() => router.push(`/lesson/${id}?mode=dictation`)}
              />
            ))}
            {continuing.length > CONTINUE_SHOWN && (
              <Pressable
                onPress={() => setShowAll(!showAll)}
                accessibilityRole="button"
                accessibilityState={{ expanded: showAll }}
                style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6, paddingVertical: 12, backgroundColor: pressed ? C.card2 : "transparent" })}
              >
                <Text style={{ color: C.accentText, fontSize: 14, fontWeight: "700" }}>
                  {showAll ? t("lessons.showLess") : t("lessons.showAll", { n: continuing.length })}
                </Text>
                <SymbolView name={showAll ? "chevron.up" : "chevron.down"} size={12} tintColor={C.accentText} weight="semibold" />
              </Pressable>
            )}
          </View>
        </View>
      )}

      {/* Bài học riêng của bạn */}
      {myOwnLessons.length > 0 && (
        <Shelf title={t("lessons.ownHeading")} lessons={myOwnLessons} cardWidth={shelfCard} pad={PAD} progressOf={progressOf} />
      )}

      {/* Bộ lọc thư viện: 1 hàng cuộn ngang — Tất cả · Video · Podcast | A1 · A2 · B1 · B2 · Nhóm theo kênh */}
      {(showMediaFilter || levels.length > 0) && (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          accessibilityLabel={t("lessons.filters")}
          contentContainerStyle={{ gap: 8, alignItems: "center" }}
          style={{ marginHorizontal: -PAD }}
        >
          <View style={{ width: PAD - 8 }} />
          <Chip
            label={t("lessons.all")}
            count={all.length}
            active={mediaActive === "all" && !level}
            onPress={() => {
              setMedia("all");
              setLevel(null);
            }}
          />
          {showMediaFilter && (
            <>
              <Chip
                label={t("lessons.video")}
                count={all.length - podcastCount}
                active={mediaActive === "video"}
                onPress={() => setMedia(mediaActive === "video" ? "all" : "video")}
              />
              <Chip
                label={t("lessons.podcast")}
                icon="headphones"
                count={podcastCount}
                active={mediaActive === "podcast"}
                onPress={() => setMedia(mediaActive === "podcast" ? "all" : "podcast")}
              />
            </>
          )}
          {levels.length > 0 && <View style={{ width: 1, height: 22, backgroundColor: C.line, marginHorizontal: 2 }} />}
          {levels.map((g) => (
            <Chip key={g.level} label={g.level} count={g.count} active={level === g.level} onPress={() => setLevel(level === g.level ? null : g.level)} />
          ))}
          {!level && (
            <Chip
              label={t("lessons.groupLevel")}
              active={groupBy === "level"}
              onPress={() => setGroupBy((g) => (g === "level" ? "channel" : "level"))}
            />
          )}
          <View style={{ width: PAD - 8 }} />
        </ScrollView>
      )}

      {lessons && level && shown.length > 0 && <SectionTitle title={level} count={shown.length} />}
      {lock?.enabled && <LockNote lock={lock} points={points ?? lock.points} />}
    </View>
  );

  return (
    <SafeAreaView style={styles.screen} edges={[]}>
      <BrandBar />
      <FlatList
        ref={listRef}
        data={items}
        keyExtractor={(it) => it.key}
        contentContainerStyle={{ paddingHorizontal: PAD, paddingBottom: 120, gap: level && columns === 1 ? 4 : GAP }}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            tintColor={C.accentText}
            onRefresh={async () => {
              setRefreshing(true);
              await load();
              setRefreshing(false);
            }}
          />
        }
        ListHeaderComponent={header}
        renderItem={({ item }) =>
          item.shelf ? (
            <Shelf
              title={item.shelf.title}
              avatar={item.shelf.avatar}
              badge={item.shelf.badge}
              lessons={item.shelf.lessons}
              cardWidth={shelfCard}
              pad={PAD}
              progressOf={progressOf}
              blockers={activeBlockers}
              blockerMap={blockerMap}
              guestMap={me === null ? guestMap : undefined}
              onSeeAll={item.shelf.seeAllLevel ? () => seeLevel(item.shelf!.seeAllLevel!) : undefined}
            />
          ) : columns === 1 ? (
            <LessonRow
              l={item.row![0]}
              p={progressOf.get(`/lesson/${item.row![0].id}`)}
              blockers={activeBlockers}
              slotInfo={blockerMap.get(item.row![0].id)}
              guestSession={me === null ? guestMap[String(item.row![0].id)] : undefined}
            />
          ) : (
            <View style={{ flexDirection: "row", gap: GAP }}>
              {item.row!.map((l) => (
                <LessonCard
                  key={l.id}
                  l={l}
                  width={cardWidth}
                  p={progressOf.get(`/lesson/${l.id}`)}
                  blockers={activeBlockers}
                  slotInfo={blockerMap.get(l.id)}
                  guestSession={me === null ? guestMap[String(l.id)] : undefined}
                />
              ))}
            </View>
          )
        }
        ListEmptyComponent={
          lessons === null ? (
            error ? (
              <EmptyState title={t("lessons.loadError")} text={error} action={{ label: t("retry"), onPress: load }} />
            ) : (
              <View>{Array.from({ length: 6 }, (_, i) => <SkeletonRow key={i} />)}</View>
            )
          ) : level || mediaActive !== "all" ? (
            <EmptyState
              title={t("lessons.noResults")}
              text={level ? t("lessons.noResultsHint") : t("lessons.noFilterResultsHint")}
              action={{
                label: t("lessons.clearFilter"),
                onPress: () => {
                  setLevel(null);
                  setMedia("all");
                },
              }}
            />
          ) : (
            <EmptyState title={t("lessons.empty")} text={t("lessons.emptyHint")} />
          )
        }
      />
    </SafeAreaView>
  );
}

/** Thời lượng video: 75 → 1:15, 3700 → 1:01:40 */
function fmtDuration(s: number | null | undefined): string {
  if (s == null || !Number.isFinite(s) || s < 0) return "";
  const total = Math.floor(s);
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const sec = total % 60;
  return h
    ? `${h}:${String(m).padStart(2, "0")}:${String(sec).padStart(2, "0")}`
    : `${m}:${String(sec).padStart(2, "0")}`;
}
