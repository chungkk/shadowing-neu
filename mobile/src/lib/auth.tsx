import { Directory, File, Paths } from "expo-file-system";
import * as SecureStore from "expo-secure-store";
import { createContext, use, useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { AppState } from "react-native";
import { api, ApiError, API_URL, setApiToken, type User } from "./api";
import { clearMobileGuestDictation } from "./progress";
import { currentLang, isLang, useI18n, type Lang } from "./i18n";
import { clearUserReminderPrefs } from "./reminderPrefs";
import { clearDailyReminder, syncDailyReminder } from "./reminders";
import { signOutGoogle } from "./social";
import { clearGrammar, syncGrammar } from "./grammar-store";
import { clearQuizOnLogout, syncQuiz } from "./quiz/store";
import { clearSavedLibrary } from "./library-cache";
import { purgeOffline } from "./offline";
import { persistStudy, purgeStudy, setStudyUser } from "./study-sync";

/** Dọn thư mục ghi âm cũ từng lưu ở Documents/ExpoAudio (tránh chiếm iCloud Backup) */
function purgeLegacyRecordings() {
  try {
    const dir = new Directory(Paths.document, "ExpoAudio");
    if (dir.exists) dir.delete();
  } catch {}
}

/** Xoá toàn bộ dữ liệu học tập, nhắc học và bản thu tạm trên máy khi xoá tài khoản (Guideline 5.1.1(v)) */
export async function purgeAccountLocalData(uid: number | null) {
  clearMobileGuestDictation();
  clearSavedLibrary();
  if (uid !== null) {
    purgeOffline(uid);
    purgeStudy(uid);
  }
  purgeLegacyRecordings();
  // Tiến độ Ngữ pháp từ các bản cũ (nay nằm ở grammar-store)
  try {
    const f = new File(Paths.document, "grammar-done.json");
    if (f.exists) f.delete();
  } catch {}
  await Promise.all([clearDailyReminder(), clearUserReminderPrefs(uid)]);
}

/**
 * Đăng nhập: token lưu trong Keychain (expo-secure-store), gửi kèm mọi request API.
 * - Mở app: hiện ngay tài khoản đã lưu trên máy, rồi hỏi server (/me) để cập nhật + nhận token mới (gia hạn 30 ngày).
 * - Chỉ đăng xuất khi server trả 401 (token hết hạn / đổi mật khẩu / tài khoản bị xoá);
 *   mất mạng hay server đang khởi động lại thì vẫn giữ đăng nhập.
 * - Token gắn với địa chỉ server: chạy thử với server khác (localhost) không làm mất đăng nhập thật.
 * Ngôn ngữ giao diện lưu theo tài khoản: đăng nhập → dùng ngôn ngữ của tài khoản; đổi ngôn ngữ → lưu lên server.
 */

const KEY = "auth-token";
const USER_KEY = "auth-user"; // thông tin tài khoản lần gần nhất (hiện ngay khi mở app, kể cả lúc mất mạng)
const SERVER_KEY = "auth-server"; // server đã cấp token

type Auth = {
  user: User | null;
  ready: boolean; // đã đọc xong token đã lưu
  login: (email: string, password: string) => Promise<void>;
  /** Bước 1: kiểm tra email — đã đăng ký → { exists: true }; chưa → gửi mã 6 số & trả { exists: false, cooldown } */
  checkEmail: (email: string) => Promise<{ exists: true } | { exists: false; cooldown: number }>;
  /** Đăng nhập / tự tạo tài khoản bằng ID token Google / Apple (lấy từ SDK native) */
  oauthLogin: (provider: "google" | "apple", idToken: string, extra?: { name?: string; authorizationCode?: string }) => Promise<void>;
  /** Gửi lại mã xác nhận 6 số về email */
  sendSignupCode: (email: string) => Promise<void>;
  /** Bước 2 đăng ký: kiểm tra mã 6 số, trả signupToken để bước 3 điền tên & mật khẩu */
  verifySignupCode: (email: string, code: string) => Promise<string>;
  /** Quên mật khẩu: gửi mã đặt lại về email */
  sendPasswordReset: (email: string) => Promise<void>;
  /** Đặt mật khẩu mới bằng mã → đăng nhập luôn */
  resetPassword: (email: string, code: string, password: string) => Promise<void>;
  /** Bước 3 đăng ký: tạo tài khoản sau khi đã xác minh email bằng signupToken */
  register: (name: string, email: string, password: string, signupToken: string) => Promise<void>;
  logout: () => Promise<void>;
  setUser: (u: User) => void;
  setToken: (t: string) => Promise<void>;
  /** Đổi ngôn ngữ giao diện (đang đăng nhập → lưu vào tài khoản) */
  changeLang: (l: Lang) => void;
  /** Bật / tắt "Tự lưu từ đã tra" (lưu vào tài khoản, dùng chung với web) — lỗi thì ném ra để màn hình báo */
  setVocabAutoSave: (on: boolean) => Promise<void>;
};

const AuthContext = createContext<Auth | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUserState] = useState<User | null>(null);
  const [ready, setReady] = useState(false);
  const { setLang } = useI18n();
  const authSeqRef = useRef(0);

  /** Cập nhật tài khoản và lưu lại trên máy */
  const remember = useCallback((u: User) => {
    setUserState(u);
    SecureStore.setItemAsync(USER_KEY, JSON.stringify(u)).catch(() => {});
  }, []);

  /** Nhận thông tin tài khoản: áp dụng ngôn ngữ đã lưu, hoặc lưu ngôn ngữ đang dùng nếu tài khoản chưa có */
  const setUser = useCallback(
    (u: User) => {
      remember(u);
      if (isLang(u.lang)) setLang(u.lang);
      else api("/me", { method: "PATCH", body: { lang: currentLang() } }).catch(() => {});
    },
    [remember, setLang],
  );

  const setToken = useCallback(async (t: string | null) => {
    setApiToken(t);
    if (t) {
      await SecureStore.setItemAsync(KEY, t);
      await SecureStore.setItemAsync(SERVER_KEY, API_URL);
    } else {
      await Promise.all([KEY, USER_KEY, SERVER_KEY].map((k) => SecureStore.deleteItemAsync(k)));
    }
  }, []);

  // Mở app: hiện ngay tài khoản đã lưu, rồi kiểm tra với server
  useEffect(() => {
    const seq = authSeqRef.current;
    (async () => {
      const [saved, server, cached] = await Promise.all(
        [KEY, SERVER_KEY, USER_KEY].map((k) => SecureStore.getItemAsync(k).catch(() => null)),
      );
      if (authSeqRef.current !== seq) return;
      // Token của server khác (vd. đang chạy thử với localhost) → không dùng, cũng không xoá
      if (!saved || (server && server !== API_URL)) {
        setReady(true);
        return;
      }
      setApiToken(saved);
      if (cached) {
        try {
          const u = JSON.parse(cached) as User;
          setUserState(u);
          if (isLang(u.lang)) setLang(u.lang);
          setReady(true);
        } catch {}
      }
      try {
        const r = await api<{ user: User; token?: string }>("/me");
        if (authSeqRef.current !== seq) return;
        if (r.token) await setToken(r.token); // gia hạn thêm 30 ngày
        if (authSeqRef.current !== seq) return;
        setUser(r.user);
        void syncQuiz(r.user);
      } catch (e) {
        if (authSeqRef.current !== seq) return;
        if (e instanceof ApiError && e.status === 401) {
          await signOutGoogle();
          await setToken(null); // hết hạn / đã đổi mật khẩu / tài khoản bị xoá
          clearQuizOnLogout();
          clearSavedLibrary();
          clearGrammar();
          void syncDailyReminder(false);
          if (authSeqRef.current !== seq) return;
          setUserState(null);
        }
        // Lỗi mạng / server tạm lỗi → giữ đăng nhập
      }
      if (authSeqRef.current === seq) setReady(true);
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- chỉ chạy lúc mở app
  }, []);

  // Tiến độ / Exp làm lúc mất mạng: gửi nốt khi mở app, đăng nhập, hoặc quay lại app
  const uid = user?.id ?? null;
  useEffect(() => {
    setStudyUser(uid);
    void syncGrammar(uid);
    const sub = AppState.addEventListener("change", (s) => {
      if (s !== "active") return persistStudy();
      setStudyUser(uid);
      void syncGrammar(uid);
    });
    return () => sub.remove();
  }, [uid]);

  const value = useMemo<Auth>(
    () => ({
      user,
      ready,
      login: async (email, password) => {
        const r = await api<{ token: string; user: User }>("/auth/login", { method: "POST", body: { email, password } });
        authSeqRef.current += 1;
        await setToken(r.token);
        setUser(r.user);
        void syncQuiz(r.user);
      },
      checkEmail: async (email) =>
        api<{ exists: true } | { exists: false; cooldown: number }>("/auth/email", {
          method: "POST",
          body: { email, lang: currentLang() },
        }),
      oauthLogin: async (provider, idToken, extra) => {
        const r = await api<{ token: string; user: User }>("/auth/oauth", {
          method: "POST",
          body: { provider, idToken, ...extra, lang: currentLang() },
        });
        authSeqRef.current += 1;
        await setToken(r.token);
        setUser(r.user);
        void syncQuiz(r.user);
      },
      sendSignupCode: async (email) => {
        await api("/auth/register/code", { method: "POST", body: { email, lang: currentLang() } });
      },
      verifySignupCode: async (email, code) => {
        const r = await api<{ signupToken: string }>("/auth/register/verify", { method: "POST", body: { email, code } });
        return r.signupToken;
      },
      sendPasswordReset: async (email) => {
        await api("/auth/forgot", { method: "POST", body: { email, lang: currentLang() } });
      },
      resetPassword: async (email, code, password) => {
        const r = await api<{ token: string; user: User }>("/auth/reset", { method: "POST", body: { email, code, password } });
        authSeqRef.current += 1;
        await setToken(r.token);
        setUser(r.user);
        void syncQuiz(r.user);
      },
      register: async (name, email, password, signupToken) => {
        const r = await api<{ token: string; user: User }>("/auth/register", {
          method: "POST",
          body: { name, email, password, signupToken, lang: currentLang() },
        });
        authSeqRef.current += 1;
        await setToken(r.token);
        setUser(r.user);
        void syncQuiz(r.user);
      },
      logout: async () => {
        authSeqRef.current += 1;
        await signOutGoogle(); // lần sau được chọn lại tài khoản Google
        await setToken(null);
        clearQuizOnLogout();
        clearSavedLibrary();
        clearGrammar();
        purgeLegacyRecordings();
        void syncDailyReminder(false);
        setUserState(null);
      },
      setUser: remember,
      setToken: (t: string) => setToken(t),
      changeLang: (l) => {
        setLang(l);
        if (user) {
          const seq = authSeqRef.current;
          api<{ user: User }>("/me", { method: "PATCH", body: { lang: l } }).then(
            (r) => {
              if (authSeqRef.current === seq) remember(r.user);
            },
            () => {},
          );
        }
      },
      setVocabAutoSave: async (on) => {
        if (!user) return;
        const seq = authSeqRef.current;
        remember({ ...user, vocabAutoSave: on }); // đổi ngay trên màn hình
        try {
          const r = await api<{ user: User }>("/me", { method: "PATCH", body: { vocabAutoSave: on } });
          if (authSeqRef.current === seq) remember(r.user);
        } catch (e) {
          if (authSeqRef.current === seq) remember({ ...user, vocabAutoSave: !on });
          throw e;
        }
      },
    }),
    [user, ready, setToken, setUser, setLang, remember],
  );

  return <AuthContext value={value}>{children}</AuthContext>;
}

export function useAuth(): Auth {
  const a = use(AuthContext);
  if (!a) throw new Error("useAuth phải nằm trong <AuthProvider>");
  return a;
}
