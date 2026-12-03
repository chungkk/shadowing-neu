"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Car, Check, Database, Star, Trash2, Vibrate } from "lucide-react";
import { Row } from "@/components/SettingsForms";
import { setLicenseClass } from "@/app/(app)/lai-xe/actions";
import { clientApi } from "@/lib/client-api";
import { useLocalStorage } from "@/hooks/useLocalStorage";
import { useConfirm } from "@/components/ConfirmDialog";
import { Button } from "@/components/ui/Button";

/** Chọn hạng bằng dạng danh sách thả xuống (trang Cài đặt) */
export function ClassSelect({ groups, current, compact }: { groups: { title: string; classes: ClassOption[] }[]; current: string; compact?: boolean }) {
  const [pending, start] = useTransition();
  return (
    <label className={`field w-full ${compact ? "sm:w-56" : "max-w-sm"}`}>
      <span className={compact ? "sr-only" : undefined}>Hạng bằng</span>
      <select
        value={current}
        disabled={pending}
        onChange={(e) => {
          const v = e.target.value;
          start(() => setLicenseClass(v));
        }}
        className="min-h-11 w-full min-w-0 font-bold"
      >
        {groups.map((g) => (
          <optgroup key={g.title} label={g.title}>
            {g.classes.map((c) => (
              <option key={c.id} value={c.id}>
                {c.id} · {c.vi}
              </option>
            ))}
          </optgroup>
        ))}
      </select>
    </label>
  );
}

/** Hàng "Hạng bằng" (trang Hồ sơ & cài đặt, trang cài đặt Lái xe): hạng bằng đang học + chọn hạng khác */
export function DrivingSettings({ groups, current }: { groups: { title: string; classes: ClassOption[] }[]; current: string }) {
  const info = groups.flatMap((g) => g.classes).find((c) => c.id === current);
  return (
    <Row
      icon={Car}
      title="Hạng bằng"
      desc={
        info ? (
          <>
            Đang học hạng <b className="text-foreground">{info.name}</b> · {info.vi} — {info.count.toLocaleString("vi-VN")} câu, thi {info.exam}.{" "}
            <Link href="/lai-xe/hang" className="font-bold text-link hover:underline">
              Mô tả từng hạng
            </Link>
          </>
        ) : (
          "Chọn hạng bằng bạn đang học. Bản dịch câu hỏi là tiếng Việt."
        )
      }
      action={<ClassSelect groups={groups} current={current} compact />}
    />
  );
}

export type ClassOption = { id: string; name: string; description: string; vi: string; count: number; exam: string };

/** Lưới chọn hạng bằng theo nhóm xe */
export function ClassPicker({ groups, current }: { groups: { title: string; classes: ClassOption[] }[]; current: string }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [choosing, setChoosing] = useState<string | null>(null);
  return (
    <div className="flex flex-col gap-6">
      {groups.map((g) => (
        <section key={g.title} className="flex flex-col gap-3">
          <h2 className="section-title">{g.title}</h2>
          <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {g.classes.map((c) => {
              const on = c.id === current;
              return (
                <li key={c.id}>
                  <button
                    type="button"
                    disabled={pending}
                    aria-pressed={on}
                    onClick={() => {
                      setChoosing(c.id);
                      start(async () => {
                        await setLicenseClass(c.id);
                        router.push("/lai-xe");
                      });
                    }}
                    className={`tile card-link flex h-full min-h-[5.5rem] w-full cursor-pointer items-start gap-3 text-left disabled:cursor-wait ${on ? "border-accent bg-accent-soft shadow-[inset_0_0_0_1px_var(--accent)]" : ""}`}
                  >
                    <span className={`icon-bubble h-11 min-w-11 px-1.5 font-display text-lg font-extrabold ${on ? "bg-accent text-on-accent" : "tint-muted"}`}>{c.id}</span>
                    <span className="flex min-w-0 flex-1 flex-col">
                      <span className="font-bold">
                        {c.vi} <span className="text-sm font-bold text-muted">· {c.name}</span>
                      </span>
                      <span className="text-sm text-muted">{c.description}</span>
                      <span className="mt-1 text-xs font-bold text-muted tabular-nums">
                        {c.count.toLocaleString("vi-VN")} câu · thi {c.exam}
                      </span>
                    </span>
                    {on && (
                      <span className="badge badge-accent shrink-0">
                        <Check className="size-3.5" aria-hidden /> Đang học
                      </span>
                    )}
                    {pending && choosing === c.id && <span className="badge badge-muted shrink-0">Đang đổi…</span>}
                  </button>
                </li>
              );
            })}
          </ul>
        </section>
      ))}
    </div>
  );
}

/** Khoá localStorage của từng phần: "lx" = Lái xe, "lid" = Leben in Deutschland (DrivingRunner / LidRunner đọc cùng khoá) */
export type PrefScope = "lx" | "lid";

