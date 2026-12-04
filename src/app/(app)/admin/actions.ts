"use server";

import { redirect } from "next/navigation";
import { refresh } from "next/cache";
import { adminSetPassword, envAdminEmail, requireAdmin } from "@/lib/auth";
import { createLesson, deleteFeedback, deleteLesson, getLesson, getUserById, LEVELS, deleteSavedTranscripts, getCached, savedTranscriptKeys, setCached, setFeedbackStatus, setLessonPublished, setUserRole, updateLesson, bumpSessionVersion, emailTaken, resetQuiz, setUserEmailVerified, setVerifiedEmail, updateUserName, QUIZ_MODULES, type FeedbackStatus, type Level, type QuizModule, type Role } from "@/lib/db";
import { extractVideoId, getYouTubeTranscript, type Transcript } from "@/lib/youtube";
import { keepWordTimings, parseSubtitleFile, toSrt, type Segment } from "@/lib/subtitles";
import { prewarmPhrases } from "@/lib/phrases";
import { removeAccount, validEmail } from "@/lib/account";
import { channelBack } from "@/lib/channel-back";
import { slugify } from "@/lib/slug";
import { saveChannel, deleteChannel, getChannel, setChannelAutoPost } from "@/lib/db";
import { runAutoPost } from "@/lib/auto-post";
import { channelIdVideosUrl, channelVideosUrl, clearChannelCache, ytdlpChannel, YtdlpMissingError } from "@/lib/ytdlp";

export type FormState = { error?: string };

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
    };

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
      lang: d.track.languageCode,
      auto: d.track.auto,
      tracks: d.tracks,
      // Dòng gốc (không gộp sẵn): người học thấy bản gộp câu của đúng các dòng này,
      // gộp sẵn rồi lưu thì lúc phát bị gộp lần nữa → khác bản admin đã xem
      srt: toSrt(d.segments),
      segments: d.segments,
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
  const dictation = formData.get("dictation") === "on";
  const srt = String(formData.get("srt") ?? "");
  const track = String(formData.get("track") ?? "").trim();

  const videoId = extractVideoId(url);
  if (!videoId) return { error: "Link YouTube không hợp lệ" };
  if (!LEVELS.includes(level)) return { error: "Cấp độ không hợp lệ" };

  // Dòng không sửa → giữ bản gốc có thời gian từng từ (ưu tiên track admin vừa chọn, bài đang sửa, rồi mọi bản đã cache của video — gồm cả Whisper v2 & Original + Whisper)
  const cached = savedTranscriptKeys(videoId)
    .map((k) => getCached<Transcript>(k))
    .filter((t): t is Transcript => !!t);
  const picked = track ? cached.filter((t) => t.track.languageCode === track) : [];
  const rest = track ? cached.filter((t) => t.track.languageCode !== track) : cached;
  let segments = keepWordTimings(
    parseSubtitleFile(srt),
    ...picked.map((t) => t.segments),
    (id && getLesson(id)?.segments) || [],
    ...rest.map((t) => t.segments),
  );
  // Chưa bấm "Lấy phụ đề" → tự lấy luôn khi lưu
  if (!srt.trim()) {
    try {
      const d = await getYouTubeTranscript(videoId, undefined, { whisper: true });
      segments = d.segments;
      title ||= d.title;
    } catch (e) {
      return { error: (e as Error).message };
    }
  }
  if (!segments.length) return { error: "Phụ đề trống hoặc sai định dạng SRT" };
  if (!title) return { error: "Nhập tiêu đề bài học" };

  const lesson = { title, slug, videoId, description, level, published, dictation, segments };
  if (id) updateLesson(id, lesson);
  else createLesson(lesson);
  prewarmPhrases(segments);
  redirect(channelBack(formData.get("back")) ?? "/admin/lessons");
}

export async function removeLesson(id: number) {
  await requireAdmin();
  deleteLesson(id);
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

export async function removeUser(id: number) {
  if (await editableUser(id)) await removeAccount(id);
  refresh();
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

export async function toggleLessonPublished(id: number, published: boolean) {
  await requireAdmin();
  setLessonPublished(id, published);
  refresh();
}

// ---- Phụ đề video YouTube đã lưu ----

const WHISPER_KEY = /:whisper(-v2)?$/;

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
    const sameTrack = k === key || (!WHISPER_KEY.test(k) && !WHISPER_KEY.test(key) && t.track.languageCode === original.track.languageCode);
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

/** Admin dán link / @handle kênh YouTube → lưu kênh (tên, ảnh lấy từ YouTube) rồi mở trang video của kênh */
export async function addChannel(_: FormState, formData: FormData): Promise<FormState> {
  await requireAdmin();
  const url = channelVideosUrl(String(formData.get("channel") ?? ""));
  if (!url) return { error: "Link kênh không hợp lệ — dán link kênh (youtube.com/@ten-kenh) hoặc @ten-kenh." };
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
  if (channel) clearChannelCache(channelIdVideosUrl(channel.channelId));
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
    dictation: formData.get("dictation") === "on",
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

export async function removeChannel(id: number, back = false) {
  await requireAdmin();
  deleteChannel(id);
  if (back) redirect("/admin/channels");
  refresh();
}
