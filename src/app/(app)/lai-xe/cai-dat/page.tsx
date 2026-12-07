import { Suspense, type ComponentType, type ReactNode } from "react";
import Link from "next/link";
import { Database } from "lucide-react";
import {
  ChristmasBookIcon as BookOpen,
  ChristmasCarIcon as Car,
  ChristmasSettingsIcon as SettingsIcon,
} from "@/components/FestiveIcons";
import type { Metadata } from "next";
import { getCurrentUser } from "@/lib/auth";
import { classGroups, classInfo, prefs } from "@/lib/laixe";
import { AutoMarkToggle, ClassSelect, ResetProgress } from "@/components/laixe/Settings";
import { SubHeader } from "@/components/quiz/QuizParts";
import { ListSkeleton } from "@/components/Skeleton";

export const metadata: Metadata = { title: "Cài đặt – Lý thuyết lái xe", robots: { index: false } };

/** Một nhóm cài đặt: thẻ có tiêu đề + mô tả — giống trang cài đặt Leben in Deutschland */
function Group({ icon: Icon, title, text, children }: { icon: ComponentType<{ className?: string }>; title: string; text?: ReactNode; children: ReactNode }) {
  return (
    <section className="card flex flex-col gap-3">
      <div>
        <h2 className="section-title flex items-center gap-2">
          <Icon className="size-5 text-sec-text" /> {title}
        </h2>
        {text && <p className="mt-0.5 text-sm text-muted">{text}</p>}
      </div>
      {children}
    </section>
  );
}

async function Settings() {
  const { cls } = await prefs();
  const user = await getCurrentUser();
  const info = classInfo(cls);
  return (
    <div className="flex w-full flex-col gap-5">
      <Group
        icon={Car}
        title="Hạng bằng"
        text={
          <>
            Đang học hạng <b className="text-foreground">{cls}</b> · {info.vi}. Mỗi hạng có bộ câu hỏi và luật thi riêng.{" "}
            <Link href="/lai-xe/hang" className="font-bold text-link hover:underline">
              Mô tả từng hạng
            </Link>
          </>
        }
      >
        <ClassSelect groups={classGroups()} current={cls} />
      </Group>
      {/* Đánh dấu câu lưu trên tài khoản → chỉ có khi đã đăng nhập (khách: không hiện khung trống) */}
      {user && (
        <Group icon={BookOpen} title="Học tập">
          <AutoMarkToggle scope="lx" />
        </Group>
      )}
      {user && (
        <Group icon={Database} title="Dữ liệu" text="Xoá câu đã làm, câu đánh dấu và lịch sử thi của phần Lái xe.">
          <ResetProgress module="fuehrerschein" userId={user.id} />
        </Group>
      )}
    </div>
  );
}

export default function Page() {
  return (
    <main className="page page-narrow" data-sec="laixe">
      <SubHeader sec="laixe" back="/lai-xe" backLabel="Lái xe" icon={SettingsIcon} title="Cài đặt" sub="Hạng bằng đang học, cách đánh dấu câu và dữ liệu tiến độ." />
      <Suspense fallback={<ListSkeleton rows={4} />}>
        <Settings />
      </Suspense>
    </main>
  );
}
