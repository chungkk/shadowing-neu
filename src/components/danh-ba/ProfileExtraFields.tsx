"use client";

import { useRef, useState, useTransition } from "react";
import { Languages } from "lucide-react";
import { translateToGermanAction } from "@/app/(app)/cam-nang/danh-ba/actions";
import { WEEKDAYS, WEEKDAY_LABEL, type Provider } from "@/lib/danh-ba-types";
import { Button } from "@/components/ui/Button";

type Props = { p: Pick<Provider, "contactPerson" | "hours" | "facebook" | "instagram" | "tiktok" | "youtube" | "descriptionDe"> | null };

/** Các ô thêm của hồ sơ: người liên hệ, giờ mở cửa, mạng xã hội, giới thiệu tiếng Đức (có nút dịch tự động) */
export default function ProfileExtraFields({ p }: Props) {
  const deRef = useRef<HTMLTextAreaElement>(null);
  const [msg, setMsg] = useState("");
  const [translating, startTranslate] = useTransition();

  function translate(e: React.MouseEvent<HTMLButtonElement>) {
    const vi = (e.currentTarget.form?.elements.namedItem("description") as HTMLTextAreaElement | null)?.value.trim() ?? "";
    if (vi.length < 20) return setMsg("Viết phần giới thiệu tiếng Việt trước (ít nhất 20 ký tự).");
    setMsg("");
    startTranslate(async () => {
      const r = await translateToGermanAction(vi);
      if (r.error) setMsg(r.error);
      else if (deRef.current && r.text) {
        deRef.current.value = r.text;
        setMsg("Đã dịch — đọc lại và sửa nếu cần trước khi lưu.");
      }
    });
  }

  return (
    <>
      <label className="field">
        Người liên hệ
        <input name="contactPerson" defaultValue={p?.contactPerson} maxLength={120} className="input" placeholder="VD: Nguyễn Văn A (Steuerberater)" />
      </label>

      <fieldset className="flex flex-col gap-2">
        <legend className="text-sm font-semibold text-foreground">Giờ mở cửa / nhận hẹn</legend>
        <p className="field-hint -mt-1">Ghi tự do, VD: “9:00–18:00”, “9:00–12:00, 14:00–18:00”, “Theo hẹn”, “Nghỉ”. Để trống nếu không muốn ghi.</p>
        <div className="grid gap-2 sm:grid-cols-2">
          {WEEKDAYS.map((d) => (
            <label key={d} className="flex items-center gap-2 text-sm">
              <span className="w-20 shrink-0 text-muted">{WEEKDAY_LABEL[d]}</span>
              <input name={`hours_${d}`} defaultValue={p?.hours[d] ?? ""} maxLength={60} className="input" />
            </label>
          ))}
        </div>
      </fieldset>

      <fieldset className="flex flex-col gap-2">
        <legend className="text-sm font-semibold text-foreground">Mạng xã hội</legend>
        <div className="grid gap-3 sm:grid-cols-2">
          {(["facebook", "instagram", "tiktok", "youtube"] as const).map((k) => (
            <label key={k} className="field">
              {k === "facebook" ? "Facebook" : k === "instagram" ? "Instagram" : k === "tiktok" ? "TikTok" : "YouTube"}
              <input name={k} defaultValue={p?.[k]} maxLength={200} className="input" placeholder="@tên hoặc link" />
            </label>
          ))}
        </div>
      </fieldset>

      <label className="field">
        Giới thiệu bằng tiếng Đức (Beschreibung auf Deutsch)
        <textarea ref={deRef} name="descriptionDe" rows={5} defaultValue={p?.descriptionDe} maxLength={5000} className="input min-h-28 py-2" />
        <span className="field-hint">Hiện trên trang hồ sơ cho đồng nghiệp, đối tác người Đức. Không bắt buộc.</span>
      </label>
      <div className="-mt-2 flex flex-wrap items-center gap-3">
        <Button type="button" size="sm" onClick={translate} disabled={translating}>
          <Languages className="size-4" aria-hidden /> {translating ? "Đang dịch…" : "Dịch tự động từ phần tiếng Việt"}
        </Button>
        {msg && <span className="text-xs text-muted">{msg}</span>}
      </div>
    </>
  );
}
