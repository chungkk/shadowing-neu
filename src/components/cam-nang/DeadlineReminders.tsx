"use client";

import { useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { ArrowRight, CalendarPlus, Download, Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/Button";

type DocType = { id: string; label: string; leadDays: number; articleId?: string; hint: string };

/** Loại giấy tờ hay có hạn + thời gian nên được nhắc trước (mặc định, người dùng đổi được) */
export const DOC_TYPES: DocType[] = [
  { id: "aufenthaltstitel", label: "Thẻ cư trú (Aufenthaltstitel / eAT)", leadDays: 56, articleId: "verlaengerung", hint: "Nộp đơn gia hạn trước ngày hết hạn để giữ quyền cư trú." },
  { id: "fiktion", label: "Fiktionsbescheinigung", leadDays: 21, articleId: "verlaengerung", hint: "Hỏi Ausländerbehörde trước khi giấy hết hạn." },
  { id: "reisepass", label: "Hộ chiếu Việt Nam", leadDays: 120, hint: "Thẻ cư trú cần hộ chiếu còn hạn; gia hạn tại cơ quan đại diện Việt Nam." },
  { id: "visum", label: "Thị thực (Visum)", leadDays: 42, articleId: "verlaengerung", hint: "Đổi sang thẻ cư trú trước khi thị thực hết hạn." },
  { id: "fuehrerschein", label: "Bằng lái Việt Nam (mốc 6 tháng)", leadDays: 60, articleId: "fuehrerschein-umschreiben", hint: "Nhập ngày tròn 6 tháng kể từ khi cư trú ở Đức." },
  { id: "probezeit", label: "Hết thời gian thử việc / học nghề", leadDays: 14, articleId: "kuendigung", hint: "Sau thử việc, thời hạn báo nghỉ thay đổi." },
  { id: "vertrag", label: "Hợp đồng điện thoại / Internet", leadDays: 35, articleId: "handy-internetvertrag", hint: "Hủy trước khi tự gia hạn nếu muốn đổi nhà mạng." },
  { id: "steuer", label: "Hạn nộp tờ khai thuế", leadDays: 30, articleId: "steuererklaerung", hint: "Diện bắt buộc: 31.07 năm sau." },
  { id: "thu", label: "Hạn trả lời thư", leadDays: 7, hint: "Hạn ghi trong thư: trả lời, nộp giấy tờ hoặc đóng tiền trước ngày này." },
  { id: "other", label: "Giấy tờ khác", leadDays: 30, hint: "" },
];

type Item = { id: string; type: string; name: string; date: string; leadDays: number };

const KEY = "camnang:reminders";
const EVENT = "camnang-reminders-change";

function subscribe(cb: () => void) {
  window.addEventListener("storage", cb);
  window.addEventListener(EVENT, cb);
  return () => {
    window.removeEventListener("storage", cb);
    window.removeEventListener(EVENT, cb);
  };
}
const readRaw = () => {
  try {
    return localStorage.getItem(KEY) ?? "";
  } catch {
    return "";
  }
};
function parse(raw: string): Item[] {
  if (!raw) return [];
  try {
    const arr = JSON.parse(raw) as unknown;
    return Array.isArray(arr)
      ? arr.filter((x): x is Item => !!x && typeof x === "object" && typeof (x as Item).date === "string")
      : [];
  } catch {
    return [];
  }
}
function save(items: Item[]) {
  try {
    localStorage.setItem(KEY, JSON.stringify(items));
    window.dispatchEvent(new Event(EVENT));
  } catch {}
}

/** Thêm một hạn từ nơi khác (vd Trợ lý AI đọc được hạn trong thư); trùng tên + ngày thì bỏ qua */
export function addReminder(name: string, date: string, leadDays = 7, type = "thu"): void {
  const items = parse(readRaw());
  if (items.some((i) => i.name === name && i.date === date)) return;
  save([...items, { id: Math.random().toString(36).slice(2, 10), type, name, date, leadDays }]);
}

const DAY = 86_400_000;
const todayUtc = () => {
  const n = new Date();
  return Date.UTC(n.getFullYear(), n.getMonth(), n.getDate());
};
const dateUtc = (iso: string) => {
  const [y, m, d] = iso.split("-").map(Number);
  return Date.UTC(y, m - 1, d);
};
const fmt = (iso: string) => iso.split("-").reverse().join(".");
const typeOf = (id: string) => DOC_TYPES.find((t) => t.id === id) ?? DOC_TYPES[DOC_TYPES.length - 1];

/** Tạo file lịch iCalendar: 1 sự kiện cả ngày vào ngày hết hạn + báo nhắc trước N ngày và 1 ngày */
function buildIcs(items: Item[]): string {
  const esc = (s: string) => s.replace(/\\/g, "\\\\").replace(/[,;]/g, (c) => `\\${c}`).replace(/\n/g, "\\n");
  const stamp = new Date().toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
  const lines = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//HalloVN//Nhac han giay to//VI", "CALSCALE:GREGORIAN"];
  for (const it of items) {
    const t = typeOf(it.type);
    const start = it.date.replace(/-/g, "");
    const end = new Date(dateUtc(it.date) + DAY).toISOString().slice(0, 10).replace(/-/g, "");
    const title = `Hết hạn: ${it.name || t.label}`;
    const desc = [t.hint, t.articleId ? `Hướng dẫn: https://hallovn.de/cam-nang/${t.articleId}` : ""].filter(Boolean).join("\n");
    lines.push(
      "BEGIN:VEVENT",
      `UID:${it.id}@hallovn.de`,
      `DTSTAMP:${stamp}`,
      `DTSTART;VALUE=DATE:${start}`,
      `DTEND;VALUE=DATE:${end}`,
      `SUMMARY:${esc(title)}`,
      ...(desc ? [`DESCRIPTION:${esc(desc)}`] : []),
      "BEGIN:VALARM",
      "ACTION:DISPLAY",
      `DESCRIPTION:${esc(`${title} – còn ${it.leadDays} ngày`)}`,
      `TRIGGER:-P${it.leadDays}D`,
      "END:VALARM",
      "BEGIN:VALARM",
      "ACTION:DISPLAY",
      `DESCRIPTION:${esc(`${title} – ngày mai`)}`,
      "TRIGGER:-P1D",
      "END:VALARM",
      "END:VEVENT",
    );
  }
  lines.push("END:VCALENDAR");
  return lines.join("\r\n");
}

function download(items: Item[], filename: string) {
  const blob = new Blob([buildIcs(items)], { type: "text/calendar;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export default function DeadlineReminders() {
  const raw = useSyncExternalStore(subscribe, readRaw, () => "");
  const items = parse(raw).sort((a, b) => a.date.localeCompare(b.date));
  const [type, setType] = useState(DOC_TYPES[0].id);
  const [name, setName] = useState("");
  const [date, setDate] = useState("");
  const [lead, setLead] = useState(DOC_TYPES[0].leadDays);

  function add(e: React.FormEvent) {
    e.preventDefault();
    if (!date) return;
    const id = typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID() : String(Date.now());
    save([...items, { id, type, name: name.trim(), date, leadDays: lead }]);
    setName("");
    setDate("");
  }

  const now = todayUtc();

  return (
    <div className="flex flex-col gap-6">
      <form onSubmit={add} className="card grid gap-4 p-5 sm:grid-cols-2 sm:p-6" aria-label="Thêm giấy tờ cần nhắc">
        <label className="flex flex-col gap-1.5 text-sm font-semibold text-foreground">
          Loại giấy tờ
          <select
            className="input font-normal"
            value={type}
            onChange={(e) => {
              setType(e.target.value);
              setLead(typeOf(e.target.value).leadDays);
            }}
          >
            {DOC_TYPES.map((t) => (
              <option key={t.id} value={t.id}>
                {t.label}
              </option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1.5 text-sm font-semibold text-foreground">
          Tên gợi nhớ (không bắt buộc)
          <input
            className="input font-normal"
            value={name}
            maxLength={80}
            onChange={(e) => setName(e.target.value)}
            placeholder="Ví dụ: Thẻ cư trú của mẹ"
          />
        </label>
        <label className="flex flex-col gap-1.5 text-sm font-semibold text-foreground">
          Ngày hết hạn
          <input type="date" required className="input font-normal" value={date} onChange={(e) => setDate(e.target.value)} />
        </label>
        <label className="flex flex-col gap-1.5 text-sm font-semibold text-foreground">
          Nhắc trước
          <select className="input font-normal" value={lead} onChange={(e) => setLead(Number(e.target.value))}>
            {[7, 14, 21, 30, 35, 42, 56, 60, 90, 120].map((d) => (
              <option key={d} value={d}>
                {d % 7 === 0 && d < 60 ? `${d / 7} tuần` : d >= 30 && d % 30 === 0 ? `${d / 30} tháng` : `${d} ngày`}
              </option>
            ))}
          </select>
        </label>
        {typeOf(type).hint && <p className="text-xs leading-relaxed text-muted sm:col-span-2">{typeOf(type).hint}</p>}
        <div className="sm:col-span-2">
          <Button type="submit" variant="primary" disabled={!date}>
            <Plus className="size-4" aria-hidden /> Thêm vào danh sách
          </Button>
        </div>
      </form>

      {items.length > 0 ? (
        <section aria-labelledby="rem-list" className="flex flex-col gap-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 id="rem-list" className="section-title text-lg">
              Giấy tờ của bạn ({items.length})
            </h2>
            <Button size="sm" variant="soft" onClick={() => download(items, "hallovn-nhac-han.ics")}>
              <Download className="size-4" aria-hidden /> Thêm tất cả vào lịch (.ics)
            </Button>
          </div>
          <ul className="flex flex-col gap-2">
            {items.map((it) => {
              const t = typeOf(it.type);
              const days = Math.round((dateUtc(it.date) - now) / DAY);
              const status =
                days < 0
                  ? { text: `Đã hết hạn ${-days} ngày`, cls: "border-red bg-red-soft text-red-dark" }
                  : days <= it.leadDays
                    ? { text: days === 0 ? "Hết hạn hôm nay" : `Còn ${days} ngày — nên làm ngay`, cls: "border-amber bg-amber/10 text-amber-dark" }
                    : { text: `Còn ${days} ngày`, cls: "border-line bg-sidebar text-foreground" };
              return (
                <li key={it.id} className="card flex flex-wrap items-center gap-3 p-4">
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-bold text-foreground">{it.name || t.label}</span>
                    <span className="block text-xs text-muted">
                      {it.name ? `${t.label} · ` : ""}Hết hạn {fmt(it.date)} · nhắc trước {it.leadDays} ngày
                    </span>
                    {t.articleId && (
                      <Link
                        href={`/cam-nang/${t.articleId}`}
                        className="mt-1 inline-flex items-center gap-1 text-xs font-bold text-link hover:underline"
                      >
                        Xem hướng dẫn <ArrowRight className="size-3" aria-hidden />
                      </Link>
                    )}
                  </span>
                  <span className={`badge border font-semibold tabular-nums ${status.cls}`}>{status.text}</span>
                  <button
                    type="button"
                    onClick={() => download([it], `hallovn-${it.type}.ics`)}
                    className="btn-icon"
                    aria-label={`Thêm ${it.name || t.label} vào lịch`}
                    title="Thêm vào lịch"
                  >
                    <CalendarPlus className="size-4" aria-hidden />
                  </button>
                  <button
                    type="button"
                    onClick={() => save(items.filter((x) => x.id !== it.id))}
                    className="btn-icon"
                    aria-label={`Xoá ${it.name || t.label}`}
                    title="Xoá"
                  >
                    <Trash2 className="size-4" aria-hidden />
                  </button>
                </li>
              );
            })}
          </ul>
        </section>
      ) : (
        <p className="card p-5 text-sm text-muted">Chưa có giấy tờ nào. Thêm ngày hết hạn ở trên để bắt đầu theo dõi.</p>
      )}
    </div>
  );
}
