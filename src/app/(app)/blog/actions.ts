"use server";

import { refresh } from "next/cache";
import { envAdminEmail, getCurrentUser } from "@/lib/auth";
import { blogPath, getBlogPost } from "@/lib/blog";
import { COMMENT_MAX, addComment, deleteComment, getComment } from "@/lib/blog-comments";
import { saveFeedback } from "@/lib/db";
import { mailConfigured, sendMail } from "@/lib/mail";
import { allow, clientIp } from "@/lib/rate-limit";
import { SITE_URL } from "@/lib/site";

export type CommentResult = { error?: string; ok?: string };

const MIN = 60_000;
/** Có địa chỉ web → chờ admin duyệt (rác quảng cáo hầu như luôn kèm link) */
const HAS_LINK = /https?:|www\.|\b[a-z0-9-]+\.(?:com|net|org|vn|de|info|shop|xyz|top|online|site|club|io|me|ru|cn|link)\b/i;

export async function postComment(input: { slug: string; parentId: number | null; body: string }): Promise<CommentResult> {
  const user = await getCurrentUser();
  if (!user) return { error: "Bạn cần đăng nhập để bình luận." };
  const body = String(input?.body ?? "")
    .replace(/\r\n?/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
  if (body.length < 2) return { error: "Bạn chưa viết gì." };
  if (body.length > COMMENT_MAX) return { error: `Bình luận tối đa ${COMMENT_MAX.toLocaleString("vi-VN")} ký tự.` };
  const post = getBlogPost(String(input.slug));
  if (!post) return { error: "Bài này không còn nữa." };

  // Trả lời một câu trả lời → vẫn nằm dưới bình luận gốc
  let parentId: number | null = null;
  if (input.parentId != null) {
    const parent = getComment(Number(input.parentId));
    if (!parent || parent.slug !== post.slug || parent.status !== "visible") return { error: "Bình luận này không còn nữa." };
    parentId = parent.parentId ?? parent.id;
  }

  const admin = user.role === "admin";
  if (!admin && (!allow(`comment:u:${user.id}`, 5, 10 * MIN) || !allow(`comment:day:${user.id}`, 40, 24 * 60 * MIN) || !allow(`comment:ip:${await clientIp()}`, 15, 10 * MIN)))
    return { error: "Bạn viết hơi nhanh, chờ ít phút rồi gửi tiếp nhé." };

  const status = !admin && HAS_LINK.test(body) ? "pending" : "visible";
  const id = addComment({ slug: post.slug, userId: user.id, parentId, body, status });
  const adminEmail = envAdminEmail();
  if (id !== null && !admin && adminEmail && mailConfigured()) {
    const esc = (v: string) => v.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);
    const meta = `${user.name} · ${post.title}\n${SITE_URL}/admin/blog/binh-luan`;
    // Gửi nền: lỗi gửi mail không làm hỏng việc lưu bình luận
    sendMail({
      to: adminEmail,
      subject: status === "pending" ? "[Bình luận] Có bình luận chờ duyệt" : "[Bình luận] Có bình luận mới",
      text: `${body}\n\n—\n${meta}`,
      html: `<p style="white-space:pre-wrap">${esc(body)}</p><hr><p style="white-space:pre-line;color:#555;font-size:13px">${esc(meta)}</p>`,
    }).catch((e) => console.error("[mail] báo bình luận thất bại:", e));
  }
  refresh();
  return { ok: status === "pending" ? "Đã gửi. Bình luận có link nên sẽ hiện sau khi được duyệt." : "Đã đăng bình luận." };
}

/** Người viết tự xoá, hoặc admin xoá */
export async function removeOwnComment(id: number): Promise<CommentResult> {
  const user = await getCurrentUser();
  const c = getComment(Number(id));
  if (!user || !c || (c.userId !== user.id && user.role !== "admin")) return { error: "Không xoá được bình luận này." };
  deleteComment(c.id);
  refresh();
  return {};
}

/** Báo cáo bình luận xấu → vào mục Góp ý & Báo lỗi của admin. Khách cũng báo được */
export async function reportComment(id: number): Promise<CommentResult> {
  const user = await getCurrentUser();
  if (!allow(`comment-report:ip:${await clientIp()}`, 10, 60 * MIN)) return { error: "Bạn đã báo cáo khá nhiều, thử lại sau nhé." };
  const c = getComment(Number(id));
  if (!c || c.status !== "visible") return { error: "Bình luận này không còn nữa." };
  saveFeedback({
    userId: user?.id ?? null,
    kind: "content",
    message: `Báo cáo bình luận #${c.id} của ${c.userName} ở ${blogPath(c.slug)}:\n“${c.body}”\nXử lý ở /admin/blog/binh-luan`,
    email: user?.email ?? "",
    device: "",
  });
  return { ok: "Đã báo cáo. Cảm ơn bạn." };
}
