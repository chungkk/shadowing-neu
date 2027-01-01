import { Image } from "expo-image";
import { router } from "expo-router";
import { SymbolView } from "expo-symbols";
import { Pressable, View } from "react-native";
import { calcDictationPercent } from "@shared/dictation-progress";
import { LESSON_PRICE } from "@shared/lesson-lock";
import { libraryOrder, studyOrder } from "@shared/lesson-order";
import { DownloadButton } from "@/components/DownloadButton";
import { Text } from "@/components/Text";
import { LevelBadge } from "@/components/ui";
import { isPodcastId, thumb, type LessonSummary, type ProgressSummary } from "@/lib/api";
import { useI18n, type TFn } from "@/lib/i18n";
import { C, STICKER, alpha } from "@/lib/theme";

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

/** Bài đang dở (mới học nhất trước) → chưa học → đã học xong → bài đang khoá ở cuối; học lại bài đã xong thì tính là đang dở */
export function orderForStudy(all: LessonSummary[], progressOf: Map<string, ProgressSummary>): LessonSummary[] {
  const list = all.filter((l) => l.access !== "locked");
  const locked = all.filter((l) => l.access === "locked");
  const recency = new Map([...progressOf.keys()].map((source, i) => [source, i])); // progressOf xếp mới học nhất trước
  const open = studyOrder(list, (l) => {
    const source = `/lesson/${l.id}`;
    const p = progressOf.get(source);
    return { percent: percent(p, dictTotalOf(l)), completed: !!p?.completed, recency: recency.get(source) ?? 0 };
  });
  return [...open, ...locked];
}

/** Thứ tự Thư viện: đang học → bài mới thêm → đã học xong. Server cũ không gửi addedAt (và bài riêng) → tính theo ngày đăng bài */
export function orderForLibrary(list: LessonSummary[], progressOf: Map<string, ProgressSummary>): LessonSummary[] {
  const recency = new Map([...progressOf.keys()].map((source, i) => [source, i])); // progressOf xếp mới học nhất trước
  return libraryOrder(list, (l) => {
    const source = `/lesson/${l.id}`;
    const p = progressOf.get(source);
    const n = percent(p, dictTotalOf(l));
    return {
      started: !!p,
      finished: n >= 100 || (!!p?.completed && n === 0), // đã xong rồi học lại dở dang thì vẫn là đang học
      recency: recency.get(source) ?? 0,
      addedAt: l.addedAt ?? (Date.parse(l.createdAt.replace(" ", "T") + "Z") || 0),
    };
  });
}

/** Bài từ kho đã có trong thư viện: đã thêm, bài học thử đang học, hoặc bài tải về máy (lúc mất mạng không có access) */
export const inLibrary = (l: LessonSummary, progressOf: Map<string, ProgressSummary>) =>
  l.access === undefined || l.added || l.access === "unlocked" || (l.access === "open" && progressOf.has(`/lesson/${l.id}`));

const sentences = (l: LessonSummary) => l.sentenceCount ?? l.segmentCount;

const lessonLabel = (l: LessonSummary, p: ProgressSummary | undefined, t: TFn) =>
  [
    l.title,
    l.level,
    t("sentences", { n: sentences(l) }),
    percent(p, dictTotalOf(l)) >= 100 ? t("lessons.finished") : percent(p, dictTotalOf(l)) > 0 ? `${percent(p, dictTotalOf(l))}%` : "",
    l.access === "locked" ? t("lock.badge", { price: LESSON_PRICE }) : "",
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
  return <Text style={{ color: C.accentText, fontSize: 12, fontWeight: "700" }}>{n}%</Text>;
}

const isNew = (l: LessonSummary) => {
  const d = new Date(l.createdAt.replace(" ", "T") + "Z");
  return !isNaN(+d) && Date.now() - +d < 3 * 86_400_000;
};

function LockBadge() {
  const { t } = useI18n();
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 4 }}>
      <SymbolView name="lock.fill" size={11} tintColor={C.muted} />
      <Text style={{ color: C.muted, fontSize: 12, fontWeight: "700" }}>{t("lock.badge", { price: LESSON_PRICE })}</Text>
    </View>
  );
}

function NewBadge() {
  const { t } = useI18n();
  return (
    <View style={{ backgroundColor: C.goldSoft, borderWidth: 1, borderColor: alpha(C.gold, 0.3), borderRadius: 6, paddingHorizontal: 7, paddingVertical: 1 }}>
      <Text style={{ color: C.amber, fontWeight: "700", fontSize: 11 }}>{t("lessons.newest")}</Text>
    </View>
  );
}

export type AddLesson = { picksLeft: number; busyId: number | null; add: (l: LessonSummary) => void };

