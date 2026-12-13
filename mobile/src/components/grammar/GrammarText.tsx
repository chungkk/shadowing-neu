import { Fragment, type ComponentProps, type ReactNode } from "react";
import { View } from "react-native";
import { Text } from "@/components/Text";
import { C, themed } from "@/lib/theme";

type CaseTag = "nom" | "akk" | "dat" | "gen";

/** Màu 4 cách, cùng nghĩa với web: Nominativ xanh lá · Akkusativ tím · Dativ đỏ · Genitiv vàng */
const CASE_COLOR = themed((): Record<CaseTag, string> => ({ nom: C.okText, akk: C.grapeText, dat: C.redText, gen: C.amber }));
const CASES: [CaseTag, string, string][] = [
  ["nom", "Nominativ", "Wer? / Was?"],
  ["akk", "Akkusativ", "Wen? / Was?"],
  ["dat", "Dativ", "Wem?"],
  ["gen", "Genitiv", "Wessen?"],
];

function closingBrace(text: string, open: number): number {
  let depth = 0;
  for (let i = open; i < text.length; i++) {
    if (text[i] === "{") depth++;
    else if (text[i] === "}" && --depth === 0) return i;
  }
  return -1;
}

/** Dấu * đóng phần nghiêng mở ở `open`, bỏ qua các cặp **đậm** nằm bên trong; -1 = không có */
function italicEnd(text: string, open: number): number {
  let j = open + 1;
  while (j < text.length) {
    if (text.startsWith("**", j)) {
      const close = text.indexOf("**", j + 2);
      if (close === -1) return -1;
      j = close + 2;
    } else if (text[j] === "*") return j > open + 1 && text[j - 1] !== " " ? j : -1;
    else j++;
  }
  return -1;
}

/** Cùng cú pháp với src/components/grammar/GrammarText.tsx của web: {nom:…} {akk:…} {dat:…} {gen:…}, **đậm**, *nghiêng* */
function parse(text: string): ReactNode[] {
  const nodes: ReactNode[] = [];
  let buf = "";
  let i = 0;
  const flush = () => {
    if (buf) nodes.push(buf);
    buf = "";
  };
  const add = (style: ComponentProps<typeof Text>["style"], inner: string) => {
    flush();
    nodes.push(
      <Text key={nodes.length} style={style}>
        {parse(inner)}
      </Text>,
    );
  };

  while (i < text.length) {
    const tag = text[i] === "{" ? /^\{(nom|akk|dat|gen):/.exec(text.slice(i, i + 5)) : null;
    if (tag) {
      const end = closingBrace(text, i);
      if (end !== -1) {
        add({ color: CASE_COLOR[tag[1] as CaseTag], fontWeight: "700" }, text.slice(i + 5, end));
        i = end + 1;
        continue;
      }
    }
    // „***“ mở đầu = nghiêng bọc ngoài đậm → để bước nghiêng xử lý
    if (text.startsWith("**", i) && (text[i + 2] !== "*" || italicEnd(text, i) === -1)) {
      let end = text.indexOf("**", i + 2);
      if (end !== -1 && text[end + 2] === "*") end++; // **đậm *nghiêng*** → dấu * đầu đóng phần nghiêng bên trong
      if (end > i + 2) {
        add({ fontWeight: "700" }, text.slice(i + 2, end));
        i = end + 2;
        continue;
      }
    }
    if (text[i] === "*" && text[i + 1] !== " ") {
      const end = italicEnd(text, i);
      if (end !== -1) {
        // Manrope không có kiểu nghiêng → từ tiếng Đức lẫn trong câu Việt nổi lên bằng nét đậm vừa
        add({ fontWeight: "600" }, text.slice(i + 1, end));
        i = end + 1;
        continue;
      }
    }
    buf += text[i++];
  }
  flush();
  return nodes.map((n, k) => <Fragment key={k}>{n}</Fragment>);
}

/** Chữ nội dung bài ngữ pháp; `style` đè lên cỡ chữ thường 16/25 */
export function GrammarText({ text, style, ...props }: { text: string } & Omit<ComponentProps<typeof Text>, "children">) {
  return (
    <Text {...props} style={[{ color: C.text, fontSize: 16, lineHeight: 25 }, style]}>
      {parse(text)}
    </Text>
  );
}

/** Chú giải màu 4 cách */
export function CaseLegend() {
  return (
    <View style={{ flexDirection: "row", flexWrap: "wrap", columnGap: 18, rowGap: 6 }}>
      {CASES.map(([id, label, question]) => (
        <View key={id} style={{ flexDirection: "row", alignItems: "center", gap: 6 }} accessible>
          <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: CASE_COLOR[id] }} />
          <Text style={{ color: CASE_COLOR[id], fontSize: 13, fontWeight: "700" }}>{label}</Text>
          <Text style={{ color: C.muted, fontSize: 13 }}>{question}</Text>
        </View>
      ))}
    </View>
  );
}
