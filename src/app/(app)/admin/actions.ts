"use server";

import { channelListPath } from "@/lib/channel-back";
import { fillChannelNow } from "@/lib/channels";
import { redirect } from "next/navigation";
import { refresh } from "next/cache";
import { adminSetPassword, envAdminEmail, requireAdmin } from "@/lib/auth";
import { bulkPatchLessons, type PodcastSource, deleteFeedback, deleteLessons, getLesson, getUserById, LEVELS, listLessons, deleteSavedTranscripts, getCached, savedTranscriptKeys, setCached, setFeedbackStatus, setUserRole, updateLesson, bumpSessionVersion, emailTaken, resetQuiz, setUserEmailVerified, setVerifiedEmail, updateUserName, QUIZ_MODULES, type FeedbackStatus, type Level, type QuizModule, type Role } from "@/lib/db";
import { trackKey } from "@/lib/track-key";
import { checkWithSubtitles, secondEarKey, type SubCheck } from "@/lib/sub-check";
import { extractVideoId, getYouTubeTranscript, isWhisper, type Transcript } from "@/lib/youtube";
import { keepWordTimings, parseFixedSrt, parseSubtitleFile, toSrt, type Segment } from "@/lib/subtitles";
import { prewarmPhrases } from "@/lib/phrases";
import { removeAccount, validEmail } from "@/lib/account";
import { addLesson, cancelAdding, isAdding, showLesson } from "@/lib/lesson-adding";
import { lessonFormBack } from "@/lib/channel-back";
import { lessonPath, slugify } from "@/lib/slug";
import { saveChannel, deleteChannel, getChannel, setChannelAutoPost } from "@/lib/db";
import { runAutoPost } from "@/lib/auto-post";
import { NO_MANUAL, runCorpus } from "@/lib/corpus";
import { setChannelCorpus, setChannelCorpusAuto } from "@/lib/corpus-db";
import { channelIdVideosUrl, channelVideosUrl, clearChannelCache, ytdlpChannel, YtdlpMissingError } from "@/lib/ytdlp";
import { fetchFeed, findEpisode, getPodcastTranscript, lookupPodcast, podcastChannelId, podcastVideoId, type PodcastEpisode, type PodcastFeed } from "@/lib/podcast";

export type FormState = { error?: string };

// ---- Podcast ----

/** Tập podcast admin đã chọn: gửi kèm form (ô ẩn "podcast", JSON) để lấy phụ đề / lưu bài */
export type PodcastRef = {
  audioUrl: string;
  feedUrl: string | null; // null = dán thẳng link file audio
  guid: string | null;
  title: string;
  coverUrl: string | null;
  sourceUrl: string | null;
  channel: string | null;
  channelUrl: string | null;
  feedLanguage: string;
};

export type PodcastEpisodeOption = {
  guid: string;
  title: string;
  duration: number | null;
  pubDate: number | null;
  hasTranscript: boolean;
  ref: PodcastRef;
};

export type PodcastLookupResult =
  | { error: string }
  | { feedTitle: string | null; feedUrl: string | null; episodes: PodcastEpisodeOption[]; selectedGuid: string | null };

const httpOrNull = (v: unknown, max = 2000): string | null => {
  if (typeof v !== "string" || !v || v.length > max) return null;
  try {
    const u = new URL(v);
    return u.protocol === "http:" || u.protocol === "https:" ? u.toString() : null;
  } catch {
    return null;
  }
};
const textOrNull = (v: unknown, max = 300) => (typeof v === "string" && v.trim() ? v.trim().slice(0, max) : null);

function episodeRef(ep: PodcastEpisode, feed: PodcastFeed | null): PodcastRef {
  return {
    audioUrl: ep.audioUrl,
    feedUrl: feed?.feedUrl ?? null,
    guid: feed ? ep.guid : null,
    title: ep.title,
    coverUrl: ep.image || feed?.image || null,
    sourceUrl: ep.link || feed?.link || null,
    channel: feed?.title || null,
    channelUrl: feed?.link || null,
    feedLanguage: feed?.language ?? "",
  };
}

