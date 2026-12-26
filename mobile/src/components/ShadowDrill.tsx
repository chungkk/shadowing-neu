import { SymbolView, type SFSymbol } from "expo-symbols";
import { useCallback, useEffect, useRef, useState, type ComponentRef, type ReactNode } from "react";
import { AccessibilityInfo, Pressable, ScrollView, View } from "react-native";
import { pickShadow, SHADOW_PICK_COUNT } from "@shared/shadow-pick";
import type { Segment } from "@shared/subtitles";
import { haptic } from "@/lib/haptics";
import { useI18n } from "@/lib/i18n";
import { speechPassed, type SpeechCheck } from "@/lib/speech-check";
import { C, R, alpha } from "@/lib/theme";
import { Mascot } from "./Mascot";
import { Text } from "./Text";
import { Button, Label } from "./ui";

/** done: hết câu · stopped: người học / màn dừng · blocked: chưa thấy chạy (quảng cáo, mạng chậm) — lượt phát vẫn còn hiệu lực */
export type DrillPlayEvent = "done" | "stopped" | "blocked";
export type SpeakCheck = { loading: true } | { result: SpeechCheck } | { error: string };

type Step = 1 | 2 | 3 | 4;
const STEPS: readonly Step[] = [1, 2, 3, 4];
const PLAYS: Record<Step, number> = { 1: 1, 2: 3, 3: 2, 4: 0 };
const GAP_MS = 700; // nghỉ lấy hơi giữa 2 lần phát
const SLOW = 0.75;

/**
 * Shadowing › "Luyện 5 câu" (giống web, src/components/ShadowDrill): app chọn vài câu trong bài, mỗi câu qua 4 bước —
 * nghe hiểu → nhìn chữ nói cùng lúc → ẩn chữ nói cùng lúc → tự nói lại (chỉ bước này ghi âm và chấm).
 * Phát, ghi âm và chấm nói là của Player; ở đây chỉ giữ lượt luyện. Không đụng câu đang chép, Exp hay luật xong bài.
 */
