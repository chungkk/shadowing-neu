"use client";

import { useActionState, useEffect, useMemo, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Headphones, Pause, Play, RotateCcw, TriangleAlert } from "lucide-react";
import { slugify } from "@/lib/slug";
import { formatTime, keepWordTimings, mergeIntoSentences, parseFixedSrt, parseSubtitleFile, toSrt, type Segment } from "@/lib/subtitles";
import { extractVideoId } from "@/lib/youtube-id";
import { checkWithFile, fetchPodcastSubtitles, fetchSubtitles, lookupPodcastEpisodes, saveLesson, type FetchResult, type PodcastEpisodeOption, type PodcastRef } from "./actions";
import { PODCAST_FALLBACK_THUMB } from "@/lib/media";
import { LessonPreviewPanel, useLessonPreview } from "./LessonPreview";
import { Button, ButtonLink } from "@/components/ui/Button";
import SrtTimingEditor from "./SrtTimingEditor";
import PolishButton from "./PolishButton";
import SubCheckPanel from "./SubCheckPanel";
import type { SubCheck, SubFix } from "@/lib/sub-check";
import { swapText } from "@/lib/sub-compare";
import { trackKey, WHISPER_KEY } from "@/lib/track-key";

const LEVELS = ["A1", "A2", "B1", "B2", "C1", "C2"];

export type LessonFormValues = {
  id?: number;
  url: string;
  title: string;
  slug?: string;
  description: string;
  level: string;
  published: boolean;
  adding?: boolean; // bài đang thêm: chưa hiện, xong thì tự hiện
  srt: string;
  segments?: Segment[];
  fixed?: boolean; // các dòng là câu admin đã cố định
  keepLines?: boolean; // mỗi dòng SRT = 1 câu
  podcast?: PodcastRef | null; // bài podcast đang sửa
  checks?: SubCheck[]; // chỗ đã tự sửa / chưa chắc của lượt hoàn thiện chạy ngầm
  polish?: "waiting" | "done" | "none";
  marks?: number; // số từ được chỉnh dấu câu / chữ hoa
};

const fmtDuration = (sec: number | null) => (sec ? `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, "0")}` : "");
const fmtDate = (ms: number | null) => (ms ? new Date(ms).toLocaleDateString("vi-VN") : "");

type Props = { initial?: LessonFormValues; presetUrl?: string; presetGuid?: string; backTo?: string };

/**
 * presetUrl: bài mới từ trang kênh YouTube — điền sẵn link và tự lấy phụ đề khi mở.
 * cacheComponents bật → Next giữ state trang cũ (React Activity): mở lại /admin/new?v=… sẽ còn dữ liệu bài trước
 * và không tự lấy phụ đề. Key theo video + bfcacheId → mỗi lần bấm link là form mới; Back/Forward vẫn giữ bản đang soạn.
 */
export default function LessonForm(props: Props) {
  const { bfcacheId } = useRouter();
  return <LessonFormInner key={`${bfcacheId}:${props.initial?.id ?? ""}:${props.presetUrl ?? ""}:${props.presetGuid ?? ""}`} {...props} />;
}

