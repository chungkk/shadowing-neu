import { AlertTriangle, Building2, CalendarClock, CheckCircle2, ClipboardCheck, Users } from "lucide-react";
import type { FormGuideData } from "@/lib/mau-thu";

export default function FormGuideView({ guide }: { guide: FormGuideData }) {
  return (
    <div className="flex flex-col gap-6">
      {/* 3 thẻ tóm tắt nhanh: Nộp ở đâu · Khi nào · Ai nộp */}
      <section className="grid gap-3.5 sm:grid-cols-3">
        <div className="card flex flex-col gap-1.5 p-4">
          <span className="inline-flex items-center gap-1.5 text-xs font-bold tracking-wide text-accent-text uppercase">
            <Building2 className="size-4" aria-hidden /> Cơ quan tiếp nhận
          </span>
          <p className="text-sm leading-relaxed text-foreground">{guide.authority}</p>
        </div>
        <div className="card flex flex-col gap-1.5 p-4">
          <span className="inline-flex items-center gap-1.5 text-xs font-bold tracking-wide text-accent-text uppercase">
            <CalendarClock className="size-4" aria-hidden /> Thời hạn nộp
          </span>
          <p className="text-sm leading-relaxed text-foreground">{guide.whenToSubmit}</p>
        </div>
        <div className="card flex flex-col gap-1.5 p-4">
          <span className="inline-flex items-center gap-1.5 text-xs font-bold tracking-wide text-accent-text uppercase">
            <Users className="size-4" aria-hidden /> Đối tượng áp dụng
          </span>
          <p className="text-sm leading-relaxed text-foreground">{guide.whoSubmits}</p>
        </div>
      </section>

      {/* Hồ sơ cần chuẩn bị */}
      <section className="card flex flex-col gap-3 p-5 sm:p-6">
        <h2 className="section-title flex items-center gap-2 text-lg">
          <ClipboardCheck className="size-5 text-accent-text" aria-hidden />
          Giấy tờ cần chuẩn bị kèm theo
        </h2>
        <ul className="grid gap-2 sm:grid-cols-2">
          {guide.requiredDocs.map((doc) => (
            <li key={doc} className="surface flex items-start gap-2.5 p-3 text-sm leading-snug text-foreground">
              <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-ok-text" aria-hidden />
              <span>{doc}</span>
            </li>
          ))}
        </ul>
      </section>

      {/* Giải thích chi tiết từng mục & từng ô tiếng Đức */}
      <div className="flex flex-col gap-5">
        {guide.sections.map((sec) => (
          <section key={sec.title} className="card overflow-hidden p-0">
            <div className="border-b border-line bg-card-2 px-4 py-3 sm:px-5">
              <h2 className="text-base font-bold text-foreground">{sec.title}</h2>
            </div>
            <div>
              {sec.fields.map((f) => (
                <div key={f.germanTerm} className="mau-thu-form-row">
                  <div className="flex flex-col gap-0.5">
                    <span lang="de" className="text-sm font-bold text-foreground">
                      {f.germanTerm}
                    </span>
                    <span className="text-xs font-semibold text-accent-text">{f.viMeaning}</span>
                  </div>
                  <div className="flex flex-col gap-1.5 text-sm leading-relaxed text-muted">
                    <p>{f.instruction}</p>
                    {f.sample && (
                      <p className="text-xs">
                        <span className="font-semibold text-foreground">Ví dụ điền: </span>
                        <code lang="de" className="rounded border border-line bg-sidebar px-1.5 py-0.5 font-mono text-foreground">
                          {f.sample}
                        </code>
                      </p>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </section>
        ))}
      </div>

      {/* Lỗi thường gặp cần tránh */}
      {guide.commonMistakes.length > 0 && (
        <section className="alert alert-warn flex flex-col items-start gap-2.5 p-4 sm:p-5">
          <h2 className="flex items-center gap-2 text-sm font-bold text-foreground sm:text-base">
            <AlertTriangle className="size-4 text-amber" aria-hidden />
            Lỗi thường gặp cần tránh khi điền tờ khai
          </h2>
          <ul className="flex list-disc flex-col gap-1.5 pl-5 text-sm leading-relaxed text-foreground">
            {guide.commonMistakes.map((m) => (
              <li key={m}>{m}</li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
