"use client";

import { useActionState, useEffect, useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import { ArrowLeft, Mail, X } from "lucide-react";
import {
  checkEmail,
  confirmSignupCode,
  login,
  register,
  requestSignupCode,
  type AuthState,
} from "@/app/(app)/auth-actions";
import SocialLogin from "./SocialLogin";
import Mascot from "../Mascot";
import { Button } from "@/components/ui/Button";

const ErrorBox = ({ children }: { children?: string }) =>
  children ? (
    <p role="alert" className="alert alert-err">
      {children}
    </p>
  ) : null;

/** Email đã nhập ở bước đầu + nút "Đổi" để quay lại sửa */
function EmailRow({
  email,
  onChange,
}: {
  email: string;
  onChange: () => void;
}) {
  return (
    <p className="auth-email">
      <Mail className="size-4 shrink-0 text-muted" aria-hidden />
      <span className="min-w-0 flex-1 truncate font-semibold">{email}</span>
      <Button
        type="button"
        variant="ghost"
        size="sm"
        className="shrink-0 text-link"
        onClick={onChange}
      >
        Đổi
      </Button>
    </p>
  );
}

/** Bước đầu: nhập email → server kiểm tra (đã đăng ký → nhập mật khẩu; chưa đăng ký → gửi mã 6 số) */
function EmailStep({
  email,
  setEmail,
  onResult,
}: {
  email: string;
  setEmail: (v: string) => void;
  onResult: (res: { exists: true } | { exists: false; cooldown: number }) => void;
}) {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  return (
    <form
      onSubmit={async (e) => {
        e.preventDefault();
        setPending(true);
        setError("");
        const res = await checkEmail(email).catch(() => ({
          error: "Không kết nối được, thử lại.",
        }));
        setPending(false);
        if ("error" in res) return setError(res.error);
        onResult(res);
      }}
      className="flex flex-col gap-3"
    >
      <input
        type="email"
        placeholder="Nhập email của bạn"
        aria-label="Nhập email của bạn"
        className="input"
        value={email}
        onChange={(e) => setEmail(e.target.value)}
        autoComplete="username"
        autoFocus
        required
      />
      <ErrorBox>{error}</ErrorBox>
      <Button
        type="submit"
        variant="primary"
        size="lg"
        block
        className="mt-1"
        disabled={pending}
      >
        {pending ? "Đang kiểm tra…" : "Tiếp tục với email"}
      </Button>
    </form>
  );
}

/** Email đã có tài khoản → nhập mật khẩu */
function LoginForm({
  email,
  next,
  close,
  back,
}: {
  email: string;
  next: string;
  close?: () => void;
  back: () => void;
}) {
  const [state, action, pending] = useActionState<AuthState, FormData>(
    login,
    {},
  );
  useEffect(() => {
    if (state.ok) close?.();
  }, [state.ok, close]);

  return (
    <form action={action} className="flex flex-col gap-3">
      <input type="hidden" name="next" value={next} />
      {close && <input type="hidden" name="stay" value="1" />}
      {/* Ô email ẩn (không phải type=hidden) để trình quản lý mật khẩu biết lưu cho tài khoản nào */}
      <input
        name="email"
        value={email}
        readOnly
        autoComplete="username"
        className="hidden"
      />
      <EmailRow email={email} onChange={back} />
      <input
        name="password"
        type="password"
        placeholder="Mật khẩu"
        aria-label="Mật khẩu"
        className="input"
        autoComplete="current-password"
        autoFocus
        required
      />
      <Link
        href={next && next !== "/" ? `/forgot-password?next=${encodeURIComponent(next)}` : "/forgot-password"}
        onClick={close}
        className="-my-1.5 inline-flex min-h-11 items-center self-end rounded-lg px-1 text-sm font-semibold text-link hover:underline"
      >
        Quên mật khẩu?
      </Link>
      <ErrorBox>{state.error}</ErrorBox>
      <Button
        type="submit"
        variant="primary"
        size="lg"
        block
        className="mt-1"
        disabled={pending}
      >
        {pending ? "Đang xử lý…" : "Đăng nhập"}
      </Button>
    </form>
  );
}

/** Email chưa có tài khoản → nhập mã 6 số vừa gửi về email → xác minh xong chuyển sang điền tên & mật khẩu */
function SignupCodeStep({
  email,
  initialCooldown,
  back,
  onVerified,
}: {
  email: string;
  initialCooldown: number;
  back: () => void;
  onVerified: (signupToken: string) => void;
}) {
  const [code, setCode] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [verifying, setVerifying] = useState(false);
  const [sending, setSending] = useState(false);
  const [cooldown, setCooldown] = useState(initialCooldown);
  const busyRef = useRef(false);

  useEffect(() => {
    if (cooldown <= 0) return;
    const id = setTimeout(() => setCooldown((c) => c - 1), 1000);
    return () => clearTimeout(id);
  }, [cooldown]);

  const verify = async (c = code) => {
    if (c.length !== 6 || busyRef.current) return;
    busyRef.current = true;
    setVerifying(true);
    setError("");
    setNotice("");
    const res = await confirmSignupCode(email, c).catch(() => ({
      error: "Không kết nối được, thử lại.",
    }));
    busyRef.current = false;
    setVerifying(false);
    if ("error" in res) return setError(res.error);
    onVerified(res.signupToken);
  };

  const resend = async () => {
    if (cooldown > 0 || sending || busyRef.current) return;
    setSending(true);
    setError("");
    setNotice("");
    const err = await requestSignupCode(email).catch(
      () => "Không kết nối được, thử lại.",
    );
    setSending(false);
    if (err) return setError(err);
    setCode("");
    setCooldown(60);
    setNotice("Đã gửi mã mới.");
  };

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        void verify();
      }}
      className="flex flex-col gap-3"
    >
      <p className="alert alert-info">
        <Mail className="mt-px size-4 shrink-0" aria-hidden />
        <span>
          Đã gửi mã 6 số tới <b>{email}</b>. Không thấy thì xem cả thư mục Spam.
        </span>
      </p>
      <input
        name="code"
        value={code}
        onChange={(e) => {
          const next = e.target.value.replace(/\D/g, "").slice(0, 6);
          setCode(next);
          if (next.length === 6) void verify(next);
        }}
        inputMode="numeric"
        autoComplete="one-time-code"
        placeholder="______"
        aria-label="Mã xác nhận 6 số"
        className="input auth-code"
        autoFocus
        required
      />
      {notice && <p className="text-center text-sm font-semibold text-accent-text">{notice}</p>}
      <ErrorBox>{error}</ErrorBox>
      <Button
        type="submit"
        variant="primary"
        size="lg"
        block
        className="mt-1"
        disabled={verifying || code.length !== 6}
      >
        {verifying ? "Đang kiểm tra…" : "Tiếp tục"}
      </Button>
      <div className="auth-links">
        <button type="button" onClick={back}>
          <ArrowLeft className="size-4" /> Đổi email
        </button>
        <button type="button" disabled={cooldown > 0 || sending} onClick={resend}>
          {cooldown > 0
            ? `Gửi lại mã (${cooldown}s)`
            : sending
              ? "Đang gửi…"
              : "Gửi lại mã"}
        </button>
      </div>
    </form>
  );
}

