"use client";

import { useActionState } from "react";
import { DIR_CATEGORIES, type Provider } from "@/lib/danh-ba-types";
import { Button } from "@/components/ui/Button";
import ProfileExtraFields from "@/components/danh-ba/ProfileExtraFields";
import { saveProviderAction, type AdminDirState } from "./actions";

/** Form thêm / sửa hồ sơ trong admin */
export default function ProviderForm({ p }: { p: Provider | null }) {
  const [state, action, saving] = useActionState<AdminDirState, FormData>(saveProviderAction, {});
  return (
    <form action={action} className="flex flex-col gap-4">
      {p && <input type="hidden" name="id" value={p.id} />}
      <div className="grid gap-3 sm:grid-cols-[1fr_14rem_10rem]">
        <label className="field">
          Tên *
          <input name="name" required defaultValue={p?.name} className="input" />
        </label>
        <label className="field">
          Ngành *
          <select name="category" defaultValue={p?.category ?? ""} required>
            <option value="" disabled>
              Chọn
            </option>
            {DIR_CATEGORIES.map((c) => (
              <option key={c.id} value={c.id}>
                {c.title}
              </option>
            ))}
          </select>
        </label>
        <label className="field">
          Trạng thái
          <select name="status" defaultValue={p?.status ?? "published"}>
            <option value="published">Đang hiện</option>
            <option value="pending">Chờ duyệt</option>
            <option value="hidden">Đã ẩn</option>
          </select>
        </label>
      </div>
      <label className="field">
        Giới thiệu
        <textarea name="description" rows={6} defaultValue={p?.description} className="input min-h-32 py-2" />
      </label>
      <label className="field">
        Dịch vụ (mỗi dòng một mục)
        <textarea name="services" rows={4} defaultValue={p?.services.join("\n")} className="input min-h-24 py-2" />
      </label>
      <div className="grid gap-3 sm:grid-cols-[1fr_7rem_1fr]">
        <label className="field">
          Đường, số nhà
          <input name="street" defaultValue={p?.street} className="input" />
        </label>
        <label className="field">
          PLZ
          <input name="plz" defaultValue={p?.plz} pattern="\d{5}" maxLength={5} className="input" />
        </label>
        <label className="field">
          Thành phố
          <input name="city" defaultValue={p?.city} className="input" />
        </label>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="field">
          Vĩ độ (lat)
          <input name="lat" defaultValue={p?.lat ?? ""} className="input" placeholder="Trống = tự lấy theo PLZ / thành phố" />
        </label>
        <label className="field">
          Kinh độ (lon)
          <input name="lon" defaultValue={p?.lon ?? ""} className="input" />
        </label>
        <label className="field">
          Điện thoại
          <input name="phone" defaultValue={p?.phone} className="input" />
        </label>
        <label className="field">
          WhatsApp
          <input name="whatsapp" defaultValue={p?.whatsapp} className="input" />
        </label>
        <label className="field">
          Email
          <input name="email" type="email" defaultValue={p?.email} className="input" />
        </label>
        <label className="field">
          Website
          <input name="website" defaultValue={p?.website} className="input" />
        </label>
      </div>
      <ProfileExtraFields p={p} />
      <div className="flex flex-wrap gap-x-5 gap-y-2 text-sm">
        <label className="check">
          <input type="checkbox" name="online" defaultChecked={p?.online} /> Tư vấn online
        </label>
        <label className="check">
          <input type="checkbox" name="evening" defaultChecked={p?.evening} /> Hẹn tối / cuối tuần
        </label>
        <label className="check">
          <input type="checkbox" name="confirmed" defaultChecked={p?.confirmed} /> Nhà cung cấp đã xác nhận
        </label>
        <label className="check">
          <input type="checkbox" name="verified" defaultChecked={p?.verified} /> Đã xác minh giấy tờ (huy hiệu)
        </label>
      </div>
      {state.error && <p className="field-error text-sm">{state.error}</p>}
      {state.ok && <p className="alert alert-ok text-sm">{state.ok}</p>}
      <div>
        <Button type="submit" variant="primary" disabled={saving}>
          {saving ? "Đang lưu…" : p ? "Lưu thay đổi" : "Tạo hồ sơ"}
        </Button>
      </div>
    </form>
  );
}
