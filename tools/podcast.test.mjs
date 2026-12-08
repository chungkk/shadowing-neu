// Test phần thuần của tính năng podcast: đọc RSS, nhận dạng link, chặn IP nội bộ (SSRF), mã bài, ảnh bìa, chia đoạn audio.
// Chạy: npm run test:podcast
import assert from "node:assert/strict";
import fs from "node:fs";
import { registerHooks } from "node:module";
import path from "node:path";
import test from "node:test";
import { fileURLToPath, pathToFileURL } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

// "./media" → "./media.ts" (Node chạy thẳng TypeScript, nhưng import trong src không ghi đuôi)
registerHooks({
  resolve(specifier, context, nextResolve) {
    if ((specifier.startsWith("./") || specifier.startsWith("../")) && context.parentURL?.startsWith("file:")) {
      const target = path.resolve(path.dirname(fileURLToPath(context.parentURL)), specifier);
      if (!fs.existsSync(target) && fs.existsSync(`${target}.ts`)) return { shortCircuit: true, url: pathToFileURL(`${target}.ts`).href };
    }
    return nextResolve(specifier, context);
  },
});

const feedLib = await import(pathToFileURL(path.join(ROOT, "src/lib/podcast-feed.ts")).href);
const media = await import(pathToFileURL(path.join(ROOT, "src/lib/media.ts")).href);
const { parseFeed, parseDuration, decodeEntities, classifyPodcastInput, isPublicIp, podcastVideoId } = feedLib;

const RSS = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:itunes="http://www.itunes.com/dtds/podcast-1.0.dtd" xmlns:podcast="https://podcastindex.org/namespace/1.0" xmlns:atom="http://www.w3.org/2005/Atom">
<channel>
  <title><![CDATA[Easy German Podcast]]></title>
  <link>https://www.easygerman.fm</link>
  <atom:link href="https://feeds.example.com/eg.xml" rel="self" type="application/rss+xml"/>
  <language>de-DE</language>
  <itunes:image href="https://cdn.example.com/cover.jpg"/>
  <item>
    <title>Folge 1: Über das Wetter &amp; Bäder</title>
    <guid isPermaLink="false">ep-0001</guid>
    <link>https://www.easygerman.fm/episodes/1</link>
    <pubDate>Mon, 02 Dec 2024 06:00:00 GMT</pubDate>
    <enclosure url="https://cdn.example.com/ep1.mp3?ref=rss" length="123" type="audio/mpeg"/>
    <itunes:duration>1:02:03</itunes:duration>
    <podcast:transcript url="https://cdn.example.com/ep1.srt" type="application/x-subrip" language="de"/>
    <podcast:transcript url="https://cdn.example.com/ep1.html" type="text/html"/>
  </item>
  <item>
    <title>Nur Text, kein Audio</title>
    <guid>ep-0002</guid>
  </item>
  <item>
    <title>Folge 3</title>
    <enclosure url="/rel/ep3.m4a" type="audio/x-m4a"/>
    <itunes:duration>754</itunes:duration>
    <itunes:image href="https://cdn.example.com/ep3.jpg"/>
  </item>
