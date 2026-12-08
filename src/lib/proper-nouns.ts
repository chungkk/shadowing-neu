/**
 * Nhận diện tên riêng (tên người, địa danh, tổ chức, thương hiệu) trong câu tiếng Đức — tất định, không cần từ điển lớn,
 * dùng chung cho web / app / server (mọi chế độ Chính tả hiện sẵn các từ này thay vì bắt người học chép).
 *
 * Tiếng Đức viết hoa mọi danh từ nên không dựa vào chữ hoa đơn thuần được: kết hợp:
 * - Chữ cái có dấu ngoài bảng chữ tiếng Đức chuẩn (Núñez, Feijóo, Sánchez, Orbán, Erdoğan, François, Łukasz…)
 * - Viết tắt / CamelCase thương hiệu (USA, CDU, NATO, UNESCO, YouTube, WhatsApp, ChatGPT, iPhone, eBay…)
 * - Danh sách tên gọi (FIRST_NAMES), địa danh, họ & tổ chức phổ biến + đuôi địa danh tiếng Đức
 * - Ngữ cảnh an toàn trong câu (properNounIndices): danh xưng (Dr., Prof., St., Sankt…),
 *   chủ ngữ V2 đầu câu [FirstName] + [Surname], và tiểu từ tên riêng ngoại ngữ (van, del, della).
 */

/** Chuẩn hoá để tra: chữ thường, bỏ dấu câu, ä/ö/ü/ß → ae/oe/ue/ss */
const norm = (w: string) =>
  w
    .toLowerCase()
    .replace(/ä/g, "ae")
    .replace(/ö/g, "oe")
    .replace(/ü/g, "ue")
    .replace(/ß/g, "ss")
    .replace(/[^\p{L}\p{N}]/gu, "");

/** Tên gọi (Vorname) tiếng Đức và quốc tế phổ biến — cũng dùng cho nhận diện cụm [FirstName] + [Surname] ở đầu câu */
const FIRST_NAMES = new Set(
  (
    // Tên Đức & quốc tế phổ biến (nam)
    "peter paul thomas michael andreas stefan stephan christian martin markus marcus frank juergen klaus " +
    "wolfgang hans uwe dieter guenter karl heinz horst lukas lucas leon jonas felix maximilian max ben noah elias " +
    "finn luca tim tom jan niklas david daniel alexander sebastian tobias florian philipp simon jakob johannes " +
    "friedrich olaf robert boris wladimir joe donald emmanuel barack recep rishi keir ludwig wilhelm otto " +
    "helmut gerhard konrad willy albert sigmund georg heinrich joachim norbert rainer bernd ralf holger kai " +
    "jens lars sven dirk carsten torsten thorsten oliver patrick marcel dennis kevin nico moritz emil oskar " +
    "anton theo henry mathias matthias josef franz fritz hendrik winfried dietmar bodo tino hubertus volker " +
    "johann alois christoph heiko armin guido sigmar gregor hermann ewald detlef " +
    // Tên Đức & quốc tế phổ biến (nữ)
    "anna maria sophie sophia marie emma mia hannah hanna lena lea laura julia sarah sara lisa katharina " +
    "christina sandra nicole petra sabine claudia andrea susanne monika ursula birgit anja nina jana clara " +
    "klara emily lina ella johanna paula charlotte luisa amelie greta tina eva annalena angela alice sahra " +
    "nancy kamala elisabeth helga ingrid renate gisela karin heike silke stefanie kathrin melanie jessica " +
    "vanessa jennifer katherina anke manuela saskia britta ricarda franziska ines steffi bettina svenja " +
    "dorothee verena baerbel stephanie annette katrin heidi annegret agnes " +
    // Tên Tây Ban Nha / Bồ Đào Nha / Ý / Pháp
    "alberto pedro pablo carlos juan jose miguel luis jorge javier fernando alejandro sergio diego rafael " +
    "antonio francisco manuel rodrigo mateo santiago carles " +
    "giorgia giorgio mario luigi marco matteo giuseppe giovanni francesco alessandro lorenzo silvio paolo " +
    "carlo enrico roberto fabio giulia chiara francesca elena " +
    "pierre jean jacques philippe laurent nicolas antoine thierry henri louis charles marine brigitte " +
    "camille claire julie celine " +
    // Tên Đông Âu / Hy Lạp / Trung Đông / châu Á / Anh-Mỹ
    "viktor victor volodymyr wolodymyr dmytro oleksandr vitali witali michail mikhail sergej sergei alexei " +
    "alexej dmitri nikolai pawel andrzej rafal mateusz jaroslaw vaclav petr milos aleksandar zoran kyriakos " +
    "benjamin binyamin itzhak yair mahmud mohammed muhammad ahmed ahmad ali hassan hussein omar tariq " +
    "mustafa ibrahim kemal ekrem cem omid tayyip " +
    "narendra rahul shinzo fumio shigeru jinping " +
    "justin elon jeff steve sam sundar satya jensen warren george ronald jimmy hillary bernie mike gavin " +
    "nikki vivek andrew william harry kate meghan elizabeth diana kaja"
  )
    .split(" ")
    .filter(Boolean),
);

