import { useFocusEffect } from "expo-router";
import { useCallback, useMemo, useRef, useState } from "react";
import { api, getLessonsVersion, type LessonSummary, type OwnStatus, type ProgressSummary } from "./api";
import type { LockInfo } from "@shared/lesson-lock";
import { useAuth } from "./auth";
import { setDueCount } from "./due";
import { readSavedLibrary, saveLibrary } from "./library-cache";
import { useOfflineLessons } from "./offline";
import { mergeProgress, useLocalProgress } from "./progress";
import { flushStudy, localSummaries } from "./study-sync";

const STALE_MS = 5 * 60_000;

type Loaded = { user: number | null; version: number; at: number; lessons: LessonSummary[]; own: LessonSummary[]; progress: ProgressSummary[] | null; picksLeft?: number; ownStatus?: OwnStatus };
/** Bản tải gần nhất, dùng chung: màn kênh mở ra có bài ngay, không phải tải lại */
let latest: Loaded | null = null;

/** Thư viện bài học + tiến độ: tab Bài học và màn từng kênh. Tự tải lại khi quay về màn mà dữ liệu đã cũ / vừa đổi */
export function useLibrary() {
  const { user, ready } = useAuth();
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
        api<{ lessons: LessonSummary[]; lock?: LockInfo }>("/lessons?podcast=1"),
        me !== null
          ? api<{ progress: ProgressSummary[] }>("/progress").then(
              (r) => r.progress,
              () => null,
            )
          : null,
        me !== null
          ? api<{ lessons: LessonSummary[] } & OwnStatus>("/lessons/own").then(
              (r) => r,
              () => null,
            )
          : undefined,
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
      latest = { user: me, version, at: partial ? 0 : Date.now(), lessons: l.lessons, own: own?.lessons ?? kept?.own ?? [], progress: progress ?? kept?.progress ?? (me === null ? null : []), picksLeft: l.lock?.picksLeft ?? 0, ownStatus: own ? { pending: own.pending, price: own.price, points: own.points } : kept?.ownStatus };
      setData(latest);
      if (!partial) saveLibrary(latest);
      setError(""); // chỉ xoá khi tải được: đang thử lại lúc mất mạng thì bài đã tải về vẫn hiện
      void flushStudy(); // vừa có mạng → gửi nốt phần học lúc mất mạng
    } catch (e) {
      if (seq === loadSeq.current) setError((e as Error).message);
    }
  }, [me]);

  useFocusEffect(
    useCallback(() => {
      if (!ready) return; // chưa biết tài khoản: tải lúc này sẽ ra danh sách của khách (bài nào cũng khoá)
      const fresh = latest && latest.user === me && latest.version === getLessonsVersion() && Date.now() - latest.at <= STALE_MS;
      if (fresh) {
        setData(latest); // màn khác vừa tải lại
        setError("");
      } else void load();
    }, [load, me, ready]),
  );

  // Vừa mở app, bản mới chưa tải xong → dùng danh sách lần trước giữ trên máy
  const loaded = data?.user === me ? data : null;
  const saved = useMemo(() => (loaded || !ready ? null : readSavedLibrary(me)), [loaded, ready, me]);
  const mine = loaded ?? saved;
  const lessons = (mine ?? data)?.lessons ?? null;
  const ownLessons = useMemo(() => mine?.own ?? [], [mine]);
  const progress = useMemo(() => mergeProgress(mine?.progress ?? [], me ?? undefined, local), [mine, me, local]);
  // Chưa có tiến độ mới từ server (vừa mở app, mất mạng) → thêm bản giữ trên máy, bài nào bản nào mới hơn thì lấy
  const progressOf = useMemo(() => {
    if (me === null || loaded) return new Map(progress.map((p) => [p.source, p]));
    const map = new Map<string, ProgressSummary>();
    for (const p of [...progress, ...localSummaries(me)].sort((a, b) => b.updatedAt - a.updatedAt)) if (!map.has(p.source)) map.set(p.source, p);
    return map;
  }, [me, loaded, progress]);
  // Chỉ khi tải lỗi (mất mạng) mới thu về các bài đã tải về máy (thẻ có dấu đã tải). Đang tải thì không: mở app nào cũng nháy qua danh sách này
  const all = useMemo(() => {
    if (loaded || !error) return lessons ?? [];
    return offline.lessons.length ? offline.lessons : (lessons ?? []);
  }, [loaded, error, lessons, offline.lessons]);

  // Khách: không có tiến độ trên server. Có tài khoản: đã tải đủ (at = 0 là tải thiếu)
  const progressReady = me === null || (!!loaded && loaded.at > 0);

  // Số bài còn được chọn miễn phí vào thư viện — chỉ tin bản vừa tải
  const picksLeft = loaded?.picksLeft ?? 0;

  // Bài riêng đang làm + giá tạo bài — như picksLeft, chỉ tin bản vừa tải
  const ownStatus = loaded?.ownStatus;

  return { lessons, all, ownLessons, ownStatus, progressOf, progressReady, picksLeft, error, load };
}