</channel>
</rss>`;

test("parseFeed: thông tin kênh và các tập có audio", () => {
  const f = parseFeed(RSS, "https://feeds.example.com/eg.xml");
  assert.equal(f.title, "Easy German Podcast");
  assert.equal(f.link, "https://www.easygerman.fm/");
  assert.equal(f.image, "https://cdn.example.com/cover.jpg");
  assert.equal(f.language, "de-de");
  assert.equal(f.episodes.length, 2, "bỏ tập không có enclosure");

  const [e1, e3] = f.episodes;
  assert.equal(e1.title, "Folge 1: Über das Wetter & Bäder");
  assert.equal(e1.guid, "ep-0001");
  assert.equal(e1.audioUrl, "https://cdn.example.com/ep1.mp3?ref=rss");
  assert.equal(e1.duration, 3723);
  assert.equal(e1.pubDate, Date.parse("2024-12-02T06:00:00Z"));
  assert.equal(e1.link, "https://www.easygerman.fm/episodes/1");
  assert.equal(e1.image, "", "tập không có ảnh riêng → trống (không lấy nhầm link RSS)");
  assert.equal(e1.transcripts.length, 2);
  assert.deepEqual(e1.transcripts[0], { url: "https://cdn.example.com/ep1.srt", type: "application/x-subrip", language: "de" });

  assert.equal(e3.audioUrl, "https://feeds.example.com/rel/ep3.m4a", "link tương đối theo link RSS");
  assert.equal(e3.guid, e3.audioUrl, "không có guid → dùng link audio");
  assert.equal(e3.duration, 754);
  assert.equal(e3.image, "https://cdn.example.com/ep3.jpg");
});

test("parseFeed: Atom", () => {
  const atom = `<feed xmlns="http://www.w3.org/2005/Atom"><title>Atom Cast</title><link href="https://a.example/"/>
    <entry><id>tag:a,1</id><title>E1</title><link rel="enclosure" href="https://a.example/1.mp3" type="audio/mpeg"/><updated>2024-01-01T00:00:00Z</updated></entry></feed>`;
  const f = parseFeed(atom, "https://a.example/feed");
  assert.equal(f.title, "Atom Cast");
  assert.equal(f.episodes.length, 1);
  assert.equal(f.episodes[0].guid, "tag:a,1");
  assert.equal(f.episodes[0].audioUrl, "https://a.example/1.mp3");
});

test("parseFeed: bỏ link audio không phải http(s)", () => {
  const f = parseFeed(`<rss><channel><title>x</title><item><enclosure url="file:///etc/passwd" type="audio/mpeg"/></item></channel></rss>`, "https://x.example/");
  assert.equal(f.episodes.length, 0);
});

test("parseDuration / decodeEntities", () => {
  assert.equal(parseDuration("62:03"), 3723);
  assert.equal(parseDuration("45"), 45);
  assert.equal(parseDuration(""), null);
  assert.equal(parseDuration("abc"), null);
  assert.equal(decodeEntities("&#228;&#xF6;&uuml;&amp;"), "äö&uuml;&");
});

test("classifyPodcastInput", () => {
  assert.deepEqual(classifyPodcastInput("https://podcasts.apple.com/de/podcast/easy-german/id1468253553?i=1000650000000"), {
    kind: "apple",
    podcastId: "1468253553",
    episodeId: "1000650000000",
  });
  assert.deepEqual(classifyPodcastInput("podcasts.apple.com/de/podcast/x/id42"), { kind: "apple", podcastId: "42", episodeId: null });
  assert.equal(classifyPodcastInput("https://cdn.example.com/a/ep1.MP3?x=1").kind, "audio");
  assert.equal(classifyPodcastInput("https://feeds.example.com/eg.xml").kind, "url");
  assert.equal(classifyPodcastInput("ftp://x.example/a.mp3"), null);
  assert.equal(classifyPodcastInput("javascript:alert(1)"), null);
});

test("isPublicIp: chặn loopback / nội bộ / metadata đám mây", () => {
  for (const ip of [
    "127.0.0.1",
    "10.1.2.3",
    "172.16.0.1",
    "172.31.255.255",
    "192.168.1.1",
    "169.254.169.254",
    "100.64.0.1",
    "0.0.0.0",
    "224.0.0.1",
    "255.255.255.255",
    "192.0.0.8",
    "198.18.0.1",
    "::1",
    "::",
    "fe80::1",
    "fd00::1",
    "fc00::1",
    "ff02::1",
    "::ffff:127.0.0.1",
    "::ffff:10.0.0.1",
    "::ffff:7f00:1",
    "not-an-ip",
  ])
    assert.equal(isPublicIp(ip), false, ip);
  for (const ip of ["8.8.8.8", "1.1.1.1", "172.32.0.1", "192.0.2.1".replace("192.0.2", "93.184.216"), "2606:4700:4700::1111", "::ffff:8.8.8.8"])
    assert.equal(isPublicIp(ip), true, ip);
});

test("podcastVideoId: ổn định, theo guid, bỏ query của link audio", () => {
  const a = podcastVideoId({ guid: "ep-0001", audioUrl: "https://x/1.mp3?a=1" });
  assert.match(a, /^pod:[0-9a-f]{12}$/);
  assert.equal(a, podcastVideoId({ guid: "ep-0001", audioUrl: "https://other/2.mp3" }), "cùng guid → cùng mã dù link audio đổi");
  assert.equal(podcastVideoId({ guid: "", audioUrl: "https://x/1.mp3?a=1" }), podcastVideoId({ guid: null, audioUrl: "https://x/1.mp3?b=2" }));
  assert.notEqual(a, podcastVideoId({ guid: "ep-0002", audioUrl: "https://x/1.mp3" }));
});

test("media: isPodcastId / lessonThumb / lessonSourceHref", () => {
  assert.equal(media.isPodcastId("pod:abc"), true);
  assert.equal(media.isPodcastId("dQw4w9WgXcQ"), false);
  assert.equal(media.isPodcastId(null), false);
  assert.equal(media.lessonThumb({ videoId: "dQw4w9WgXcQ" }), "https://i.ytimg.com/vi/dQw4w9WgXcQ/mqdefault.jpg");
  assert.equal(media.lessonThumb({ videoId: "dQw4w9WgXcQ" }, "hq"), "https://i.ytimg.com/vi/dQw4w9WgXcQ/hqdefault.jpg");
  assert.equal(media.lessonThumb({ videoId: "pod:abc", coverUrl: "https://c/x.jpg" }), "https://c/x.jpg");
  assert.equal(media.lessonThumb({ videoId: "pod:abc", coverUrl: null }), media.PODCAST_FALLBACK_THUMB);
  assert.equal(media.lessonSourceHref({ videoId: "dQw4w9WgXcQ" }), "https://www.youtube.com/watch?v=dQw4w9WgXcQ");
  assert.equal(media.lessonSourceHref({ videoId: "pod:abc", sourceUrl: null, audioUrl: "https://a/1.mp3" }), "https://a/1.mp3");
  assert.equal(media.lessonSourceHref({ videoId: "pod:abc", sourceUrl: "https://s/", audioUrl: "https://a/1.mp3" }), "https://s/");
});