const NAMES = new Set([
  ...FIRST_NAMES,
  ...(
    // Châu lục, vùng lớn
    "europa afrika asien amerika nordamerika suedamerika lateinamerika australien ozeanien antarktis arktis " +
    "nahost mittelmeer nordsee ostsee atlantik pazifik skandinavien balkan baltikum kaukasus sibirien " +
    // Quốc gia
    "deutschland oesterreich schweiz liechtenstein luxemburg belgien niederlande holland frankreich italien spanien " +
    "portugal england schottland irland wales grossbritannien britannien polen tschechien slowakei ungarn rumaenien " +
    "bulgarien griechenland tuerkei kroatien serbien slowenien bosnien albanien mazedonien montenegro kosovo " +
    "daenemark schweden norwegen finnland island estland lettland litauen russland ukraine belarus weissrussland " +
    "moldau georgien armenien aserbaidschan kasachstan usa amerika kanada mexiko brasilien argentinien chile peru " +
    "kolumbien venezuela kuba china japan korea suedkorea nordkorea indien pakistan afghanistan iran irak syrien " +
    "israel palaestina libanon jordanien aegypten saudiarabien katar emirate jemen marokko algerien tunesien libyen " +
    "nigeria kenia aethiopien suedafrika ghana kongo vietnam thailand indonesien philippinen malaysia singapur " +
    "kambodscha laos myanmar taiwan mongolei neuseeland gaza " +
    // Bundesländer / vùng của Đức, Áo, Thuỵ Sĩ
    "bayern sachsen thueringen hessen brandenburg niedersachsen nordrheinwestfalen nrw rheinlandpfalz saarland " +
    "badenwuerttemberg baden wuerttemberg schleswigholstein mecklenburgvorpommern mecklenburg vorpommern " +
    "sachsenanhalt anhalt westfalen rheinland ruhrgebiet ruhrpott franken schwaben allgaeu pfalz eifel harz " +
    "schwarzwald odenwald sauerland emsland ostfriesland lausitz erzgebirge tirol vorarlberg kaernten steiermark " +
    "muensterland vogtland havelland salzburg burgenland niederoesterreich oberoesterreich sylt ruegen helgoland usedom bodensee alpen " +
    // Sông
    "rhein main donau elbe oder weser mosel neckar spree havel isar inn saale ems ruhr themse seine " +
    // Thành phố
    "berlin hamburg muenchen koeln frankfurt stuttgart duesseldorf dortmund leipzig bremen dresden hannover " +
    "nuernberg duisburg bochum wuppertal bielefeld bonn muenster mannheim karlsruhe augsburg wiesbaden " +
    "moenchengladbach gelsenkirchen aachen braunschweig kiel chemnitz magdeburg freiburg krefeld mainz " +
    "luebeck erfurt oberhausen rostock kassel hagen potsdam saarbruecken hamm ludwigshafen oldenburg osnabrueck " +
    "leverkusen heidelberg darmstadt solingen regensburg paderborn ingolstadt wuerzburg ulm heilbronn wolfsburg " +
    "goettingen pforzheim offenbach bottrop trier recklinghausen reutlingen koblenz bremerhaven jena erlangen " +
    "konstanz cottbus schwerin weimar passau bamberg bayreuth marburg giessen tuebingen flensburg stralsund " +
    // Thành phố đuôi -ingen (đuôi này không đoán tự động vì trùng danh động từ: Singen, Springen, Bringen…)
    "esslingen boeblingen sindelfingen sigmaringen tuttlingen balingen nuertingen memmingen kitzingen meiningen " +
    "wien graz linz innsbruck klagenfurt zuerich genf basel bern lausanne luzern " +
    "paris london rom mailand madrid barcelona lissabon amsterdam rotterdam bruessel prag warschau budapest " +
    "kopenhagen stockholm oslo helsinki moskau kiew kyjiw athen istanbul ankara dublin edinburgh venedig neapel " +
    "florenz washington newyork york chicago boston kalifornien florida texas peking shanghai tokio delhi " +
    "mumbai hanoi saigon bangkok dubai jerusalem teheran bagdad kairo sydney toronto " +
    // Họ & nhân vật thời sự / lịch sử / công nghệ (đã lọc kỹ để không trùng danh từ chung tiếng Đức)
    "merkel scholz merz habeck lindner baerbock steinmeier soeder weidel wagenknecht pistorius faeser lauterbach " +
    "schroeder adenauer brandt bismarck hitler goethe schiller luther beethoven mozart einstein marx " +
    "trump biden obama harris putin selenskyj selensky zelensky macron sunak starmer erdogan xi " +
    "feijoo nunez sanchez meloni orban tusk netanjahu netanyahu guterres stoltenberg rutte leyen kallas metsola " +
    "lagarde draghi conte berlusconi salvini bardella attal barnier bayrou wilders kickl stocker nehammer fico " +
    "vucic lawrow lavrov peskow medwedew nawalny lukaschenka lukaschenko assad khamenei abbas milei lula " +
    "bolsonaro maduro trudeau carney albanese modi musk zuckerberg bezos altman nadella pichai gates buffett " +
    "powell puigdemont mitsotakis " +
    "schmidt schmitt meyer meier maier schulz schulze hoffmann hofmann wagner becker lehmann huber gruber " +
    "kowalski nowak klingbeil esken hasselmann droege banaszak brantner chrupalla schwerdtner linnemann dobrindt " +
    "oezdemir wissing geywitz wadephul prien warken schnieder hubertz wuest kretschmann schwesig woidke " +
    "kretschmer haseloff ramelow tschentscher bovenschulte rehlinger laschet seehofer schaeuble genscher gysi " +
    "drosten wieler watzinger karrenbauer zimmermann " +
    // Tổ chức / thương hiệu / truyền thông không trùng danh từ chung tiếng Đức
    "nato unesco unicef frontex europol interpol mercosur asean brics opec hamas hisbollah taliban kreml " +
    "pentagon hollywood google apple microsoft amazon facebook instagram whatsapp tiktok youtube netflix spotify " +
    "telegram openai chatgpt tesla volkswagen mercedes porsche audi siemens allianz lufthansa telekom aldi lidl " +
    "rewe edeka ikea zalando biontech pfizer moderna astrazeneca reuters tagesschau bundesliga borussia schalke"
  )
    .split(" ")
    .filter(Boolean),
]);

