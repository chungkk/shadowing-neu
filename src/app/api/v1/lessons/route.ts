import { getCurrentUser } from "@/lib/auth";
import { LEVELS, listChannels, listLessons, type Level } from "@/lib/db";
import { extractVideoId } from "@/lib/youtube";
import { apiAdmin, body, fail, str } from "@/lib/api";
import { createLessonFromVideo } from "@/lib/lesson-from-video";
import { lessonsFor, lockInfo } from "@/lib/access";
import { fillLessonChannels } from "@/lib/channels";
import { isPodcastId } from "@/lib/media";

/**
 * GET → danh sách bài đã đăng + bài ẩn người này đã trả để mở (admin thấy cả bản nháp), không kèm phụ đề.
 * Không phải admin → luôn published: true để app không gắn nhãn "Nháp" lên bài ẩn đã mua.
 * Mọi bài đều mở: access luôn "open", lock.enabled luôn false — giữ 2 trường này cho app mobile bản cũ
 * Bỏ bài podcast: app mobile chưa có trình phát audio (chỉ app gọi API này; web đọc DB trực tiếp)
 */
export async function GET() {
  const user = await getCurrentUser();
  fillLessonChannels();
  const avatars = new Map(listChannels().flatMap((c) => (c.handle && c.avatar ? [[c.handle.toLowerCase(), c.avatar] as const] : [])));
  const lessons = user?.role === "admin" ? listLessons({ includeDrafts: true }) : lessonsFor(user?.id ?? null).map((l) => ({ ...l, published: true }));
  return Response.json({
    lessons: lessons.filter((l) => !isPodcastId(l.videoId)).map((l) => ({
      ...l,
      channelAvatar: avatars.get(l.channelUrl?.match(/\/(@[^/?#]+)/)?.[1]?.toLowerCase() ?? "") ?? null,
      access: "open",
    })),
    lock: lockInfo(user),
  });
}

/**
 * POST { videoId, title, level, description?, published?, dictation? } — admin thêm bài từ app.
 * Phụ đề lấy ở server: bản đã lưu (app lưu khi mở video) → không có thì tự lấy / tạo bằng Whisper.
 * → 201 { id } · 409 { error, id } nếu video đã có bài.
 */
export async function POST(req: Request) {
  const admin = await apiAdmin();
  if (admin instanceof Response) return admin;

  const b = await body<{ videoId: string; title: string; level: string; description: string; published: boolean; dictation: boolean }>(req);
  const videoId = extractVideoId(str(b.videoId));
  const title = str(b.title).trim().slice(0, 200);
  const level = str(b.level) as Level;
  if (!videoId) return fail("Link YouTube không hợp lệ");
  if (!title) return fail("Nhập tiêu đề bài học");
  if (!LEVELS.includes(level)) return fail("Cấp độ không hợp lệ");

  const existing = listLessons({ includeDrafts: true }).find((l) => l.videoId === videoId);
  if (existing) return Response.json({ error: `Video này đã có bài “${existing.title}”`, id: existing.id }, { status: 409 });

  let id: number;
  try {
    id = await createLessonFromVideo({
      videoId,
      title,
      level,
      description: str(b.description).trim().slice(0, 2000),
      published: b.published !== false,
      dictation: b.dictation !== false, // mặc định bật, chỉ tắt khi gửi false
      whisper: true,
    });
  } catch (e) {
    return fail((e as Error).message, 502);
  }
  return Response.json({ id }, { status: 201 });
}
