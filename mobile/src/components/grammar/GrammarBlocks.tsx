import type { ReactNode } from "react";
import { Pressable, ScrollView, View, useWindowDimensions } from "react-native";
import { SymbolView } from "expo-symbols";
import type { GrammarBlock } from "@content/grammar/types";
import { stripGrammarMarkup } from "@shared/grammar";
import { GrammarText } from "@/components/grammar/GrammarText";
import { MAX_SCALE, Text } from "@/components/Text";
import { useL } from "@/lib/quiz/strings";
import { C, R } from "@/lib/theme";

export type Speech = { playingKey: string | null; onSpeak: (key: string, text: string, slow?: boolean) => void };

/** Một khối nội dung của bài ngữ pháp; `width` = bề rộng cột chữ (để chia cột bảng) */
export function BlockView({ block, id, width, ...speech }: Speech & { block: GrammarBlock; id: string; width: number }) {
  switch (block.type) {
    case "text":
      return <GrammarText text={block.content} />;

    case "rule":
      return (
        <View style={{ gap: 6, borderRadius: R.lg, backgroundColor: C.accentSoft, padding: 16 }}>
          <Text style={{ color: C.accentText, fontSize: 14, fontWeight: "600" }}>{block.title}</Text>
          <GrammarText text={block.formula} style={{ fontSize: 17, lineHeight: 26, fontWeight: "700" }} />
          {!!block.note && <GrammarText text={block.note} style={{ color: C.muted, fontSize: 14, lineHeight: 21 }} />}
        </View>
      );

    case "table":
      return (
        <View style={{ gap: 10 }}>
          <BlockTitle text={block.caption} />
          <Table headers={block.headers} rows={block.rows} width={width} />
        </View>
      );

    case "examples":
      return (
        <View style={{ gap: 18 }}>
          <BlockTitle text={block.title} />
          {block.items.map((item, i) => (
            <Spoken key={i} id={`${id}-${i}`} de={item.de} {...speech}>
              <GrammarText text={item.vi} style={{ color: C.muted, fontSize: 15, lineHeight: 22 }} />
              {!!item.note && <GrammarText text={item.note} style={{ color: C.accentText, fontSize: 14, lineHeight: 21 }} />}
            </Spoken>
          ))}
        </View>
      );

    case "steps":
      return (
        <View style={{ gap: 20 }}>
          <BlockTitle text={block.title} />
          {block.items.map((item, i) => (
            <View key={i} style={{ flexDirection: "row", gap: 12 }}>
              <Text style={{ width: 20, color: C.accentText, fontSize: 18, lineHeight: 25, fontWeight: "800" }}>{i + 1}</Text>
              <View style={{ flex: 1, gap: 8 }}>
                <GrammarText text={item.step} style={{ fontWeight: "700" }} />
                <GrammarText text={item.detail} />
                {!!item.example && <Spoken id={`${id}-${i}`} de={item.example} {...speech} />}
              </View>
            </View>
          ))}
        </View>
      );

    case "tip": {
      const warn = block.variant === "warning";
      return (
        <View style={{ gap: 4, borderRadius: R.lg, backgroundColor: warn ? C.goldSoft : C.card2, padding: 16 }}>
          <Text style={{ color: warn ? C.amber : C.text, fontSize: 16, lineHeight: 22, fontWeight: "700" }}>{block.title}</Text>
          <GrammarText text={block.content} style={{ fontSize: 15, lineHeight: 23 }} />
        </View>
      );
    }

    case "compare":
      return (
        <View style={{ gap: 22 }}>
          <BulletList title={block.leftTitle} items={block.leftItems} />
          <BulletList title={block.rightTitle} items={block.rightItems} />
        </View>
      );

    case "list":
      return <BulletList title={block.title} items={block.items} />;
  }
}

function BlockTitle({ text }: { text?: string }) {
  return text ? <GrammarText text={text} style={{ lineHeight: 22, fontWeight: "700" }} accessibilityRole="header" /> : null;
}

function BulletList({ title, items }: { title?: string; items: string[] }) {
  return (
    <View style={{ gap: 10 }}>
      <BlockTitle text={title} />
      {items.map((item, i) => (
        <View key={i} style={{ flexDirection: "row", gap: 12 }}>
          <View style={{ width: 6, height: 6, borderRadius: 3, marginTop: 10, backgroundColor: C.accent }} />
          <GrammarText text={item} style={{ flex: 1 }} />
        </View>
      ))}
    </View>
  );
}