/** Danh từ chung có đuôi giống địa danh — không coi là tên riêng */
const SUFFIX_EXCEPTIONS = new Set("burg burgs dorf dorfs hausen furt furts".split(" "));

/** Danh từ / từ mượn không phải tên riêng (vd. Hammer → Hamm + er; Café / Coupé có dấu sắc Pháp nhưng là từ vựng A1/B1) */
const NOT_NAMES = new Set(
  "hammer jeans cafe cafes café cafés coupe coupes coupé coupés resume resümee portemonnaie".split(" "),
);

/**
 * Đuôi địa danh tiếng Đức (Hamburg, Düsseldorf, Recklinghausen, Erfurt…).
 * Không dùng -land / -ingen: trùng quá nhiều danh từ thường (Ausland, Nachbarland, Singen, Springen…) —
 * các địa danh đuôi này nằm sẵn trong NAMES.
 */
const PLACE_SUFFIX = /(burg|burgs|dorf|dorfs|hausen|furt|furts|stedt|sted)$/;

/** Danh từ trừu tượng tiếng Đức — không bao giờ coi là họ ở quy tắc ngữ cảnh đầu câu */
const ABSTRACT_NOUN_SUFFIX = /(ung|ungen|heit|heiten|keit|keiten|schaft|schaften|tion|tionen|taet|taeten|nis|nisse|tum|ismus)$/i;

