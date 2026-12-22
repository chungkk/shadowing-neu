"use client";

import { useState } from "react";
import { AlertTriangle, CheckCircle2, ChevronDown, MinusCircle, RefreshCw, XCircle } from "lucide-react";
import { Button } from "@/components/ui/Button";
import type { FeatureState, HealthReport, ProbeState } from "@/lib/health-report";
import AdminPageHeader from "../_components/AdminPageHeader";
import SectionCard from "../_components/SectionCard";

const STATE = {
  ok: { label: "Chạy tốt", Icon: CheckCircle2, text: "text-ok-text", badge: "badge-ok" },
  weak: { label: "Đang yếu", Icon: AlertTriangle, text: "text-gold", badge: "badge-gold" },
  down: { label: "Không chạy", Icon: XCircle, text: "text-red-400", badge: "badge-red" },
  off: { label: "Chưa bật", Icon: MinusCircle, text: "text-muted", badge: "badge-muted" },
} satisfies Record<FeatureState, unknown>;

const PROBE = {
  ok: { label: "Chạy", look: STATE.ok },
  limited: { label: "Hết lượt", look: STATE.weak },
  bad: { label: "Lỗi", look: STATE.down },
} satisfies Record<ProbeState, unknown>;

const time = (at: number) =>
  new Date(at).toLocaleString("vi-VN", { day: "numeric", month: "numeric", hour: "2-digit", minute: "2-digit", timeZone: "Europe/Berlin" });

export default function HealthClient({ initial }: { initial: HealthReport | null }) {
  const [report, setReport] = useState(initial);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const run = async () => {
    setBusy(true);
    setError("");
    try {
      const res = await fetch("/api/v1/admin/health", { method: "POST" });
      const data = (await res.json().catch(() => ({}))) as { report?: HealthReport; error?: string };
      if (!res.ok || !data.report) throw new Error(data.error ?? `Lỗi máy chủ (${res.status})`);
      setReport(data.report);
    } catch (e) {
      setError(e instanceof TypeError ? "Không kết nối được máy chủ." : (e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const broken = report?.features.filter((f) => f.state === "down").length ?? 0;
  const weak = report?.features.filter((f) => f.state === "weak").length ?? 0;
  const summary = !report
    ? "Chưa kiểm tra lần nào."
    : `${broken ? `${broken} chức năng không chạy` : weak ? `${weak} chức năng đang yếu` : "Mọi chức năng AI đang chạy"} · kiểm tra lúc ${time(report.at)}`;

  return (
    <>
      <AdminPageHeader
        crumbs={[{ label: "Vận hành & Hệ thống" }, { label: "Sức khoẻ AI" }]}
        title="Sức khoẻ AI"
        description="Gọi thử từng key và dịch vụ AI để biết chức năng nào đang chạy. Mỗi lần kiểm tra tốn 1 lượt của từng key."
        actions={
          <Button type="button" variant="primary" onClick={run} disabled={busy}>
            <RefreshCw className={`size-4 ${busy ? "animate-spin" : ""}`} aria-hidden />
            {busy ? "Đang kiểm tra…" : "Kiểm tra ngay"}
          </Button>
        }
      />

      <p className="text-sm font-medium text-foreground" role="status">
        {busy ? "Đang gọi thử từng dịch vụ, có thể mất tới 30 giây…" : summary}
      </p>
      {error && (
        <p className="text-sm font-medium text-red-400" role="alert">
          {error}
        </p>
      )}

      {report && (
        <div className="grid grid-cols-1 items-start gap-4 xl:grid-cols-2">
          <SectionCard title="Chức năng" description="Người học đang dùng được gì." flush>
            <ul className="divide-y divide-line text-sm">
              {report.features.map((f) => {
                const s = STATE[f.state];
                return (
                  <li key={f.id} className="flex items-center gap-3 px-4 py-2.5">
                    <s.Icon className={`size-4 shrink-0 ${s.text}`} aria-hidden />
                    <div className="min-w-0 flex-1">
                      <p className="font-medium text-foreground">{f.name}</p>
                      <p className="text-xs text-muted">{f.note}</p>
                    </div>
                    <span className={`badge shrink-0 ${s.badge}`}>{s.label}</span>
                  </li>
                );
              })}
            </ul>
          </SectionCard>

          <SectionCard title="Từng key" description="Số thứ tự theo cấu hình trên server. Không hiển thị khoá bí mật." flush>
            <div className="divide-y divide-line text-sm">
              {report.groups.map((g) => {
                const ok = g.probes.filter((p) => p.state === "ok").length;
                return (
                  <details key={`${g.id}-${report.at}`} open={ok < g.probes.length} className="group">
                    <summary className="flex cursor-pointer items-center gap-3 px-4 py-2.5">
                      <span className="min-w-0 flex-1">
                        <span className="font-medium text-foreground">{g.name}</span>{" "}
                        <span className="font-mono text-xs break-words text-muted">{g.model}</span>
                      </span>
                      <span className={`font-mono text-xs font-semibold tabular-nums ${ok === g.probes.length ? "text-ok-text" : ok ? "text-gold" : "text-red-400"}`}>
                        {ok}/{g.probes.length}
                      </span>
                      <ChevronDown className="size-4 shrink-0 text-muted transition-transform group-open:rotate-180" aria-hidden />
                    </summary>
                    <ul className="flex flex-col gap-1.5 px-4 pb-3 text-xs">
                      {g.probes.map((p) => {
                        const { label, look } = PROBE[p.state];
                        return (
                          <li key={p.n} className="flex items-center gap-2">
                            <look.Icon className={`size-3.5 shrink-0 ${look.text}`} aria-hidden />
                            <span className="w-7 shrink-0 font-mono text-muted tabular-nums">#{p.n}</span>
                            <span className="min-w-0 flex-1 text-foreground">{p.note || label}</span>
                            <span className="shrink-0 font-mono text-muted tabular-nums">{(p.ms / 1000).toFixed(1)}s</span>
                          </li>
                        );
                      })}
                    </ul>
                  </details>
                );
              })}
            </div>
          </SectionCard>
        </div>
      )}
    </>
  );
}