/** Kiểm tra lại PodcastRef từ form (admin, nhưng vẫn không tin dữ liệu client: chỉ link http(s), cắt độ dài) */
function parsePodcastRef(raw: unknown): PodcastRef | null {
  let v: Record<string, unknown>;
  try {
    v = typeof raw === "string" ? JSON.parse(raw) : (raw as Record<string, unknown>);
  } catch {
    return null;
  }
  if (!v || typeof v !== "object") return null;
  const audioUrl = httpOrNull(v.audioUrl);
  if (!audioUrl) return null;
  const feedUrl = httpOrNull(v.feedUrl);
  return {
    audioUrl,
    feedUrl,
    guid: feedUrl ? textOrNull(v.guid, 1000) : null,
    title: textOrNull(v.title, 300) ?? "",
    coverUrl: httpOrNull(v.coverUrl),
    sourceUrl: httpOrNull(v.sourceUrl),
    channel: textOrNull(v.channel, 200),
    channelUrl: httpOrNull(v.channelUrl),
    feedLanguage: textOrNull(v.feedLanguage, 20)?.toLowerCase() ?? "",
  };
}

/** Tập đầy đủ (kèm transcript trong RSS) theo ref; RSS lỗi / tập không còn → dùng link audio đã có */
async function resolveEpisode(ref: PodcastRef): Promise<PodcastEpisode> {
  if (ref.feedUrl && ref.guid) {
    const ep = await findEpisode(ref.feedUrl, ref.guid).catch(() => null);
    if (ep) return ep;
  }
  return { guid: ref.guid ?? "", title: ref.title, audioUrl: ref.audioUrl, audioType: "", duration: null, pubDate: null, link: "", image: "", transcripts: [] };
}

/** Admin dán link RSS / Apple Podcasts / file audio → danh sách tập để chọn */
export async function lookupPodcastEpisodes(url: string): Promise<PodcastLookupResult> {
  await requireAdmin();
  try {
    const r = await lookupPodcast(url);
    if (r.kind === "audio") {
      const ref = episodeRef(r.episode, null);
      return { feedTitle: null, feedUrl: null, selectedGuid: "", episodes: [{ guid: "", title: r.episode.title, duration: null, pubDate: null, hasTranscript: false, ref }] };
    }
    const { feed } = r;
    return {
      feedTitle: feed.title || null,
      feedUrl: feed.feedUrl,
      selectedGuid: r.selectedGuid,
      episodes: feed.episodes.map((ep) => ({
        guid: ep.guid,
        title: ep.title,
        duration: ep.duration,
        pubDate: ep.pubDate,
        hasTranscript: ep.transcripts.length > 0,
        ref: episodeRef(ep, feed),
      })),
    };
  } catch (e) {
    return { error: (e as Error).message };
  }
}

/** Lấy phụ đề tiếng Đức của 1 tập podcast (transcript trong RSS hoặc Whisper) */
export async function fetchPodcastSubtitles(rawRef: PodcastRef, lang?: string): Promise<FetchResult> {
  await requireAdmin();
  const ref = parsePodcastRef(rawRef);
  if (!ref) return { error: "Tập podcast không hợp lệ — tải lại danh sách tập." };
  try {
    const ep = await resolveEpisode(ref);
    // Lấy lại ref từ RSS (link audio / ảnh mới nhất), giữ ảnh bìa admin đã sửa
    const feed = ref.feedUrl ? await fetchFeed(ref.feedUrl).catch(() => null) : null;
    const fresh = feed && ep.guid ? { ...episodeRef(ep, feed), coverUrl: ref.coverUrl ?? episodeRef(ep, feed).coverUrl } : ref;
    const d = await getPodcastTranscript(ep, { lang: lang || undefined, feedLanguage: fresh.feedLanguage });
    return {
      title: d.title,
      videoId: d.videoId,
      lang: d.track.languageCode,
      auto: d.track.auto,
      tracks: d.tracks,
      srt: toSrt(d.segments),
      segments: d.segments,
      podcast: fresh,
    };
  } catch (e) {
    return { error: (e as Error).message };
  }
}

