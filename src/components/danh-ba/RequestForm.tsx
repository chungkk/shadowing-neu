"use client";

import { useActionState, useState } from "react";
import { requestAction, type DirFormState } from "@/app/(app)/cam-nang/danh-ba/actions";
import { DIR_REQUEST_KINDS, DIR_REQUEST_LABEL, type DirRequestKind } from "@/lib/danh-ba-types";
import { Button } from "@/components/ui/Button";

const HINT: Record<DirRequestKind, string> = {
  claim: "Bạn là chủ hồ sơ: chúng tôi sẽ liên hệ qua email để xác minh, sau đó bạn sửa được mô tả, dịch vụ, giờ hẹn.",
  remove: "Hồ sơ sẽ được gỡ trong tối đa 14 ngày. Ghi rõ bạn là chủ hồ sơ hay người liên quan.",
  fix: "Ghi rõ thông tin nào sai / đã cũ (số điện thoại, địa chỉ, đã đóng cửa…).",
  report: "Chỉ dành cho nội dung vi phạm pháp luật. Nêu rõ vị trí và lý do — khiếu nại về chất lượng dịch vụ hãy liên hệ trực tiếp nhà cung cấp.",
};

/** Nhận quản lý / yêu cầu xóa / báo sai / báo vi phạm cho một hồ sơ */
export default function RequestForm({ providerId, defaultKind = "fix", user }: { providerId: number; defaultKind?: DirRequestKind; user: { name: string; email: string } | null }) {
  const [state, action, sending] = useActionState<DirFormState, FormData>(requestAction, {});
  const [kind, setKind] = useState<DirRequestKind>(defaultKind);

  if (state.ok) return <p className="alert alert-ok text-sm">{state.ok}</p>;

  return (
    <form action={action} className="flex flex-col gap-3">
      <input type="hidden" name="providerId" value={providerId} />
      <label className="field">
        Loại yêu cầu
        <select name="kind" value={kind} onChange={(e) => setKind(e.target.value as DirRequestKind)}>
          {DIR_REQUEST_KINDS.map((k) => (
            <option key={k} value={k}>
              {DIR_REQUEST_LABEL[k]}
            </option>
          ))}
        </select>
        <span className="field-hint">{HINT[kind]}</span>
      </label>
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="field">
          Họ tên
          <input name="name" className="input" maxLength={120} defaultValue={user?.name ?? ""} autoComplete="name" />
        </label>
        <label className="field">
          Email để phản hồi
          <input name="email" type="email" required className="input" maxLength={254} defaultValue={user?.email ?? ""} autoComplete="email" />
        </label>
      </div>
      <label className="field">
        Nội dung
        <textarea name="message" rows={3} maxLength={3000} className="input min-h-20 py-2" required={kind !== "remove"} />
      </label>
      {state.error && <p className="field-error">{state.error}</p>}
      <div>
        <Button type="submit" variant="ink" disabled={sending}>
          {sending ? "Đang gửi…" : "Gửi yêu cầu"}
        </Button>
      </div>
    </form>
  );
}