/** Email đã xác minh bằng mã 6 số → điền tên và tạo mật khẩu để hoàn tất đăng ký */
function RegisterProfileForm({
  email,
  signupToken,
  next,
  close,
  back,
}: {
  email: string;
  signupToken: string;
  next: string;
  close?: () => void;
  back: () => void;
}) {
  const [state, action, pending] = useActionState<AuthState, FormData>(
    register,
    {},
  );
  const [name, setName] = useState("");
  useEffect(() => {
    if (state.ok) close?.();
  }, [state.ok, close]);

  return (
    <form action={action} className="flex flex-col gap-3">
      <input type="hidden" name="next" value={next} />
      {close && <input type="hidden" name="stay" value="1" />}
      <input type="hidden" name="signupToken" value={signupToken} />
      {/* Ô email ẩn (không phải type=hidden) để trình quản lý mật khẩu biết lưu cho tài khoản nào */}
      <input
        name="email"
        value={email}
        readOnly
        autoComplete="username"
        className="hidden"
      />
      <EmailRow email={email} onChange={back} />
      <input
        name="name"
        placeholder="Tên của bạn"
        aria-label="Tên của bạn"
        className="input"
        value={name}
        onChange={(e) => setName(e.target.value)}
        autoComplete="name"
        maxLength={60}
        autoFocus
        required
      />
      <input
        name="password"
        type="password"
        placeholder="Tạo mật khẩu (ít nhất 8 ký tự)"
        aria-label="Tạo mật khẩu (ít nhất 8 ký tự)"
        className="input"
        autoComplete="new-password"
        minLength={8}
        required
      />
      <ErrorBox>{state.error}</ErrorBox>
      <Button
        type="submit"
        variant="primary"
        size="lg"
        block
        className="mt-1"
        disabled={pending}
      >
        {pending ? "Đang xử lý…" : "Hoàn tất đăng ký"}
      </Button>
    </form>
  );
}

