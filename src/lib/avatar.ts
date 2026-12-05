import "server-only";
import { randomBytes } from "node:crypto";
import { mkdir, readFile, rename, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { AVATAR_DIR, setUserAvatar } from "./db";

/**
 * Ảnh đại diện: 1 file / người dùng trong AVATAR_DIR (tên file = id). App đã cắt vuông + thu nhỏ trước khi gửi.
 * Định dạng nhận ra theo vài byte đầu file (không tin tên / Content-Type do client gửi).
 */

export const AVATAR_MAX_BYTES = 1024 * 1024; // ảnh 400×400 JPEG chỉ ~50 KB
const MAX_AVATAR_MEM_CACHE = 64;

const ga = globalThis as unknown as { __avatarCache?: Map<number, { bytes: Buffer; type: string }> };
const avatarCache = (ga.__avatarCache ??= new Map());

function putAvatarCache(userId: number, entry: { bytes: Buffer; type: string }) {
  if (avatarCache.has(userId)) avatarCache.delete(userId);
  avatarCache.set(userId, entry);
  while (avatarCache.size > MAX_AVATAR_MEM_CACHE) {
    const oldest = avatarCache.keys().next().value;
    if (oldest !== undefined) avatarCache.delete(oldest);
    else break;
  }
}

/** JPEG / PNG / WebP → kiểu MIME; còn lại → null */
export function imageType(b: Uint8Array): string | null {
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return "image/jpeg";
  if (b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47) return "image/png";
  if (String.fromCharCode(...b.slice(0, 4)) === "RIFF" && String.fromCharCode(...b.slice(8, 12)) === "WEBP") return "image/webp";
  return null;
}

const fileOf = (userId: number) => path.join(AVATAR_DIR, String(userId));

export async function saveAvatar(userId: number, bytes: Uint8Array) {
  await mkdir(AVATAR_DIR, { recursive: true });
  const target = fileOf(userId);
  const tmp = `${target}.${process.pid}.${randomBytes(4).toString("hex")}.tmp`;
  try {
    await writeFile(tmp, bytes);
    await rename(tmp, target);
  } catch (e) {
    await rm(tmp, { force: true }).catch(() => {});
    throw e;
  }
  const type = imageType(bytes);
  if (type) putAvatarCache(userId, { bytes: Buffer.from(bytes), type });
  else avatarCache.delete(userId);
  setUserAvatar(userId, Date.now());
}

export async function removeAvatar(userId: number) {
  avatarCache.delete(userId);
  await rm(fileOf(userId), { force: true });
  setUserAvatar(userId, null);
}

/** null = chưa có ảnh */
export async function readAvatar(userId: number): Promise<{ bytes: Buffer; type: string } | null> {
  const hit = avatarCache.get(userId);
  if (hit) {
    putAvatarCache(userId, hit);
    return hit;
  }
  try {
    const bytes = await readFile(fileOf(userId));
    const type = imageType(bytes);
    if (!type) return null;
    const entry = { bytes, type };
    putAvatarCache(userId, entry);
    return entry;
  } catch {
    return null;
  }
}
