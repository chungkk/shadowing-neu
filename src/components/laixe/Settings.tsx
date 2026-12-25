"use client";

import { useEffect, useId, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Car, Check, ChevronDown, Database, Star, Trash2 } from "lucide-react";
import { Row } from "@/components/SettingsForms";
import { setLicenseClass } from "@/app/(app)/lai-xe/actions";
import { clientApi } from "@/lib/client-api";
import { useLocalStorage } from "@/hooks/useLocalStorage";
import { useConfirm } from "@/components/ConfirmDialog";
import { Button } from "@/components/ui/Button";

/** Chọn hạng bằng dạng nút + bảng chọn thả xuống theo nhóm xe (trang Cài đặt) */
export function ClassSelect({ groups, current, compact }: { groups: { title: string; classes: ClassOption[] }[]; current: string; compact?: boolean }) {
  const [pending, start] = useTransition();
  const [open, setOpen] = useState(false);
  const [picked, setPicked] = useState(current);
  const [active, setActive] = useState(current);
  const box = useRef<HTMLDivElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const id = useId();
  const all = groups.flatMap((g) => g.classes);
  const value = pending ? picked : current;
  const sel = all.find((c) => c.id === value);

  useEffect(() => {
    if (!open) return;
    const away = (e: PointerEvent) => !box.current?.contains(e.target as Node) && setOpen(false);
    document.addEventListener("pointerdown", away);
    list.current?.focus();
    list.current?.querySelector('[aria-selected="true"]')?.scrollIntoView({ block: "nearest" });
    return () => document.removeEventListener("pointerdown", away);
  }, [open]);

  useEffect(() => {
    if (open) document.getElementById(`${id}-${active}`)?.scrollIntoView({ block: "nearest" });
  }, [open, active, id]);

  const toggle = () => {
    setActive(value);
    setOpen((o) => !o);
  };
  const choose = (v: string) => {
    setOpen(false);
    box.current?.querySelector("button")?.focus();
    if (v === value) return;
    setPicked(v);
    start(() => setLicenseClass(v));
  };
  const onKey = (e: React.KeyboardEvent) => {
    const i = all.findIndex((c) => c.id === active);
    const go = (j: number) => setActive(all[(j + all.length) % all.length].id);
    if (e.key === "ArrowDown") go(i + 1);
    else if (e.key === "ArrowUp") go(i - 1);
    else if (e.key === "Home") go(0);
    else if (e.key === "End") go(all.length - 1);
    else if (e.key === "Enter" || e.key === " ") choose(active);
    else if (e.key === "Escape" || e.key === "Tab") {
      setOpen(false);
      if (e.key === "Escape") box.current?.querySelector("button")?.focus();
      return;
    } else return;
    e.preventDefault();
  };

  return (
    <div ref={box} className={`relative w-full ${compact ? "sm:w-64" : "max-w-sm"}`}>
      {!compact && <span className="mb-1.5 block text-sm font-medium">Hạng bằng</span>}
      <button
        type="button"
        disabled={pending}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={compact ? `Hạng bằng: ${sel ? `${sel.id} · ${sel.vi}` : value}` : undefined}
        onClick={toggle}
        onKeyDown={(e) => {
          if (!open && (e.key === "ArrowDown" || e.key === "ArrowUp")) {
            e.preventDefault();
            toggle();
          }
        }}
        className={`flex min-h-11 w-full cursor-pointer items-center gap-2.5 rounded-[var(--radius)] border bg-card py-1.5 pr-2.5 pl-1.5 text-left transition-[border-color,box-shadow] outline-none hover:border-line-strong focus-visible:border-accent focus-visible:shadow-[0_0_0_3px_color-mix(in_srgb,var(--accent)_16%,transparent)] disabled:cursor-wait ${open ? "border-accent shadow-[0_0_0_3px_color-mix(in_srgb,var(--accent)_16%,transparent)]" : "border-border"}`}
      >
        <span className="icon-bubble h-8 min-w-8 rounded-lg bg-accent-dark px-1 font-display text-sm font-extrabold text-on-accent">{value}</span>
        <span className="min-w-0 flex-1 truncate text-sm font-bold">{pending ? "Đang đổi…" : (sel?.vi ?? "Chọn hạng")}</span>
        <ChevronDown className={`size-4 shrink-0 text-muted transition-transform ${open ? "rotate-180" : ""}`} aria-hidden />
      </button>
      {open && (
        <div className={`absolute top-full z-50 w-[22rem] max-w-[calc(100vw-1.5rem)] pt-1.5 ${compact ? "right-0" : "left-0"}`}>
          <div
            ref={list}
            role="listbox"
            tabIndex={-1}
            aria-label="Hạng bằng"
            aria-activedescendant={`${id}-${active}`}
            onKeyDown={onKey}
            className="popover max-h-[min(70vh,30rem)] overflow-y-auto outline-none"
          >
            {groups.map((g, gi) => (
              <div key={g.title} role="group" aria-label={g.title}>
                {gi > 0 && <div className="menu-sep" />}
                <p className="menu-label" aria-hidden>
                  {g.title}
                </p>
                {g.classes.map((c) => {
                  const on = c.id === value;
                  return (
                    <div
                      key={c.id}
                      id={`${id}-${c.id}`}
                      role="option"
                      aria-selected={on}
                      onClick={() => choose(c.id)}
                      onPointerMove={() => setActive(c.id)}
                      className={`flex min-h-11 cursor-pointer items-center gap-3 rounded-lg px-2 py-1.5 transition-colors ${on ? "bg-accent-soft" : ""} ${c.id === active && !on ? "bg-card-2" : ""} ${c.id === active && on ? "shadow-[inset_0_0_0_1px_var(--accent)]" : ""}`}
                    >
                      <span className={`icon-bubble h-8 min-w-9 rounded-lg px-1 font-display text-sm font-extrabold ${on ? "bg-accent-dark text-on-accent" : "tint-muted"}`}>{c.id}</span>
                      <span className="flex min-w-0 flex-1 flex-col">
                        <span className={`truncate text-sm font-bold ${on ? "text-accent-text" : ""}`}>{c.vi}</span>
                        <span className="text-xs text-muted tabular-nums">
                          {c.count.toLocaleString("vi-VN")} câu · thi {c.exam}
                        </span>
                      </span>
                      {on && <Check className="size-4 shrink-0 text-accent-text" aria-hidden />}
                    </div>
                  );
                })}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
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
      wide // điện thoại: nút chọn hạng xuống dòng riêng, không ép cột mô tả còn ~65px (giống hàng Bang)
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
                    <span className={`icon-bubble h-11 min-w-11 px-1.5 font-display text-lg font-extrabold ${on ? "bg-accent-dark text-on-accent" : "tint-muted"}`}>{c.id}</span>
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

export function AutoMarkToggle({ scope = "lid" }: { scope?: PrefScope }) {
  const [on, setOn] = useAutoMark(scope);
  return (
    <label className="check min-h-11 text-sm font-bold">
      <input type="checkbox" checked={on} onChange={(e) => setOn(e.target.checked)} className="size-5" />
      Tự đánh dấu câu làm sai, bỏ đánh dấu khi làm đúng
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

/** Các hàng cài đặt chung của 1 phần luyện thi (trang Hồ sơ & cài đặt): tự đánh dấu (khi đã đăng nhập) · xoá tiến độ */
export function QuizPrefRows({ scope, userId }: { scope: PrefScope; userId: number }) {
  const [autoMark, setAutoMark] = useAutoMark(scope);
  return (
    <>
      <SwitchRow icon={Star} title="Tự đánh dấu câu sai" desc="Làm sai thì tự thêm vào Câu đánh dấu, làm đúng thì tự bỏ ra." on={autoMark} setOn={setAutoMark} />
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

/** Xoá toàn bộ tiến độ (câu đã làm, đánh dấu, lịch sử thi) của 1 phần — size="sm" (hàng trong Hồ sơ & cài đặt): nút viền đỏ, nhẹ hơn nút đỏ đặc */
export function ResetProgress({ module = "fuehrerschein", userId, size }: { module?: "fuehrerschein" | "lid"; userId?: number; size?: "sm" }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [ask, confirmDialog] = useConfirm();
  return (
    <div className="flex flex-col items-start gap-2">
      <Button
        type="button"
        variant={size === "sm" ? undefined : "red"}
        className={size === "sm" ? "settings-danger-btn" : undefined}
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
              // Khoá theo tài khoản "pos:u<id>:<phần>:…" + khoá chung bản cũ "pos:<phần>:…"
              const part = module === "lid" ? "lid:" : "laixe:";
              const prefixes = [`pos:${part}`, ...(userId !== undefined ? [`pos:u${userId}:${part}`] : [])];
              for (const k of Object.keys(localStorage)) if (prefixes.some((p) => k.startsWith(p))) localStorage.removeItem(k);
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
