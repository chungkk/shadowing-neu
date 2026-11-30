/**
 * Nhận diện tên riêng (tên người, địa danh, tổ chức) trong câu tiếng Đức — tất định, không cần từ điển,
 * dùng chung cho web / app / server (chế độ Điền từ hiện sẵn các từ này thay vì bắt người học chép).
 *
 * Tiếng Đức viết hoa mọi danh từ nên không dựa vào chữ hoa được: dùng danh sách tên phổ biến + đuôi địa danh
 * + từ viết tắt (USA, CDU, ARD…). Không bắt được hết, nhưng bắt được phần lớn tên hay gặp trong tin tức / vlog.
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

const NAMES = new Set(
  (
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
    // Tên người hay gặp (chính trị, lịch sử, tên gọi phổ biến)
    "merkel scholz merz habeck lindner baerbock steinmeier soeder weidel wagenknecht pistorius faeser lauterbach " +
    "schroeder adenauer brandt bismarck hitler goethe schiller luther beethoven mozart einstein marx " +
    "trump biden obama harris putin selenskyj macron sunak starmer erdogan xi " +
    "peter paul thomas michael andreas stefan stephan christian martin markus marcus frank juergen klaus " +
    "wolfgang hans uwe dieter guenter karl heinz horst lukas lucas leon jonas felix maximilian max ben noah elias " +
    "finn luca tim tom jan niklas david daniel alexander sebastian tobias florian philipp simon jakob johannes " +
    "anna maria sophie sophia marie emma mia hannah hanna lena lea laura julia sarah sara lisa katharina " +
    "christina sandra nicole petra sabine claudia andrea susanne monika ursula birgit anja nina jana clara " +
    "klara emily lina ella johanna paula charlotte luisa amelie greta tina eva " +
    "friedrich olaf robert annalena angela alice sahra boris nancy markus wladimir joe donald emmanuel kamala " +
    "barack recep rishi keir ursula ludwig wilhelm otto helmut gerhard konrad willy albert sigmund georg " +
    "heinrich joachim norbert rainer bernd ralf holger kai jens lars sven dirk carsten torsten oliver patrick " +
    "marcel dennis kevin nico moritz paul emil oskar anton theo henry lars mathias matthias josef franz fritz " +
    "elisabeth helga ingrid renate gisela karin heike silke stefanie kathrin melanie jessica vanessa jennifer"
  )
    .split(" ")
    .filter(Boolean),
);

/** Danh từ chung có đuôi giống địa danh — không coi là tên riêng */
const SUFFIX_EXCEPTIONS = new Set("burg burgs dorf dorfs hausen furt furts".split(" "));

/** Danh từ / tính từ thường trùng tên riêng sau khi bỏ đuôi (Hammer → Hamm + er) */
const NOT_NAMES = new Set("hammer".split(" "));

/**
 * Đuôi địa danh tiếng Đức (Hamburg, Düsseldorf, Recklinghausen, Erfurt…).
 * Không dùng -land / -ingen: trùng quá nhiều danh từ thường (Ausland, Nachbarland, Singen, Springen…) —
 * các địa danh đuôi này nằm sẵn trong NAMES.
 */
const PLACE_SUFFIX = /(burg|burgs|dorf|dorfs|hausen|furt|furts|stedt|sted)$/;

export function isProperNoun(word: string): boolean {
  const raw = word.replace(/[^\p{L}\p{N}-]/gu, "").replace(/-$/, "");
  if (!raw || !/^\p{Lu}/u.test(raw)) return false;

  // Viết tắt: USA, EU, CDU, AfD, BMW, ZDF…
  if (/^\p{Lu}[\p{Lu}\p{Ll}]*\p{Lu}[\p{Lu}\p{Ll}]*$/u.test(raw) && raw.length <= 6) return true;

  const k = norm(raw);
  if (k.length < 3 || NOT_NAMES.has(k)) return false;
  // Dạng sở hữu / biến cách: Deutschlands, Berliner (tính từ), Niederlanden…
  const variants = [k, k.replace(/s$/, ""), k.replace(/n$/, "")];
  // Tính từ / dân cư từ địa danh: Berliner, Münchnern… (gốc ≥ 4 chữ để tránh "Timer", "Innern")
  for (const suf of ["er", "ern"]) if (k.endsWith(suf) && k.length - suf.length >= 4) variants.push(k.slice(0, -suf.length));
  if (variants.some((v) => NAMES.has(v))) return true;

  return PLACE_SUFFIX.test(k) && !SUFFIX_EXCEPTIONS.has(k);
}