const HEADINGS = {
  email: [
    "Chào bạn!",
    "Nhập email để đăng nhập — chưa có tài khoản thì tạo luôn, miễn phí.",
  ],
  emailRegister: [
    "Tạo tài khoản miễn phí",
    "Nhập email của bạn để đăng ký — nếu đã có tài khoản, bạn có thể đăng nhập ngay.",
  ],
  login: ["Chào mừng trở lại", "Nhập mật khẩu để học tiếp từ chỗ bạn đã dừng."],
  code: [
    "Xác nhận email",
    "Email này chưa có tài khoản. Nhập mã 6 số vừa gửi tới email để tiếp tục đăng ký.",
  ],
  profile: [
    "Hoàn tất đăng ký",
    "Email đã được xác nhận. Điền tên và tạo mật khẩu cho tài khoản của bạn.",
  ],
} as const;

/**
 * Đăng nhập / đăng ký chung 1 form — nhập email trước:
 * - đã có tài khoản → hỏi mật khẩu
 * - chưa có → gửi mã 6 số về email → nhập mã → điền tên & mật khẩu
 */
export default function AuthForm({
  next,
  social,
  mode = "login",
  onClose,
}: {
  next: string;
  social: { google: string | null; apple: string | null }; // client ID nút Google / Apple (null = ẩn)
  mode?: "login" | "register";
  onClose?: () => void; // có = popup đè lên trang đang xem: đăng nhập xong ở lại trang đó (không chuyển tới `next`)
}) {
  const [step, setStep] = useState<"email" | "login" | "code" | "profile">("email");
  const [email, setEmail] = useState("");
  const [cooldown, setCooldown] = useState(60);
  const [signupToken, setSignupToken] = useState("");
  const normalizedEmail = email.trim().toLowerCase();
  const [title, subtitle] = step === "email" && mode === "register" ? HEADINGS.emailRegister : HEADINGS[step];
  const back = () => {
    setStep("email");
    setSignupToken("");
  };

  return (
    <Frame onClose={onClose}>
      <div
        className={`auth-card mx-auto max-w-md ${
          onClose
            ? "max-sm:min-h-dvh max-sm:content-start max-sm:rounded-none max-sm:border-0"
            : ""
        }`}
      >
        <div className="h-1 w-full bg-accent" aria-hidden />
        <CloseButton onClose={onClose} />

        <div className="flex flex-col gap-5 px-5 pt-6 pb-[max(1.5rem,env(safe-area-inset-bottom))] sm:p-8">
          <div className="flex items-center gap-2 pr-10">
            <Mascot className="size-8 shrink-0" />
            <span className="flex items-center gap-1 font-display text-base leading-none font-extrabold tracking-[-0.03em]">
              Hallo
              <span className="rounded-md bg-accent-dark px-1.5 py-0.5 text-[0.68em] font-bold tracking-normal text-on-accent">VN</span>
            </span>
          </div>

          <div>
            <h1 id="auth-title" className="page-title text-2xl">
              {title}
            </h1>
            <p className="auth-subtitle">{subtitle}</p>
          </div>

          {step === "email" ? (
            <>
              <SocialLogin
                google={social.google}
                apple={social.apple}
                next={next}
                onDone={onClose}
              />
              <EmailStep
                email={email}
                setEmail={setEmail}
                onResult={(res) => {
                  if (res.exists) {
                    setStep("login");
                  } else {
                    setCooldown(res.cooldown);
                    setSignupToken("");
                    setStep("code");
                  }
                }}
              />
            </>
          ) : step === "login" ? (
            <LoginForm
              email={normalizedEmail}
              next={next}
              close={onClose}
              back={back}
            />
          ) : step === "code" ? (
            <SignupCodeStep
              email={normalizedEmail}
              initialCooldown={cooldown}
              back={back}
              onVerified={(token) => {
                setSignupToken(token);
                setStep("profile");
              }}
            />
          ) : (
            <RegisterProfileForm
              email={normalizedEmail}
              signupToken={signupToken}
              next={next}
              close={onClose}
              back={back}
            />
          )}

          <p className="border-t border-line pt-4 text-xs leading-relaxed text-muted">
            Khi tiếp tục (kể cả bằng Google / Apple), bạn đồng ý với{" "}
            <Link
              href="/terms?lang=vi"
              target="_blank"
              className="font-medium text-link underline underline-offset-2"
            >
              Điều khoản sử dụng
            </Link>{" "}
            và{" "}
            <Link
              href="/privacy?lang=vi"
              target="_blank"
              className="font-medium text-link underline underline-offset-2"
            >
              Chính sách quyền riêng tư
            </Link>
            . Chưa có tài khoản vẫn học thử được.
          </p>
        </div>
      </div>
    </Frame>
  );
}

