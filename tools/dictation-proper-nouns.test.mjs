import assert from "node:assert/strict";
import fs from "node:fs";
import { registerHooks } from "node:module";
import path from "node:path";
import test from "node:test";
import { fileURLToPath, pathToFileURL } from "node:url";

registerHooks({
  resolve(specifier, context, nextResolve) {
    if ((specifier.startsWith("./") || specifier.startsWith("../")) && context.parentURL?.startsWith("file:")) {
      const baseDir = path.dirname(fileURLToPath(context.parentURL));
      const target = path.resolve(baseDir, specifier);
      if (!fs.existsSync(target) || fs.statSync(target).isDirectory()) {
        for (const cand of [`${target}.ts`, `${target}.mjs`, path.join(target, "index.ts")]) {
          if (fs.existsSync(cand) && fs.statSync(cand).isFile()) {
            return { shortCircuit: true, url: pathToFileURL(cand).href };
          }
        }
      }
    }
    return nextResolve(specifier, context);
  },
});

const { checkSlots, dictationWordCount, givenWordIndices, splitWords } = await import("../src/lib/dictation.ts");
const { isProperNoun, properNounIndices } = await import("../src/lib/proper-nouns.ts");

const givenWordsOf = (sentence, level) => {
  const words = splitWords(sentence);
  const g = givenWordIndices(sentence, level);
  return words.filter((_, i) => g.has(i));
};

const hiddenWordsOf = (sentence, level) => {
  const words = splitWords(sentence);
  const g = givenWordIndices(sentence, level);
  return words.filter((_, i) => !g.has(i));
};

test("Alberto Núñez Feijóo: luôn hiện sẵn (given) ở cả 3 mức độ easy / hard / cloze", () => {
  const s = "Spaniens Oppositionsführer Alberto Núñez Feijóo fordert Neuwahlen.";
  for (const level of ["easy", "hard", "cloze"]) {
    const res = checkSlots(s, [], new Set(), level);
    const byText = Object.fromEntries(res.words.map((w) => [w.text, w.state]));
    assert.equal(byText["Alberto"], "given", `${level}: Alberto phải là given`);
    assert.equal(byText["Núñez"], "given", `${level}: Núñez phải là given`);
    assert.equal(byText["Feijóo"], "given", `${level}: Feijóo phải là given`);
    assert.equal(byText["Oppositionsführer"], "missing", `${level}: Oppositionsführer phải ẩn`);
    assert.equal(byText["fordert"], "missing", `${level}: fordert phải ẩn`);
    assert.equal(byText["Neuwahlen."], "missing", `${level}: Neuwahlen. phải ẩn`);
  }

  // Đứng đầu câu
  const sStart = "Alberto Núñez Feijóo trifft heute Bundeskanzler Friedrich Merz.";
  for (const level of ["easy", "hard", "cloze"]) {
    const g = givenWordsOf(sStart, level);
    for (const name of ["Alberto", "Núñez", "Feijóo", "Friedrich", "Merz."]) {
      assert.ok(g.includes(name), `${level}: thiếu ${name} trong given`);
    }
    const h = hiddenWordsOf(sStart, level);
    for (const content of ["trifft", "heute", "Bundeskanzler"]) {
      assert.ok(h.includes(content), `${level}: ${content} phải bị ẩn`);
    }
  }

  // Câu chỉ có tên riêng: 100% given, total = 0, done = true
  const sOnly = "Alberto Núñez Feijóo.";
  for (const level of ["easy", "hard", "cloze"]) {
    const res = checkSlots(sOnly, [], new Set(), level);
    assert.equal(res.total, 0);
    assert.equal(res.done, true);
    assert.ok(res.words.every((w) => w.state === "given"));
  }
});

