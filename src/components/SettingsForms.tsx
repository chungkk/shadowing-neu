"use client";

import { Children, startTransition, useActionState, useEffect, useRef, useState, useTransition, type ReactNode } from "react";
import {
  BookmarkPlus,
  Camera,
  Car,
  ChevronRight,
  CircleAlert,
  CircleCheck,
  Database,
  Download,
  KeyRound,
  Landmark,
  Languages,
  LogOut,
  Mail,
  ShieldAlert,
  Trash2,
  UserRound,
} from "lucide-react";
import { deleteAccount, deleteAvatar, logoutOtherDevices, requestEmailChange, submitEmailChange, updatePassword, updateProfile, uploadAvatar, type FormResult } from "@/app/(app)/account-actions";
import { logout } from "@/app/(app)/auth-actions";
import { clientApi } from "@/lib/client-api";
import Link from "next/link";
import Avatar from "./Avatar";
import { Button } from "@/components/ui/Button";

function Status({ state }: { state: FormResult }) {
  if (state.error)
    return (
      <p role="alert" className="alert alert-err">
        <CircleAlert className="mt-px size-4 shrink-0" aria-hidden /> {state.error}
      </p>
    );
  if (state.ok)
    return (
      <p role="status" className="alert alert-ok">
        <CircleCheck className="mt-px size-4 shrink-0" aria-hidden /> {state.ok}
      </p>
    );
  return null;
}

/** 1 nhóm cài đặt: tiêu đề nhóm (ngoài khung, là đích của menu mục) + khung chứa các hàng */
function Group({
  id,
  title,
  desc,
  link,
  children,
}: {
  id: string;
  title: string;
  desc?: string;
  link?: { href: string; label: string }; // trang cài đặt riêng của phần này
  children: ReactNode;
}) {
  return (
    <section id={id} aria-labelledby={`${id}-h`} className="flex scroll-mt-24 flex-col gap-3">
      <div className="flex flex-wrap items-end justify-between gap-x-4 gap-y-1">
        <div className="min-w-0">
          <h2 id={`${id}-h`} className="section-title">
            {title}
          </h2>
          {desc && <p className="mt-0.5 text-sm text-muted">{desc}</p>}
        </div>
        {link && (
          <Link href={link.href} className="flex items-center gap-0.5 text-sm font-bold text-link hover:underline">
            {link.label} <ChevronRight className="size-4" aria-hidden />
          </Link>
        )}
      </div>
      <div className="settings-card">{children}</div>
    </section>
  );
}

/**
 * 1 hàng cài đặt: bên trái tên + mô tả, giữa giá trị hiện tại, phải nút. `children` (form sửa) mở ra bên dưới hàng.
 * Điện thoại: xếp dọc, nút xuống dưới.
 */
export function Row({
  icon: Icon,
  title,
  desc,
  value,
  action,
  wide,
  danger,
  children,
}: {
  icon: typeof UserRound;
  title: string;
  desc?: ReactNode;
  value?: ReactNode;
  action?: ReactNode;
  wide?: boolean; // nút chữ dài → điện thoại: xuống dòng dưới mô tả
  danger?: boolean; // hàng xoá / không hoàn tác: tên + biểu tượng màu đỏ
  children?: ReactNode;
}) {
  return (
    <div className={`settings-row ${danger ? "settings-row-danger" : ""}`}>
      <div className="settings-row-head">
        <span className="settings-row-icon" aria-hidden>
          <Icon className="size-[18px]" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="font-bold">{title}</p>
          {desc && <p className="text-sm text-muted">{desc}</p>}
        </div>
        {value !== undefined && <div className="settings-row-value">{value}</div>}
        {action && <div className={`settings-row-action ${wide ? "settings-row-action-wide" : ""}`}>{action}</div>}
      </div>
      {Children.toArray(children).length > 0 && <div className="settings-row-body">{children}</div>}
    </div>
  );
}

