import { getUserById } from "@/lib/db";
import { apiUser, fail, publicUser } from "@/lib/api";
import { AVATAR_MAX_BYTES, imageType, removeAvatar, saveAvatar } from "@/lib/avatar";

const AVATAR_BODY_MAX_BYTES = AVATAR_MAX_BYTES + 64 * 1024;

/** POST multipart (trường "file": JPEG / PNG / WebP ≤ 1 MB) → đổi ảnh đại diện → { user } */
export async function POST(req: Request) {
  const user = await apiUser();
  if (user instanceof Response) return user;
  const len = Number(req.headers.get("content-length"));
  if (Number.isFinite(len) && len > AVATAR_BODY_MAX_BYTES) return fail("Ảnh quá lớn (tối đa 1 MB)", 413);
  if (!req.body) return fail("Thiếu ảnh");
  const reader = req.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    if (!value) continue;
    total += value.byteLength;
    if (total > AVATAR_BODY_MAX_BYTES) {
      await reader.cancel().catch(() => {});
      return fail("Ảnh quá lớn (tối đa 1 MB)", 413);
    }
    chunks.push(value);
  }
  const merged = Buffer.concat(chunks, total);
  const form = await new Response(merged, { headers: req.headers }).formData().catch(() => null);
  const file = form?.get("file");
  if (!(file instanceof Blob) || !file.size) return fail("Thiếu ảnh");
  if (file.size > AVATAR_MAX_BYTES) return fail("Ảnh quá lớn (tối đa 1 MB)", 413);
  const bytes = new Uint8Array(await file.arrayBuffer());
  if (!imageType(bytes)) return fail("Chỉ nhận ảnh JPEG, PNG hoặc WebP");
  await saveAvatar(user.id, bytes);
  return Response.json({ user: publicUser(getUserById(user.id)!) });
}

/** DELETE → xoá ảnh đại diện (quay về chữ cái đầu tên) → { user } */
export async function DELETE() {
  const user = await apiUser();
  if (user instanceof Response) return user;
  await removeAvatar(user.id);
  return Response.json({ user: publicUser(getUserById(user.id)!) });
}
