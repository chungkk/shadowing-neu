import { router } from "expo-router";
import { useEffect } from "react";
import { useAuth } from "@/lib/auth";

/** Số liệu Bảng điều khiển (GET /admin/overview) — giống AdminDashboardStats của web */
export type AdminStats = {
  users: { total: number; new7: number; active7: number; active30: number; unverified: number };
  lessons: { total: number; published: number; draft: number; dictation: number; ownTotal: number; channels: number; byLevel: Record<string, number> };
  quizzes: { exams30: number; passed30: number; laixeExams: number; laixePassed: number; lidExams: number; lidPassed: number; answersTotal: number };
  learning: { vocabTotal: number; deckLearnedTotal: number; reviewEvents30: number };
  feedback: { total: number; open: number; bugOpen: number };
  transcripts: number;
};
export type AdminActivityDay = { day: string; deutsch: number; laixe: number; lid: number; total: number };

export type FeedbackKind = "idea" | "bug" | "content" | "other";
export type AdminFeedback = {
  id: number;
  userId: number | null;
  userName: string | null;
  kind: FeedbackKind;
  status: "open" | "resolved";
  message: string;
  email: string;
  device: string;
  createdAt: string; // "YYYY-MM-DD HH:MM:SS" UTC
};

/** Ngày giờ UTC của SQLite → Date */
export const sqlDate = (s: string) => new Date(s.replace(" ", "T") + "Z");

/**
 * Màn quản trị chỉ dành cho admin: tài khoản thường (hoặc vừa đăng xuất) bị đưa về Cài đặt.
 * Server vẫn tự chặn (403) — đây chỉ để không lộ màn trống.
 */
export function useAdminGuard() {
  const { user, ready } = useAuth();
  const isAdmin = user?.role === "admin";
  useEffect(() => {
    if (ready && !isAdmin) {
      if (router.canGoBack()) router.back();
      else router.replace("/settings");
    }
  }, [ready, isAdmin]);
  return { user, isAdmin };
}

/** Kênh podcast đã lưu (GET /admin/podcasts) */
export type AdminPodcastChannel = { id: number; title: string; avatar: string | null };
/** Tập trong RSS của kênh (GET /admin/podcasts/<id>) — lesson: tập đã có bài */
export type AdminPodcastEpisode = {
  guid: string;
  title: string;
  image: string | null;
  pubDate: number | null;
  duration: number | null;
  hasTranscript: boolean;
  lesson: { id: number; published: boolean } | null;
};