export type FetchResult =
  | { error: string }
  | {
      title: string;
      videoId: string;
      lang: string;
      auto: boolean;
      tracks: { languageCode: string; name: string; auto: boolean }[];
      srt: string;
      segments: Segment[];
      podcast?: PodcastRef; // có = bài podcast
      checks?: SubCheck[]; // Whisper: chỗ đã sửa / nghi ngờ khi đối chiếu với phụ đề YouTube
    };

/** Đối chiếu phụ đề đang soạn với file .srt / .vtt admin tải lên (phụ đề người làm: tên riêng, chính tả đáng tin) */
export async function checkWithFile(
  videoId: string | null,
  lines: Segment[],
  file: string,
  title: string,
): Promise<{ error: string } | { srt: string; segments: Segment[]; check: SubCheck }> {
  await requireAdmin();
  if (typeof file !== "string" || file.length > 2_000_000) return { error: "File phụ đề quá lớn (tối đa 2 MB)." };
  if (!Array.isArray(lines) || !lines.length) return { error: "Chưa có phụ đề để đối chiếu — bấm Lấy phụ đề trước." };
  const ref = parseSubtitleFile(file);
  if (!ref.length) return { error: "Không đọc được file — cần phụ đề .srt hoặc .vtt có mốc thời gian." };
  const again = videoId ? getCached<Segment[]>(secondEarKey(videoId)) : null;
  const r = await checkWithSubtitles(lines, ref, { kind: "human", again, title: String(title).slice(0, 300) });
  if (!r) return { error: "File này khác quá nhiều so với phụ đề đang có — kiểm tra xem có đúng video, đúng tiếng Đức và đúng giờ không." };
  return { srt: toSrt(r.segments), segments: r.segments, check: r.check };
}

/** Admin dán link → lấy phụ đề YouTube về dạng SRT để xem / chỉnh sửa trước khi lưu */
export async function fetchSubtitles(url: string, lang?: string): Promise<FetchResult> {
  await requireAdmin();
  const videoId = extractVideoId(url);
  if (!videoId) return { error: "Link YouTube không hợp lệ" };
  try {
    const d = await getYouTubeTranscript(videoId, lang || undefined, { whisper: true });
    return {
      title: d.title,
      videoId: d.videoId,
      lang: trackKey(d.track),
      auto: d.track.auto,
      tracks: d.tracks,
      // Dòng gốc (không gộp sẵn): người học thấy bản gộp câu của đúng các dòng này,
      // gộp sẵn rồi lưu thì lúc phát bị gộp lần nữa → khác bản admin đã xem
      srt: toSrt(d.segments),
      segments: d.segments,
      checks: d.checks,
    };
  } catch (e) {
    return { error: (e as Error).message };
  }
}

