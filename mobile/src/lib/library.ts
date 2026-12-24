import { useFocusEffect } from "expo-router";
import { useCallback, useMemo, useRef, useState } from "react";
import { api, getLessonsVersion, type LessonSummary, type ProgressSummary } from "./api";
import { useAuth } from "./auth";
import { setDueCount } from "./due";
import { useOfflineLessons } from "./offline";
import { mergeProgress, useLocalProgress } from "./progress";
import { flushStudy, localSummaries } from "./study-sync";

const STALE_MS = 5 * 60_000;

type Loaded = { user: number | null; version: number; at: number; lessons: LessonSummary[]; own: LessonSummary[]; progress: ProgressSummary[] | null };
/** Bản tải gần nhất, dùng chung: màn kênh mở ra có bài ngay, không phải tải lại */
let latest: Loaded | null = null;

/** Thư viện bài học + tiến độ: tab Bài học và màn từng kênh. Tự tải lại khi quay về màn mà dữ liệu đã cũ / vừa đổi */
export function useLibrary() {
  const { user } = useAuth();
  const me = user?.id ?? null;
  const [data, setData] = useState<Loaded | null>(() => latest);
  const [error, setError] = useState("");
  const local = useLocalProgress();
  const offline = useOfflineLessons(me);
  const loadSeq = useRef(0);

  const load = useCallback(async () => {
    const seq = ++loadSeq.current;
    const version = getLessonsVersion();
    try {
      const [l, progress, own] = await Promise.all([
        api<{ lessons: LessonSummary[] }>("/lessons?podcast=1"),
        me !== null
          ? api<{ progress: ProgressSummary[] }>("/progress").then(
              (r) => r.progress,
              () => null,
            )
          : null,
        me !== null
          ? api<{ lessons: LessonSummary[] }>("/lessons/own").then(
              (r) => r.lessons,
              () => null,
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
      // Riêng tiến độ / bài riêng tải lỗi → giữ bản trước của cùng tài khoản, và at = 0 để lần quay lại màn sau tải lại
      const kept = latest?.user === me ? latest : null;
      const partial = own === null || (me !== null && progress === null);
      latest = { user: me, version, at: partial ? 0 : Date.now(), lessons: l.lessons, own: own ?? kept?.own ?? [], progress: progress ?? kept?.progress ?? (me === null ? null : []) };
      setData(latest);
      setError(""); // chỉ xoá khi tải được: đang thử lại lúc mất mạng thì bài đã tải về vẫn hiện
      void flushStudy(); // vừa có mạng → gửi nốt phần học lúc mất mạng
    } catch (e) {
      if (seq === loadSeq.current) setError((e as Error).message);
    }
  }, [me]);

  useFocusEffect(
    useCallback(() => {
      const fresh = latest && latest.user === me && latest.version === getLessonsVersion() && Date.now() - latest.at <= STALE_MS;
      if (fresh) {
        setData(latest); // màn khác vừa tải lại
        setError("");
      } else void load();
    }, [load, me]),
  );

  const mine = data?.user === me ? data : null;
  const lessons = data?.lessons ?? null;
  const ownLessons = useMemo(() => mine?.own ?? [], [mine]);
  const progress = useMemo(() => mergeProgress(mine?.progress ?? [], me ?? undefined, local), [mine, me, local]);
  // Mở app lúc không có mạng: chưa có danh sách tiến độ từ server → thêm bản giữ trên máy
  const progressOf = useMemo(
    () => new Map([...(me === null || mine ? [] : localSummaries(me)), ...progress].map((p) => [p.source, p])),
    [me, mine, progress],
  );
  // Mất mạng, chưa tải được thư viện → vẫn hiện các bài đã tải về máy (thẻ có dấu đã tải)
  const all = useMemo(() => lessons ?? offline.lessons, [lessons, offline.lessons]);

  // Khách: không có tiến độ trên server. Có tài khoản: đã tải đủ (at = 0 là tải thiếu)
  const progressReady = me === null || (!!mine && mine.at > 0);

  return { lessons, all, ownLessons, progressOf, progressReady, error, load };
}