export function ShadowDrill({
  segments,
  loggedIn,
  ready,
  starred,
  hard,
  avoid,
  scope,
  dictLabel,
  bottomInset,
  scale = 1,
  mediaError,
  translations,
  translationError,
  requestTranslations,
  renderText,
  renderStar,
  renderSpeech,
  play,
  pause,
  recording,
  recordings,
  checks,
  onRecord,
  onPlayMine,
  onRescore,
  onClearSpeech,
  onCover,
  onExit,
}: {
  segments: Segment[];
  loggedIn: boolean;
  ready: boolean; // đã tải xong tiến độ (câu khó lúc chép được ưu tiên chọn)
  starred: ReadonlySet<number>;
  hard: readonly number[]; // câu phải bấm xem từ lúc chép, khó nhất trước
  avoid?: ReadonlySet<number>; // câu chưa chép — luyện nói sẽ lộ đáp án, chỉ lấy khi thiếu câu
  scope: { name: string; ids: number[] } | null; // chỉ luyện trong 1 đoạn vừa chép xong
  dictLabel?: string; // chữ trên nút quay lại Chính tả / cả bài
  bottomInset: number;
  scale?: number;
  mediaError?: string;
  translations: Record<string, string>; // câu gốc → bản dịch ("" = không dịch được)
  translationError: string;
  requestTranslations: (texts: string[]) => void;
  renderText: (i: number, size: number) => ReactNode;
  renderStar?: (i: number) => ReactNode;
  renderSpeech: (i: number) => ReactNode; // chữ máy đang nghe / kết quả chấm
  play: (i: number, rate: number, onEvent: (e: DrillPlayEvent) => void) => boolean;
  pause: () => void;
  recording: boolean;
  recordings: Record<number, string>;
  checks: Record<number, SpeakCheck>;
  onRecord: (i: number) => void; // bấm để ghi, bấm nữa để dừng
  onPlayMine: (i: number) => void;
  onRescore: (i: number) => void;
  onClearSpeech: (ids: number[]) => void;
  onCover: (cover: boolean) => void; // che hình (vẫn có tiếng): nhiều video in sẵn phụ đề trong hình
  onExit: () => void;
}) {
  const { t } = useI18n();
  const [picks, setPicks] = useState<number[] | null>(null); // null = chưa bắt đầu
  const [used, setUsed] = useState<number[]>([]);
  const [pos, setPos] = useState(0);
  const [step, setStep] = useState<Step>(1);
  const [finished, setFinished] = useState(false);
  const [kept, setKept] = useState<ReadonlySet<number>>(new Set()); // tự đánh giá "Nói được" / đã đạt ở lần ghi trước
  const [slow, setSlow] = useState(false);
  const [running, setRunning] = useState(false);
  const [plays, setPlays] = useState(0);
  const [heard, setHeard] = useState(false); // đã phát đủ số lần của bước này
  const [blocked, setBlocked] = useState(false);
  const [shown, setShown] = useState(false); // bước 4: bấm "Xem câu"

  const runRef = useRef(0); // lượt phát hiện tại — sự kiện của lượt cũ thì bỏ
  const gapRef = useRef<ReturnType<typeof setTimeout>>(undefined);
  const scrollRef = useRef<ComponentRef<typeof ScrollView>>(null);
  const z = (n: number) => Math.round(n * scale);

  const seg = picks?.[pos];
  const current = seg === undefined ? undefined : segments[seg];
  const autoPassed = (i: number) => {
    const c = checks[i];
    return !!c && "result" in c && speechPassed(c.result);
  };
  const isPassed = (i: number) => kept.has(i) || autoPassed(i);
  const keep = (i: number, ok: boolean) =>
    setKept((s) => {
      const n = new Set(s);
      if (ok) n.add(i);
      else n.delete(i);
      return n;
    });

  const dropRun = useCallback(() => {
    runRef.current++;
    clearTimeout(gapRef.current);
  }, []);
  const stopRun = () => {
    dropRun();
    pause();
    setRunning(false);
    setBlocked(false);
  };
  /** Phát câu `i` liên tiếp `count` lần, nghỉ một nhịp giữa các lần */
  const run = (i: number, count: number, rate: number) => {
    dropRun();
    const id = runRef.current;
    setPlays(0);
    setBlocked(false);
    const once = (k: number) => {
      const ok = play(i, rate, (e) => {
        if (id !== runRef.current) return;
        if (e === "blocked") return setBlocked(true);
        setBlocked(false);
        if (e === "stopped") return setRunning(false);
        setPlays(k + 1);
        if (k + 1 < count) gapRef.current = setTimeout(() => once(k + 1), GAP_MS);
        else {
          setRunning(false);
          setHeard(true);
        }
      });
      setRunning(ok);
    };
    once(0);
  };

  /** Xoá bản ghi cũ của câu để nói lại; câu đã đạt thì vẫn tính là đạt */
  const clearAttempt = (i: number) => {
    if (autoPassed(i)) keep(i, true);
    onClearSpeech([i]);
    setShown(false);
  };

  /** Vào bước `s` của câu thứ `p`. Bước 2, 3 của câu đầu chờ bấm phát để kịp đọc hướng dẫn; các câu sau tự phát */
  const enter = (list: number[], p: number, s: Step) => {
    stopRun();
    if (s === 4) clearAttempt(list[p]);
    setPos(p);
    setStep(s);
    setPlays(0);
    setHeard(false);
    if (s === 1) setSlow(false);
    if (s === 1 || (s < 4 && p > 0)) run(list[p], PLAYS[s], 1);
    scrollRef.current?.scrollTo({ y: 0, animated: false });
    AccessibilityInfo.announceForAccessibility(`${t("drill.step", { n: s })}: ${t(`drill.title${s}`)}`);
  };

  const begin = (list: number[]) => {
    setPicks(list);
    setFinished(false);
    setKept(new Set());
    if (!list.length) return;
    onClearSpeech(list);
    setUsed((u) => [...u.filter((i) => !list.includes(i)), ...list]);
    requestTranslations(list.map((i) => segments[i].text));
    enter(list, 0, 1);
  };
  const beginNew = () => begin(pickShadow(segments, { starred, hard, avoid, within: scope?.ids, exclude: used }));

  const next = () => {
    if (!picks) return;
    if (step < 4) return enter(picks, pos, (step + 1) as Step);
    if (pos + 1 < picks.length) return enter(picks, pos + 1, 1);
    stopRun();
    setFinished(true);
    haptic.success();
    scrollRef.current?.scrollTo({ y: 0, animated: false });
  };

  const toggleRun = () => {
    if (seg === undefined || recording) return;
    if (running) stopRun();
    else run(seg, PLAYS[step] || 1, step === 2 && slow ? SLOW : 1);
  };
  const toggleRecord = () => {
    if (seg === undefined) return;
    if (!recording) {
      stopRun();
      clearAttempt(seg);
    }
    onRecord(seg);
  };

  useEffect(() => dropRun, [dropRun]);

  // Quên bấm dừng → tự dừng ghi sau khoảng 3 lần độ dài câu
  const onRecordRef = useRef(onRecord);
  useEffect(() => {
    onRecordRef.current = onRecord;
  });
  const limitMs = current ? Math.min(30, 3 * (current.end - current.start) + 4) * 1000 : 0;
  useEffect(() => {
    if (!recording || seg === undefined || !limitMs) return;
    const id = setTimeout(() => onRecordRef.current(seg), limitMs);
    return () => clearTimeout(id);
  }, [recording, seg, limitMs]);

  const recorded = seg !== undefined && !!recordings[seg];
  const textVisible = step < 3 || (step === 4 && (shown || recorded));
  // Bước 3, 4: che hình khi chữ đang ẩn; video chưa chạy thì mở ra để người học thấy quảng cáo / bấm phát
  const cover = !!picks?.length && !finished && !textVisible && !blocked;
  useEffect(() => {
    onCover(cover);
    return () => onCover(false);
  }, [cover, onCover]);

  // Chấm xong → cuộn tới kết quả (màn nhỏ / đang hiện video thì nó nằm dưới mép màn hình)
  const scored = seg !== undefined && step === 4 && !finished && !!checks[seg] && !("loading" in checks[seg]);
  useEffect(() => {
    if (!scored) return;
    const id = setTimeout(() => scrollRef.current?.scrollToEnd({ animated: true }), 150);
    return () => clearTimeout(id);
  }, [scored]);

  const page = (children: ReactNode, { center = false, footer }: { center?: boolean; footer?: ReactNode } = {}) => (
    <View style={{ flex: 1 }}>
      <ScrollView
        ref={scrollRef}
        style={{ flex: 1 }}
        contentContainerStyle={{ flexGrow: 1, justifyContent: center ? "center" : "flex-start", paddingHorizontal: 16, paddingTop: 12, paddingBottom: footer ? 16 : bottomInset + 20 }}
      >
        <View style={{ width: "100%", maxWidth: 640, alignSelf: "center", gap: 14 }}>{children}</View>
      </ScrollView>
      {/* Nút đi tiếp ghim ở đáy: câu dài / đang hiện video vẫn luôn bấm được */}
      {footer && (
        <View style={{ paddingHorizontal: 16, paddingTop: 10, paddingBottom: Math.max(bottomInset, 12), borderTopWidth: 1, borderTopColor: C.line, backgroundColor: C.background }}>
          <View style={{ width: "100%", maxWidth: 640, alignSelf: "center", flexDirection: "row", gap: 8 }}>{footer}</View>
        </View>
      )}
    </View>
  );
  const icon = (name: SFSymbol, color: string = C.text) => <SymbolView name={name} size={16} tintColor={color} weight="semibold" />;

  // ---- Chưa bắt đầu / bài không có câu nói được ----
  if (!picks?.length) {
    const hasHard = (scope ? scope.ids : segments.map((_, i) => i)).some((i) => hard.includes(i));
    return page(
      <View style={{ alignItems: "center", gap: 14 }}>
        <Mascot size={88} animated />
        <Text style={{ color: C.text, fontSize: z(20), fontWeight: "800", textAlign: "center" }}>
          {scope ? t("drill.scopeTitle", { s: scope.name }) : t("drill.title", { n: SHADOW_PICK_COUNT })}
        </Text>
        <Text style={{ color: C.muted, fontSize: z(15), lineHeight: z(22), textAlign: "center" }}>
          {picks ? t("drill.empty") : `${hasHard ? `${t("drill.introHard")} ` : ""}${t("drill.intro")}`}
        </Text>
        {!picks && (
          <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
            {icon("headphones", C.muted)}
            <Text style={{ color: C.muted, fontSize: 13 }}>{t("drill.headphones")}</Text>
          </View>
        )}
        <Button
          title={picks ? (dictLabel ?? t("player.goBack")) : t("drill.start")}
          variant="primary"
          disabled={!picks && !ready}
          onPress={picks ? onExit : beginNew}
          style={{ alignSelf: "stretch" }}
        />
      </View>,
      { center: true },
    );
  }

  // ---- Xong lượt ----
  if (finished) {
    const pending = (i: number) => !!checks[i] && "loading" in checks[i];
    const weak = picks.filter((i) => !isPassed(i) && !pending(i));
    const more = pickShadow(segments, { avoid, within: scope?.ids, exclude: used }).some((i) => !used.includes(i));
    return page(
      <>
        <View style={{ alignItems: "center", gap: 6 }}>
          <Mascot size={88} animated />
          <Text style={{ color: C.text, fontSize: z(20), fontWeight: "800" }}>{t("drill.done", { n: picks.length })}</Text>
          <Text style={{ color: C.muted, fontSize: z(15) }}>{t("drill.doneScore", { c: picks.filter(isPassed).length, n: picks.length })}</Text>
        </View>
        <View style={{ gap: 8 }}>
          {picks.map((i) => {
            const ok = isPassed(i);
            const label = pending(i) ? t("player.speechChecking") : ok ? t("drill.rateOk") : t("drill.again");
            return (
              <View key={i} style={{ flexDirection: "row", alignItems: "flex-start", gap: 10, padding: 12, borderRadius: R.md, borderWidth: 1, borderColor: C.line, backgroundColor: C.card }}>
                <View accessible accessibilityLabel={label} style={{ paddingTop: 2 }}>
                  {icon(pending(i) ? "hourglass" : ok ? "checkmark.circle.fill" : "arrow.counterclockwise", pending(i) ? C.muted : ok ? C.okText : C.amber)}
                </View>
                <Text style={{ flex: 1, color: C.text, fontSize: z(15), lineHeight: z(21) }}>{segments[i].text}</Text>
                {renderStar?.(i)}
              </View>
            );
          })}
        </View>
        <View style={{ gap: 8 }}>
          {weak.length > 0 && <Button title={t("drill.redo", { n: weak.length })} variant="primary" onPress={() => begin(weak)} />}
          {more && <Button title={t("drill.more")} variant={weak.length || scope ? "plain" : "primary"} onPress={beginNew} />}
          {!!dictLabel && <Button title={dictLabel} variant={!weak.length && (scope || !more) ? "primary" : "plain"} onPress={onExit} />}
        </View>
      </>,
    );
  }

  if (!current || seg === undefined) return null;
  const check = checks[seg];
  const meaning = translations[current.text];
  const noMeaning = meaning === "" || (meaning === undefined && !!translationError);
  const waiting = !!check && "loading" in check;
  // Máy không chấm được (khách, lỗi mạng, hết lượt) hoặc chấm chưa đạt — máy hay nghe nhầm tên riêng → người học tự đánh giá
  const failed = !!check && "result" in check && !speechPassed(check.result);
  const selfRate = step === 4 && recorded && !recording && (!loggedIn || failed || (!!check && "error" in check));
  const enough = step === 4 ? recorded && !waiting && !recording : heard;
  const okNow = isPassed(seg);
  const total = PLAYS[step];

  return page(
    <>
      <View style={{ gap: 8 }}>
        <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
          <Text style={{ color: C.text, fontSize: 13, fontWeight: "700", fontVariant: ["tabular-nums"] }}>{t("player.roundOf", { i: pos + 1, n: picks.length })}</Text>
          <Label>{t("drill.step", { n: step })}</Label>
        </View>
        <View style={{ flexDirection: "row", gap: 4 }} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
          {STEPS.map((s) => (
            <View key={s} style={{ flex: 1, height: 5, borderRadius: 3, backgroundColor: s <= step ? C.accent : C.card2 }} />
          ))}
        </View>
      </View>

      <View style={{ gap: 3 }}>
        <Text accessibilityRole="header" style={{ color: C.text, fontSize: z(18), fontWeight: "800" }}>
          {t(`drill.title${step}`)}
        </Text>
        <Text style={{ color: C.muted, fontSize: z(14), lineHeight: z(20) }}>{t(`drill.hint${step}`)}</Text>
      </View>

      <View style={{ minHeight: 120, justifyContent: "center", gap: 10, padding: 16, borderRadius: R.lg, borderWidth: 1, borderColor: recording ? alpha(C.red, 0.55) : C.line, backgroundColor: C.card }}>
        {textVisible ? (
          <View style={{ flexDirection: "row", alignItems: "flex-start", gap: 10 }}>
            <View style={{ flex: 1 }}>{renderText(seg, z(21))}</View>
            {renderStar?.(seg)}
          </View>
        ) : (
          step === 3 && (
            <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
              {icon("eye.slash", C.muted)}
              <Text style={{ color: C.muted, fontSize: z(15), fontWeight: "600" }}>{t("drill.hidden")}</Text>
            </View>
          )
        )}
        {step !== 2 &&
          (meaning ? (
            <Text style={step === 4 && !textVisible ? { color: C.text, fontSize: z(18), lineHeight: z(26), fontWeight: "700" } : { color: C.muted, fontSize: z(15), lineHeight: z(22) }}>{meaning}</Text>
          ) : noMeaning ? (
            <View style={{ gap: 4, alignItems: "flex-start" }}>
              <Text style={{ color: C.muted, fontSize: z(14), lineHeight: z(20) }}>
                {t("drill.noMeaning")}
                {step === 4 && !textVisible && ` ${t("drill.firstWords", { s: current.text.split(/\s+/).slice(0, 2).join(" ") })}`}
              </Text>
              {meaning === undefined && (
                <Pressable onPress={() => requestTranslations(picks.map((i) => segments[i].text))} hitSlop={10} accessibilityRole="button">
                  <Text style={{ color: C.accentText, fontSize: 14, fontWeight: "700" }}>{t("retry")}</Text>
                </Pressable>
              )}
            </View>
          ) : (
            <Text style={{ color: C.muted, fontSize: z(14) }}>{t("player.translating")}</Text>
          ))}
      </View>

      {(blocked || !!mediaError) && (
        <View style={{ padding: 12, borderRadius: R.md, backgroundColor: C.goldSoft }}>
          <Text style={{ color: C.text, fontSize: 14, lineHeight: 20 }}>{mediaError || t("drill.blocked")}</Text>
        </View>
      )}

      {step < 4 ? (
        <View style={{ flexDirection: "row", gap: 8 }}>
          <Button
            title={running ? (total > 1 ? t("drill.stopOf", { i: Math.min(plays + 1, total), n: total }) : t("drill.stop")) : heard || plays ? t("drill.replay") : total > 1 ? t("drill.playN", { n: total }) : t("drill.play")}
            icon={icon(running ? "pause.fill" : heard || plays ? "arrow.counterclockwise" : "play.fill", enough ? C.accentText : C.onAccent)}
            variant={enough ? "soft" : "primary"}
            onPress={toggleRun}
            style={{ flex: 1 }}
          />
          {step === 2 && (
            <Button
              title={`${SLOW}×`}
              icon={icon("tortoise.fill", slow ? C.accentText : C.text)}
              variant={slow ? "soft" : "plain"}
              onPress={() => {
                setSlow(!slow);
                if (running) run(seg, total, slow ? 1 : SLOW);
              }}
            />
          )}
        </View>
      ) : (
        <View style={{ gap: 10 }}>
          <View style={{ flexDirection: "row", gap: 8 }}>
            <Button
              title={recording ? t("drill.recStop") : recorded ? t("drill.recAgain") : t("drill.rec")}
              icon={icon(recording ? "stop.fill" : "mic.fill", recording ? "#ffffff" : recorded ? C.text : C.onAccent)}
              variant={recording ? "red" : recorded ? "plain" : "primary"}
              disabled={waiting}
              onPress={toggleRecord}
              style={{ flex: 1 }}
            />
            {!recorded && !recording && <Button title={shown ? t("drill.hideText") : t("drill.showText")} icon={icon(shown ? "eye.slash" : "eye")} onPress={() => setShown(!shown)} />}
          </View>
          {recorded && !recording && (
            <View style={{ flexDirection: "row", gap: 8 }}>
              <Button title={running ? t("drill.stop") : t("drill.original")} icon={icon(running ? "pause.fill" : "play.fill")} onPress={toggleRun} style={{ flex: 1 }} />
              <Button
                title={t("dict.myVoice")}
                icon={icon("speaker.wave.2.fill")}
                onPress={() => {
                  stopRun();
                  onPlayMine(seg);
                }}
                style={{ flex: 1 }}
              />
            </View>
          )}
          {renderSpeech(seg)}
          {selfRate && (
            <View style={{ gap: 10, padding: 12, borderRadius: R.md, backgroundColor: C.card2 }}>
              <Text style={{ color: C.muted, fontSize: 14, lineHeight: 20 }}>{failed ? t("drill.rateFailed") : loggedIn ? t("drill.rateSelf") : t("drill.rateGuest")}</Text>
              <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
                <Button title={t("drill.rateOk")} variant={okNow ? "soft" : "plain"} onPress={() => keep(seg, true)} />
                <Button title={t("drill.rateNo")} variant={okNow ? "plain" : "soft"} onPress={() => keep(seg, false)} />
                {loggedIn && !failed && <Button title={t("drill.rescore")} onPress={() => onRescore(seg)} />}
              </View>
            </View>
          )}
        </View>
      )}
    </>,
    {
      footer: (
        <>
          {step > 1 && (
            <Pressable
              onPress={() => enter(picks, pos, (step - 1) as Step)}
              disabled={recording}
              accessibilityRole="button"
              accessibilityLabel={t("drill.back")}
              style={({ pressed }) => ({ width: 50, minHeight: 50, borderRadius: R.md, borderWidth: 1, borderColor: C.border, backgroundColor: C.card, alignItems: "center", justifyContent: "center", opacity: recording ? 0.4 : pressed ? 0.7 : 1 })}
            >
              {icon("chevron.left")}
            </Pressable>
          )}
          <Button
            title={step === 1 ? t("drill.next1") : step < 4 ? t("drill.nextStep") : !recorded ? t("drill.skip") : pos + 1 < picks.length ? t("drill.nextSentence") : t("drill.result")}
            variant={enough ? "primary" : "plain"}
            disabled={recording}
            onPress={next}
            style={{ flex: 1 }}
          />
        </>
      ),
    },
  );
}