export async function saveLesson(_: FormState, formData: FormData): Promise<FormState> {
  await requireAdmin();
  const id = Number(formData.get("id")) || null;
  const url = String(formData.get("url") ?? "");
  let title = String(formData.get("title") ?? "").trim();
  const slug = slugify(String(formData.get("slug") ?? ""));
  const description = String(formData.get("description") ?? "").trim();
  const level = String(formData.get("level")) as Level;
  const published = formData.get("published") === "on";
  const srt = String(formData.get("srt") ?? "");
  const track = String(formData.get("track") ?? "").trim();
  const fixed = formData.get("fixed") === "1"; // SRT là các câu admin đã cố định (thẻ Chỉnh thời gian)

  let keepLines = formData.get("keepLines") === "1"; // mỗi dòng SRT = 1 câu

  const podcastRaw = String(formData.get("podcast") ?? "");
  const podcastRef = podcastRaw ? parsePodcastRef(podcastRaw) : null;
  if (podcastRaw && !podcastRef) return { error: "Tập podcast không hợp lệ — tải lại danh sách tập." };
  const videoId = podcastRef ? podcastVideoId({ guid: podcastRef.guid, audioUrl: podcastRef.audioUrl }) : extractVideoId(url);
  if (!videoId) return { error: "Link YouTube không hợp lệ — dán link YouTube, hoặc link podcast rồi bấm “Tải podcast” để chọn tập." };
  if (!LEVELS.includes(level)) return { error: "Cấp độ không hợp lệ" };
  const dup = listLessons({ includeDrafts: true }).find((l) => l.videoId === videoId && l.id !== id);
  if (dup) return { error: `${podcastRef ? "Tập podcast" : "Video"} này đã có bài “${dup.title}” (#${dup.id}).` };

  // Dòng không sửa → giữ bản gốc có thời gian từng từ (ưu tiên track admin vừa chọn, bài đang sửa, rồi mọi bản đã cache của video — gồm cả Whisper)
  const cached = savedTranscriptKeys(videoId)
    .map((k) => getCached<Transcript>(k))
    .filter((t): t is Transcript => !!t);
  const picked = track ? cached.filter((t) => trackKey(t.track) === track) : [];
  const rest = track ? cached.filter((t) => trackKey(t.track) !== track) : cached;
  let segments = keepWordTimings(
    parseSubtitleFile(srt),
    ...picked.map((t) => t.segments),
    (id && getLesson(id)?.segments) || [],
    ...rest.map((t) => t.segments),
  );
  // Chưa bấm "Lấy phụ đề" → tự lấy luôn khi lưu
  if (!srt.trim()) {
    try {
      const d = podcastRef
        ? await getPodcastTranscript(await resolveEpisode(podcastRef), { feedLanguage: podcastRef.feedLanguage })
        : await getYouTubeTranscript(videoId, undefined, { whisper: true });
      segments = d.segments;
      if (!id) keepLines = isWhisper(d.track.languageCode); // bài mới lấy bằng Whisper → giữ đúng từng dòng, như lúc bấm Lấy phụ đề
      title ||= d.title;
    } catch (e) {
      return { error: (e as Error).message };
    }
  }
  // Câu đã cố định → đọc nguyên văn từng câu; còn lại bỏ dấu cố định (dòng lấy lại từ bản cũ có thể còn dấu)
  if (fixed && srt.trim()) segments = parseFixedSrt(srt);
  else
    segments = segments.map((s) => {
      const c: Segment = { ...s };
      delete c.fixed;
      delete c.line;
      if (keepLines) c.line = true;
      return c;
    });
  if (!segments.length) return { error: "Phụ đề trống hoặc sai định dạng SRT" };
  if (!title) return { error: "Nhập tiêu đề bài học" };

  const podcast: PodcastSource | null = podcastRef && {
    audioUrl: podcastRef.audioUrl,
    coverUrl: podcastRef.coverUrl,
    sourceUrl: podcastRef.sourceUrl,
    feedUrl: podcastRef.feedUrl,
    episodeGuid: podcastRef.guid,
    channel: podcastRef.channel,
    channelUrl: podcastRef.channelUrl,
  };
  const lesson = { title, slug, videoId, description, level, published, segments, podcast };
  if (id && isAdding(id)) {
    // Đang thêm: "Đăng công khai" = xong thì tự hiện; bỏ chọn = thành bản nháp
    updateLesson(id, { ...lesson, published: false });
    if (!published) cancelAdding(id);
  } else if (id) updateLesson(id, lesson);
  else {
    addLesson(lesson);
    if (!podcast) await fillChannelNow(videoId); // kênh YouTube ngay lúc tạo (bài podcast đã có kênh từ RSS)
  }
  prewarmPhrases(segments);
  const back = lessonFormBack(formData.get("back"));
  // Mở từ trang học → về lại bài, theo slug hiện tại (có thể vừa đổi)
  const saved = id && back?.startsWith("/tieng-duc/") ? getLesson(id) : null;
  redirect(saved ? lessonPath(saved.slug) : (back ?? (!id && published ? "/admin/new-lessons" : "/admin/lessons")));
}

