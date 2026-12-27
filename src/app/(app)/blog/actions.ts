"use server";

import { randomUUID } from "node:crypto";
import { refresh } from "next/cache";
import { cookies } from "next/headers";
import { envAdminEmail, getCurrentUser } from "@/lib/auth";
import { blogPath, getBlogPost } from "@/lib/blog";
import { COMMENT_MAX, addComment, deleteComment, getComment, hasLink } from "@/lib/blog-comments";
import { READER_COOKIE, guestVoter, saveRating, starsBy } from "@/lib/blog-ratings";
import { saveFeedback } from "@/lib/db";
import { mailConfigured, sendMail } from "@/lib/mail";
import { allow, clientIp } from "@/lib/rate-limit";
import { SITE_URL } from "@/lib/site";

export type CommentResult = { error?: string; ok?: string };

const MIN = 60_000;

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

  const status = !admin && hasLink(body) ? "pending" : "visible";
  const id = addComment({ slug: post.slug, userId: user.id, parentId, body, status });
  const adminEmail = envAdminEmail();
  // Trần chung 20 mail / giờ: mail này dùng chung hộp thư gửi mã đăng ký, không để bình luận dồn dập làm cạn hạn mức.
  // Không chép tên và nội dung vào mail: người viết xoá bình luận thì không còn bản sao nào
  if (id !== null && !admin && adminEmail && mailConfigured() && allow("comment-mail:all", 20, 60 * MIN)) {
    const text = `Bài: ${post.title}\n${SITE_URL}/admin/blog/binh-luan`;
    // Gửi nền: lỗi gửi mail không làm hỏng việc lưu bình luận
    sendMail({
      to: adminEmail,
      subject: status === "pending" ? "[Bình luận] Có bình luận chờ duyệt" : "[Bình luận] Có bình luận mới",
      text,
      html: `<p style="white-space:pre-line">${text.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!)}</p>`,
    }).catch((e) => console.error("[mail] báo bình luận thất bại:", e));
  }
  refresh();
  return { ok: status === "pending" ? "Đã gửi. Bình luận có link nên sẽ hiện sau khi được duyệt." : "Đã đăng bình luận." };
}

/** Chấm 1–5 sao, khách cũng chấm được. Admin không chấm: điểm phải là của người đọc */
export async function rateBlogPost(slug: string, stars: number): Promise<CommentResult> {
  if (!Number.isInteger(stars) || stars < 1 || stars > 5) return { error: "Chọn từ 1 đến 5 sao nhé." };
  const user = await getCurrentUser();
  if (user?.role === "admin") return { error: "Tài khoản quản trị không chấm bài của trang mình." };
  const post = getBlogPost(String(slug));
  if (!post) return { error: "Bài này không còn nữa." };

  const jar = await cookies();
  let guest = guestVoter(jar.get(READER_COOKIE)?.value);
  const ip = await clientIp();
  const isNew = starsBy(post.slug, user ? `u:${user.id}` : guest) === null;
  // Xoá cookie rồi chấm lại thì thành "khách mới" → mỗi mạng tối đa 5 lượt khách mới cho một bài mỗi ngày
  if (!allow(`rate:ip:${ip}`, 30, 10 * MIN) || (!user && isNew && !allow(`rate:new:${ip}:${post.slug}`, 5, 24 * 60 * MIN)))
    return { error: "Mạng này vừa chấm khá nhiều, thử lại sau nhé." };

  if (!user && !guest) {
    const id = randomUUID();
    jar.set(READER_COOKIE, id, { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/", maxAge: 365 * 24 * 3600 });
    guest = guestVoter(id);
  }
  saveRating({ slug: post.slug, userId: user?.id ?? null, guest, stars });
  refresh();
  return {};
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
    // Chỉ ghi mã: chép tên và nội dung vào đây thì chúng còn lại sau khi người viết xoá bình luận hoặc tài khoản
    message: `Báo cáo bình luận #${c.id} ở ${blogPath(c.slug)}. Xem và xử lý ở /admin/blog/binh-luan`,
    email: user?.email ?? "",
    device: "",
  });
  return { ok: "Đã báo cáo. Cảm ơn bạn." };
}
