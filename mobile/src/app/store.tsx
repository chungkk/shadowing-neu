import { Stack } from "expo-router";
import { LessonStore } from "@/components/LessonStore";
import { useI18n } from "@/lib/i18n";

/** Kho bài (mở từ nút "Thêm bài" của thư viện) */
export default function StoreScreen() {
  const { t } = useI18n();
  return (
    <>
      <Stack.Screen options={{ title: t("library.store") }} />
      <LessonStore />
    </>
  );
}