/** Dấu câu kết thúc từ làm ngắt cụm tên riêng */
const CLAUSE_BREAK = /[,.;:!?'’"”»«)\]]$/u;

/** Danh xưng viết tắt luôn đứng ngay trước tên riêng */
const UNCONDITIONAL_TITLES = new Set(["dr.", "prof.", "st.", "sankt", "mr.", "mrs.", "ms."]);

/** Danh xưng ngoại ngữ tự bản thân cũng không phải từ tiếng Đức cần chép */
const FOREIGN_TITLES = new Set(["st.", "mr.", "mrs.", "ms."]);

/** Tiểu từ tên riêng ngoại ngữ không tồn tại trong tiếng Đức (không dùng "von" để tránh "weil Anna von der Schule kommt") */
const FOREIGN_PARTICLES = new Set(["van", "del", "della"]);

export function isProperNoun(word: string): boolean {
  const raw = word.replace(/[^\p{L}\p{N}-]/gu, "").replace(/-$/, "");
  if (!raw) return false;

  // Thương hiệu / thuật ngữ CamelCase mở đầu bằng 1 chữ thường (≥ 3 ký tự, tránh đơn vị kJ / dB / pH): iPhone, iPad, iOS, eBay, mRNA…
  if (/^\p{Ll}\p{Lu}[\p{L}\p{N}]+$/u.test(raw) && raw.length <= 12) return true;

  if (!/^\p{Lu}/u.test(raw)) return false;

  // Toàn chữ hoa (viết tắt / tổ chức): USA, EU, CDU, NATO, UNESCO, FRONTEX…
  if (/^\p{Lu}{2,10}$/u.test(raw)) return true;

  // Chữ hoa xen chữ thường (AfD, GmbH, BVerfG, YouTube, WhatsApp, ChatGPT, BioNTech…) — trừ Binnen-I (-Innen)
  if (/^\p{Lu}[\p{L}\p{N}]*\p{Lu}[\p{L}\p{N}]*$/u.test(raw) && raw.length <= 12 && !/\p{Ll}Innen$/u.test(raw)) return true;

  const k = norm(raw);
  if (NOT_NAMES.has(raw.toLowerCase()) || NOT_NAMES.has(k)) return false;

  // Từ viết hoa chứa chữ cái ngoài bảng chữ tiếng Đức chuẩn [A-Za-zÄÖÜäöüßẞ]: Núñez, Feijóo, Sánchez, Orbán, Erdoğan, François, Łukasz…
  if (!/^[\x00-\x7FäöüÄÖÜßẞ-]+$/.test(raw)) return true;

  if (k.length < 3) return false;
  // Dạng sở hữu / biến cách: Deutschlands, Berliner (tính từ), Niederlanden…
  const variants = [k, k.replace(/s$/, ""), k.replace(/n$/, "")];
  // Tính từ / dân cư từ địa danh: Berliner, Münchnern… (gốc ≥ 4 chữ để tránh "Timer", "Innern")
  for (const suf of ["er", "ern"]) if (k.endsWith(suf) && k.length - suf.length >= 4) variants.push(k.slice(0, -suf.length));
  if (variants.some((v) => NAMES.has(v))) return true;

  return PLACE_SUFFIX.test(k) && !SUFFIX_EXCEPTIONS.has(k);
}

/**
 * Các vị trí tên riêng trong mảng từ của 1 câu (`splitWords(reference)`).
 * Kết hợp `isProperNoun` từng từ với các quy tắc ngữ cảnh an toàn (không bắt nhầm danh từ thường tiếng Đức).
 */
export function properNounIndices(words: readonly string[]): Set<number> {
  const n = words.length;
  const out = new Set<number>();
  const isCap = (w: string) => /^\p{Lu}/u.test(w.replace(/^[^\p{L}\p{N}]+/u, ""));

  // 1. Nhận diện từng từ độc lập
  for (let i = 0; i < n; i++) {
    if (isProperNoun(words[i])) out.add(i);
  }

  // 2. Danh xưng đứng ngay trước tên viết hoa: Dr. Drosten, Prof. Wieler, St. Pauli, Mr. Smith, Herr Müller (đầu câu)
  for (let i = 0; i < n - 1; i++) {
    const w = words[i];
    const lower = w.replace(/^[^\p{L}]+/u, "").toLowerCase();
    const isUncond = UNCONDITIONAL_TITLES.has(lower);
    const isInitialAddress = i === 0 && !CLAUSE_BREAK.test(w) && (lower === "herr" || lower === "frau");
    if ((isUncond || isInitialAddress) && isCap(words[i + 1])) {
      if (FOREIGN_TITLES.has(lower)) out.add(i);
      out.add(i + 1);
    }
  }

  // 3. Chủ ngữ V2 đầu câu: [FirstName] + [Surname] (không có dấu câu / sở hữu ở từ đầu, không áp dụng giữa câu)
  if (n >= 2 && !CLAUSE_BREAK.test(words[0]) && !words[0].endsWith("-") && isCap(words[0]) && isCap(words[1])) {
    const k0 = norm(words[0]);
    if (FIRST_NAMES.has(k0) && !ABSTRACT_NOUN_SUFFIX.test(norm(words[1]))) {
      out.add(0);
      out.add(1);
    }
  }

  // 4. Tiểu từ tên riêng ngoại ngữ: Jan van Aken, Alexander van der Bellen, Piero del Vecchio
  for (let i = 0; i < n - 2; i++) {
    if (!out.has(i) || CLAUSE_BREAK.test(words[i]) || words[i].endsWith("-")) continue;
    const p1 = words[i + 1].toLowerCase();
    if (!FOREIGN_PARTICLES.has(p1)) continue;
    if (p1 === "van" && i + 3 < n && words[i + 2].toLowerCase() === "der" && isCap(words[i + 3])) {
      out.add(i + 1);
      out.add(i + 2);
      out.add(i + 3);
    } else if (isCap(words[i + 2])) {
      out.add(i + 1);
      out.add(i + 2);
    }
  }

  return out;
}