/** Nút "Đổi" / "Huỷ" của hàng có form mở ra */
function EditToggle({ open, onToggle, label = "Đổi" }: { open: boolean; onToggle: () => void; label?: string }) {
  return (
    <Button type="button" size="sm" aria-expanded={open} onClick={onToggle}>
      {open ? "Huỷ" : label}
    </Button>
  );
}

/** Cắt giữa ảnh thành hình vuông 400×400 JPEG (~50 KB) trước khi gửi */
async function squareJpeg(file: File): Promise<Blob> {
  const img = await createImageBitmap(file);
  const side = Math.min(img.width, img.height);
  const canvas = Object.assign(document.createElement("canvas"), { width: 400, height: 400 });
  canvas.getContext("2d")!.drawImage(img, (img.width - side) / 2, (img.height - side) / 2, side, side, 0, 0, 400, 400);
  img.close();
  return new Promise((ok, fail) => canvas.toBlob((b) => (b ? ok(b) : fail(new Error())), "image/jpeg", 0.88));
}

const joined = (createdAt: string) => createdAt.slice(0, 10).split("-").reverse().join("/");

/** Tên hiển thị: sửa ngay trong hàng */
function NameRow({ name }: { name: string }) {
  const [state, action, saving] = useActionState(updateProfile, {});
  const [open, setOpen] = useState(false);
  useEffect(() => {
    if (state.ok) setOpen(false); // eslint-disable-line react-hooks/set-state-in-effect -- lưu xong thì đóng form
  }, [state]);
  return (
    <Row
      icon={UserRound}
      title="Tên hiển thị"
      desc="Hiện trên bảng xếp hạng học viên."
      value={!open && <span className="truncate">{name}</span>}
      action={<EditToggle open={open} onToggle={() => setOpen(!open)} />}
    >
      {open && (
        <form action={action} className="settings-inline">
          <label className="field min-w-0 flex-1 text-sm">
            <span className="sr-only">Tên hiển thị</span>
            <input name="name" className="input text-foreground" defaultValue={name} maxLength={60} required autoFocus />
          </label>
          <Button type="submit" variant="primary" disabled={saving}>
            {saving ? "Đang lưu…" : "Lưu"}
          </Button>
        </form>
      )}
      {!open && state.ok && <Status state={state} />}
      {open && <Status state={state} />}
    </Row>
  );
}

/** Đổi email bước 2: nhập mã. Đổi xong trang tải lại → `current` là email mới → về bước 1 */
function EmailCodeForm({ sentTo, onBack, onResend }: { sentTo: string; onBack: () => void; onResend: () => Promise<string | null> }) {
  const [state, action, confirming] = useActionState(submitEmailChange, {});
  const [code, setCode] = useState("");
  const [resend, setResend] = useState<{ at: number; error?: string; ok?: boolean }>(() => ({ at: Date.now() }));
  const [now, setNow] = useState(() => Date.now());
  const wait = Math.max(0, 30 - Math.floor((now - resend.at) / 1000)); // chờ 30 giây giữa 2 lần gửi
  useEffect(() => {
    if (!wait) return;
    const id = setTimeout(() => setNow(Date.now()), 1000);
    return () => clearTimeout(id);
  }, [wait, now]);
  return (
    <form action={action} className="flex flex-col gap-3">
      <p className="text-sm text-muted">Đã gửi mã 6 số tới <b className="text-foreground">{sentTo}</b>. Kiểm tra cả thư mục Spam.</p>
      <input type="hidden" name="email" value={sentTo} />
      <div className="settings-inline">
        <label className="field min-w-0 flex-1 text-sm sm:max-w-56">
          Mã xác nhận
          {/* Dán "123 456" / "123-456" → chỉ giữ 6 chữ số */}
          <input
            name="code"
            value={code}
            onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
            className="input text-foreground tracking-[0.3em] tabular-nums"
            inputMode="numeric"
            autoComplete="one-time-code"
            required
            autoFocus
          />
        </label>
        <Button type="button" onClick={onBack}>
          Quay lại
        </Button>
        <Button type="submit" variant="primary" disabled={confirming}>
          {confirming ? "Đang lưu…" : "Xác nhận"}
        </Button>
      </div>
      <Status state={state} />
      <p className="text-xs text-muted">
        Không nhận được mã?{" "}
        <button
          type="button"
          className="font-bold text-link hover:underline disabled:font-medium disabled:text-muted disabled:no-underline"
          disabled={wait > 0}
          onClick={async () => {
            const error = await onResend();
            setResend({ at: Date.now(), error: error ?? undefined, ok: !error });
            setNow(Date.now());
          }}
        >
          {wait > 0 ? `Gửi lại mã sau ${wait} giây` : "Gửi lại mã"}
        </button>
        {resend.ok && " · Đã gửi mã mới."}
      </p>
      {resend.error && <Status state={{ error: resend.error }} />}
    </form>
  );
}

