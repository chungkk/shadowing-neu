import { Stack, useLocalSearchParams } from "expo-router";
import { useHeaderHeight } from "expo-router/react-navigation";
import { View } from "react-native";
import { MascotLoader } from "@/components/MascotLoader";
import { SentenceResults } from "@/components/SentenceResults";
import { ErrorText } from "@/components/ui";
import { useI18n } from "@/lib/i18n";
import { C } from "@/lib/theme";
import { useSentenceSearch } from "@/lib/useSentenceSearch";

/** Mọi câu có một từ, màn như Shadowing. Mở từ Tra từ hoặc ô tra ở màn Từ vựng: `q` = từ, `at` = câu chạm vào (không có thì phát từ câu đầu) */
export default function SentencesScreen() {
  const { t } = useI18n();
  const headerHeight = useHeaderHeight(); // header trong suốt (iOS) nằm đè lên màn → chừa chỗ
  const params = useLocalSearchParams<{ q: string; at?: string }>();
  const q = (params.q ?? "").trim();
  const { data, error } = useSentenceSearch(q);
  return (
    <View style={{ flex: 1, backgroundColor: C.background, paddingTop: headerHeight }}>
      <Stack.Screen options={{ title: q || t("sent.title") }} />
      {data ? (
        <SentenceResults key={q} q={q} data={data} startAt={params.at} />
      ) : (
        <View style={{ flex: 1, alignItems: "center", justifyContent: "center", padding: 16 }}>{error ? <ErrorText>{error}</ErrorText> : <MascotLoader />}</View>
      )}
    </View>
  );
}
