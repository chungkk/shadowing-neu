import { Suspense } from "react";
import { ArrowLeft } from "lucide-react";
import { requireAdmin } from "@/lib/auth";
import { channelBack } from "@/lib/channel-back";
import { getChannel } from "@/lib/db";
import LessonForm from "../LessonForm";
import AdminPageHeader from "../_components/AdminPageHeader";
import { FormSkeleton } from "@/components/Skeleton";
import { ButtonLink } from "@/components/ui/Button";

/**
 * ?v=<videoId>&back=<trang kênh> (bấm "Soạn kỹ" ở trang kênh) → điền sẵn link, tự lấy phụ đề, lưu xong về lại trang kênh.
 * ?pc=<id kênh podcast>&guid=<guid tập> → điền sẵn RSS của kênh, chọn đúng tập rồi tự lấy phụ đề.
 */
async function New({ searchParams }: PageProps<"/admin/new">) {
  await requireAdmin();
  const { v, pc, guid, back } = await searchParams;
  const videoId = typeof v === "string" && /^[\w-]{11}$/.test(v) ? v : null;
  const podcast = typeof pc === "string" && typeof guid === "string" ? getChannel(Number(pc)) : null;
  if (podcast?.kind === "podcast" && podcast.feedUrl) {
    return <LessonForm presetUrl={podcast.feedUrl} presetGuid={guid as string} backTo={channelBack(back)} />;
  }
  return <LessonForm presetUrl={videoId ? `https://www.youtube.com/watch?v=${videoId}` : undefined} backTo={channelBack(back)} />;
}

export default function NewLessonPage(props: PageProps<"/admin/new">) {
  return (
    <>
      <AdminPageHeader
        crumbs={[
          { label: "Nội dung học tập" },
          { label: "Bài học Tiếng Đức", href: "/admin/lessons" },
          { label: "Bài học mới" },
        ]}
        title="Bài học mới"
        description="Dán link YouTube hoặc podcast (RSS / Apple Podcasts / file .mp3) để lấy phụ đề tự động, rà soát câu chữ và chọn trình độ trước khi đăng."
        actions={
          <ButtonLink href="/admin/lessons" size="sm">
            <ArrowLeft className="size-4" aria-hidden /> Danh sách bài học
          </ButtonLink>
        }
      />
      <Suspense fallback={<FormSkeleton />}>
        <New {...props} />
      </Suspense>
    </>
  );
}