/** Nút thêm vào thư viện ngay trên thẻ trong kho */
function AddLessonButton({ l, onAdd }: { l: LessonSummary; onAdd: AddLesson }) {
  const { t } = useI18n();
  if (l.ownLessonId)
    return (
      <View style={{ flexDirection: "row", alignItems: "center", gap: 5, minHeight: 34 }}>
        <SymbolView name="checkmark" size={12} tintColor={C.muted} weight="bold" />
        <Text style={{ color: C.muted, fontSize: 13, fontWeight: "700" }}>{t("library.owned")}</Text>
      </View>
    );
  const paid = l.access === "locked" && onAdd.picksLeft === 0;
  const label = paid ? t("library.addFor", { price: LESSON_PRICE }) : t("library.addOne");
  return (
    <Pressable
      onPress={() => onAdd.add(l)}
      disabled={onAdd.busyId !== null}
      hitSlop={6}
      accessibilityRole="button"
      accessibilityLabel={`${label}: ${l.title}`}
      style={({ pressed }) => ({
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "center",
        alignSelf: "flex-start",
        gap: 5,
        minHeight: 34,
        paddingHorizontal: 12,
        borderRadius: 999,
        borderWidth: 1,
        borderColor: C.line,
        backgroundColor: pressed ? C.card2 : C.card,
        opacity: onAdd.busyId === l.id ? 0.5 : 1,
      })}
    >
      <SymbolView name="plus" size={12} tintColor={C.text} weight="bold" />
      <Text style={{ color: C.text, fontSize: 13, fontWeight: "700" }}>{label}</Text>
    </Pressable>
  );
}

export function LessonRow({
  l,
  p,
  onPress,
  onAdd,
}: {
  l: LessonSummary;
  p?: ProgressSummary;
  onPress?: () => void;
  onAdd?: AddLesson;
}) {
  const { t } = useI18n();
  const dur = fmtDuration(l.duration);
  return (
    <Pressable
      onPress={onPress ?? (() => router.push(`/lesson/${(onAdd && l.ownLessonId) || l.id}`))}
      accessibilityRole="button"
      accessibilityLabel={lessonLabel(l, p, t)}
      style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", gap: 12, padding: 8, borderRadius: 16, backgroundColor: pressed ? C.card2 : "transparent", opacity: onAdd && l.ownLessonId ? 0.45 : 1 })}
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
          </View>
        )}
        <ProgressBar p={p} dt={dictTotalOf(l)} />
        <View style={{ position: "absolute", right: 4, top: 4 }}>
          {l.access !== "locked" && <DownloadButton lesson={l} card />}
        </View>
      </View>
      <View style={{ flex: 1, gap: 5 }}>
        <Text style={{ color: C.text, fontWeight: "700", fontSize: 15, lineHeight: 20 }} numberOfLines={2}>
          {l.title}
        </Text>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 6, flexWrap: "wrap" }}>
          <LevelBadge level={l.level} style={{ paddingHorizontal: 6, paddingVertical: 1 }} />
          {!percent(p, dictTotalOf(l)) && !p?.completed && <Text style={{ color: C.muted, fontSize: 12 }}>{t("sentences", { n: sentences(l) })}</Text>}
          {l.access === "locked" && !onAdd && <LockBadge />}
          {isNew(l) && !p && <NewBadge />}
          {!l.published && <Text style={{ color: C.amber, fontSize: 12, fontWeight: "800" }}>{t("lessons.draft")}</Text>}
          <ProgressText p={p} dt={dictTotalOf(l)} />
        </View>
        {onAdd && <AddLessonButton l={l} onAdd={onAdd} />}
      </View>
    </Pressable>
  );
}

/** Bài đã học xong (kể cả đã xong rồi "Học lại từ đầu") */
export const isFinished = (l: LessonSummary, p?: ProgressSummary) => !!p?.completed || percent(p, dictTotalOf(l)) >= 100;

/** Các bài đã học xong (gồm bài riêng, bài đang học lại), học gần đây nhất trước — progressOf đã xếp mới nhất trước */
export function finishedLessons(lessons: LessonSummary[], progressOf: Map<string, ProgressSummary>): LessonSummary[] {
  const bySource = new Map(lessons.map((l) => [`/lesson/${l.id}`, l]));
  return [...progressOf].flatMap(([source, p]) => {
    const l = bySource.get(source);
    return l && isFinished(l, p) ? [l] : [];
  });
}

/** Tên kênh hiển thị gọn: "Wort der Woche | Audios | DW Deutsch lernen" → "Wort der Woche" (giống web) */
export const shortChannelName = (name: string) => name.split(/\s+[|｜]\s+/)[0]?.trim() || name;

