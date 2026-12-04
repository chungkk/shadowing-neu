"use client";

import { useActionState } from "react";
import { ownerSaveAction, type DirFormState } from "@/app/(app)/cam-nang/danh-ba/actions";
import { DIR_CATEGORIES, type Provider } from "@/lib/danh-ba-types";
import { Button } from "@/components/ui/Button";
import ProfileExtraFields from "./ProfileExtraFields";

/** Chủ hồ sơ tự sửa hồ sơ của mình (không đổi được trạng thái duyệt / huy hiệu) */
export default function OwnerProviderForm({ p }: { p: Provider }) {
  const [state, action, saving] = useActionState<DirFormState, FormData>(ownerSaveAction, {});
  return (
    <form action={action} className="flex flex-col gap-4">
      <input type="hidden" name="id" value={p.id} />
      <div className="grid gap-3 sm:grid-cols-[1fr_16rem]">
        <label className="field">
          Tên doanh nghiệp / văn phòng *
          <input name="name" required minLength={2} maxLength={160} defaultValue={p.name} className="input" />
        </label>
        <label className="field">
          Ngành *
          <select name="category" defaultValue={p.category} required>
            {DIR_CATEGORIES.map((c) => (
              <option key={c.id} value={c.id}>
                {c.title}
              </option>
            ))}
          </select>
        </label>
      </div>
      <label className="field">
        Giới thiệu (tiếng Việt)
        <textarea name="description" rows={6} maxLength={5000} defaultValue={p.description} className="input min-h-32 py-2" />
        <span className="field-hint">Từ 80 ký tự trở lên để hồ sơ hiện trên Google.</span>
      </label>
      <label className="field">
        Dịch vụ (mỗi dòng một mục)
        <textarea name="services" rows={4} maxLength={2000} defaultValue={p.services.join("\n")} className="input min-h-24 py-2" />
      </label>
      <div className="grid gap-3 sm:grid-cols-[1fr_7rem_1fr]">
        <label className="field">
          Đường, số nhà
          <input name="street" maxLength={120} defaultValue={p.street} className="input" />
        </label>
        <label className="field">
          PLZ
          <input name="plz" pattern="\d{5}" maxLength={5} inputMode="numeric" defaultValue={p.plz} className="input" />
        </label>
        <label className="field">
          Thành phố
          <input name="city" maxLength={80} defaultValue={p.city} className="input" />
        </label>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="field">
          Điện thoại
          <input name="phone" type="tel" maxLength={40} defaultValue={p.phone} className="input" />
        </label>
        <label className="field">
          WhatsApp
          <input name="whatsapp" type="tel" maxLength={40} defaultValue={p.whatsapp} className="input" />
        </label>
        <label className="field">
          Email
          <input name="email" type="email" maxLength={254} defaultValue={p.email} className="input" />
        </label>
        <label className="field">
          Website
          <input name="website" maxLength={300} defaultValue={p.website} className="input" />
        </label>
      </div>
      <div className="flex flex-wrap gap-x-5 gap-y-2 text-sm">
        <label className="check">
          <input type="checkbox" name="online" defaultChecked={p.online} /> Tư vấn online / qua điện thoại
        </label>
        <label className="check">
          <input type="checkbox" name="evening" defaultChecked={p.evening} /> Có hẹn buổi tối / cuối tuần
        </label>
      </div>
      <ProfileExtraFields p={p} />
      {state.error && <p className="field-error text-sm">{state.error}</p>}
      {state.ok && <p className="alert alert-ok text-sm">{state.ok}</p>}
      <div>
        <Button type="submit" variant="primary" disabled={saving}>
          {saving ? "Đang lưu…" : "Lưu thay đổi"}
        </Button>
      </div>
    </form>
  );
}
