"use client";

import { useActionState, useEffect, useMemo, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Pause, Play, TriangleAlert } from "lucide-react";
import { slugify } from "@/lib/slug";
import { formatTime, keepWordTimings, mergeIntoSentences, parseSubtitleFile, type Segment } from "@/lib/subtitles";
import { extractVideoId } from "@/lib/youtube-id";
import { fetchSubtitles, saveLesson, type FetchResult } from "./actions";
import { LessonPreviewPanel, useLessonPreview } from "./LessonPreview";
import { Button, ButtonLink } from "@/components/ui/Button";

const LEVELS = ["A1", "A2", "B1", "B2", "C1", "C2"];

export type LessonFormValues = {
  id?: number;
  url: string;
  title: string;
  slug?: string;
  description: string;
  level: string;
  published: boolean;
  dictation: boolean;
  srt: string;
  segments?: Segment[];
};

type Props = { initial?: LessonFormValues; presetUrl?: string; backTo?: string };

/**
 * presetUrl: bài mới từ trang kênh YouTube — điền sẵn link và tự lấy phụ đề khi mở.
 * cacheComponents bật → Next giữ state trang cũ (React Activity): mở lại /admin/new?v=… sẽ còn dữ liệu bài trước
 * và không tự lấy phụ đề. Key theo video + bfcacheId → mỗi lần bấm link là form mới; Back/Forward vẫn giữ bản đang soạn.
 */
export default function LessonForm(props: Props) {
  const { bfcacheId } = useRouter();
  return <LessonFormInner key={`${bfcacheId}:${props.initial?.id ?? ""}:${props.presetUrl ?? ""}`} {...props} />;
}

