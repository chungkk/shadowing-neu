import { editProfile, removeAccount } from "@/lib/account";
import { getUserById, getUserWithHash, setUserLang, setVocabAutoSave } from "@/lib/db";
import { AuthBusyError, envAdminEmail, tokenForApp, verifyPassword } from "@/lib/auth";
import { apiUser, appLang, body, fail, publicUser, str } from "@/lib/api";
import { allow } from "@/lib/rate-limit";

/** GET → thông tin tài khoản; app (Bearer) nhận thêm token mới (gia hạn 30 ngày mỗi lần mở app → dùng thường xuyên thì không bao giờ bị đăng xuất) */
export async function GET() {
  const user = await apiUser();
  if (user instanceof Response) return user;
  return Response.json({ user: publicUser(user), token: await tokenForApp(user.id) });
}

/** PATCH { name?, lang?, vocabAutoSave? } → sửa thông tin / ngôn ngữ giao diện / tự lưu từ đã tra (đổi email: /me/email/code rồi /me/email) */
export async function PATCH(req: Request) {
  const user = await apiUser();
  if (user instanceof Response) return user;
  const b = await body<{ name: string; email: string; lang: string; vocabAutoSave: boolean }>(req);
  if (b.vocabAutoSave !== undefined) {
    if (typeof b.vocabAutoSave !== "boolean") return fail("Giá trị không hợp lệ");
    setVocabAutoSave(user.id, b.vocabAutoSave);
  }
  if (b.lang !== undefined) {
    const lang = appLang(b.lang);
    if (!lang) return fail("Ngôn ngữ không hợp lệ");
    setUserLang(user.id, lang);
  }
  if (b.name !== undefined || b.email !== undefined) {
    const error = editProfile(user, { name: b.name !== undefined ? str(b.name) : user.name, email: str(b.email) || undefined });
    if (error) return fail(error);
  }
  return Response.json({ user: publicUser(getUserById(user.id)!) });
}

/**
 * DELETE { password } → xoá tài khoản và toàn bộ sổ từ vựng (App Store bắt buộc có).
 * Tài khoản Google / Apple chưa đặt mật khẩu: không cần mật khẩu. Có Sign in with Apple → thu hồi quyền phía Apple.
 */
export async function DELETE(req: Request) {
  const user = await apiUser();
  if (user instanceof Response) return user;
  if (user.email === envAdminEmail()) return fail("Không thể xoá tài khoản admin chính.");
  if (!allow(`acct-del:u:${user.id}`, 10, 10 * 60 * 1000)) return fail("Thử quá nhiều lần, chờ ít phút.", 429);
  const b = await body<{ password: string }>(req);
  const u = getUserWithHash({ id: user.id });
  try {
    if (!u || (u.hasPassword && !(await verifyPassword(str(b.password), u.passwordHash)))) return fail("Mật khẩu không đúng");
  } catch (e) {
    if (e instanceof AuthBusyError) return fail(e.message, 503);
    throw e;
  }
  await removeAccount(user.id);
  return Response.json({ ok: true });
}
