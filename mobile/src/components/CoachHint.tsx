import { SymbolView, type SFSymbol } from "expo-symbols";
import { View, type ViewStyle } from "react-native";
import { C, R } from "@/lib/theme";
import { useI18n } from "@/lib/i18n";
import { markHintDone, useOnceHint } from "@/lib/onceHint";
import { useNewcomer } from "@/lib/onboarding";
import { Text } from "./Text";

/** Gợi ý trong bài đầu: nghe → gõ → chạm từ → nói. Mỗi việc làm được một lần (dù không đúng thứ tự) thì gợi ý đó tắt hẳn */
export const COACH = { play: "coach-play", type: "coach-type", tap: "dict-tap-word", speak: "coach-speak" } as const;
export const coachDone = (step: keyof typeof COACH) => markHintDone(COACH[step]);

/** Còn cần gợi ý bước này không — chỉ với người mới, người đang dùng app không bao giờ thấy */
export function useCoach(step: keyof typeof COACH): boolean {
  const newcomer = useNewcomer();
  const [pending] = useOnceHint(COACH[step]);
  return !!newcomer && pending;
}

export function CoachLine({ icon, text, style }: { icon: SFSymbol; text: string; style?: ViewStyle }) {
  return (
    <View style={[{ flexDirection: "row", alignItems: "center", gap: 8, paddingVertical: 8, paddingHorizontal: 12, borderRadius: R.md, backgroundColor: C.accentSoft }, style]}>
      <SymbolView name={icon} size={15} tintColor={C.accentText} weight="semibold" />
      <Text style={{ flex: 1, color: C.accentText, fontSize: 14, lineHeight: 19, fontWeight: "700" }}>{text}</Text>
    </View>
  );
}

/** Dải gợi ý ngay trên thanh điều khiển của màn học; mỗi lúc nhiều nhất 1 dòng, đang phát / đang ghi thì ẩn */
export function CoachStrip({ dictation, busy, canType, canTap }: { dictation: boolean; busy: boolean; canType: boolean; canTap: boolean }) {
  const { t } = useI18n();
  const play = useCoach("play");
  const type = useCoach("type");
  const speak = useCoach("speak");
  const tap = useCoach("tap");
  const style: ViewStyle = { width: "100%", maxWidth: 460, alignSelf: "center", marginBottom: 8 };
  if (play) return busy ? null : <CoachLine icon="play.fill" text={t("coach.play")} style={style} />;
  // Chép chính tả: bước chạm từ và nói theo nằm ngay trong thẻ câu (DictationPanel, khối Luyện nói)
  if (dictation) return type && canType ? <CoachLine icon="keyboard" text={t("coach.type")} style={style} /> : null;
  if (busy) return null;
  if (speak) return <CoachLine icon="mic.fill" text={t("coach.speak")} style={style} />;
  return tap && canTap ? <CoachLine icon="hand.tap.fill" text={t("coach.tap")} style={style} /> : null;
}
