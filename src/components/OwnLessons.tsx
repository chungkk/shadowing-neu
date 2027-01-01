import type { User } from "@/lib/auth";
import { getPoints } from "@/lib/db";
import { ownLessonPrice, ownPending } from "@/lib/own-lesson";
import { SectionHeader } from "./LessonGrid";
import OwnLessonForm from "./OwnLessonForm";

/** Ô dán link YouTube để tạo bài riêng (trả Exp) — làm xong thì bài nằm trong thư viện */
export default function OwnLessons({ user }: { user: User }) {
  return (
    <section className="flex flex-col gap-3.5" aria-labelledby="sec-own" data-sec="de">
      <SectionHeader id="sec-own" title="Thêm bài từ YouTube" sub="Học với video bạn thích" />
      <OwnLessonForm price={ownLessonPrice(user)} points={getPoints(user.id).total} pending={ownPending(user.id)} />
    </section>
  );
}