/** Email: hiện email hiện tại, bấm Đổi → nhập email mới (+ mật khẩu) → gửi mã → nhập mã */
function EmailRow({ email: current, hasPassword, fixed }: { email: string; hasPassword: boolean; fixed: boolean }) {
  const [open, setOpen] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [sentTo, setSentTo] = useState(""); // khác rỗng = đã gửi mã, đang chờ nhập
  const [error, setError] = useState("");
  const [sending, setSending] = useState(false);

  const send = async () => {
    setSending(true);
    setError("");
    const err = await requestEmailChange({ email, password });
    setSending(false);
    if (err) return setError(err);
    setSentTo(email.trim().toLowerCase());
    // Giữ mật khẩu trong trạng thái của form tới khi đóng: "Gửi lại mã" cần kiểm tra lại mật khẩu
  };

  const changed = !!sentTo && sentTo === current; // đổi xong: `current` đã là email mới
  const waiting = !!sentTo && !changed;
  const close = () => {
    setOpen(false);
    setSentTo("");
    setError("");
    setPassword("");
  };

  return (
    <Row
      icon={Mail}
      title="Email"
      desc={fixed ? "Email admin chính lấy từ biến ADMIN_EMAIL trên server." : "Dùng để đăng nhập và nhận mã xác nhận."}
      value={<span className="truncate">{current}</span>}
      action={!fixed && <EditToggle open={open && !changed} onToggle={() => (open && !changed ? close() : (setOpen(true), setSentTo("")))} />}
    >
      {open && waiting && <EmailCodeForm sentTo={sentTo} onBack={() => setSentTo("")} onResend={() => requestEmailChange({ email: sentTo, password })} />}
      {open && !sentTo && (
        <form
          className="flex flex-col gap-3"
          onSubmit={(e) => {
            e.preventDefault();
            send();
          }}
        >
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="field text-sm">
              Email mới
              <input type="email" className="input text-foreground" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" required autoFocus />
            </label>
            {hasPassword && (
              <label className="field text-sm">
                Mật khẩu hiện tại
                <input type="password" className="input text-foreground" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="current-password" required />
              </label>
            )}
          </div>
          <Status state={{ error }} />
          <Button type="submit" variant="primary" className="self-end max-sm:w-full" disabled={sending}>
            {sending ? "Đang gửi mã…" : "Gửi mã xác nhận"}
          </Button>
        </form>
      )}
      {changed && <Status state={{ ok: "Đã đổi email" }} />}
    </Row>
  );
}