/** Làm sai tự đánh dấu, làm đúng tự bỏ đánh dấu — LiD mặc định bật (như app), Lái xe mặc định tắt */
export function useAutoMark(scope: PrefScope) {
  return useLocalStorage<boolean>(`${scope}:auto-mark`, scope === "lid");
}

/** Rung khi trả lời sai (điện thoại) */
export function useVibrate(scope: PrefScope) {
  return useLocalStorage<boolean>(`${scope}:vibrate`, true);
}

export function AutoMarkToggle({ scope = "lid" }: { scope?: PrefScope }) {
  const [on, setOn] = useAutoMark(scope);
  return (
    <label className="check min-h-11 text-sm font-bold">
      <input type="checkbox" checked={on} onChange={(e) => setOn(e.target.checked)} className="size-5" />
      Tự đánh dấu câu làm sai, bỏ đánh dấu khi làm đúng
    </label>
  );
}

export function VibrateToggle({ scope = "lid" }: { scope?: PrefScope }) {
  const [on, setOn] = useVibrate(scope);
  return (
    <label className="check min-h-11 text-sm font-bold">
      <input type="checkbox" checked={on} onChange={(e) => setOn(e.target.checked)} className="size-5" />
      Rung khi trả lời sai (điện thoại)
    </label>
  );
}

/** Hàng bật / tắt trong trang Hồ sơ & cài đặt */
function SwitchRow({ icon, title, desc, on, setOn }: { icon: typeof Car; title: string; desc: string; on: boolean; setOn: (v: boolean) => void }) {
  return (
    <Row
      icon={icon}
      title={title}
      desc={desc}
      action={
        <label className="check min-h-11 cursor-pointer text-sm font-bold">
          <input type="checkbox" checked={on} onChange={(e) => setOn(e.target.checked)} className="size-5" />
          {on ? "Bật" : "Tắt"}
        </label>
      }
    />
  );
}

/** Các hàng cài đặt chung của 1 phần luyện thi (trang Hồ sơ & cài đặt): tự đánh dấu (khi đã đăng nhập) · rung · xoá tiến độ */
export function QuizPrefRows({ scope, userId }: { scope: PrefScope; userId: number }) {
  const [autoMark, setAutoMark] = useAutoMark(scope);
  const [vibrate, setVibrate] = useVibrate(scope);
  return (
    <>
      <SwitchRow icon={Star} title="Tự đánh dấu câu sai" desc="Làm sai thì tự thêm vào Câu đánh dấu, làm đúng thì tự bỏ ra." on={autoMark} setOn={setAutoMark} />
      <SwitchRow icon={Vibrate} title="Rung khi trả lời sai" desc="Chỉ trên điện thoại có hỗ trợ rung." on={vibrate} setOn={setVibrate} />
      <Row
        icon={Database}
        title="Tiến độ"
        desc="Xoá câu đã làm, câu đánh dấu và lịch sử thi của phần này."
        wide
        action={<ResetProgress module={scope === "lid" ? "lid" : "fuehrerschein"} userId={userId} size="sm" />}
      />
    </>
  );
}

/** Xoá toàn bộ tiến độ (câu đã làm, đánh dấu, lịch sử thi) của 1 phần */
export function ResetProgress({ module = "fuehrerschein", userId, size }: { module?: "fuehrerschein" | "lid"; userId?: number; size?: "sm" }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [ask, confirmDialog] = useConfirm();
  return (
    <div className="flex flex-col items-start gap-2">
      <Button
        type="button"
        variant="red"
        size={size}
        disabled={busy}
        onClick={async () => {
          const ok = await ask({
            title: `Xoá toàn bộ tiến độ ${module === "lid" ? "Leben in Deutschland" : "lái xe"}?`,
            text: "Câu đã làm, câu đánh dấu và lịch sử thi sẽ bị xoá. Không hoàn tác được.",
            ok: "Xoá tiến độ",
            tone: "red",
            icon: <Trash2 className="size-5" />,
          });
          if (!ok) return;
          setBusy(true);
          setError("");
          try {
            await clientApi("/quiz", { method: "DELETE", body: { module, all: true } });
            // Vị trí học dở của phần này cũng là tiến độ → xoá theo
            try {
              const prefix = module === "lid" ? (userId !== undefined ? `pos:u${userId}:lid:` : "pos:lid:") : "pos:laixe:";
              for (const k of Object.keys(localStorage)) if (k.startsWith(prefix)) localStorage.removeItem(k);
            } catch {}
            router.refresh();
          } catch (e) {
            setError((e as Error).message);
          } finally {
            setBusy(false);
          }
        }}
      >
        <Trash2 className="size-4" /> Xoá tiến độ
      </Button>
      {error && (
        <p className="alert alert-err" role="alert">
          {error}
        </p>
      )}
      {confirmDialog}
    </div>
  );
}