/** Bài đang thêm: cho hiện ngay với phụ đề đang có, máy vẫn sửa tiếp phía sau */
export async function showLessonNow(id: number) {
  await requireAdmin();
  showLesson(id, "manual");
  refresh();
}

/** Không cho sửa chính mình hoặc tài khoản admin cố định (ADMIN_EMAIL) */
async function editableUser(id: number) {
  const me = await requireAdmin();
  const target = getUserById(id);
  if (!target || target.id === me.id || target.email === envAdminEmail()) return null;
  return target;
}

export async function changeUserRole(id: number, role: Role) {
  if (role !== "user" && role !== "admin") return;
  if (await editableUser(id)) setUserRole(id, role);
  refresh();
}

/** Đặt mật khẩu mới cho người dùng khác (người đó bị đăng xuất trên mọi thiết bị) */
export async function resetUserPassword(id: number, _: FormState & { ok?: string }, formData: FormData): Promise<FormState & { ok?: string }> {
  const target = await editableUser(id);
  if (!target) return { error: "Không thể đổi mật khẩu tài khoản này" };
  const error = await adminSetPassword(target.id, String(formData.get("password") ?? ""));
  return error ? { error } : { ok: `Đã đổi mật khẩu cho ${target.email}. Người này đã bị đăng xuất trên mọi thiết bị.` };
}

/** Xoá tài khoản từ trang chi tiết → quay về danh sách */
export async function removeUserAndBack(id: number) {
  if (await editableUser(id)) await removeAccount(id);
  redirect("/admin/users");
}

/** Sửa tên / email của người dùng (đổi email không cần mã xác nhận — coi như đã xác minh) */
export async function editUser(id: number, _: FormState & { ok?: string }, formData: FormData): Promise<FormState & { ok?: string }> {
  const target = await editableUser(id);
  if (!target) return { error: "Không thể sửa tài khoản này" };
  const name = String(formData.get("name") ?? "").trim();
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  if (!name) return { error: "Nhập tên" };
  if (name.length > 60) return { error: "Tên tối đa 60 ký tự" };
  if (!validEmail(email)) return { error: "Email không hợp lệ" };
  if (email !== target.email && emailTaken(email, target.id)) return { error: "Email này đã có tài khoản khác dùng" };
  updateUserName(target.id, name);
  if (email !== target.email) setVerifiedEmail(target.id, email);
  refresh();
  return { ok: "Đã lưu" };
}

/** Đánh dấu email đã / chưa xác minh */
export async function setEmailVerified(id: number, verified: boolean) {
  if (await editableUser(id)) setUserEmailVerified(id, verified);
  refresh();
}

/** Đăng xuất người dùng khỏi mọi thiết bị (mọi token / cookie cũ hết hiệu lực) */
export async function logoutUser(id: number) {
  if (await editableUser(id)) bumpSessionVersion(id);
  refresh();
}

/** Xoá tiến độ Lái xe / LiD của người dùng (all: cả câu đánh dấu và lịch sử thi) */
export async function resetUserQuiz(id: number, module: QuizModule, all: boolean) {
  if (!QUIZ_MODULES.includes(module)) return;
  if (await editableUser(id)) resetQuiz(id, module, all);
  refresh();
}

export async function toggleFeedbackStatus(id: number, status: FeedbackStatus) {
  await requireAdmin();
  if (status !== "open" && status !== "resolved") return;
  setFeedbackStatus(id, status);
  refresh();
}

