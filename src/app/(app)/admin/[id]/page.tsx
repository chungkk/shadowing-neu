import { Suspense } from "react";
import { notFound } from "next/navigation";
import { ArrowLeft, ExternalLink } from "lucide-react";
import { requireAdmin } from "@/lib/auth";
import { channelBack, lessonFormBack } from "@/lib/channel-back";
import { getLesson } from "@/lib/db";
import { polishReport, polishWaiting } from "@/lib/lesson-polish";
import { isAdding } from "@/lib/lesson-adding";
import { alignEnabled } from "@/lib/lesson-align";
import { lessonPath } from "@/lib/slug";
import { toSrt } from "@/lib/subtitles";
import LessonForm from "../LessonForm";
import AdminPageHeader from "../_components/AdminPageHeader";
import { FormSkeleton } from "@/components/Skeleton";
import { ButtonLink } from "@/components/ui/Button";

async function Edit({ params, searchParams }: PageProps<"/admin/[id]">) {
  await requireAdmin();
  const lesson = getLesson(Number((await params).id));
  if (!lesson) notFound();
  const { back } = await searchParams;
  const backHref = channelBack(back);
  const polished = polishReport(lesson.id);
  const adding = isAdding(lesson.id);

  return (
    <>
      <AdminPageHeader
        crumbs={[
          { label: "Nội dung học tập" },
          { label: "Bài học Tiếng Đức", href: backHref ?? "/admin/lessons" },
          { label: `#${lesson.id}` },
        ]}
        title="Sửa bài học"
        description={lesson.title}
        actions={
          <>
            <ButtonLink href={lessonPath(lesson.slug)} variant="ghost" size="sm">
              <ExternalLink className="size-4" aria-hidden /> Xem bài học
            </ButtonLink>
            <ButtonLink href={backHref ?? "/admin/lessons"} size="sm">
              <ArrowLeft className="size-4" aria-hidden /> Danh sách
            </ButtonLink>
          </>
        }
      />
      <LessonForm
        backTo={lessonFormBack(back)}
        initial={{
          id: lesson.id,
          url: lesson.audioUrl ? lesson.feedUrl || lesson.audioUrl : `https://www.youtube.com/watch?v=${lesson.videoId}`,
          podcast: lesson.audioUrl
            ? {
                audioUrl: lesson.audioUrl,
                feedUrl: lesson.feedUrl,
                guid: lesson.episodeGuid,
                title: lesson.title,
                coverUrl: lesson.coverUrl,
                sourceUrl: lesson.sourceUrl,
                channel: lesson.channel,
                channelUrl: lesson.channelUrl,
                feedLanguage: "",
              }
            : null,
          title: lesson.title,
          slug: lesson.slug,
          description: lesson.description,
          level: lesson.level,
          published: lesson.published || adding,
          adding,
          // Đúng các dòng đã lưu (người học thấy bản gộp câu của chúng) — không gộp sẵn ở đây,
          // vì gộp lại lần nữa khi lưu sẽ ra số câu khác → lệch tiến độ / điểm Dictation của người học
          srt: toSrt(lesson.segments),
          segments: lesson.segments,
          fixed: lesson.segments.length > 0 && lesson.segments.every((s) => s.fixed),
          keepLines: lesson.segments.length > 0 && lesson.segments.every((s) => s.line),
          checks: polished ? [polished.check] : [],
          marks: polished?.marks,
          polish: !alignEnabled() ? undefined : polishWaiting(lesson.id) ? "waiting" : polished ? "done" : "none",
        }}
      />
    </>
  );
}

export default function EditLessonPage(props: PageProps<"/admin/[id]">) {
  return (
    <Suspense fallback={<FormSkeleton />}>
      <Edit {...props} />
    </Suspense>
  );
}
