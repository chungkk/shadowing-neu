"use server";

import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { AuthBusyError, changePassword, destroySession, envAdminEmail, getCurrentUser, logoutEverywhere, requireUser, verifyPassword } from "@/lib/auth";
import { addWord, aiWordMeaning, confirmEmailChange, editProfile, removeAccount, sendEmailChangeCode } from "@/lib/account";
import { AVATAR_MAX_BYTES, imageType, removeAvatar, saveAvatar } from "@/lib/avatar";
import { deleteVocab, getUserWithHash, reviewVocab, setDailyGoal, streakInfo, updateVocabMeaning } from "@/lib/db";
import { addDeckEntries, getDeck } from "@/lib/decks";
import { translateSentences, translationEnabled } from "@/lib/translate";
import { translateWord } from "@/lib/word";
import { exerciseName } from "@/lib/review";
import { AI_LIMIT_MSG, aiAllowed, allow } from "@/lib/rate-limit";

export type FormResult = { error?: string; ok?: string };

// ---- Cài đặt tài khoản ----

export async function updateProfile(_: FormResult, formData: FormData): Promise<FormResult> {
  const user = await requireUser("/settings");
  const error = editProfile(user, { name: String(formData.get("name") ?? "") });
  if (error) return { error };
  refresh();
  return { ok: "Đã lưu thông tin" };
}

/** Đổi email bước 1: kiểm tra mật khẩu rồi gửi mã tới email mới. Trả về lỗi hoặc null */
export async function requestEmailChange(input: { email: string; password: string }): Promise<string | null> {
  const user = await requireUser("/settings");
  return sendEmailChangeCode(user, { email: String(input.email ?? ""), password: String(input.password ?? "") });
}

/** Đổi email bước 2: nhập đúng mã → đổi email */
export async function submitEmailChange(_: FormResult, formData: FormData): Promise<FormResult> {
  const user = await requireUser("/settings");
  const error = confirmEmailChange(user, { email: String(formData.get("email") ?? ""), code: String(formData.get("code") ?? "") });
  if (error) return { error };
  refresh();
  return { ok: "Đã đổi email" };
}

export async function updatePassword(_: FormResult, formData: FormData): Promise<FormResult> {
  const user = await requireUser("/settings");
  const current = String(formData.get("current") ?? "");
  const next = String(formData.get("next") ?? "");
  if (next !== String(formData.get("confirm") ?? "")) return { error: "Mật khẩu nhập lại không khớp" };
  const error = await changePassword(user, current, next);
  if (error) return { error };
  // Tài khoản Google / Apple vừa đặt mật khẩu lần đầu → hasPassword trên /settings phải đổi ngay (form đổi email / xoá tài khoản cần ô mật khẩu hiện tại)
  refresh();
  return { ok: "Đã đổi mật khẩu. Các thiết bị khác đã bị đăng xuất." };
}

/** Đăng xuất mọi thiết bị khác (máy đang dùng vẫn đăng nhập) */
/** Mục tiêu Exp mỗi ngày (20 / 50 / 100) — khối "Hôm nay" ở trang chủ */
export async function updateDailyGoal(goal: number) {
  const user = await getCurrentUser();
  if (!user) return;
  setDailyGoal(user.id, goal);
  refresh();
}

export async function logoutOtherDevices(): Promise<FormResult> {
  const user = await requireUser("/settings");
  await logoutEverywhere(user.id);
  return { ok: "Đã đăng xuất các thiết bị khác." };
}

/** Đổi ảnh đại diện (trường "file": JPEG / PNG / WebP ≤ 1 MB — trình duyệt đã cắt vuông + thu nhỏ) */
export async function uploadAvatar(formData: FormData): Promise<{ error?: string }> {
  const user = await requireUser("/settings");
  const file = formData.get("file");
  if (!(file instanceof Blob) || !file.size) return { error: "Thiếu ảnh" };
  if (file.size > AVATAR_MAX_BYTES) return { error: "Ảnh quá lớn (tối đa 1 MB)" };
  const bytes = new Uint8Array(await file.arrayBuffer());
  if (!imageType(bytes)) return { error: "Chỉ nhận ảnh JPEG, PNG hoặc WebP" };
  await saveAvatar(user.id, bytes);
  refresh();
  return {};
}

/** Xoá ảnh đại diện → quay về chữ cái đầu tên */
export async function deleteAvatar() {
  const user = await requireUser("/settings");
  await removeAvatar(user.id);
  refresh();
}

/** Xoá vĩnh viễn tài khoản + sổ từ vựng. Tài khoản Google / Apple chưa đặt mật khẩu: không hỏi mật khẩu. */
export async function deleteAccount(_: FormResult, formData: FormData): Promise<FormResult> {
  const user = await requireUser("/settings");
  if (user.email === envAdminEmail()) return { error: "Không thể xoá tài khoản admin chính." };
  if (!allow(`acct-del:u:${user.id}`, 10, 10 * 60 * 1000)) return { error: "Thử quá nhiều lần, chờ ít phút." };
  const u = getUserWithHash({ id: user.id });
  try {
    if (!u || (u.hasPassword && !(await verifyPassword(String(formData.get("password") ?? ""), u.passwordHash))))
      return { error: "Mật khẩu không đúng" };
  } catch (e) {
    if (e instanceof AuthBusyError) return { error: e.message };
    throw e;
  }
  await removeAccount(user.id);
  await destroySession();
  redirect("/");
}