export async function removeFeedback(id: number) {
  await requireAdmin();
  deleteFeedback(id);
  refresh();
}

export async function bulkDeleteLessons(ids: number[]) {
  await requireAdmin();
  if (!Array.isArray(ids) || !ids.length) return;
  deleteLessons(ids.slice(0, 500));
  refresh();
}

export async function bulkUpdateLessons(
  ids: number[],
  patch: { published?: boolean; open?: boolean; level?: Level },
) {
  await requireAdmin();
  if (!Array.isArray(ids) || !ids.length) return;
  if (patch.level !== undefined && !LEVELS.includes(patch.level)) return;
  bulkPatchLessons(ids.slice(0, 500), patch);
  refresh();
}

// ---- Phụ đề video YouTube đã lưu ----

const WHISPER_KEY = /:whisper-v2$/;

/** Sửa phụ đề đã lưu: cập nhật mọi bản lưu cùng track của video (bản "mặc định" + theo mã track) */
export async function saveTranscript(videoId: string, key: string, _: FormState, formData: FormData): Promise<FormState> {
  await requireAdmin();
  const original = getCached<Transcript>(key);
  if (!original || original.videoId !== videoId) return { error: "Không tìm thấy phụ đề đã lưu (có thể vừa bị xoá)." };
  const title = String(formData.get("title") ?? "").trim();
  // Dòng không sửa giữ nguyên bản gốc (có thời gian từng từ) — không ghi đè mất dữ liệu gốc
  const segments = keepWordTimings(parseSubtitleFile(String(formData.get("srt") ?? "")), original.segments);
  if (!title) return { error: "Nhập tiêu đề" };
  if (!segments.length) return { error: "Phụ đề trống hoặc sai định dạng SRT" };

  for (const k of savedTranscriptKeys(videoId)) {
    const t = getCached<Transcript>(k);
    if (!t) continue;
    const sameTrack = k === key || (!WHISPER_KEY.test(k) && !WHISPER_KEY.test(key) && trackKey(t.track) === trackKey(original.track));
    setCached(k, sameTrack ? { ...t, title, segments } : { ...t, title }, null);
  }
  prewarmPhrases(segments);
  redirect("/admin/transcripts");
}

/** Xoá phụ đề đã lưu của video → lần sau có người mở sẽ lấy lại từ YouTube / Whisper */
export async function removeTranscripts(videoId: string) {
  await requireAdmin();
  deleteSavedTranscripts(videoId);
  refresh();
}

/** Admin dán link / @handle kênh YouTube, hoặc link RSS / Apple Podcasts → lưu kênh rồi mở trang video / tập của kênh */
export async function addChannel(_: FormState, formData: FormData): Promise<FormState> {
  await requireAdmin();
  const input = String(formData.get("channel") ?? "").trim();
  const url = channelVideosUrl(input);
  if (!url) {
    // Không phải kênh YouTube → thử như podcast
    if (/youtu\.?be/i.test(input) || !input.includes(".")) {
      return { error: "Link kênh không hợp lệ — dán link kênh YouTube (youtube.com/@ten-kenh), @ten-kenh, hoặc link RSS / Apple Podcasts." };
    }
    let podId: number;
    try {
      const r = await lookupPodcast(input);
      if (r.kind !== "feed") return { error: "Đây là link 1 file audio — dán link RSS hoặc Apple Podcasts của cả podcast." };
      const { feed } = r;
      podId = saveChannel({
        channelId: podcastChannelId(feed.feedUrl),
        title: feed.title.slice(0, 120) || feed.feedUrl,
        handle: "",
        avatar: feed.image,
        kind: "podcast",
        feedUrl: feed.feedUrl,
        siteUrl: feed.link,
      });
    } catch (e) {
      return { error: `Không đọc được podcast: ${(e as Error).message}` };
    }
    redirect(`/admin/podcasts/${podId}`);
  }
  let id: number;
  try {
    const c = await ytdlpChannel(url, 30);
    id = saveChannel(c);
  } catch (e) {
    if (e instanceof YtdlpMissingError) return { error: e.message };
    return { error: `Không lấy được kênh: ${(e as Error).message}` };
  }
  redirect(`/admin/channels/${id}`);
}