/** Trang riêng: căn giữa trong vùng nội dung. Popup: nền mờ phủ cả màn hình, bấm ra ngoài / Esc để đóng */
function Frame({
  onClose,
  children,
}: {
  onClose?: () => void;
  children: ReactNode;
}) {
  useEffect(() => {
    if (!onClose) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = overflow;
      window.removeEventListener("keydown", onKey);
    };
  }, [onClose]);

  if (!onClose)
    return (
      <main className="flex flex-1 items-center justify-center p-4 md:p-8">
        {children}
      </main>
    );
  return (
    <div
      role="dialog"
      aria-modal
      aria-labelledby="auth-title"
      className="auth-backdrop"
      onClick={(e) => e.target === e.currentTarget && onClose()}
    >
      <div className="m-auto w-full max-w-md">{children}</div>
    </div>
  );
}

function CloseButton({ onClose }: { onClose?: () => void }) {
  if (onClose) {
    return (
      <button
        type="button"
        title="Đóng"
        aria-label="Đóng"
        className="auth-close"
        onClick={onClose}
      >
        <X className="size-5" />
      </button>
    );
  }
  return (
    <Link
      href="/"
      title="Đóng"
      aria-label="Đóng"
      className="auth-close"
      onClick={(e) => {
        const nav = (window as { navigation?: { canGoBack?: boolean } }).navigation;
        if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || !nav?.canGoBack) return;
        e.preventDefault();
        history.back();
      }}
    >
      <X className="size-5" />
    </Link>
  );
}
