import { Stack, useLocalSearchParams } from "expo-router";
import { useHeaderHeight } from "expo-router/react-navigation";
import { View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { MascotLoader } from "@/components/MascotLoader";
import { SentenceResults } from "@/components/SentenceResults";
import { ErrorText } from "@/components/ui";
import { useI18n } from "@/lib/i18n";
import { C } from "@/lib/theme";
import { useSentenceSearch } from "@/lib/useSentenceSearch";

/** Tra câu, mở từ ô tra ở màn Từ vựng: `q` = từ khoá, `at` = câu chạm vào (không có thì phát từ câu đầu) */
export default function SentencesScreen() {
  const { t } = useI18n();
  const headerHeight = useHeaderHeight(); // header trong suốt (iOS) nằm đè lên màn → chừa chỗ
  const params = useLocalSearchParams<{ q: string; at?: string }>();
  const q = (params.q ?? "").trim();
  const { data, error } = useSentenceSearch(q);
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: C.background, paddingTop: headerHeight }} edges={["bottom"]}>
      <Stack.Screen options={{ title: data ? `${data.word} · ${t("sent.n", { n: data.sentences })}` : q || t("sent.title") }} />
      {!data ? (
        <View style={{ flex: 1, alignItems: "center", justifyContent: "center", padding: 16 }}>{error ? <ErrorText>{error}</ErrorText> : <MascotLoader />}</View>
      ) : (
        <SentenceResults key={q} q={q} data={data} startAt={params.at} autoPlay />
      )}
    </SafeAreaView>
  );
}
