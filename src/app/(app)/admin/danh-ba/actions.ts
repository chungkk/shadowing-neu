"use server";

import { redirect } from "next/navigation";
import { refresh } from "next/cache";
import { requireAdmin } from "@/lib/auth";
import { readProviderFields } from "@/lib/danh-ba-form";
import {
  createProvider,
  deleteProvider,
  deleteReview,
  getDirRequest,
  getProvider,
  importProviders,
  setProviderOwner,
  setDirRequestStatus,
  setProviderStatus,
  setReviewStatus,
  updateProvider,
  type ImportResult,
  type ImportRow,
  type ProviderInput,
  type ProviderStatus,
  type ReviewStatus,
} from "@/lib/danh-ba";

export type AdminDirState = { error?: string; ok?: string; result?: ImportResult };

const STATUSES: ProviderStatus[] = ["published", "pending", "hidden"];
const s = (fd: FormData, k: string, max = 500) => String(fd.get(k) ?? "").trim().slice(0, max);

function readForm(fd: FormData): ProviderInput | string {
  const status = s(fd, "status", 20) as ProviderStatus;
  if (!STATUSES.includes(status)) return "Trạng thái không hợp lệ";
  const base = readProviderFields(fd);
  if (typeof base === "string") return base;
  return { ...base, status, confirmed: fd.get("confirmed") === "on", verified: fd.get("verified") === "on" };
}

export async function saveProviderAction(_prev: AdminDirState, fd: FormData): Promise<AdminDirState> {
  await requireAdmin();
  const input = readForm(fd);
  if (typeof input === "string") return { error: input };
  const id = Number(fd.get("id")) || null;
  if (id) {
    if (!getProvider(id)) return { error: "Hồ sơ không còn" };
    updateProvider(id, input);
    refresh();
    return { ok: "Đã lưu" };
  }
  const created = createProvider({ ...input, origin: "admin" });
  redirect(`/admin/danh-ba/${created.id}`);
}

export async function setProviderStatusAction(id: number, status: ProviderStatus) {
  await requireAdmin();
  if (!STATUSES.includes(status)) return;
  setProviderStatus(id, status);
  refresh();
}

export async function deleteProviderAction(id: number) {
  await requireAdmin();
  deleteProvider(id);
  redirect("/admin/danh-ba");
}

export async function setReviewStatusAction(id: number, status: ReviewStatus) {
  await requireAdmin();
  setReviewStatus(id, status);
  refresh();
}

export async function deleteReviewAdminAction(id: number) {
  await requireAdmin();
  deleteReview(id);
  refresh();
}

export async function setRequestStatusAction(id: number, status: "open" | "done") {
  await requireAdmin();
  setDirRequestStatus(id, status);
  refresh();
}

/** Duyệt yêu cầu "Đây là hồ sơ của tôi": giao quyền quản lý cho tài khoản đã gửi + đóng yêu cầu */
export async function grantOwnerFromRequestAction(requestId: number) {
  await requireAdmin();
  const r = getDirRequest(requestId);
  if (!r?.providerId || !r.userId) return;
  setProviderOwner(r.providerId, r.userId);
  setDirRequestStatus(requestId, "done");
  refresh();
}

export async function removeOwnerAction(providerId: number) {
  await requireAdmin();
  setProviderOwner(providerId, null);
  refresh();
}

/**
 * Nhập file JSON do script thu thập tạo ra (scripts/danh-ba/*.mjs):
 * { "source": { "name", "url", "license" }, "items": [{ sourceRef, name, category, … }] }
 */
export async function importAction(_prev: AdminDirState, fd: FormData): Promise<AdminDirState> {
  await requireAdmin();
  const file = fd.get("file");
  if (!(file instanceof File) || !file.size) return { error: "Chọn file JSON" };
  if (file.size > 5 * 1024 * 1024) return { error: "File tối đa 5 MB (giới hạn server action) — chia nhỏ file nếu lớn hơn" };
  let data: { source?: { name?: string; url?: string; license?: string }; items?: unknown };
  try {
    data = JSON.parse(await file.text());
  } catch {
    return { error: "File không phải JSON hợp lệ" };
  }
  const src = data.source ?? {};
  if (!src.name || !src.license) return { error: "Thiếu source.name / source.license — chỉ nhập dữ liệu có giấy phép rõ ràng" };
  if (!Array.isArray(data.items)) return { error: "Thiếu mảng items" };
  const status = s(fd, "status", 20) === "published" ? "published" : "pending";
  const rows = (data.items as Record<string, unknown>[]).map(
    (it): ImportRow => ({
      ...(it as unknown as ImportRow),
      sourceRef: String(it.sourceRef ?? ""),
      sourceName: src.name!,
      sourceLicense: src.license!,
      sourceUrl: typeof it.sourceUrl === "string" ? it.sourceUrl : (src.url ?? ""),
    }),
  );
  const result = importProviders(rows, status);
  refresh();
  return { ok: `Đã nhập: ${result.added} mới · ${result.updated} cập nhật · ${result.skipped} giữ nguyên (chủ hồ sơ đã xác nhận)`, result };
}