test("Tên riêng có dấu ngoại ngữ, viết tắt, thương hiệu, từ nối gạch và danh xưng", () => {
  // Ký tự ngoài bảng chữ tiếng Đức chuẩn
  for (const w of ["Núñez", "Feijóo", "Sánchez", "Orbán", "Erdoğan", "François", "António", "Łukasz", "Vučić", "Kaczyński", "Škoda", "Bogotá", "São", "Élysée"]) {
    assert.equal(isProperNoun(w), true, `${w} phải là tên riêng`);
  }
  // Từ mượn tiếng Đức có dấu Pháp KHÔNG phải tên riêng
  for (const w of ["Café", "Cafés", "Coupé", "Resümee", "Hammer", "BürgerInnen", "StudentInnen"]) {
    assert.equal(isProperNoun(w), false, `${w} KHÔNG được coi là tên riêng`);
  }
  // Viết tắt & thương hiệu CamelCase
  for (const w of ["EU", "USA", "CDU", "SPD", "AfD", "NATO", "UNESCO", "UNICEF", "FRONTEX", "YouTube", "WhatsApp", "ChatGPT", "OpenAI", "BioNTech", "iPhone", "iPad", "eBay"]) {
    assert.equal(isProperNoun(w), true, `${w} phải là tên riêng`);
  }
  // Từ nối gạch: US-Präsident → US- hiện sẵn, Präsident vẫn ẩn
  const hyphen = "Heute spricht US-Präsident Donald Trump über Zölle.";
  assert.ok(givenWordsOf(hyphen, "easy").includes("US-"));
  assert.ok(givenWordsOf(hyphen, "easy").includes("Donald"));
  assert.ok(givenWordsOf(hyphen, "easy").includes("Trump"));
  assert.ok(hiddenWordsOf(hyphen, "easy").includes("Präsident"));
  assert.ok(hiddenWordsOf(hyphen, "easy").includes("Zölle."));

  // Danh xưng + tên riêng & tiểu từ ngoại ngữ
  assert.deepEqual([...properNounIndices(splitWords("Laut Dr. Drosten steigt die Zahl."))], [2]);
  assert.deepEqual([...properNounIndices(splitWords("Das sagt Prof. Wieler heute."))], [3]);
  assert.ok(givenWordsOf("Wir treffen uns auf St. Pauli.", "easy").includes("St."));
  assert.ok(givenWordsOf("Wir treffen uns auf St. Pauli.", "easy").includes("Pauli."));

  const vanSentence = "Heute spricht Jan van Aken im Bundestag.";
  for (const w of ["Jan", "van", "Aken"]) {
    assert.ok(givenWordsOf(vanSentence, "easy").includes(w), `${w} phải hiện sẵn trong Jan van Aken`);
  }
  assert.ok(hiddenWordsOf(vanSentence, "easy").includes("Bundestag."));

  // Chủ ngữ V2 đầu câu [FirstName] + [Surname lạ]
  const v2 = "Patrick Unbekanntmeier erklärt das Gesetz.";
  assert.ok(givenWordsOf(v2, "easy").includes("Patrick"));
  assert.ok(givenWordsOf(v2, "easy").includes("Unbekanntmeier"));
  assert.ok(hiddenWordsOf(v2, "easy").includes("erklärt"));
  assert.ok(hiddenWordsOf(v2, "easy").includes("Gesetz."));
});

test("Không bắt nhầm bẫy ngữ pháp tiếng Đức (mệnh đề phụ, đảo ngữ, sở hữu -s)", () => {
  assert.ok(hiddenWordsOf("Heute hat Maria Geburtstag.", "easy").includes("Geburtstag."));
  assert.ok(hiddenWordsOf("Ich weiß, weil Peter Hunger hat.", "easy").includes("Hunger"));
  assert.ok(hiddenWordsOf("Sie sagt, dass Anna von der Schule kommt.", "easy").includes("Schule"));
  assert.ok(hiddenWordsOf("Er hilft, weil die Frau Angst hat.", "easy").includes("Angst"));
  assert.ok(hiddenWordsOf("Peters Auto ist neu.", "easy").includes("Auto"));
  assert.ok(hiddenWordsOf("Wir trinken im Café einen Kaffee.", "easy").includes("Café"));
  assert.ok(hiddenWordsOf("Wir trinken im Café einen Kaffee.", "easy").includes("Kaffee."));
});

test("Chế độ cloze không bao giờ ẩn lại tên riêng khi câu chỉ có từ chức năng + tên riêng", () => {
  const s = "Das ist Angela Merkel.";
  const g = givenWordsOf(s, "cloze");
  const h = hiddenWordsOf(s, "cloze");
  assert.ok(g.includes("Angela"));
  assert.ok(g.includes("Merkel."));
  assert.deepEqual(h, ["ist"]);

  // Câu 1 từ thường vẫn phải chép; câu 1 từ tên riêng được hiện sẵn
  assert.equal(dictationWordCount("Ja.", "easy"), 1);
  assert.equal(dictationWordCount("Feijóo.", "easy"), 0);
});

test("Quét 8 bộ từ vựng tiếng Đức (src/content/decks/*.json): không bắt nhầm danh từ chung tiếng Đức", () => {
  const dir = path.join(process.cwd(), "src/content/decks");
  const files = fs.readdirSync(dir).filter((f) => f.endsWith(".json"));
  // Chỉ cho phép các tên địa danh / quốc tịch / viết tắt thật sự vốn có trong bộ từ A1–C1
  const allowed = new Set([
    "Deutschland", "Österreich", "Österreicher", "Schweiz", "Schweizer", "Luxemburg", "Luxemburger",
    "Europa", "Nordsee", "Ostsee", "Franken", "Hamburger", "Athen", "Südamerika", "Ägypten",
    "Niedersachsen", "Großbritannien",
  ]);
  const unexpected = [];
  for (const f of files) {
    const d = JSON.parse(fs.readFileSync(path.join(dir, f), "utf8"));
    const items = d.words || d.items || d.cards || (Array.isArray(d) ? d : []);
    for (const it of items) {
      const text = (it.word || it.de || "").trim();
      for (const part of text.split(/\s+/)) {
        const clean = part.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, "");
        if (!clean || !isProperNoun(clean)) continue;
        // Chấp nhận từ viết tắt toàn chữ hoa (EU, ICE, EKG, MRT, WC, WG…) và các địa danh trong allowed
        if (/^\p{Lu}{2,10}$/u.test(clean) || allowed.has(clean)) continue;
        unexpected.push(`${clean} (${f})`);
      }
    }
  }
  assert.deepEqual(unexpected, [], `Nhận nhầm từ vựng tiếng Đức thành tên riêng: ${unexpected.join(", ")}`);
});