/** back: đang ở trang của chính kênh đó → về danh sách kênh */
/** Lấy lại danh sách video mới nhất từ YouTube; trang giữ nguyên số video đang xem và bộ lọc */
export async function refreshChannelVideos(id: number) {
  await requireAdmin();
  const channel = getChannel(id);
  if (channel?.kind === "podcast") await fetchFeed(channel.feedUrl, { fresh: true }).catch(() => {});
  else if (channel) clearChannelCache(channelIdVideosUrl(channel.channelId));
  refresh();
}

export type AutoPostState = { error?: string; saved?: number };

/** Lưu cấu hình "Tự động đăng bài" của kênh. Vừa bật → kiểm tra ngay (chạy nền) để chốt mốc video có sẵn */
export async function saveAutoPost(id: number, _: AutoPostState, formData: FormData): Promise<AutoPostState> {
  await requireAdmin();
  const channel = getChannel(id);
  if (!channel) return { error: "Không tìm thấy kênh." };
  const level = String(formData.get("level") ?? "") as Level;
  if (!LEVELS.includes(level)) return { error: "Cấp độ không hợp lệ." };
  const minutes = (k: string) => {
    const n = Number(String(formData.get(k) ?? "").replace(",", "."));
    return Number.isFinite(n) && n > 0 ? Math.round(n * 60) : 0;
  };
  const minSec = minutes("minMin");
  const maxSec = minutes("maxMin");
  if (minSec && maxSec && minSec > maxSec) return { error: "Độ dài tối thiểu đang lớn hơn tối đa." };
  const enabled = formData.get("enabled") === "on";
  setChannelAutoPost(id, {
    enabled,
    level,
    published: formData.get("published") === "on",
    whisper: formData.get("whisper") === "on",
    minSec,
    maxSec,
  });
  if (enabled && !channel.auto.enabled) void runAutoPost([id]).catch(() => {});
  refresh();
  return { saved: Date.now() };
}

/** Nút "Kiểm tra ngay": chạy tự đăng cho kênh này, chờ xong rồi tải lại trang */
export async function checkAutoPostNow(id: number) {
  await requireAdmin();
  await runAutoPost([id]);
  refresh();
}

/** Bật / tắt "Gom vào kho câu" của kênh. Vừa bật → gom ngay một lượt (chạy nền) */
export async function toggleChannelCorpus(id: number, on: boolean) {
  await requireAdmin();
  const channel = getChannel(id);
  if (!channel) return;
  setChannelCorpus(id, on);
  if (on && !channel.corpus) void runCorpus([id]).catch(() => {});
  refresh();
}

/** Kho câu nhận cả phụ đề tự động (LLM thêm dấu câu). Bật → các video đã bỏ qua vì lý do này được gom lại */
export async function toggleChannelCorpusAuto(id: number, on: boolean) {
  await requireAdmin();
  if (!getChannel(id)) return;
  setChannelCorpusAuto(id, on, NO_MANUAL);
  refresh();
}

/** Nút "Gom ngay": gom một lượt cho kênh này (có hạn mức mỗi lượt), chờ xong rồi tải lại trang */
export async function collectCorpusNow(id: number) {
  await requireAdmin();
  await runCorpus([id]);
  refresh();
}

export async function removeChannel(id: number, back = false) {
  await requireAdmin();
  const kind = getChannel(id)?.kind;
  deleteChannel(id);
  if (back) redirect(channelListPath(kind));
  refresh();
}