/** Mật khẩu — tự gọi action trong onSubmit: React không reset form, nhập sai không mất chữ */
function PasswordRow({ hasPassword, fixed }: { hasPassword: boolean; fixed: boolean }) {
  const [state, action, saving] = useActionState(updatePassword, {});
  const [open, setOpen] = useState(false);
  useEffect(() => {
    if (state.ok) setOpen(false); // eslint-disable-line react-hooks/set-state-in-effect -- đổi xong thì đóng form
  }, [state]);
  return (
    <Row
      icon={KeyRound}
      title="Mật khẩu"
      desc={
        fixed ? (
          <>
            Lấy từ biến <kbd>ADMIN_PASSWORD</kbd> trên server — sửa trên Coolify rồi Redeploy.
          </>
        ) : hasPassword ? (
          "Đổi xong, các thiết bị khác sẽ bị đăng xuất."
        ) : (
          "Bạn đang đăng nhập bằng Google / Apple. Đặt mật khẩu để đăng nhập được cả bằng email."
        )
      }
      value={!fixed && <span className={hasPassword ? "tracking-[0.2em]" : "text-muted"}>{hasPassword ? "••••••••" : "Chưa đặt"}</span>}
      action={!fixed && <EditToggle open={open} onToggle={() => setOpen(!open)} label={hasPassword ? "Đổi" : "Đặt"} />}
    >
      {open && (
        <form
          action={action}
          className="flex flex-col gap-3"
          onSubmit={(e) => {
            e.preventDefault();
            const data = new FormData(e.currentTarget);
            startTransition(() => action(data));
          }}
        >
          <div className="grid gap-3 sm:grid-cols-2">
            {hasPassword && (
              <label className="field text-sm sm:col-span-2">
                Mật khẩu hiện tại
                <input name="current" type="password" className="input text-foreground" autoComplete="current-password" required autoFocus />
              </label>
            )}
            <label className="field text-sm">
              Mật khẩu mới
              <input name="next" type="password" placeholder="Ít nhất 8 ký tự" className="input text-foreground" autoComplete="new-password" minLength={8} required autoFocus={!hasPassword} />
            </label>
            <label className="field text-sm">
              Nhập lại mật khẩu mới
              <input name="confirm" type="password" className="input text-foreground" autoComplete="new-password" minLength={8} required />
            </label>
          </div>
          <Status state={state} />
          <Button type="submit" variant="primary" className="self-end max-sm:w-full" disabled={saving}>
            {saving ? "Đang lưu…" : hasPassword ? "Đổi mật khẩu" : "Đặt mật khẩu"}
          </Button>
        </form>
      )}
      {!open && (state.ok || state.error) && <Status state={state} />}
    </Row>
  );
}

/** Gửi bản sao toàn bộ dữ liệu tài khoản (JSON) về email — tối đa 3 lần / ngày */
function ExportRow() {
  const [state, setState] = useState<FormResult>({});
  const [sending, setSending] = useState(false);
  const send = async () => {
    setSending(true);
    setState({});
    try {
      const r = await clientApi<{ email: string }>("/me/export", { method: "POST" });
      setState({ ok: `Đã gửi bản sao tới ${r.email}. Kiểm tra cả thư mục Spam.` });
    } catch (e) {
      setState({ error: (e as Error).message });
    }
    setSending(false);
  };
  return (
    <Row
      icon={Download}
      title="Bản sao dữ liệu"
      desc="Gửi toàn bộ tài khoản, sổ từ vựng, tiến độ và Exp (JSON) về email của bạn."
      wide
      action={
        <Button size="sm" onClick={send} disabled={sending}>
          {sending ? "Đang gửi…" : "Gửi qua email"}
        </Button>
      }
    >
      {(state.ok || state.error) && <Status state={state} />}
    </Row>
  );
}

const SECTIONS = [
  { id: "ho-so", label: "Hồ sơ & tiến độ", icon: UserRound },
  { id: "tieng-duc", label: "Tiếng Đức", icon: Languages },
  { id: "lai-xe", label: "Lái xe", icon: Car },
  { id: "lid", label: "Leben in DE", icon: Landmark },
  { id: "tai-khoan", label: "Tài khoản", icon: KeyRound },
  { id: "du-lieu", label: "Dữ liệu", icon: Database },
] as const;