/** Câu tiếng Đức kèm nút nghe và nút nghe chậm; chạm vào câu cũng nghe */
function Spoken({ id, de, children, playingKey, onSpeak }: Speech & { id: string; de: string; children?: ReactNode }) {
  const L = useL();
  const clean = stripGrammarMarkup(de).replace(/\s*·\s*/g, ". ");
  const playing = playingKey === id;
  const slow = playingKey === `${id}-slow`;
  return (
    <View style={{ flexDirection: "row", alignItems: "flex-start", gap: 12 }}>
      <Pressable
        onPress={() => onSpeak(id, clean)}
        accessibilityRole="button"
        accessibilityLabel={playing ? L("Dừng", "Stopp") : `${L("Nghe", "Anhören")}: ${clean}`}
        style={{ flex: 1, flexDirection: "row", alignItems: "flex-start", gap: 12 }}
      >
        <View style={{ width: 36, height: 36, borderRadius: 18, alignItems: "center", justifyContent: "center", backgroundColor: playing ? C.accentDark : C.accentSoft }}>
          <SymbolView name={playing ? "stop.fill" : "speaker.wave.2.fill"} size={playing ? 12 : 15} tintColor={playing ? "#ffffff" : C.accentText} />
        </View>
        <View style={{ flex: 1, gap: 2, paddingTop: 5 }}>
          <GrammarText text={de} style={{ fontWeight: "500" }} />
          {children}
        </View>
      </Pressable>
      <Pressable
        onPress={() => onSpeak(`${id}-slow`, clean, true)}
        hitSlop={6}
        accessibilityRole="button"
        accessibilityLabel={slow ? L("Dừng", "Stopp") : `${L("Nghe chậm", "Langsam anhören")}: ${clean}`}
        style={{ minHeight: 36, justifyContent: "center" }}
      >
        <Text style={{ color: slow ? C.accentText : C.muted, fontSize: 13, fontWeight: "600" }}>{L("Chậm", "Langsam")}</Text>
      </Pressable>
    </View>
  );
}

const CELL_PAD = 12;

/** Bề rộng cột theo chữ bên trong: vừa khung thì chia hết khung, không vừa thì giữ cỡ dễ đọc và cho vuốt ngang */
function columnWidths(headers: string[], rows: string[][], avail: number, scale: number): number[] {
  const ch = 8.2 * scale;
  const cols = headers.map((h, c) => {
    const lines = [h, ...rows.map((r) => r[c] ?? "")].flatMap((s) => s.split("\n")).map(stripGrammarMarkup);
    const word = Math.max(...lines.flatMap((l) => l.split(/[\s/]+/)).map((w) => w.length));
    const line = Math.max(...lines.map((l) => l.length));
    const full = line * ch + 2 * CELL_PAD + 4;
    // Cột nhiều chữ hẹp hơn 110 thì mỗi dòng chỉ còn 2–3 từ, khó đọc
    return { min: Math.max(word * ch + 2 * CELL_PAD + 4, Math.min(full, 110 * scale)), full };
  });
  const sum = (a: number[]) => a.reduce((x, y) => x + y, 0);
  const full = sum(cols.map((c) => c.full));
  if (full <= avail) return cols.map((c) => (c.full * avail) / full);
  const min = sum(cols.map((c) => c.min));
  if (min <= avail) return cols.map((c) => c.min + ((c.full - c.min) * (avail - min)) / (full - min));
  return cols.map((c) => Math.max(c.min, Math.min(c.full, 200 * scale)));
}

function Table({ headers, rows, width }: { headers: string[]; rows: string[][]; width: number }) {
  const scale = Math.min(useWindowDimensions().fontScale, MAX_SCALE);
  const cols = columnWidths(headers, rows, width - 2, scale);
  const scrolls = cols.reduce((a, b) => a + b, 0) > width;
  const body = (
    <View>
      <View style={{ flexDirection: "row" }}>
        {headers.map((h, c) => (
          <View key={c} style={{ width: cols[c], paddingHorizontal: CELL_PAD, paddingTop: 12, paddingBottom: 8 }}>
            <GrammarText text={h} style={{ color: C.muted, fontSize: 13, lineHeight: 18, fontWeight: "600" }} />
          </View>
        ))}
      </View>
      {rows.map((row, r) => (
        <View key={r} style={{ flexDirection: "row", borderTopWidth: 1, borderTopColor: C.line }}>
          {row.map((cell, c) => (
            <View key={c} style={{ width: cols[c], paddingHorizontal: CELL_PAD, paddingVertical: 11 }}>
              <GrammarText text={cell} style={{ fontSize: 15, lineHeight: 22, fontWeight: c === 0 ? "600" : "400" }} />
            </View>
          ))}
        </View>
      ))}
    </View>
  );
  const frame = { borderRadius: R.lg, borderWidth: 1, borderColor: C.line, backgroundColor: C.card, overflow: "hidden" } as const;
  return scrolls ? (
    <ScrollView horizontal style={frame}>
      {body}
    </ScrollView>
  ) : (
    <View style={frame}>{body}</View>
  );
}
