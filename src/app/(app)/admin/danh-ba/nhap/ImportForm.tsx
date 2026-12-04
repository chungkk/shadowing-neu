"use client";

import { useActionState } from "react";
import { Upload } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { importAction, type AdminDirState } from "../actions";

export default function ImportForm() {
  const [state, action, busy] = useActionState<AdminDirState, FormData>(importAction, {});
  return (
    <form action={action} className="flex flex-col gap-3">
      <label className="field">
        File JSON
        <input type="file" name="file" accept="application/json,.json" required className="input py-1.5" />
      </label>
      <label className="field">
        Hồ sơ mới nhập vào ở trạng thái
        <select name="status" defaultValue="pending">
          <option value="pending">Chờ duyệt (xem lại từng hồ sơ rồi mới hiện)</option>
          <option value="published">Hiện ngay</option>
        </select>
      </label>
      {state.error && <p className="field-error text-sm">{state.error}</p>}
      {state.ok && <p className="alert alert-ok text-sm">{state.ok}</p>}
      {state.result && state.result.errors.length > 0 && (
        <details className="text-xs text-muted">
          <summary>{state.result.errors.length} dòng bị bỏ qua</summary>
          <ul className="mt-1 list-disc pl-5">
            {state.result.errors.slice(0, 50).map((e) => (
              <li key={e}>{e}</li>
            ))}
          </ul>
        </details>
      )}
      <div>
        <Button type="submit" variant="primary" disabled={busy}>
          <Upload className="size-4" aria-hidden /> {busy ? "Đang nhập…" : "Nhập"}
        </Button>
      </div>
    </form>
  );
}