/** Menu mục: máy tính — cột trái dính khi cuộn; điện thoại — hàng chip cuộn ngang. Mục đang xem được tô (theo vị trí cuộn) */
function SectionNav({ ids }: { ids: string[] }) {
  const [active, setActive] = useState(ids[0]);
  useEffect(() => {
    const els = ids.map((id) => document.getElementById(id)).filter((e): e is HTMLElement => !!e);
    const io = new IntersectionObserver(
      (entries) => {
        const hit = entries.filter((e) => e.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top)[0];
        if (hit) setActive(hit.target.id);
      },
      { rootMargin: "-20% 0px -65% 0px" },
    );
    els.forEach((e) => io.observe(e));
    // Mục cuối ngắn ("Dữ liệu") không bao giờ lọt vào vùng giữa màn → cuộn chạm đáy trang thì tô mục cuối
    const onScroll = () => {
      if (window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 4) setActive(ids[ids.length - 1]);
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      io.disconnect();
      window.removeEventListener("scroll", onScroll);
    };
  }, [ids]);
  const items = SECTIONS.filter((s) => ids.includes(s.id));
  return (
    <nav aria-label="Các mục cài đặt" className="settings-nav">
      <ul className="scroll-row flex gap-2 max-lg:-mx-4 max-lg:px-4 lg:flex-col lg:gap-0.5">
        {items.map(({ id, label, icon: Icon }) => (
          <li key={id}>
            <a
              href={`#${id}`}
              aria-current={active === id ? "true" : undefined}
              className="settings-nav-link"
              onClick={() => setActive(id)}
            >
              <Icon className="size-4 shrink-0" aria-hidden /> {label}
            </a>
          </li>
        ))}
      </ul>
    </nav>
  );
}

/** Tự lưu từ vừa tra trong bài học vào sổ từ vựng — theo tài khoản (web + app), đổi là lưu ngay */
function VocabAutoSaveRow({ initial }: { initial: boolean }) {
  const [on, setOn] = useState(initial);
  const [error, setError] = useState("");
  const change = (next: boolean) => {
    setOn(next);
    setError("");
    clientApi("/me", { method: "PATCH", body: { vocabAutoSave: next } }).catch((e: Error) => {
      setOn(!next);
      setError(e.message);
    });
  };
  return (
    <Row
      icon={BookmarkPlus}
      title="Tự lưu từ đã tra"
      desc="Bấm vào một từ trong bài học để xem nghĩa là từ đó tự vào sổ từ vựng và lịch ôn. Áp dụng cho web và app."
      action={
        <label className="check min-h-11 cursor-pointer text-sm font-bold">
          <input type="checkbox" checked={on} onChange={(e) => change(e.target.checked)} className="size-5" />
          {on ? "Bật" : "Tắt"}
        </label>
      }
    >
      {error && (
        <p role="alert" className="alert alert-err">
          {error}
        </p>
      )}
    </Row>
  );
}

/**
 * Trang cài đặt: menu mục (trái) + các nhóm:
 * Hồ sơ & tiến độ (1 thẻ: ảnh, tên, vai trò + `progress`) · Tiếng Đức (tự lưu từ) · Lái xe (`driving`) · LiD (`lid`)
 * · Tài khoản (tên, email, mật khẩu, đăng xuất) · Dữ liệu (bản sao, xoá tài khoản)
 */