function LessonFormInner({ initial, presetUrl, backTo }: Props) {
  const [state, formAction, saving] = useActionState(saveLesson, {});
  const [fetching, startFetch] = useTransition();
  const [url, setUrl] = useState(initial?.url ?? presetUrl ?? "");
  const [title, setTitle] = useState(initial?.title ?? "");
  const [slug, setSlug] = useState(initial?.slug ?? "");
  const [srt, setSrt] = useState(initial?.srt ?? "");
  // Giữ bản gốc (có thời gian từng từ nếu là Whisper v2 / sub tự động YouTube) để tab "Xem theo câu" khớp đúng với lúc người học mở
  const [baseSegments, setBaseSegments] = useState<Segment[]>(initial?.segments ?? []);
  // Giữ trong state (không dùng defaultValue): React 19 reset form sau khi gửi → lưu lỗi sẽ mất các ô này
  const [level, setLevel] = useState(initial?.level ?? "A1");
  const [description, setDescription] = useState(initial?.description ?? "");
  const [published, setPublished] = useState(initial?.published ?? true);
  const [dictation, setDictation] = useState(initial?.dictation ?? true);
  // Các câu người học sẽ thấy (giữ thời gian từng từ cho dòng không sửa, giống hệt lúc lưu & phát)
  const counts = useMemo(() => {
    const lines = keepWordTimings(parseSubtitleFile(srt), baseSegments);
    if (!lines.length) return null;
    return {
      lines: lines.length,
      sentences: mergeIntoSentences(lines),
      withWords: lines.filter((s) => s.words?.length).length,
    };
  }, [srt, baseSegments]);
  const videoId = useMemo(() => extractVideoId(url), [url]);
  const sentences = useMemo(() => counts?.sentences ?? [], [counts]);
  const preview = useLessonPreview(videoId, sentences);
  const sentenceListRef = useRef<HTMLOListElement>(null);
  // Chỉ đổi cách XEM: dữ liệu lưu vẫn là các dòng SRT gốc (người học tự gộp thành câu lúc phát)
  const [bySentence, setBySentence] = useState(false);

  useEffect(() => {
    if (!preview.open || !bySentence) return;
    sentenceListRef.current?.querySelector<HTMLElement>('[data-active="true"]')?.scrollIntoView({
      block: "nearest",
      behavior: "smooth",
    });
  }, [preview.open, preview.activeIdx, bySentence]);
  const [info, setInfo] = useState<Extract<FetchResult, { srt: string }> | null>(null);
  const [fetchError, setFetchError] = useState("");

  const load = (lang?: string) =>
    startFetch(async () => {
      setFetchError("");
      const res = await fetchSubtitles(url, lang);
      if ("error" in res) return setFetchError(res.error);
      setInfo(res);
      setSrt(res.srt);
      setBaseSegments(res.segments);
      if (!title || title === info?.title) setTitle(res.title);
    });

  const autoLoaded = useRef(false);
  useEffect(() => {
    if (!presetUrl || autoLoaded.current) return;
    autoLoaded.current = true;
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- chỉ chạy 1 lần khi mở form
  }, [presetUrl]);

  return (
    <form action={formAction} className="flex flex-col gap-4">
      {initial?.id && <input type="hidden" name="id" value={initial.id} />}
      {backTo && <input type="hidden" name="back" value={backTo} />}
      {info?.lang && <input type="hidden" name="track" value={info.lang} />}

      <div className="card flex flex-col gap-3">
        <label className="field text-sm">
          Link YouTube
          <div className="flex gap-2 max-sm:flex-col">
            <input
              name="url"
              className="input min-w-0 flex-1 text-foreground"
              placeholder="https://www.youtube.com/watch?v=…"
              inputMode="url"
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              required
            />
            <Button type="button" className="shrink-0" disabled={!url || fetching} onClick={() => load()}>
              {fetching ? "Đang lấy…" : "Lấy phụ đề"}
            </Button>
          </div>
        </label>
        {fetchError && (
          <p role="alert" className="alert alert-err">
            {fetchError}
          </p>
        )}
        {info && (
          <div className="field-hint flex flex-wrap items-center gap-3">
            {info.tracks.length > 1 && (
              <select className="input py-1.5 text-foreground" value={info.lang} onChange={(e) => load(e.target.value)}>
                {info.tracks.map((t) => (
                  <option key={t.languageCode + t.auto} value={t.languageCode}>
                    {t.name}
                  </option>
                ))}
              </select>
            )}
            <span className="inline-flex flex-wrap items-center gap-x-1.5">
              {srt.split("-->").length - 1} dòng phụ đề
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
            placeholder="Để trống sẽ lấy tiêu đề video"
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
              ? "Đổi đường dẫn thì link cũ (đã chia sẻ / Google đã lưu) sẽ không mở được — chỉ đổi khi thật cần."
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
          Đăng công khai (bỏ chọn = bản nháp)
        </label>
        <label className="check text-sm font-semibold text-foreground">
          <input type="checkbox" name="dictation" checked={dictation} onChange={(e) => setDictation(e.target.checked)} />
          Cho luyện Dictation (bỏ chọn = chỉ Shadowing)
        </label>
      </div>

      <div className="field card text-sm">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <label htmlFor="lesson-srt">
            {bySentence
              ? "Phụ đề theo câu — đúng như người học thấy (bấm vào từng câu để nghe thử; muốn sửa thì quay lại SRT)."
              : "Phụ đề (SRT) — sửa trực tiếp nội dung hoặc thời gian nếu cần. Để trống sẽ tự lấy khi lưu."}
          </label>
          {(counts || videoId) && (
            <div className="flex flex-wrap gap-1.5" role="group" aria-label="Cách xem phụ đề">
              {counts && (
                <>
                  <button type="button" className="chip text-xs" aria-pressed={!bySentence} onClick={() => setBySentence(false)}>
                    SRT
                  </button>
                  <button type="button" className="chip text-xs" aria-pressed={bySentence} onClick={() => setBySentence(true)}>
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
                    if (!preview.open && counts) setBySentence(true);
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
              <LessonPreviewPanel videoId={videoId} sentences={sentences} preview={preview} />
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
        {counts && (
          <span className="field-hint">
            {counts.lines} dòng → người học thấy {counts.sentences.length} câu (tự gộp/tách theo dấu câu và chỗ ngừng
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
