import { getCurrentUser } from "@/lib/auth";
import { getProvider, readProviderImage } from "@/lib/danh-ba";

/**
 * GET /api/v1/danh-ba/anh/<id hồ sơ>/<logo | mốc ảnh> → logo / ảnh giới thiệu của hồ sơ danh bạ.
 * Hồ sơ đang hiện: ai cũng xem được; hồ sơ chờ duyệt / ẩn: chỉ chủ hồ sơ và admin.
 * Ảnh giới thiệu không bao giờ đổi nội dung (ảnh mới = mốc mới), logo có ?v=<mốc> → cache lâu được.
 */
export async function GET(_req: Request, { params }: { params: Promise<{ id: string; file: string }> }) {
  const { id: rawId, file: rawFile } = await params;
  const id = Number(rawId);
  const file = rawFile === "logo" ? "logo" : /^\d{10,16}$/.test(rawFile) ? Number(rawFile) : null;
  const p = Number.isInteger(id) ? getProvider(id) : null;
  if (!p || file === null || (file !== "logo" && !p.photos.includes(file))) return new Response("Không tìm thấy", { status: 404 });
  const isPublic = p.status === "published";
  if (!isPublic) {
    const user = await getCurrentUser();
    if (!user || (user.role !== "admin" && user.id !== p.ownerUserId)) return new Response("Không tìm thấy", { status: 404 });
  }
  const img = readProviderImage(id, file);
  if (!img) return new Response("Không tìm thấy", { status: 404 });
  return new Response(new Uint8Array(img.bytes), {
    headers: {
      "Content-Type": img.type,
      "Cache-Control": `${isPublic ? "public" : "private"}, max-age=31536000, immutable`,
      "X-Content-Type-Options": "nosniff",
    },
  });
}