// ---- Sổ từ vựng ----

/** Lưu từ đang học. Chưa đăng nhập → trả lỗi để giao diện mời đăng nhập. */
export async function saveWord(input: {
  word: string;
  context: string;
  sourceUrl: string | null;
  sourceTitle: string;
}): Promise<FormResult> {
  const user = await getCurrentUser();
  if (!user) return { error: "login" };
  const res = addWord(user, input);
  if (typeof res === "string") return { error: res };
  return { ok: "Đã lưu" };
}

export async function setWordMeaning(id: number, meaning: string) {
  const user = await requireUser("/vocab/notebook");
  updateVocabMeaning(user.id, id, meaning.trim().slice(0, 500));
}

/** AI ghi nghĩa cho từ (lưu luôn) */
export async function aiMeaning(id: number): Promise<{ meaning: string } | { error: string }> {
  const user = await requireUser("/vocab/notebook");
  if (!aiAllowed(user)) return { error: AI_LIMIT_MSG };
  try {
    return await aiWordMeaning(user, id);
  } catch (e) {
    return { error: (e as Error).message };
  }
}

/** AI tạo nghĩa cho từ đang gõ ở form "Thêm từ" (chưa lưu) */
export async function aiMeaningFor(word: string, context = ""): Promise<{ meaning: string } | { error: string }> {
  const user = await requireUser("/vocab/notebook");
  const w = word.trim();
  const ctx = context.trim().slice(0, 500);
  if (!w) return { error: "Nhập từ trước đã" };
  if (w.length > (w.includes(" ") ? 500 : 80)) return { error: "Từ quá dài" };
  if (!translationEnabled()) return { error: "Server chưa cấu hình AI để dịch." };
  if (!aiAllowed(user)) return { error: AI_LIMIT_MSG };
  try {
    const meaning =
      w.includes(" ") && !ctx
        ? (await translateSentences([w]))[0]
        : (await translateWord(w, ctx || w, user.lang === "de" ? "de" : "vi")).meaning;
    return meaning ? { meaning } : { error: "Không dịch được lúc này." };
  } catch (e) {
    return { error: (e as Error).message };
  }
}

/** Tự thêm từ vào sổ (form "Thêm từ"): từ + nghĩa + câu ví dụ (tuỳ chọn). Từ đã có → ghi nghĩa mới nếu có nhập */
export async function addOwnWord(input: { word: string; meaning: string; context: string }): Promise<FormResult> {
  const user = await requireUser("/vocab/notebook");
  const res = addWord(user, { word: String(input.word ?? ""), context: String(input.context ?? ""), sourceUrl: null, sourceTitle: "" });
  if (typeof res === "string") return { error: res };
  const meaning = String(input.meaning ?? "").trim().slice(0, 500);
  if (meaning) updateVocabMeaning(user.id, res.id, meaning);
  refresh();
  return { ok: "Đã thêm" };
}

const tzOf = (v?: number) => (typeof v === "number" && Number.isFinite(v) && Math.abs(v) <= 840 ? v : 0);

/** Chấm 1 lần ôn từ (lặp lại ngắt quãng) → mức nhớ + hạn ôn mới + chuỗi ngày */
export async function gradeWord(id: number, correct: boolean, kind?: string, tz?: number) {
  // Không redirect giữa buổi ôn (redirect trong action gọi từ client dễ bị nuốt) → trả lỗi để client báo "chưa lưu"
  const user = await getCurrentUser();
  if (!user) return { error: "Phiên đăng nhập đã hết hạn" };
  const res = reviewVocab(user.id, id, {
    grade: correct ? "good" : "again",
    mode: "duolingo",
    exercise: exerciseName(kind), // thẻ lật "Đã nhớ" (flash) không được tính là đã chứng minh nhớ lâu
    recall: null,
    speaking: null,
    autoClear: null,
  });
  if (!res) return { error: "Không tìm thấy từ" };
  const s = streakInfo(user.id, tzOf(tz));
  return { ...res, dayStreak: s.streak, studiedToday: s.studiedToday };
}

export async function removeWord(id: number) {
  const user = await requireUser("/vocab/notebook");
  deleteVocab(user.id, id);
  refresh();
}

/** Thêm các mục của 1 bộ từ (không truyền keys = cả bộ) vào sổ để ôn; learn = học xong ở màn học. Chưa đăng nhập → { error: "login" } */
export async function addDeck(
  slug: string,
  keys?: string[],
  learn = false,
  tested = false,
  tz?: number,
): Promise<{ added: number; dayStreak?: number; studiedToday?: boolean } | { error: string }> {
  const user = await getCurrentUser();
  if (!user) return { error: "login" };
  const deck = getDeck(slug);
  if (!deck) return { error: "Không tìm thấy bộ từ" };
  const pick = keys ? new Set(keys) : null;
  const list = pick ? deck.words.filter((w) => pick.has(w.key)) : deck.words;
  if (!list.length) return { error: "Chưa chọn từ nào" };
  // Không refresh(): màn học gọi sau mỗi câu trả lời đúng, giao diện tự đánh dấu "đã có trong sổ"
  const added = addDeckEntries(user.id, deck, list, learn, learn && tested && list.length === 1);
  if (!learn) return { added };
  const s = streakInfo(user.id, tzOf(tz));
  return { added, dayStreak: s.streak, studiedToday: s.studiedToday };
}