export default function SettingsForms({
  user,
  fixedAdmin,
  progress,
  driving,
  lid,
}: {
  user: {
    id: number;
    name: string;
    email: string;
    admin: boolean;
    createdAt: string;
    avatarAt: number | null;
    hasPassword: boolean;
    vocabAutoSave: boolean;
  };
  fixedAdmin: boolean; // admin chính: email + mật khẩu lấy từ biến môi trường
  progress?: ReactNode; // khối Tiến độ & thành tích — nửa dưới thẻ Hồ sơ
  driving?: ReactNode; // các hàng cài đặt phần Lái xe (hạng bằng, đánh dấu, rung, tiến độ)
  lid?: ReactNode; // các hàng cài đặt phần Leben in Deutschland (bang, đánh dấu, rung, tiến độ)
}) {
  const { hasPassword } = user;
  const [del, delAction, deleting] = useActionState(deleteAccount, {});
  const [others, othersAction, loggingOut] = useActionState(logoutOtherDevices, {});
  const [avatarPending, startAvatar] = useTransition();
  const [avatarError, setAvatarError] = useState("");
  const [confirmDelete, setConfirmDelete] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const pickAvatar = (file: File | undefined) => {
    if (!file) return;
    startAvatar(async () => {
      setAvatarError("");
      try {
        const fd = new FormData();
        fd.append("file", await squareJpeg(file), "avatar.jpg");
        const res = await uploadAvatar(fd);
        if (res.error) setAvatarError(res.error);
      } catch {
        setAvatarError("Không đọc được ảnh này — thử ảnh JPEG hoặc PNG khác");
      }
    });
  };

  const removeAvatar = () => {
    if (!confirm("Xoá ảnh đại diện?")) return;
    startAvatar(async () => {
      setAvatarError("");
      try {
        await deleteAvatar();
      } catch {
        setAvatarError("Không xoá được ảnh — thử lại sau");
      }
    });
  };

  const ids = SECTIONS.map((s) => s.id).filter((id) =>
    id === "lai-xe" ? !!driving : id === "lid" ? !!lid : true,
  );

  return (
    <div className="settings-layout">
      <SectionNav ids={ids} />

      <div className="flex min-w-0 flex-col gap-8">
        {/* Hồ sơ & tiến độ: 1 thẻ — trên: ảnh đại diện (bấm để đổi) + tên, email, vai trò; dưới: Exp, chuỗi ngày, số liệu học */}
        <section id="ho-so" aria-label="Hồ sơ & tiến độ" className="settings-card scroll-mt-24">
          <div className="flex flex-col gap-5 p-5 sm:flex-row sm:items-center sm:gap-6 sm:p-6">
          <div className="flex flex-col items-center gap-2 max-sm:self-center">
            <button
              type="button"
              className="settings-avatar group"
              onClick={() => fileRef.current?.click()}
              disabled={avatarPending}
              aria-label={user.avatarAt ? "Đổi ảnh đại diện" : "Tải ảnh đại diện lên"}
            >
              <Avatar user={user} className={`size-24 text-4xl transition-opacity ${avatarPending ? "animate-pulse opacity-60" : "group-hover:opacity-90"}`} />
              <span className="settings-avatar-cam" aria-hidden>
                <Camera className="size-4" />
              </span>
            </button>
            {user.avatarAt && (
              <Button variant="ghost" size="sm" className="text-xs text-red-400" onClick={removeAvatar} disabled={avatarPending}>
                <Trash2 className="size-3.5" /> Xoá ảnh
              </Button>
            )}
          </div>
          <input
            ref={fileRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={(e) => {
              pickAvatar(e.target.files?.[0]);
              e.target.value = ""; // chọn lại cùng 1 ảnh vẫn chạy
            }}
          />
          <div className="flex min-w-0 flex-1 flex-col gap-2.5 max-sm:items-center max-sm:text-center">
            <div className="min-w-0 max-w-full">
              <p className="truncate font-display text-2xl leading-tight font-extrabold tracking-[-0.02em] sm:text-[1.75rem]">{user.name}</p>
              <p className="truncate text-sm text-muted">{user.email}</p>
            </div>
            <div className="flex flex-wrap gap-2 max-sm:justify-center">
              <span className={`badge ${user.admin ? "badge-gold" : "badge-link"}`}>{user.admin ? "Quản trị viên" : "Học viên"}</span>
              <span className="badge badge-muted">Tham gia {joined(user.createdAt)}</span>
              {!hasPassword && <span className="badge badge-muted">Google / Apple</span>}
            </div>
            {avatarPending && <p className="text-xs text-muted">Đang tải ảnh…</p>}
            {avatarError && (
              <p role="alert" className="alert alert-err">
                {avatarError}
              </p>
            )}
          </div>
          </div>
          {progress}
        </section>

        <Group id="tieng-duc" title="Tiếng Đức" desc="Cách học bài video và sổ từ vựng.">
          <VocabAutoSaveRow initial={user.vocabAutoSave} />
        </Group>

        {driving && (
          <Group id="lai-xe" title="Lý thuyết lái xe" desc="Hạng bằng áp dụng cho web và app." link={{ href: "/lai-xe/cai-dat", label: "Trang cài đặt Lái xe" }}>
            {driving}
          </Group>
        )}

        {lid && (
          <Group id="lid" title="Leben in Deutschland" desc="Bang áp dụng cho web và app." link={{ href: "/leben-in-deutschland/cai-dat", label: "Trang cài đặt LiD" }}>
            {lid}
          </Group>
        )}

        <Group id="tai-khoan" title="Tài khoản" desc="Thông tin đăng nhập và các thiết bị đang dùng tài khoản.">
          <NameRow name={user.name} />
          <EmailRow email={user.email} hasPassword={hasPassword} fixed={fixedAdmin} />
          <PasswordRow hasPassword={hasPassword} fixed={fixedAdmin} />
          <Row
            icon={LogOut}
            title="Đăng xuất"
            desc="Sổ từ vựng và tiến độ vẫn được giữ trong tài khoản."
            wide
            action={
              <div className="flex flex-wrap gap-2">
                <form action={logout}>
                  <Button type="submit" size="sm">
                    Máy này
                  </Button>
                </form>
                <form action={othersAction}>
                  <Button type="submit" size="sm" disabled={loggingOut} title="Đăng xuất mọi điện thoại, máy tính khác đang đăng nhập">
                    {loggingOut ? "Đang xử lý…" : "Thiết bị khác"}
                  </Button>
                </form>
              </div>
            }
          >
            {(others.ok || others.error) && <Status state={others} />}
          </Row>
        </Group>

        <Group id="du-lieu" title="Dữ liệu">
          <ExportRow />
          {!fixedAdmin && (
            <Row
              icon={ShieldAlert}
              title="Xoá tài khoản"
              desc="Xoá vĩnh viễn tài khoản, sổ từ vựng, tiến độ và Exp. Không thể hoàn tác."
              danger
              wide
              action={
                !confirmDelete && (
                  <Button size="sm" className="settings-danger-btn" onClick={() => setConfirmDelete(true)}>
                    <Trash2 className="size-4" /> Xoá tài khoản
                  </Button>
                )
              }
            >
              {confirmDelete && (
                <form action={delAction} className="settings-confirm">
                  {hasPassword ? (
                    <input name="password" type="password" placeholder="Nhập mật khẩu để xác nhận" className="input" autoComplete="current-password" required autoFocus />
                  ) : (
                    <p className="text-sm">Bạn chắc chắn muốn xoá? Mọi dữ liệu sẽ mất vĩnh viễn.</p>
                  )}
                  <Status state={del} />
                  <div className="dialog-actions mt-0">
                    <Button type="button" onClick={() => setConfirmDelete(false)}>
                      Huỷ
                    </Button>
                    <Button type="submit" variant="red" disabled={deleting}>
                      {deleting ? "Đang xoá…" : "Xoá vĩnh viễn"}
                    </Button>
                  </div>
                </form>
              )}
            </Row>
          )}
        </Group>
      </div>
    </div>
  );
}