function LessonFormInner({ initial, presetUrl, presetGuid, backTo }: Props) {
  const [state, formAction, saving] = useActionState(saveLesson, {});
  const [fetching, startFetch] = useTransition();
  const [url, setUrl] = useState(initial?.url ?? presetUrl ?? "");
  const [title, setTitle] = useState(initial?.title ?? "");
  const [slug, setSlug] = useState(initial?.slug ?? "");
  const [srt, setSrt] = useState(initial?.srt ?? "");
  // Giữ bản gốc (có thời gian từng từ nếu là Whisper / sub tự động YouTube) để tab "Xem theo câu" khớp đúng với lúc người học mở
  const [baseSegments, setBaseSegments] = useState<Segment[]>(initial?.segments ?? []);
  // Đã chỉnh ở thẻ "Chỉnh thời gian" → SRT là đúng các câu người học thấy, lưu kèm dấu cố định (không tự tách / gộp lại)
  const [fixed, setFixed] = useState(initial?.fixed ?? false);
  // Mỗi dòng SRT = 1 câu. Whisper chia câu sẵn → bài mới bật sẵn; bài đã có thì giữ lựa chọn cũ (tiến độ học lưu theo số câu)
  const [keepLines, setKeepLines] = useState(initial?.keepLines ?? false);
  // Bản lúc mở trang / vừa lấy phụ đề → nút "Đặt lại" khi chỉnh thời gian lung tung
  const [snapshot, setSnapshot] = useState({ srt: initial?.srt ?? "", fixed: initial?.fixed ?? false, keepLines: initial?.keepLines ?? false });
  const dirty = srt !== snapshot.srt || fixed !== snapshot.fixed || keepLines !== snapshot.keepLines;
  const resetSubs = () => {
    if (!window.confirm("Bỏ mọi thay đổi phụ đề / thời gian, quay về bản lúc mở trang?")) return;
    setSrt(snapshot.srt);
    setFixed(snapshot.fixed);
    setKeepLines(snapshot.keepLines);
  };
  // Giữ trong state (không dùng defaultValue): React 19 reset form sau khi gửi → lưu lỗi sẽ mất các ô này
  const [level, setLevel] = useState(initial?.level ?? "A1");
  const [description, setDescription] = useState(initial?.description ?? "");
  const [published, setPublished] = useState(initial?.published ?? true);
  // Các câu người học sẽ thấy (giữ thời gian từng từ cho dòng không sửa, giống hệt lúc lưu & phát)
  const counts = useMemo(() => {
    const lines = fixed ? parseFixedSrt(srt) : keepWordTimings(parseSubtitleFile(srt), baseSegments);
    if (!lines.length) return null;
    return {
      lines: lines.length,
      sentences: mergeIntoSentences(keepLines && !fixed ? lines.map((s) => ({ ...s, line: true as const })) : lines.map((s) => ({ ...s, line: undefined }))),
      withWords: lines.filter((s) => s.words?.length).length,
    };
  }, [srt, baseSegments, fixed, keepLines]);
  // Thẻ Chỉnh thời gian làm việc trên đúng các câu người học thấy; sửa lần đầu → SRT thành các câu đó + cố định
  const timingSrt = useMemo(() => (fixed ? srt : toSrt(counts?.sentences ?? [])), [fixed, srt, counts]);
  const changeTiming = (next: string) => {
    setSrt(next);
    setFixed(true);
  };
  const ytId = useMemo(() => extractVideoId(url), [url]);
  // Podcast: link không phải YouTube → "Tải podcast" để chọn tập (RSS / Apple Podcasts / file audio)
  const [podcast, setPodcast] = useState<PodcastRef | null>(initial?.podcast ?? null);
  const [episodes, setEpisodes] = useState<{ feedTitle: string | null; list: PodcastEpisodeOption[] } | null>(null);
  const isPodcastUrl = !ytId && !!url.trim();
  // Khoá nghe thử: id YouTube, hoặc link audio của tập (chỉ cần duy nhất)
  const videoId = ytId ?? (isPodcastUrl && podcast ? `pod:${podcast.audioUrl}` : null);
  const sentences = useMemo(() => counts?.sentences ?? [], [counts]);
  const preview = useLessonPreview(videoId, sentences);
  const sentenceListRef = useRef<HTMLOListElement>(null);
  // Chỉ đổi cách XEM: dữ liệu lưu vẫn là các dòng SRT gốc (người học tự gộp thành câu lúc phát)
  const [view, setView] = useState<"srt" | "sentence" | "timing">("srt");
  const bySentence = view === "sentence";

  useEffect(() => {
    if (!preview.open || !bySentence) return;
    sentenceListRef.current?.querySelector<HTMLElement>('[data-active="true"]')?.scrollIntoView({
      block: "nearest",
      behavior: "smooth",
    });
  }, [preview.open, preview.activeIdx, bySentence]);
  const [info, setInfo] = useState<Extract<FetchResult, { srt: string }> | null>(null);
  const [fetchError, setFetchError] = useState("");
  const [wanted, setWanted] = useState(""); // bản vừa chọn, đang tải → ô chọn hiện đúng mục đó thay vì nhảy về bản cũ

  // Đối chiếu Whisper với phụ đề khác (YouTube: làm sẵn lúc lấy phụ đề · file tải lên: bấm chọn file)
  const [checks, setChecks] = useState<SubCheck[]>(initial?.checks ?? []);
  const [checking, startCheck] = useTransition();
  const checkFile = (file: File | undefined) => {
    if (!file) return;
    startCheck(async () => {
      setFetchError("");
      const lines = keepWordTimings(parseSubtitleFile(srt), baseSegments);
      const res = await checkWithFile(info?.videoId ?? ytId, lines, await file.text(), title);
      if ("error" in res) return setFetchError(res.error);
      setSrt(res.srt);
      setBaseSegments(res.segments);
      setChecks([res.check]);
    });
  };
  const applyDoubt = (f: SubFix) => {
    const next = swapText(parseSubtitleFile(srt), f.time, f.heard, f.now);
    if (next) setSrt(toSrt(next));
    return !!next;
  };

  /** Đưa phụ đề vừa lấy vào form */
  const applySubs = (res: Extract<FetchResult, { srt: string }>) => {
    const lines = initial?.id ? keepLines : res.lang === WHISPER_KEY;
    setInfo(res);
    setSrt(res.srt);
    setFixed(false);
    setKeepLines(lines);
    setSnapshot({ srt: res.srt, fixed: false, keepLines: lines });
    setBaseSegments(res.segments);
    setChecks(res.checks ?? []);
  };

  const load = (lang?: string, ref: PodcastRef | null = podcast) =>
    startFetch(async () => {
      setFetchError("");
      const res = isPodcastUrl && ref ? await fetchPodcastSubtitles(ref, lang) : await fetchSubtitles(url, lang);
      if ("error" in res) return setFetchError(res.error);
      if (res.podcast) setPodcast(res.podcast);
      applySubs(res);
      if (!title || title === info?.title) setTitle(res.title);
    });

  /** Tải danh sách tập. wantGuid (từ trang kênh podcast) → chọn đúng tập đó rồi lấy phụ đề luôn */
  const lookup = (wantGuid?: string) =>
    startFetch(async () => {
      setFetchError("");
      const res = await lookupPodcastEpisodes(url);
      if ("error" in res) return setFetchError(res.error);
      setEpisodes({ feedTitle: res.feedTitle, list: res.episodes });
      // Chọn sẵn tập trong link Apple Podcasts (…?i=…) / từ trang kênh, không có thì tập mới nhất
      const want = wantGuid ?? res.selectedGuid;
      const pick = res.episodes.find((e) => want && e.guid === want) ?? res.episodes[0];
      setPodcast(pick?.ref ?? null);
      setInfo(null);
      if (!wantGuid || !pick) return;
      const sub = await fetchPodcastSubtitles(pick.ref);
      if ("error" in sub) return setFetchError(sub.error);
      if (sub.podcast) setPodcast(sub.podcast);
      applySubs(sub);
      setTitle((t) => t || sub.title);
    });

  const pickEpisode = (guid: string) => {
    const ep = episodes?.list.find((e) => e.guid === guid);
    if (!ep) return;
    setPodcast(ep.ref);
    setInfo(null);
    if (!title || title === podcast?.title || title === info?.title) setTitle("");
  };

  const autoLoaded = useRef(false);
  useEffect(() => {
    if (!presetUrl || autoLoaded.current) return;
    autoLoaded.current = true;
    if (presetGuid) lookup(presetGuid);
    else load();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- chỉ chạy 1 lần khi mở form
  }, [presetUrl]);

  return (
    <form action={formAction} className="flex flex-col gap-4">
      {initial?.id && <input type="hidden" name="id" value={initial.id} />}
      {backTo && <input type="hidden" name="back" value={backTo} />}
      {info?.lang && <input type="hidden" name="track" value={info.lang} />}
      {fixed && <input type="hidden" name="fixed" value="1" />}
      {keepLines && !fixed && <input type="hidden" name="keepLines" value="1" />}
      {isPodcastUrl && podcast && <input type="hidden" name="podcast" value={JSON.stringify(podcast)} />}

      <div className="card flex flex-col gap-3">
        <label className="field text-sm">
          Link YouTube hoặc Podcast
          <div className="flex gap-2 max-sm:flex-col">
            <input
              name="url"
              className="input min-w-0 flex-1 text-foreground"
              placeholder="https://www.youtube.com/watch?v=… · link RSS / Apple Podcasts / file .mp3"
              inputMode="url"
              value={url}
              onChange={(e) => {
                setUrl(e.target.value);
                // Đổi link → tập đã chọn không còn đúng
                setPodcast(null);
                setEpisodes(null);
              }}
              required
            />
            {isPodcastUrl && !podcast ? (
              <Button type="button" className="shrink-0" disabled={fetching} onClick={() => lookup()}>
                <Headphones className="size-4" aria-hidden /> {fetching ? "Đang tải…" : "Tải podcast"}
              </Button>
            ) : (
              <Button type="button" className="shrink-0" disabled={!url || fetching} onClick={() => {
                setWanted("");
                load();
              }}>
                {fetching ? "Đang lấy…" : "Lấy phụ đề"}
              </Button>
            )}
          </div>
        </label>
        {isPodcastUrl && podcast && (
          <div className="surface flex flex-col gap-3 text-sm">
            {episodes && episodes.list.length > 1 && (
              <label className="field">
                Tập podcast{episodes.feedTitle ? ` — ${episodes.feedTitle}` : ""} ({episodes.list.length} tập)
                <select className="input text-foreground" value={podcast.guid ?? ""} onChange={(e) => pickEpisode(e.target.value)} disabled={fetching}>
                  {episodes.list.map((ep) => (
                    <option key={ep.guid} value={ep.guid}>
                      {[ep.title, fmtDate(ep.pubDate), fmtDuration(ep.duration), ep.hasTranscript ? "có transcript" : ""].filter(Boolean).join(" · ")}
                    </option>
                  ))}
                </select>
              </label>
            )}
            <div className="flex items-start gap-3">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={podcast.coverUrl || PODCAST_FALLBACK_THUMB} alt="" className="size-16 shrink-0 rounded-lg border border-line object-cover" />
              <div className="flex min-w-0 flex-1 flex-col gap-1">
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-muted">
                  <Headphones className="size-3.5" aria-hidden /> {podcast.channel || "Podcast"}
                </span>
                <span className="font-semibold text-foreground">{podcast.title}</span>
                <span className="field-hint">
                  {podcast.feedUrl ? "Phụ đề: transcript tiếng Đức trong RSS nếu có, không có thì tạo bằng Whisper." : "Link file audio — phụ đề tạo bằng Whisper."}
                </span>
              </div>
            </div>
            <label className="field">
              Ảnh bìa (link ảnh — để trống dùng ảnh mặc định)
              <input
                className="input text-foreground"
                inputMode="url"
                value={podcast.coverUrl ?? ""}
                onChange={(e) => setPodcast({ ...podcast, coverUrl: e.target.value.trim() || null })}
                placeholder="https://…/cover.jpg"
              />
            </label>
          </div>
        )}
        {fetchError && (
          <p role="alert" className="alert alert-err">
            {fetchError}
          </p>
        )}
        {info && (
          <div className="field-hint flex flex-wrap items-center gap-3">
            {info.tracks.length > 1 && (
              <select className="input py-1.5 text-foreground" value={(fetching && wanted) || info.lang} disabled={fetching} onChange={(e) => {
                setWanted(e.target.value);
                load(e.target.value);
              }}>
                {info.tracks.map((t) => (
                  <option key={trackKey(t)} value={trackKey(t)}>
                    {t.name}
                    {t.auto && !/auto|tự động/i.test(t.name) ? " (tự động)" : ""}
                  </option>
                ))}
              </select>
            )}
            <span className="inline-flex flex-wrap items-center gap-x-1.5">
              {fetching ? "Đang tải phụ đề…" : `${srt.split("-->").length - 1} dòng phụ đề`}
              {info.auto && (
                <span className="inline-flex items-center gap-1 font-semibold text-amber">
                  · <TriangleAlert className="size-3.5" aria-hidden /> sub tự động, nên kiểm tra lại chính tả và dấu câu
                </span>
              )}
            </span>
          </div>
        )}
      </div>

      <div className="card grid gap-4 sm:grid-cols-[1fr_120px]">
        <label className="field text-sm">
          Tiêu đề
          <input
            name="title"
            className="input text-foreground"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder={isPodcastUrl ? "Để trống sẽ lấy tên tập podcast" : "Để trống sẽ lấy tiêu đề video"}
          />
        </label>
        <label className="field text-sm">
          Cấp độ
          <select name="level" value={level} onChange={(e) => setLevel(e.target.value)}>
            {LEVELS.map((l) => (
              <option key={l}>{l}</option>
            ))}
          </select>
        </label>
        <label className="field text-sm sm:col-span-2">
          Đường dẫn (SEO)
          <div className="input-group gap-0">
            <span className="shrink-0 font-semibold text-muted">hallovn.de/tieng-duc/</span>
            <input
              name="slug"
              className="placeholder:text-muted/60"
              value={slug}
              onChange={(e) => setSlug(e.target.value)}
              onBlur={() => setSlug(slugify(slug))}
              placeholder={slugify(title) || "tu-tao-tu-tieu-de"}
            />
          </div>
          <span className="field-hint">
            {initial?.id
              ? "Để trống sẽ tạo lại từ tiêu đề. Đổi đường dẫn thì link cũ (đã chia sẻ / Google đã lưu) sẽ không mở được — chỉ đổi khi thật cần."
              : "Để trống sẽ tự tạo từ tiêu đề (bỏ dấu, nối bằng dấu gạch)."}
          </span>
        </label>
        <label className="field text-sm sm:col-span-2">
          Mô tả / ghi chú cho người học
          <textarea
            name="description"
            rows={3}
            className="input text-foreground"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Từ vựng chính, ngữ pháp, mẹo luyện…"
          />
        </label>
        <label className="check text-sm font-semibold text-foreground">
          <input type="checkbox" name="published" checked={published} onChange={(e) => setPublished(e.target.checked)} />
          {initial?.adding ? "Xong thì tự hiện với người học (bỏ chọn = bản nháp)" : "Đăng công khai (bỏ chọn = bản nháp)"}
        </label>
      </div>

      <div className="field card text-sm">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <label htmlFor="lesson-srt">
            {bySentence
              ? "Phụ đề theo câu — đúng như người học thấy (bấm vào từng câu để nghe thử; muốn sửa thì quay lại SRT)."
              : view === "timing"
                ? fixed
                  ? "Chỉnh thời gian từng câu — câu đã cố định: người học thấy đúng các câu này. Muốn máy tự tách câu lại thì bấm Lấy phụ đề."
                  : "Chỉnh thời gian từng câu, đúng như người học thấy — chỉnh xong các câu được cố định (máy không tự tách / gộp lại)."
                : "Phụ đề (SRT) — sửa trực tiếp nội dung hoặc thời gian nếu cần. Để trống sẽ tự lấy khi lưu."}
          </label>
          {(counts || videoId || dirty) && (
            <div className="flex flex-wrap gap-1.5" role="group" aria-label="Cách xem phụ đề">
              {dirty && (
                <button type="button" className="chip text-xs" title="Bỏ mọi thay đổi phụ đề / thời gian, quay về bản lúc mở trang" onClick={resetSubs}>
                  <RotateCcw className="size-3.5" aria-hidden /> Đặt lại
                </button>
              )}
              {counts && (
                <>
                  <button type="button" className="chip text-xs" aria-pressed={view === "srt"} onClick={() => setView("srt")}>
                    SRT
                  </button>
                  <button type="button" className="chip text-xs" aria-pressed={view === "timing"} onClick={() => setView("timing")}>
                    Chỉnh thời gian
                  </button>
                  <button type="button" className="chip text-xs" aria-pressed={bySentence} onClick={() => setView("sentence")}>
                    Xem theo câu
                  </button>
                </>
              )}
              {videoId && (
                <button
                  type="button"
                  className="chip text-xs"
                  aria-pressed={preview.open}
                  onClick={() => {
                    if (!preview.open && counts && view === "srt") setView("sentence");
                    preview.toggleOpen();
                  }}
                >
                  <Play className="size-3.5" aria-hidden />
                  {preview.open ? "Ẩn nghe thử" : "Nghe thử"}
                </button>
              )}
            </div>
          )}
        </div>
        {preview.open && videoId ? (
          <div className="grid gap-4 xl:grid-cols-[1fr_360px] xl:items-start">
            <div className="order-2 min-w-0 xl:order-1">
              {bySentence && counts ? (
                <>
                  {/* Vẫn gửi SRT gốc khi lưu */}
                  <input type="hidden" name="srt" value={srt} />
                  <ol ref={sentenceListRef} className="input max-h-[30rem] overflow-y-auto p-1 text-foreground">
                    {counts.sentences.map((s, i) => {
                      const isActive = preview.open && preview.activeIdx === i;
                      const isPlaying = isActive && preview.playing;
                      return (
                        <li key={i} data-active={isActive ? "true" : undefined} className="border-b border-line last:border-0">
                          <button
                            type="button"
                            onClick={() => preview.toggleSentence(i)}
                            className={`flex w-full cursor-pointer items-start gap-2.5 rounded-md px-2 py-1.5 text-left transition-colors ${
                              isActive ? "bg-accent-soft text-foreground" : "hover:bg-accent-soft/40"
                            }`}
                          >
                            <span className="mt-0.5 flex w-4 shrink-0 items-center justify-center text-muted">
                              {isPlaying ? (
                                <Pause className="size-3.5 text-accent" aria-hidden />
                              ) : (
                                <Play className={`size-3.5 ${isActive ? "text-accent" : "opacity-60"}`} aria-hidden />
                              )}
                            </span>
                            <span className="w-7 shrink-0 text-right font-mono text-xs text-muted tabular-nums">{i + 1}</span>
                            <span className="w-11 shrink-0 font-mono text-xs text-muted tabular-nums">{formatTime(s.start)}</span>
                            <span className={`min-w-0 flex-1 ${isActive ? "font-medium" : ""}`}>{s.text}</span>
                          </button>
                        </li>
                      );
                    })}
                  </ol>
                </>
              ) : view === "timing" && counts ? (
                <>
                  <input type="hidden" name="srt" value={srt} />
                  <SrtTimingEditor srt={timingSrt} onChange={changeTiming} canPlay={!!videoId} preview={preview} />
                </>
              ) : (
                <textarea
                  id="lesson-srt"
                  name="srt"
                  rows={18}
                  className="input font-mono text-base text-foreground md:text-xs"
                  value={srt}
                  onChange={(e) => setSrt(e.target.value)}
                  spellCheck={false}
                />
              )}
            </div>
            <div className="order-1 xl:sticky xl:top-20 xl:order-2">
              <LessonPreviewPanel
                videoId={videoId}
                audio={isPodcastUrl && podcast ? { audioUrl: podcast.audioUrl, coverUrl: podcast.coverUrl, title: podcast.title, channel: podcast.channel } : undefined}
                sentences={sentences}
                preview={preview}
              />
            </div>
          </div>
        ) : bySentence && counts ? (
          <>
            {/* Vẫn gửi SRT gốc khi lưu */}
            <input type="hidden" name="srt" value={srt} />
            <ol ref={sentenceListRef} className="input max-h-96 overflow-y-auto p-1 text-foreground">
              {counts.sentences.map((s, i) => (
                <li key={i} className="border-b border-line last:border-0">
                  {videoId ? (
                    <button
                      type="button"
                      onClick={() => preview.toggleSentence(i)}
                      className="flex w-full cursor-pointer items-start gap-2.5 rounded-md px-2 py-1.5 text-left transition-colors hover:bg-accent-soft/40"
                    >
                      <span className="mt-0.5 flex w-4 shrink-0 items-center justify-center text-muted">
                        <Play className="size-3.5 opacity-60" aria-hidden />
                      </span>
                      <span className="w-7 shrink-0 text-right font-mono text-xs text-muted tabular-nums">{i + 1}</span>
                      <span className="w-11 shrink-0 font-mono text-xs text-muted tabular-nums">{formatTime(s.start)}</span>
                      <span className="min-w-0 flex-1">{s.text}</span>
                    </button>
                  ) : (
                    <div className="flex gap-3 px-2 py-1.5">
                      <span className="w-10 shrink-0 text-right font-mono text-xs text-muted tabular-nums">{i + 1}</span>
                      <span className="w-12 shrink-0 font-mono text-xs text-muted tabular-nums">{formatTime(s.start)}</span>
                      <span className="min-w-0">{s.text}</span>
                    </div>
                  )}
                </li>
              ))}
            </ol>
          </>
        ) : view === "timing" && counts ? (
          <>
            <input type="hidden" name="srt" value={srt} />
            <SrtTimingEditor srt={timingSrt} onChange={changeTiming} canPlay={!!videoId} preview={preview} />
          </>
        ) : (
          <textarea
            id="lesson-srt"
            name="srt"
            rows={16}
            className="input font-mono text-base text-foreground md:text-xs"
            value={srt}
            onChange={(e) => setSrt(e.target.value)}
            spellCheck={false}
          />
        )}
        {counts && !fixed && (
          <label className="check text-sm font-semibold text-foreground">
            <input type="checkbox" checked={keepLines} onChange={(e) => setKeepLines(e.target.checked)} />
            Giữ đúng từng dòng SRT (mỗi dòng là một câu, máy không tự gộp / tách)
          </label>
        )}
        {initial?.id && initial.polish && !fixed && <PolishButton id={initial.id} state={initial.polish} marks={initial.marks} />}
        {checks.length > 0 && !fixed && <SubCheckPanel key={checks.map((c) => `${c.ref}${c.fixes.length}/${c.doubts.length}`).join()} checks={checks} onUse={applyDoubt} />}
        {counts && !fixed && (
          <label className="field-hint flex flex-wrap items-center gap-2">
            Có sẵn phụ đề người làm (.srt, .vtt)? Tải lên để sửa tên riêng và từ nghe sai:
            <input
              type="file"
              accept=".srt,.vtt"
              disabled={checking}
              onChange={(e) => {
                checkFile(e.target.files?.[0]);
                e.target.value = "";
              }}
            />
            {checking && <span role="status">Đang đối chiếu…</span>}
          </label>
        )}
        {initial?.id && keepLines !== (initial.keepLines ?? false) && !fixed && (
          <span className="field-hint text-amber">Bài đã có người học: đổi cách chia câu làm số câu thay đổi, tiến độ cũ của họ có thể lệch.</span>
        )}
        {counts && (
          <span className="field-hint">
            {counts.lines} dòng → người học thấy {counts.sentences.length} câu ({fixed ? "câu đã cố định" : keepLines ? "đúng từng dòng SRT" : "tự gộp/tách theo dấu câu và chỗ ngừng"}
            {counts.withWords > 0 ? " · có thời gian từng từ" : ""})
          </span>
        )}
      </div>

      {state.error && (
        <p role="alert" className="alert alert-err">
          {state.error}
        </p>
      )}

      <div className="sticky bottom-[calc(4rem+env(safe-area-inset-bottom))] z-10 -mx-4 flex gap-2 border-t border-line bg-background/95 px-4 py-3 max-sm:*:flex-1 md:static md:mx-0 md:border-0 md:bg-transparent md:p-0">
        <Button type="submit" variant="primary" size="lg" disabled={saving || fetching}>
          {saving ? "Đang lưu…" : "Lưu bài học"}
        </Button>
        <ButtonLink href={backTo ?? "/admin/lessons"} size="lg">
          Huỷ
        </ButtonLink>
      </div>
    </form>
  );
}
