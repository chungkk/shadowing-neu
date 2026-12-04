"use client";

import { useActionState } from "react";
import Link from "next/link";
import { submitProviderAction, type DirFormState } from "@/app/(app)/cam-nang/danh-ba/actions";
import { DIR_CATEGORIES, danhBaPath } from "@/lib/danh-ba-types";
import { Button } from "@/components/ui/Button";

/** Nhà cung cấp tự đăng hồ sơ miễn phí → chờ duyệt */
export default function SubmitProviderForm({ userEmail }: { userEmail: string | null }) {
  const [state, action, sending] = useActionState<DirFormState, FormData>(submitProviderAction, {});

  if (state.ok)
    return (
      <div className="flex flex-col gap-3">
        <p className="alert alert-ok text-sm">{state.ok}</p>
        <Link href={danhBaPath} className="text-sm font-semibold text-link hover:underline">
          ← Về danh bạ
        </Link>
      </div>
    );

  return (
    <form action={action} className="flex flex-col gap-5">
      {/* Ô bẫy bot: người thật không thấy */}
      <input type="text" name="website2" tabIndex={-1} autoComplete="off" className="hidden" aria-hidden />

      <fieldset className="flex flex-col gap-3">
        <legend className="section-title mb-1 text-base">Thông tin hồ sơ</legend>
        <label className="field">
          Tên doanh nghiệp / văn phòng *
          <input name="name" required minLength={3} maxLength={160} className="input" placeholder="VD: Steuerbüro Nguyễn – Tư vấn thuế" />
        </label>
        <label className="field">
          Ngành nghề *
          <select name="category" required defaultValue="">
            <option value="" disabled>
              Chọn ngành
            </option>
            {DIR_CATEGORIES.map((c) => (
              <option key={c.id} value={c.id}>
                {c.title}
              </option>
            ))}
          </select>
        </label>
        <label className="field">
          Giới thiệu
          <textarea name="description" rows={5} maxLength={3000} className="input min-h-28 py-2" placeholder="Bạn làm gì, phục vụ ai, có nói tiếng Việt / Đức…" />
        </label>
        <label className="field">
          Dịch vụ chính
          <textarea name="services" rows={3} maxLength={1000} className="input min-h-20 py-2" placeholder={"Mỗi dòng một dịch vụ, VD:\nKhai thuế cá nhân\nKế toán cho quán ăn"} />
        </label>
        <div className="flex flex-wrap gap-x-5 gap-y-2 text-sm">
          <label className="check">
            <input type="checkbox" name="online" /> Tư vấn online / qua điện thoại
          </label>
          <label className="check">
            <input type="checkbox" name="evening" /> Có hẹn buổi tối / cuối tuần
          </label>
        </div>
      </fieldset>

      <fieldset className="flex flex-col gap-3">
        <legend className="section-title mb-1 text-base">Địa chỉ & liên hệ (hiện công khai)</legend>
        <label className="field">
          Đường, số nhà
          <input name="street" maxLength={120} className="input" autoComplete="street-address" />
        </label>
        <div className="grid gap-3 sm:grid-cols-[10rem_1fr]">
          <label className="field">
            PLZ
            <input name="plz" inputMode="numeric" pattern="\d{5}" maxLength={5} className="input" autoComplete="postal-code" />
          </label>
          <label className="field">
            Thành phố *
            <input name="city" required maxLength={80} className="input" autoComplete="address-level2" />
          </label>
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="field">
            Điện thoại
            <input name="phone" type="tel" maxLength={40} className="input" autoComplete="tel" />
          </label>
          <label className="field">
            WhatsApp
            <input name="whatsapp" type="tel" maxLength={40} className="input" placeholder="+49…" />
          </label>
          <label className="field">
            Email liên hệ
            <input name="email" type="email" maxLength={254} className="input" />
          </label>
          <label className="field">
            Website
            <input name="website" maxLength={300} className="input" placeholder="www.…" />
          </label>
        </div>
      </fieldset>

      <fieldset className="flex flex-col gap-3">
        <legend className="section-title mb-1 text-base">Để chúng tôi liên hệ xác nhận (không công khai)</legend>
        <label className="field">
          Email của bạn *
          <input name="submitterEmail" type="email" required maxLength={254} className="input" defaultValue={userEmail ?? ""} autoComplete="email" />
        </label>
        <label className="check items-start text-sm">
          <input type="checkbox" name="consent" required className="mt-0.5" />
          <span>
            Tôi là chủ / người đại diện của doanh nghiệp này, đồng ý cho HalloVN hiển thị công khai thông tin trên và có thể yêu cầu sửa / xóa bất kỳ lúc nào.
          </span>
        </label>
      </fieldset>

      {state.error && <p className="field-error text-sm">{state.error}</p>}
      <div>
        <Button type="submit" variant="primary" size="lg" disabled={sending}>
          {sending ? "Đang gửi…" : "Gửi hồ sơ"}
        </Button>
      </div>
    </form>
  );
}