export function LessonCard({
  l,
  width,
  p,
  onAdd,
}: {
  l: LessonSummary;
  width: number;
  p?: ProgressSummary;
  onAdd?: AddLesson;
}) {
  const { t } = useI18n();
  const dur = fmtDuration(l.duration);
  return (
    <Pressable
      onPress={() => router.push(`/lesson/${(onAdd && l.ownLessonId) || l.id}`)}
      accessibilityRole="button"
      accessibilityLabel={lessonLabel(l, p, t)}
      style={({ pressed }) => ({
        width,
        borderRadius: 16,
        backgroundColor: pressed ? C.card2 : C.card,
        ...STICKER,
        opacity: onAdd && l.ownLessonId ? 0.45 : 1,
        transform: [{ scale: pressed ? 0.97 : 1 }],
      })}
    >
      <View style={{ borderTopLeftRadius: 19, borderTopRightRadius: 19, overflow: "hidden" }}>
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
          </View>
        )}
        <ProgressBar p={p} dt={dictTotalOf(l)} />
        <View style={{ position: "absolute", right: 6, top: 6 }}>
          {l.access !== "locked" && <DownloadButton lesson={l} card />}
        </View>
        {!l.published && l.ownerId == null && (
          <View style={{ position: "absolute", bottom: 8, left: 8, backgroundColor: C.gold, borderRadius: 6, paddingHorizontal: 6 }}>
            <Text style={{ color: "#09090b", fontWeight: "800", fontSize: 12 }}>{t("lessons.draft")}</Text>
          </View>
        )}
      </View>
      <View style={{ padding: 12, gap: 6 }}>
        <Text style={{ color: C.text, fontWeight: "700", fontSize: 14, lineHeight: 19, minHeight: 38 }} numberOfLines={2}>
          {l.title}
        </Text>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 6, flexWrap: "wrap" }}>
          {l.ownerId == null && <LevelBadge level={l.level} style={{ paddingHorizontal: 6, paddingVertical: 1 }} />}
          {!percent(p, dictTotalOf(l)) && !p?.completed && <Text style={{ color: C.muted, fontSize: 12 }}>{t("sentences", { n: sentences(l) })}</Text>}
          {l.access === "locked" && !onAdd && <LockBadge />}
          {isNew(l) && !p && <NewBadge />}
          <ProgressText p={p} dt={dictTotalOf(l)} />
        </View>
        {onAdd && <AddLessonButton l={l} onAdd={onAdd} />}
      </View>
    </Pressable>
  );
}

/** Ô nhỏ trong lưới 3 cột của Thư viện trên điện thoại: ảnh · tên 2 dòng · trình độ + tiến độ (chưa học thì thời lượng) */
export function LessonTile({ l, width, p }: { l: LessonSummary; width: number; p?: ProgressSummary }) {
  const { t } = useI18n();
  const dt = dictTotalOf(l);
  const n = percent(p, dt);
  const finished = isFinished(l, p);
  const dur = fmtDuration(l.duration);
  return (
    <Pressable
      onPress={() => router.push(`/lesson/${l.id}`)}
      accessibilityRole="button"
      accessibilityLabel={lessonLabel(l, p, t)}
      style={({ pressed }) => ({ width, gap: 6, opacity: pressed ? 0.7 : 1 })}
    >
      <View style={{ borderRadius: 10, overflow: "hidden" }}>
        <Image source={thumb(l.videoId, "mq", l.coverUrl)} alt="" style={{ width: "100%", aspectRatio: 16 / 9, backgroundColor: C.card2 }} contentFit="cover" transition={150} />
        <ProgressBar p={p} dt={dt} />
        <View style={{ position: "absolute", right: 4, top: 4 }}>{l.access !== "locked" && <DownloadButton lesson={l} card />}</View>
      </View>
      <Text style={{ color: C.text, fontWeight: "700", fontSize: 13, lineHeight: 17, minHeight: 34 }} numberOfLines={2}>
        {l.title}
      </Text>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
        {l.ownerId == null && <LevelBadge level={l.level} style={{ paddingHorizontal: 5, paddingVertical: 0 }} />}
        {finished || n > 0 ? (
          <Text style={{ color: finished ? C.okText : C.accentText, fontSize: 12, fontWeight: "700", fontVariant: ["tabular-nums"] }} numberOfLines={1}>
            {finished ? "✓" : ""}
            {n > 0 && n < 100 ? `${finished ? " " : ""}${n}%` : ""}
          </Text>
        ) : !l.published && l.ownerId == null ? (
          <Text style={{ color: C.amber, fontSize: 12, fontWeight: "800", flexShrink: 1 }} numberOfLines={1}>
            {t("lessons.draft")}
          </Text>
        ) : (
          <Text style={{ color: C.muted, fontSize: 12, fontVariant: ["tabular-nums"], flexShrink: 1 }} numberOfLines={1}>
            {dur}
          </Text>
        )}
      </View>
    </Pressable>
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
