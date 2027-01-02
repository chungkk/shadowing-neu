import "server-only";
import { randomBytes, timingSafeEqual } from "node:crypto";
import { mkdirSync, rmSync } from "node:fs";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";
import { comboGain, dictationWordCount, hasWords, POINTS_CORRECT, slotsFromInput } from "./dictation";
import { GRAMMAR_EXP_PER_ANSWER, isGrammarPass } from "./grammar-grade";
import { FREE_PICKS } from "./lesson-lock";
import { SHADOW_MIN_DURATION_MS } from "./milestones";
import { isReservedSlug, slugify } from "./slug";
import { isDue, MASTERY_GAP_DAYS, masteryOf, nextSchedule, type Grade, type Mastery } from "./srs";
import { mergeIntoSentences, sentenceMap, type Segment, type SentenceMap } from "./subtitles";

export const LEVELS = ["A1", "A2", "B1", "B2", "C1", "C2"] as const;
export type Level = (typeof LEVELS)[number];

export type Lesson = {
  id: number;
  title: string;
  slug: string; // đường dẫn hallovn.de/<slug> — tạo từ tiêu đề, giữ nguyên khi sửa tiêu đề (link cũ không gãy)
  videoId: string;
  description: string;
  level: Level;
  segments: Segment[];
  published: boolean;
  dictation: boolean; // luôn true: bài nào cũng có đủ Chính tả + Shadowing — giữ trường này cho app bản cũ
  open: boolean; // bài học thử, ai cũng học được; false = phải thêm vào thư viện mới học được (lib/lesson-lock.ts)
  channel: string | null; // tên kênh YouTube của video (lấy dần qua oEmbed — lib/channels.ts) · null = chưa biết
  channelUrl: string | null; // https://www.youtube.com/@ten-kenh
  ownerId: number | null; // bài học riêng người dùng tự tạo từ video YouTube — null = bài của site
  // Bài podcast (videoId = "pod:…", xem lib/media.ts); bài YouTube để null
  audioUrl: string | null; // link file audio gốc (.mp3 / .m4a) — phát thẳng từ máy chủ podcast
  coverUrl: string | null; // ảnh bìa tập / kênh
  sourceUrl: string | null; // trang gốc của tập
  feedUrl: string | null; // RSS của kênh — để lấy lại link audio khi link cũ hết hạn
  episodeGuid: string | null; // guid của tập trong RSS
  createdAt: string;
};

export type LessonSummary = Omit<Lesson, "segments"> & {
  segmentCount: number; // số dòng phụ đề thô
  sentenceCount?: number; // số câu sau khi gộp (như màn học đếm) — chỉ có trong danh sách bài
  dictSentenceCount?: number; // số câu có chữ chép được chính tả (bỏ câu chỉ có ký hiệu)
  wordCount?: number; // số từ để chép (mỗi từ đúng được điểm) — chỉ có trong danh sách bài
  duration?: number; // giây, tính đến hết dòng phụ đề cuối — chỉ có trong danh sách bài
};

export const DB_PATH = process.env.DATABASE_PATH ?? path.join(process.cwd(), "data", "shadow.db");
/** Ảnh đại diện lưu thành file cạnh DB (cùng volume dữ liệu trên VPS) */
export const AVATAR_DIR = path.join(path.dirname(DB_PATH), "avatars");
/** Giọng đọc mẫu (mp3) đã tạo — mỗi câu chỉ tạo 1 lần, dùng chung cho mọi người học */
export const TTS_DIR = path.join(path.dirname(DB_PATH), "tts");

function open() {
  mkdirSync(path.dirname(DB_PATH), { recursive: true });
  const db = new DatabaseSync(DB_PATH, { timeout: 5000 }); // chờ tối đa 5s nếu DB đang bị khoá
  // WAL: đọc không chặn ghi, ghi không fsync mỗi lệnh; busy_timeout + cache_size ~32MB giúp chịu tải đồng thời cao
  db.exec("PRAGMA journal_mode = WAL; PRAGMA synchronous = NORMAL; PRAGMA busy_timeout = 5000; PRAGMA temp_store = MEMORY; PRAGMA cache_size = -32000;");
  db.exec(`
    CREATE TABLE IF NOT EXISTS lessons (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT NOT NULL,
      video_id TEXT NOT NULL,
      description TEXT NOT NULL DEFAULT '',
      level TEXT NOT NULL DEFAULT 'A1',
      segments TEXT NOT NULL,
      published INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
    -- Cache phụ đề đã lấy (YouTube / Whisper) để mở lại nhanh và không tốn tiền Whisper lần 2
    CREATE TABLE IF NOT EXISTS transcript_cache (
      key TEXT PRIMARY KEY,
      data TEXT NOT NULL,
      expires_at INTEGER -- ms, NULL = không hết hạn
    );
    CREATE INDEX IF NOT EXISTS idx_transcript_cache_expires ON transcript_cache(expires_at) WHERE expires_at IS NOT NULL;
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      email TEXT NOT NULL UNIQUE,
      name TEXT NOT NULL,
      password_hash TEXT NOT NULL,
      role TEXT NOT NULL DEFAULT 'user', -- 'user' | 'admin'
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
    -- Sổ từ vựng của từng người dùng (mỗi từ 1 dòng / người)
    CREATE TABLE IF NOT EXISTS vocab (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      word TEXT NOT NULL,
      meaning TEXT NOT NULL DEFAULT '',
      context TEXT NOT NULL DEFAULT '', -- câu chứa từ
      source_url TEXT, -- /lesson/1, /watch/abc… (null = không rõ nguồn, vd. tự thêm vào sổ)
      source_title TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      UNIQUE (user_id, word)
    );
    -- Tiến độ học của từng người cho từng bài / video (đồng bộ giữa web và app)
    CREATE TABLE IF NOT EXISTS progress (
      user_id INTEGER NOT NULL,
      source TEXT NOT NULL, -- "/lesson/3" | "/watch/<videoId>"
      title TEXT NOT NULL DEFAULT '',
      idx INTEGER NOT NULL DEFAULT 0, -- câu đang học (sau khi gộp câu)
      total INTEGER NOT NULL DEFAULT 0, -- tổng số câu
      mode TEXT NOT NULL DEFAULT 'shadow', -- 'shadow' | 'dictation'
      dict_level TEXT NOT NULL DEFAULT 'normal',
      dict_done TEXT NOT NULL DEFAULT '{}', -- {"<idx>": {"correct": 7, "total": 8}} câu chính tả đã làm
      updated_at INTEGER NOT NULL, -- ms
      PRIMARY KEY (user_id, source)
    );
    -- Thời gian học từng bài — cộng dồn, không bị xoá theo progress ("Học lại từ đầu" vẫn giữ)
    CREATE TABLE IF NOT EXISTS study_time (
      user_id INTEGER NOT NULL,
      source TEXT NOT NULL, -- "/lesson/3"
      seconds INTEGER NOT NULL DEFAULT 0,
      updated_at INTEGER NOT NULL, -- ms
      PRIMARY KEY (user_id, source)
    );
    -- Chế độ Crazy: số lượt hét từng câu của từng người — giữ vĩnh viễn (không bị xoá theo progress)
    CREATE TABLE IF NOT EXISTS crazy_reps (
      user_id INTEGER NOT NULL,
      source TEXT NOT NULL, -- "/lesson/3" | "/watch/<videoId>" | "/vocab/<id>" (ôn tập Crazy Deutsch)
      idx INTEGER NOT NULL, -- câu (sau khi gộp câu); mục sổ từ vựng luôn là 0
      reps INTEGER NOT NULL DEFAULT 0,
      passed INTEGER NOT NULL DEFAULT 0, -- từng đạt đủ To · Rõ · Nhanh
      updated_at INTEGER NOT NULL, -- ms
      PRIMARY KEY (user_id, source, idx)
    );
    -- Điểm chính tả: gõ đúng 1 từ → +POINTS_CORRECT, mỗi từ của câu chỉ tính 1 lần (làm lại / học lại từ đầu
    -- không cộng thêm) và giữ vĩnh viễn (không bị xoá theo progress)
    CREATE TABLE IF NOT EXISTS dict_points (
      user_id INTEGER NOT NULL,
      source TEXT NOT NULL, -- "/lesson/3" | "/watch/<videoId>"
      idx INTEGER NOT NULL, -- câu (sau khi gộp câu)
      at INTEGER NOT NULL, -- ms
      pts INTEGER NOT NULL DEFAULT 1, -- điểm được cộng (câu được điểm theo luật cũ giữ nguyên số đã cộng)
      open INTEGER NOT NULL DEFAULT 0, -- 1 = câu còn từ chưa được điểm, gõ đúng thêm vẫn cộng (câu theo luật cũ đã khép)
      PRIMARY KEY (user_id, source, idx)
    );
    -- Các lần bấm xem từ: từ đã xem không được Exp nữa (trừ khỏi trần điểm của câu). Lần xem trước 2026-12-07 từng bị trừ −n × pts, giữ nguyên lịch sử đó
    CREATE TABLE IF NOT EXISTS dict_hints (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      source TEXT NOT NULL,
      idx INTEGER NOT NULL,
      n INTEGER NOT NULL, -- số từ xem ("Hiện tất cả" xem nhiều từ 1 lần)
      at INTEGER NOT NULL, -- ms
      pts INTEGER NOT NULL DEFAULT 1 -- điểm trừ mỗi từ lúc xem: 0 từ 2026-12-07 (luật cũ: 2, cũ hơn: 1)
    );
    CREATE INDEX IF NOT EXISTS dict_hints_user ON dict_hints (user_id, at);
    CREATE INDEX IF NOT EXISTS dict_hints_user_source_idx ON dict_hints (user_id, source, idx);
    -- Lịch sử từng lần cộng điểm chính tả (để tính đúng điểm kiếm được trong 1 lượt kể cả câu đã làm dở ở lượt trước)
    CREATE TABLE IF NOT EXISTS dict_point_events (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      source TEXT NOT NULL,
      idx INTEGER NOT NULL,
      pts INTEGER NOT NULL,
      at INTEGER NOT NULL
    );
    CREATE INDEX IF NOT EXISTS dict_point_events_user_source ON dict_point_events (user_id, source, at);
    -- Ghi âm Shadowing đạt ngưỡng tối thiểu (≥ 1,5 giây): mỗi lần ghi 1 dòng (không ghi đè lịch sử ngày cũ khi học lại).
    -- Đủ ≥ 3 câu khác nhau trong cùng ngày địa phương → tính là ngày có học tiếng Đức.
    CREATE TABLE IF NOT EXISTS shadow_events (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      source TEXT NOT NULL, -- "/lesson/3" | "/watch/<videoId>"
      idx INTEGER NOT NULL,
      duration_ms INTEGER NOT NULL,
      at INTEGER NOT NULL
    );
    CREATE INDEX IF NOT EXISTS shadow_events_user_at ON shadow_events (user_id, at);
    -- Câu vừa nghe (Shadowing) / vừa chép xong (Chính tả), kèm lúc học — bảng progress không có giờ từng câu. Cho thông báo "Hôm nay đã học"
    CREATE TABLE IF NOT EXISTS study_events (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      source TEXT NOT NULL,
      idx INTEGER NOT NULL,
      kind TEXT NOT NULL, -- 'heard' | 'dict'
      correct INTEGER NOT NULL DEFAULT 0, -- số từ chép đúng (dict)
      at INTEGER NOT NULL -- ms
    );
    CREATE INDEX IF NOT EXISTS study_events_user_at ON study_events (user_id, at);
    CREATE INDEX IF NOT EXISTS study_events_sentence ON study_events (user_id, source, idx, at); -- tra "câu này vừa nghe chưa"
    -- Lịch sử ôn: mỗi lần ôn 1 dòng (không ghi đè) → đo độ chính xác nhớ lại, còn nhớ sau 7/30 ngày, hiệu quả từng dạng bài
    CREATE TABLE IF NOT EXISTS review_events (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      vocab_id INTEGER NOT NULL,
      at INTEGER NOT NULL, -- ms
      mode TEXT NOT NULL DEFAULT 'duolingo', -- 'duolingo' | 'crazy'
      exercise TEXT NOT NULL DEFAULT '', -- dạng bài: choose-meaning, flash, recall…
      grade TEXT NOT NULL, -- 'again' | 'hard' | 'good' | 'easy'
      recall INTEGER, -- tự đánh giá nhớ 0–3 (Crazy)
      speaking INTEGER, -- tự đánh giá nói 0–2 (Crazy)
      auto_clear REAL, -- tỉ lệ từ máy nghe ra 0–1 (Crazy, null = không chấm được)
      stage_before INTEGER NOT NULL,
      stage_after INTEGER NOT NULL,
      gap_days REAL -- số ngày kể từ lần ôn trước của mục này (null = lần đầu)
    );
    CREATE INDEX IF NOT EXISTS review_events_user ON review_events (user_id, vocab_id, at);
    -- Câu ví dụ thêm của 1 mục sổ từ (gặp lại từ ở câu khác). Câu chính vẫn ở vocab.context — nghĩa được ghi theo câu đó
    CREATE TABLE IF NOT EXISTS deck_learned (
      user_id INTEGER NOT NULL,
      deck TEXT NOT NULL, -- slug của bộ từ
      word_key TEXT NOT NULL, -- khoá mục trong bộ (phân biệt từ đồng âm)
      at INTEGER NOT NULL, -- ms
      PRIMARY KEY (user_id, deck, word_key)
    );
    -- Tab Lái xe / Leben in Deutschland: kết quả trả lời từng câu (module: 'fuehrerschein' | 'lid')
    CREATE TABLE IF NOT EXISTS quiz_answers (
      user_id INTEGER NOT NULL,
      module TEXT NOT NULL,
      qid TEXT NOT NULL, -- "1.1.01-001", "g26", "bw3"
      correct INTEGER NOT NULL DEFAULT 0, -- số lần đúng
      wrong INTEGER NOT NULL DEFAULT 0, -- số lần sai
      last_ok INTEGER NOT NULL, -- lần gần nhất đúng (1) / sai (0)
      at INTEGER NOT NULL, -- ms
      PRIMARY KEY (user_id, module, qid)
    );
    -- Ngữ pháp tiếng Đức: bài đã xong (đạt ≥ 80% bài tập, hoặc tự đánh dấu) + Exp của lần đạt đầu tiên
    CREATE TABLE IF NOT EXISTS grammar_progress (
      user_id INTEGER NOT NULL,
      slug TEXT NOT NULL, -- slug bài ngữ pháp
      done INTEGER NOT NULL DEFAULT 0,
      best INTEGER NOT NULL DEFAULT 0, -- số câu đúng của lượt tốt nhất
      total INTEGER NOT NULL DEFAULT 0, -- tổng số câu của lượt đó (0 = chưa làm bài tập)
      pts INTEGER NOT NULL DEFAULT 0, -- Exp đã cộng, mỗi bài 1 lần
      pts_at INTEGER NOT NULL DEFAULT 0, -- ms, lúc được cộng Exp
      at INTEGER NOT NULL, -- ms
      PRIMARY KEY (user_id, slug)
    );
    -- Câu được đánh dấu ⭐ (tab Lái xe)
    CREATE TABLE IF NOT EXISTS quiz_bookmarks (
      user_id INTEGER NOT NULL,
      module TEXT NOT NULL,
      qid TEXT NOT NULL,
      at INTEGER NOT NULL, -- ms
      PRIMARY KEY (user_id, module, qid)
    );
    -- Bài thi thử đã nộp (tab Lái xe): giữ 100 bài gần nhất / người
    CREATE TABLE IF NOT EXISTS quiz_exams (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      module TEXT NOT NULL,
      kind TEXT NOT NULL, -- 'random' (đề ngẫu nhiên) | 'bogen' (đề mẫu)
      ref TEXT NOT NULL, -- hạng ('B') / số đề mẫu ('17')
      license_class TEXT NOT NULL,
      correct INTEGER NOT NULL,
      total INTEGER NOT NULL,
      error_points INTEGER NOT NULL,
      max_error_points INTEGER NOT NULL,
      passed INTEGER NOT NULL,
      fail_reason TEXT, -- 'tooManyErrors' | 'twoFivePointErrors'
      duration_s INTEGER NOT NULL,
      answers TEXT NOT NULL, -- JSON [{ qid, picked, order }]
      at INTEGER NOT NULL -- ms
    );
    CREATE INDEX IF NOT EXISTS quiz_exams_user ON quiz_exams (user_id, module, at);
    -- Lựa chọn học của từng người (hạng bằng lái, bang LiD): theo tài khoản, không theo trình duyệt
    CREATE TABLE IF NOT EXISTS quiz_prefs (
      user_id INTEGER NOT NULL,
      module TEXT NOT NULL,
      key TEXT NOT NULL, -- 'class' (Lái xe) | 'state' (LiD)
      value TEXT NOT NULL,
      at INTEGER NOT NULL, -- ms
      PRIMARY KEY (user_id, module, key)
    );
    -- Hộp thư thông báo (chuông web + app): có dòng = đã thấy, read = 1 khi đã đọc, deleted = 1 khi người học xoá
    CREATE TABLE IF NOT EXISTS notice_state (
      user_id INTEGER NOT NULL,
      notice_id TEXT NOT NULL,
      read INTEGER NOT NULL DEFAULT 0,
      at INTEGER NOT NULL, -- ms
      deleted INTEGER NOT NULL DEFAULT 0,
      PRIMARY KEY (user_id, notice_id)
    );
    CREATE TABLE IF NOT EXISTS vocab_examples (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      vocab_id INTEGER NOT NULL,
      user_id INTEGER NOT NULL,
      context TEXT NOT NULL,
      source_url TEXT, -- /lesson/1, /watch/abc… (null = tự thêm / không rõ)
      source_title TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      UNIQUE (vocab_id, context)
    );
    CREATE INDEX IF NOT EXISTS vocab_examples_user ON vocab_examples (user_id, vocab_id);
    -- Mã xác nhận email khi đăng ký (lưu dạng băm, mỗi email 1 mã mới nhất)
    CREATE TABLE IF NOT EXISTS email_codes (
      email TEXT PRIMARY KEY,
      code_hash TEXT NOT NULL,
      expires_at INTEGER NOT NULL, -- ms
      sent_at INTEGER NOT NULL, -- ms
      attempts INTEGER NOT NULL DEFAULT 0
    );
    -- Bản dịch câu (dùng chung mọi bài / người học, dịch 1 lần dùng mãi)
    CREATE TABLE IF NOT EXISTS translations (
      key TEXT PRIMARY KEY, -- "<ngôn ngữ>:<sha1 câu gốc>"
      text TEXT NOT NULL,
      translation TEXT NOT NULL,
      provider TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
    -- Đăng nhập bằng Google / Apple: mỗi tài khoản Google / Apple gắn với 1 người dùng
    CREATE TABLE IF NOT EXISTS oauth_accounts (
      provider TEXT NOT NULL, -- 'google' | 'apple'
      subject TEXT NOT NULL, -- id cố định của người dùng phía Google / Apple ("sub" trong ID token)
      user_id INTEGER NOT NULL,
      email TEXT NOT NULL DEFAULT '',
      refresh_token TEXT, -- Apple: dùng để thu hồi quyền khi xoá tài khoản (App Store bắt buộc)
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      PRIMARY KEY (provider, subject)
    );
    CREATE INDEX IF NOT EXISTS oauth_accounts_user ON oauth_accounts (user_id);
    -- Cài đặt chung admin chỉnh trên web (vd. khoá bài học) — giá trị dạng JSON
    CREATE TABLE IF NOT EXISTS settings (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL
    );
    -- Bài người dùng đã mở khoá (khi admin bật khoá bài học). cost trừ thẳng vào điểm (getPoints) → xoá dòng = hoàn điểm
    CREATE TABLE IF NOT EXISTS lesson_unlocks (
      user_id INTEGER NOT NULL,
      lesson_id INTEGER NOT NULL,
      kind TEXT NOT NULL, -- 'pick' (lượt chọn miễn phí) | 'buy' (trả điểm) | 'free' (bài học thử, hoặc admin) | 'legacy' (đã học trước khi có thư viện riêng)
      cost INTEGER NOT NULL DEFAULT 0, -- điểm đã trả
      at INTEGER NOT NULL, -- ms
      PRIMARY KEY (user_id, lesson_id)
    );
    -- Game (Der Die Das, Sudoku, Caro) đã bỏ: xoá bảng cũ
    DROP TABLE IF EXISTS artikel_rounds;
    DROP TABLE IF EXISTS play_seats;
    DROP TABLE IF EXISTS play_rooms;
    DROP TABLE IF EXISTS play_guests;
    -- Góp ý / báo lỗi gửi từ app (khách chưa đăng nhập cũng gửi được: user_id NULL)
    CREATE TABLE IF NOT EXISTS feedback (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER,
      kind TEXT NOT NULL, -- 'idea' | 'bug' | 'content' | 'other'
      message TEXT NOT NULL,
      email TEXT NOT NULL DEFAULT '', -- email để trả lời (người dùng tự nhập / email tài khoản)
      device TEXT NOT NULL DEFAULT '', -- "iOS 26.1 · iPhone 16 · app 1.0.1"
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
    -- Kênh YouTube admin lưu sẵn để chọn video làm bài học
    CREATE TABLE IF NOT EXISTS yt_channels (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      channel_id TEXT NOT NULL UNIQUE, -- UC…
      title TEXT NOT NULL,
      handle TEXT NOT NULL DEFAULT '', -- @EasyGerman (có thể trống)
      avatar TEXT NOT NULL DEFAULT '',
      created_at INTEGER NOT NULL
    );
    -- Tự động đăng bài: mỗi video mới của kênh bật tự đăng được ghi 1 dòng (đã đăng / bỏ qua / đang chờ phụ đề / lỗi)
    CREATE TABLE IF NOT EXISTS auto_post_videos (
      video_id TEXT PRIMARY KEY,
      channel_id INTEGER NOT NULL, -- yt_channels.id
      title TEXT NOT NULL DEFAULT '',
      status TEXT NOT NULL, -- 'baseline' (có sẵn lúc bật) | 'pending' | 'posted' | 'skipped' | 'failed'
      lesson_id INTEGER,
      reason TEXT NOT NULL DEFAULT '',
      attempts INTEGER NOT NULL DEFAULT 0,
      first_seen INTEGER NOT NULL, -- ms
      updated_at INTEGER NOT NULL -- ms
    );
    CREATE INDEX IF NOT EXISTS auto_post_videos_channel ON auto_post_videos (channel_id, updated_at);
    -- Bài đã canh chữ theo audio (lib/lesson-align.ts). Không có dòng = chưa canh; phụ đề của bài đổi → trigger xoá dòng → canh lại
    CREATE TABLE IF NOT EXISTS lesson_align (
      lesson_id INTEGER PRIMARY KEY,
      status TEXT NOT NULL, -- 'done' | 'skipped' (audio không khớp chữ, câu admin tự chỉnh giờ) | 'error' (thử lại sau)
      good REAL, -- tỉ lệ từ canh chắc chắn
      reason TEXT NOT NULL DEFAULT '',
      attempts INTEGER NOT NULL DEFAULT 0,
      updated_at INTEGER NOT NULL -- ms
    );
    CREATE TRIGGER IF NOT EXISTS lesson_align_reset AFTER UPDATE OF segments ON lessons WHEN old.segments IS NOT new.segments
      BEGIN DELETE FROM lesson_align WHERE lesson_id = old.id; END;
    CREATE TRIGGER IF NOT EXISTS lesson_align_gone AFTER DELETE ON lessons
      BEGIN DELETE FROM lesson_align WHERE lesson_id = old.id; END;
  `);
  // Cấu hình tự động đăng bài theo từng kênh (trang admin kênh)
  const chCols = db.prepare("PRAGMA table_info(yt_channels)").all() as { name: string }[];
  if (!chCols.some((c) => c.name === "auto_post")) {
    db.exec(`
      ALTER TABLE yt_channels ADD COLUMN auto_post INTEGER NOT NULL DEFAULT 0;
      ALTER TABLE yt_channels ADD COLUMN auto_level TEXT NOT NULL DEFAULT 'B1';
      ALTER TABLE yt_channels ADD COLUMN auto_published INTEGER NOT NULL DEFAULT 1;
      ALTER TABLE yt_channels ADD COLUMN auto_dictation INTEGER NOT NULL DEFAULT 1;
      ALTER TABLE yt_channels ADD COLUMN auto_whisper INTEGER NOT NULL DEFAULT 0;
      ALTER TABLE yt_channels ADD COLUMN auto_min_sec INTEGER NOT NULL DEFAULT 0;
      ALTER TABLE yt_channels ADD COLUMN auto_max_sec INTEGER NOT NULL DEFAULT 0;
      ALTER TABLE yt_channels ADD COLUMN auto_baseline_at INTEGER;
      ALTER TABLE yt_channels ADD COLUMN auto_checked_at INTEGER;
      ALTER TABLE yt_channels ADD COLUMN auto_error TEXT NOT NULL DEFAULT '';
    `);
  }
  // Kênh podcast (RSS) dùng chung bảng: kind = 'podcast', channel_id = "pod:<băm link RSS>" (không trùng mã UC… của YouTube)
  if (!chCols.some((c) => c.name === "kind")) {
    db.exec(`
      ALTER TABLE yt_channels ADD COLUMN kind TEXT NOT NULL DEFAULT 'youtube';
      ALTER TABLE yt_channels ADD COLUMN feed_url TEXT NOT NULL DEFAULT '';
      ALTER TABLE yt_channels ADD COLUMN site_url TEXT NOT NULL DEFAULT '';
    `);
  }
  // Kho câu (trang /tra-cau): kênh bật "Gom vào kho câu" → phụ đề mọi video / tập của kênh được lưu thành câu để tra,
  // không thành bài học (lib/corpus.ts). Mỗi video / tập 1 dòng: đã lấy được câu / bỏ qua (không có phụ đề người làm) / lỗi
  if (!chCols.some((c) => c.name === "corpus")) {
    db.exec(`
      ALTER TABLE yt_channels ADD COLUMN corpus INTEGER NOT NULL DEFAULT 0;
      ALTER TABLE yt_channels ADD COLUMN corpus_checked_at INTEGER;
      ALTER TABLE yt_channels ADD COLUMN corpus_error TEXT NOT NULL DEFAULT '';
    `);
  }
  // 1 = nhận cả phụ đề tự động của YouTube (LLM thêm dấu câu) — nhiều kênh hay (Easy German…) chỉ có phụ đề tự động
  if (!chCols.some((c) => c.name === "corpus_auto")) db.exec("ALTER TABLE yt_channels ADD COLUMN corpus_auto INTEGER NOT NULL DEFAULT 0");
  // 2026-12-20: mọi kênh đều gom vào kho câu (kể cả phụ đề tự động) — bật 1 lần cho các kênh đã có; kênh mới tự bật (saveChannel)
  if (!db.prepare("SELECT 1 FROM settings WHERE key = 'corpus_all_v1'").get()) {
    db.exec("UPDATE yt_channels SET corpus = 1, corpus_auto = 1; INSERT INTO settings (key, value) VALUES ('corpus_all_v1', '1')");
  }
  db.exec(`
    CREATE TABLE IF NOT EXISTS corpus_items (
      source_id TEXT PRIMARY KEY, -- mã video YouTube · "pod:…" (tập podcast)
      channel_id INTEGER NOT NULL, -- yt_channels.id
      title TEXT NOT NULL DEFAULT '',
      audio_url TEXT, -- tập podcast: link file audio để phát
      status TEXT NOT NULL, -- 'ok' | 'skip' | 'failed'
      reason TEXT NOT NULL DEFAULT '',
      sentences TEXT, -- JSON [[start, end, "câu"], …] (đã gộp thành câu như màn học)
      sentence_count INTEGER NOT NULL DEFAULT 0,
      attempts INTEGER NOT NULL DEFAULT 0,
      updated_at INTEGER NOT NULL -- ms
    );
    CREATE INDEX IF NOT EXISTS corpus_items_channel ON corpus_items (channel_id, status);
    -- Góc tiếng Đức: bài viết / sửa ở /admin/blog (thay bài cùng địa chỉ trong content/blog — xem lib/blog.ts)
    CREATE TABLE IF NOT EXISTS blog_posts (
      slug TEXT PRIMARY KEY,
      status TEXT NOT NULL, -- 'published' | 'draft' | 'deleted'
      data TEXT NOT NULL, -- JSON BlogPost
      created_at INTEGER NOT NULL, -- ms
      updated_at INTEGER NOT NULL
    );
    -- Bình luận dưới bài (lib/blog-comments.ts)
    CREATE TABLE IF NOT EXISTS blog_comments (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      slug TEXT NOT NULL,
      parent_id INTEGER, -- bình luận gốc, NULL = chính nó là gốc
      user_id INTEGER, -- NULL = đã xoá
      body TEXT NOT NULL,
      status TEXT NOT NULL, -- 'visible' | 'pending' | 'hidden' | 'removed'
      at INTEGER NOT NULL -- ms
    );
    CREATE INDEX IF NOT EXISTS blog_comments_slug ON blog_comments (slug, status);
    CREATE INDEX IF NOT EXISTS blog_comments_parent ON blog_comments (parent_id);
    CREATE INDEX IF NOT EXISTS blog_comments_user ON blog_comments (user_id);
    -- Chấm sao bài (lib/blog-ratings.ts): mỗi người một lượt cho mỗi bài
    CREATE TABLE IF NOT EXISTS blog_ratings (
      slug TEXT NOT NULL,
      voter TEXT NOT NULL, -- 'u:<id>' | 'g:<mã trong cookie của khách>'
      user_id INTEGER, -- NULL = khách
      stars INTEGER NOT NULL CHECK (stars BETWEEN 1 AND 5),
      at INTEGER NOT NULL, -- ms
      PRIMARY KEY (slug, voter)
    );
    CREATE INDEX IF NOT EXISTS blog_ratings_user ON blog_ratings (user_id);
  `);
  // Phụ đề YouTube trước đây chỉ lưu 7 ngày → giờ lưu vĩnh viễn
  db.exec("UPDATE transcript_cache SET expires_at = NULL WHERE key LIKE 'ytp:%' AND expires_at IS NOT NULL");
  // Cột thời điểm lưu (cho trang admin "Phụ đề đã lưu")
  const noticeCols = db.prepare("PRAGMA table_info(notice_state)").all() as { name: string }[];
  if (!noticeCols.some((c) => c.name === "deleted")) db.exec("ALTER TABLE notice_state ADD COLUMN deleted INTEGER NOT NULL DEFAULT 0");
  const cols = db.prepare("PRAGMA table_info(transcript_cache)").all() as { name: string }[];
  if (!cols.some((c) => c.name === "updated_at")) db.exec("ALTER TABLE transcript_cache ADD COLUMN updated_at INTEGER");
  // Ngôn ngữ giao diện app theo tài khoản (NULL = chưa chọn)
  const userCols = db.prepare("PRAGMA table_info(users)").all() as { name: string }[];
  if (!userCols.some((c) => c.name === "lang")) db.exec("ALTER TABLE users ADD COLUMN lang TEXT");
  // Ảnh đại diện: thời điểm đổi ảnh (ms) — làm phiên bản cho URL ảnh; NULL = chưa có ảnh (file ở AVATAR_DIR)
  if (!userCols.some((c) => c.name === "avatar_at")) db.exec("ALTER TABLE users ADD COLUMN avatar_at INTEGER");
  // Email đã được chứng minh sở hữu (mã gửi qua email / Google, Apple xác nhận). Tài khoản cũ từng đổi email không cần xác minh
  // nên mặc định 0; riêng email trùng với tài khoản Google / Apple đã liên kết thì coi như đã xác minh
  if (!userCols.some((c) => c.name === "email_verified")) {
    db.exec("ALTER TABLE users ADD COLUMN email_verified INTEGER NOT NULL DEFAULT 0");
    db.exec("UPDATE users SET email_verified = 1 WHERE email IN (SELECT email FROM oauth_accounts)");
  }
  // Tăng lên khi "đăng xuất mọi thiết bị": nằm trong chữ ký phiên nên mọi token cũ hết hiệu lực
  if (!userCols.some((c) => c.name === "session_version")) db.exec("ALTER TABLE users ADD COLUMN session_version INTEGER NOT NULL DEFAULT 0");
  // Chuỗi từ chép chính tả đúng liên tiếp hiện tại (để tính thưởng combo xuyên qua các câu/bài; sai hoặc xem từ → về 0)
  if (!userCols.some((c) => c.name === "dict_streak")) db.exec("ALTER TABLE users ADD COLUMN dict_streak INTEGER NOT NULL DEFAULT 0");
  // Cột cũ: từng cho tắt Chính tả theo bài. Nay bài nào cũng mở cả hai chế độ, code không đọc cột này nữa
  const lessonCols = db.prepare("PRAGMA table_info(lessons)").all() as { name: string }[];
  if (!lessonCols.some((c) => c.name === "dictation")) db.exec("ALTER TABLE lessons ADD COLUMN dictation INTEGER NOT NULL DEFAULT 0");
  // Đường dẫn đẹp cho SEO (hallovn.de/<slug>); bài chưa có slug → tạo từ tiêu đề
  if (!lessonCols.some((c) => c.name === "slug")) db.exec("ALTER TABLE lessons ADD COLUMN slug TEXT");
  const setSlug = db.prepare("UPDATE lessons SET slug = ? WHERE id = ?");
  for (const r of db.prepare("SELECT id, title FROM lessons WHERE slug IS NULL OR slug = '' ORDER BY id").all() as { id: number; title: string }[])
    setSlug.run(uniqueSlug(db, r.title, r.id), r.id);
  db.exec("CREATE UNIQUE INDEX IF NOT EXISTS lessons_slug ON lessons (slug)");
  // Bài học riêng: người dùng lưu video YouTube tự dán thành bài của riêng mình (luôn ẩn, chỉ chủ bài xem)
  if (!lessonCols.some((c) => c.name === "owner_id")) db.exec("ALTER TABLE lessons ADD COLUMN owner_id INTEGER");
  db.exec("CREATE INDEX IF NOT EXISTS lessons_owner ON lessons (owner_id, video_id)");
  db.exec("CREATE INDEX IF NOT EXISTS lessons_public ON lessons (published, created_at DESC, id DESC) WHERE owner_id IS NULL");
  // Kênh YouTube của video (để chia thư viện bài theo kênh) — NULL = chưa lấy, lấy dần lúc có người mở danh sách bài
  if (!lessonCols.some((c) => c.name === "channel_title")) {
    db.exec("ALTER TABLE lessons ADD COLUMN channel_title TEXT");
    db.exec("ALTER TABLE lessons ADD COLUMN channel_url TEXT");
  }
  // Bài podcast: link audio gốc, ảnh bìa, trang tập, RSS + guid (lấy lại link audio khi hết hạn). Bài YouTube để NULL
  for (const col of ["audio_url", "cover_url", "source_url", "feed_url", "episode_guid"])
    if (!lessonCols.some((c) => c.name === col)) db.exec(`ALTER TABLE lessons ADD COLUMN ${col} TEXT`);
  // Mở / khoá bài: NULL = theo trình độ (A1 mở, còn lại khoá) · 1 = admin mở · 0 = admin khoá
  if (!lessonCols.some((c) => c.name === "open")) db.exec("ALTER TABLE lessons ADD COLUMN open INTEGER");
  // Tiến độ: các câu đã thực sự nghe (% tính theo số này, không theo câu đang mở).
  // Tiến độ cũ chỉ có câu đang học → coi mọi câu tới đó là đã nghe, để % đang hiện không bị tụt
  const progressCols = db.prepare("PRAGMA table_info(progress)").all() as { name: string }[];
  if (!progressCols.some((c) => c.name === "seen")) {
    db.exec("BEGIN");
    db.exec("ALTER TABLE progress ADD COLUMN seen TEXT NOT NULL DEFAULT '[]'"); // [0, 1, 4, …]
    const fill = db.prepare("UPDATE progress SET seen = ? WHERE user_id = ? AND source = ?");
    for (const r of db.prepare("SELECT user_id, source, idx FROM progress").all() as { user_id: number; source: string; idx: number }[])
      fill.run(JSON.stringify(Array.from({ length: r.idx + 1 }, (_, i) => i)), r.user_id, r.source);
    db.exec("COMMIT");
  }
  // Điểm chính tả theo câu (trước đây mỗi câu đúng luôn +1)
  const pointCols = db.prepare("PRAGMA table_info(dict_points)").all() as { name: string }[];
  if (!pointCols.some((c) => c.name === "pts")) db.exec("ALTER TABLE dict_points ADD COLUMN pts INTEGER NOT NULL DEFAULT 1");
  // Điểm theo từng từ: câu có thể mới được điểm một phần
  if (!pointCols.some((c) => c.name === "open")) db.exec("ALTER TABLE dict_points ADD COLUMN open INTEGER NOT NULL DEFAULT 0");
  // Số từ đúng đã tính điểm của câu (tách riêng với pts vì pts có thể cộng thêm thưởng chuỗi combo)
  if (!pointCols.some((c) => c.name === "words")) {
    db.exec("ALTER TABLE dict_points ADD COLUMN words INTEGER NOT NULL DEFAULT 0");
    db.exec("UPDATE dict_points SET words = pts");
  }
  // Điểm trừ khi xem từ lưu theo từng lần xem (trước đây luôn −1) — đổi mức trừ không ảnh hưởng các lần đã xem
  const hintCols = db.prepare("PRAGMA table_info(dict_hints)").all() as { name: string }[];
  if (!hintCols.some((c) => c.name === "pts")) db.exec("ALTER TABLE dict_hints ADD COLUMN pts INTEGER NOT NULL DEFAULT 1");
  // Chính tả: các câu của lượt đang làm (mọi câu chưa chép, lần lượt từ đầu đến cuối)
  if (!progressCols.some((c) => c.name === "dict_pick")) db.exec("ALTER TABLE progress ADD COLUMN dict_pick TEXT NOT NULL DEFAULT '[]'"); // [3, 17, 42, …]
  // Chính tả: lúc bắt đầu lượt đang làm (ms, 0 = chưa biết) → tính lại điểm của lượt khi mở lại bài
  if (!progressCols.some((c) => c.name === "dict_round_at")) db.exec("ALTER TABLE progress ADD COLUMN dict_round_at INTEGER NOT NULL DEFAULT 0");
  // Chính tả: chữ đã gõ dở / từ đã xem của từng câu trong lượt → F5 hay vào lại không phải gõ lại
  if (!progressCols.some((c) => c.name === "dict_drafts")) db.exec("ALTER TABLE progress ADD COLUMN dict_drafts TEXT NOT NULL DEFAULT '{}'"); // {"3": {"input": "…", "revealed": [1]}}
  // Số lần đã học xong cả bài — "Học lại từ đầu" chỉ xoá tiến độ lượt đang học, vẫn giữ là đã hoàn thành
  if (!progressCols.some((c) => c.name === "completed")) db.exec("ALTER TABLE progress ADD COLUMN completed INTEGER NOT NULL DEFAULT 0");
  // Lần cuối thực sự chép Chính tả (câu xong / bản nháp đổi) — luật tạm gác 7 ngày tính theo mốc này, không theo updated_at
  // (mở lại bài cũ để nghe Shadowing không làm bài Chính tả tạm gác chiếm lại suất) · 0 = chưa có → dùng updated_at
  if (!progressCols.some((c) => c.name === "dict_at")) db.exec("ALTER TABLE progress ADD COLUMN dict_at INTEGER NOT NULL DEFAULT 0");
  // Chính tả: các câu đã luyện nói đạt (≥ SPEAK_PASS_SCORE %). Tiến độ có trước cột này: mọi câu đã chép coi như đã nói
  if (!progressCols.some((c) => c.name === "spoken")) {
    db.exec("BEGIN");
    db.exec("ALTER TABLE progress ADD COLUMN spoken TEXT NOT NULL DEFAULT '[]'"); // [0, 3, 4, …]
    db.exec("UPDATE progress SET spoken = (SELECT COALESCE(json_group_array(CAST(key AS INTEGER)), '[]') FROM json_each(progress.dict_done))");
    db.exec("COMMIT");
  }
  // Lịch ôn từ vựng (lặp lại ngắt quãng): mức nhớ, hạn ôn tiếp, số lần quên
  const vocabCols = db.prepare("PRAGMA table_info(vocab)").all() as { name: string }[];
  if (!vocabCols.some((c) => c.name === "srs_stage")) {
    db.exec(`
      ALTER TABLE vocab ADD COLUMN srs_stage INTEGER NOT NULL DEFAULT 0; -- 0 = chưa ôn lần nào
      ALTER TABLE vocab ADD COLUMN due_at INTEGER; -- ms, NULL = từ mới
      ALTER TABLE vocab ADD COLUMN lapses INTEGER NOT NULL DEFAULT 0;
    `);
  }
  // Danh từ: mạo từ (giống) + dạng số ít / số nhiều — AI xác định dần ('' = chưa xác định, '-' = không phải danh từ)
  if (!vocabCols.some((c) => c.name === "gender")) {
    db.exec(`
      ALTER TABLE vocab ADD COLUMN gender TEXT NOT NULL DEFAULT ''; -- 'der' | 'die' | 'das' | '-' | ''
      ALTER TABLE vocab ADD COLUMN singular TEXT NOT NULL DEFAULT '';
      ALTER TABLE vocab ADD COLUMN plural TEXT NOT NULL DEFAULT '';
    `);
  }
  // Câu ⭐ trước đây nằm trong vocab (nhiều từ, không câu ví dụ) → chuyển sang bảng riêng, chỉ dùng ở màn Shadowing
  if (!db.prepare("SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = 'starred_sentences'").get()) {
    const legacy = "instr(trim(word), ' ') > 0 AND trim(context) = ''";
    db.exec("BEGIN");
    try {
      db.exec(`
        CREATE TABLE starred_sentences (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          user_id INTEGER NOT NULL,
          text TEXT NOT NULL,
          source_url TEXT, -- /lesson/1, /watch/abc…
          source_title TEXT NOT NULL DEFAULT '',
          created_at TEXT NOT NULL DEFAULT (datetime('now')),
          UNIQUE (user_id, text)
        );
        INSERT OR IGNORE INTO starred_sentences (user_id, text, source_url, source_title, created_at)
          SELECT user_id, word, source_url, source_title, created_at FROM vocab WHERE ${legacy} AND source_url IS NOT NULL;
        DELETE FROM vocab WHERE ${legacy} AND source_url IS NOT NULL;
        -- Không có nguồn = cụm từ thêm từ bộ từ / tự thêm, không phải câu ⭐ → lấy chính cụm làm ngữ cảnh (lâu nay bị ẩn nhầm khỏi sổ)
        UPDATE vocab SET context = word WHERE ${legacy};
      `);
      db.exec("COMMIT");
    } catch (e) {
      db.exec("ROLLBACK");
      throw e;
    }
  }
  // Luyện đặt câu theo câu ⭐: mẫu câu AI tóm tắt (JSON, tạo 1 lần) + các câu người học tự viết kèm kết quả AI chấm
  const starCols = db.prepare("PRAGMA table_info(starred_sentences)").all() as { name: string }[];
  if (!starCols.some((c) => c.name === "pattern")) db.exec("ALTER TABLE starred_sentences ADD COLUMN pattern TEXT NOT NULL DEFAULT ''");
  db.exec(`
    CREATE TABLE IF NOT EXISTS sentence_writings (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      star_id INTEGER NOT NULL, -- starred_sentences.id
      text TEXT NOT NULL, -- câu người học viết
      result TEXT NOT NULL, -- JSON kết quả AI chấm (WritingResult)
      score INTEGER NOT NULL, -- 0–10
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
    CREATE INDEX IF NOT EXISTS sentence_writings_star ON sentence_writings (user_id, star_id, id);
  `);
  // Cột trạng thái xử lý góp ý ('open' | 'resolved') cho trang quản trị
  const fbCols = db.prepare("PRAGMA table_info(feedback)").all() as { name: string }[];
  if (!fbCols.some((c) => c.name === "status")) db.exec("ALTER TABLE feedback ADD COLUMN status TEXT NOT NULL DEFAULT 'open'");
  // Trước đây /points chấm bằng checkDictation (tính cả từ đầu câu vào total) nên câu ≥ 2 từ luôn giữ open = 1 dù đã chép đúng hết
  if (!db.prepare("SELECT 1 FROM settings WHERE key = 'migration:dict_points_slots'").get()) {
    db.exec("BEGIN");
    try {
      const sources = db.prepare("SELECT DISTINCT source FROM dict_points WHERE open = 1 AND source LIKE '/lesson/%'").all() as { source: string }[];
      const getSegs = db.prepare("SELECT segments FROM lessons WHERE id = ?");
      const openRows = db.prepare("SELECT user_id, idx, pts FROM dict_points WHERE source = ? AND open = 1");
      const closeRow = db.prepare("UPDATE dict_points SET open = 0 WHERE user_id = ? AND source = ? AND idx = ?");
      for (const { source } of sources) {
        const id = Number(source.slice("/lesson/".length));
        if (!Number.isInteger(id)) continue;
        const lessonRow = getSegs.get(id) as { segments: string } | undefined;
        if (!lessonRow) continue;
        const sentences = mergeIntoSentences(JSON.parse(lessonRow.segments) as Segment[]);
        for (const r of openRows.all(source) as { user_id: number; idx: number; pts: number }[]) {
          const s = sentences[r.idx];
          if (s && r.pts >= dictationWordCount(s.text) * POINTS_CORRECT) closeRow.run(r.user_id, source, r.idx);
        }
      }
      db.prepare("INSERT INTO settings (key, value) VALUES ('migration:dict_points_slots', '1')").run();
      db.exec("COMMIT");
    } catch (e) {
      db.exec("ROLLBACK");
      throw e;
    }
  }
  // 2026-12-24: câu tới 20 từ (trước là 16) để nguyên nếu vừa 8 giây → số câu của phần lớn bài đổi, chuyển dữ liệu học theo
  if (!db.prepare("SELECT 1 FROM settings WHERE key = 'migration:sentence_split_20'").get()) {
    db.exec("BEGIN IMMEDIATE");
    try {
      for (const { id, segments } of db.prepare("SELECT id, segments FROM lessons").all() as { id: number; segments: string }[]) {
        const before = JSON.parse(segments) as Segment[];
        // Bài "Das Aha-Erlebnis": admin cố định từng câu nên luật mới không chạm tới → ghép tay câu bị cắt đôi
        const cut = before.findIndex((s, i) => s.fixed && s.text === "Es gibt immer wieder Momente im Leben," && before[i + 1]?.text.startsWith("in denen sich der eigene Blick"));
        const after = cut < 0 ? before : before.toSpliced(cut, 2, { ...before[cut], end: before[cut + 1].end, text: `${before[cut].text} ${before[cut + 1].text}` });
        if (cut >= 0) db.prepare("UPDATE lessons SET segments = ? WHERE id = ?").run(JSON.stringify(after), id);
        moveSentences(db, id, sentenceMap(before, after, 16));
      }
      db.prepare("INSERT INTO settings (key, value) VALUES ('migration:sentence_split_20', '1')").run();
      db.exec("COMMIT");
    } catch (e) {
      db.exec("ROLLBACK");
      throw e;
    }
  }
  // 2027-01: mỗi người một thư viện. Người cũ giữ mọi bài đã học / đã mở, ai chưa đủ FREE_PICKS bài thì được chọn cho đủ.
  // Bài A1 không còn mở sẵn: để lại vài bài A1 nhiều người học nhất làm bài học thử (admin đổi ở trang bài học).
  if (!(db.prepare("PRAGMA table_info(users)").all() as { name: string }[]).some((c) => c.name === "free_picks")) {
    db.exec("BEGIN IMMEDIATE");
    try {
      db.exec(`
        ALTER TABLE users ADD COLUMN free_picks INTEGER NOT NULL DEFAULT ${FREE_PICKS};
        INSERT OR IGNORE INTO lesson_unlocks (user_id, lesson_id, kind, cost, at)
          SELECT s.user_id, l.id, 'legacy', 0, MAX(s.at) FROM (
            SELECT user_id, source, updated_at AS at FROM progress
            UNION ALL SELECT user_id, source, updated_at FROM study_time
            UNION ALL SELECT user_id, source, updated_at FROM crazy_reps
            UNION ALL SELECT user_id, source, at FROM dict_points
            UNION ALL SELECT user_id, source, at FROM shadow_events
            UNION ALL SELECT user_id, source, at FROM study_events
          ) s
          JOIN lessons l ON s.source = '/lesson/' || l.id AND l.published = 1 AND l.owner_id IS NULL
          JOIN users u ON u.id = s.user_id
          GROUP BY s.user_id, l.id;
        UPDATE users SET free_picks = MAX(0, ${FREE_PICKS} - (SELECT COUNT(*) FROM lesson_unlocks WHERE user_id = users.id))
          + (SELECT COUNT(*) FROM lesson_unlocks WHERE user_id = users.id AND kind = 'pick');
        UPDATE lessons SET open = 1 WHERE id IN (
          SELECT l.id FROM lessons l WHERE l.level = 'A1' AND l.published = 1 AND l.owner_id IS NULL AND l.open IS NULL
          ORDER BY (SELECT COUNT(*) FROM lesson_unlocks WHERE lesson_id = l.id) DESC, l.id LIMIT 3
        );
        UPDATE lessons SET open = 0 WHERE open IS NULL;
      `);
      db.exec("COMMIT");
    } catch (e) {
      db.exec("ROLLBACK");
      throw e;
    }
  }
  db.prepare("DELETE FROM transcript_cache WHERE expires_at IS NOT NULL AND expires_at < ?").run(Date.now());
  return db;
}

/** Slug chưa bài nào dùng: "tieu-de", trùng thì "tieu-de-2", "tieu-de-3"… (exceptId: bài đang sửa) */
function uniqueSlug(db: DatabaseSync, text: string, exceptId: number | null): string {
  const base = slugify(text) || "bai-hoc";
  const taken = db.prepare("SELECT 1 FROM lessons WHERE slug = ? AND id IS NOT ?");
  for (let n = 1; ; n++) {
    const slug = n === 1 ? base : `${base}-${n}`;
    if (!isReservedSlug(slug) && !taken.get(slug, exceptId)) return slug;
  }
}

// Giữ 1 kết nối duy nhất (kể cả khi dev server hot-reload).
// Mở lúc dùng lần đầu, không mở lúc import (lúc build nhiều worker import cùng lúc → "database is locked").
const g = globalThis as unknown as { __db?: DatabaseSync };
const conn = () => (g.__db ??= open());
/** Kết nối dùng chung cho các module dữ liệu tách riêng (module tự tạo bảng của mình) */
export const dbConn = conn;

type Row = {
  id: number;
  title: string;
  slug: string;
  video_id: string;
  description: string;
  level: Level;
  segments?: string;
  segment_count?: number;
  published: number;
  dictation: number;
  open: number | null;
  owner_id: number | null;
  channel_title: string | null;
  channel_url: string | null;
  audio_url: string | null;
  cover_url: string | null;
  source_url: string | null;
  feed_url: string | null;
  episode_guid: string | null;
  created_at: string;
};

const toSummary = (r: Row): LessonSummary => ({
  id: r.id,
  title: r.title,
  slug: r.slug,
  videoId: r.video_id,
  description: r.description,
  level: r.level,
  published: !!r.published,
  dictation: true,
  open: !!r.open,
  channel: r.channel_title ?? null,
  channelUrl: r.channel_url ?? null,
  ownerId: r.owner_id ?? null,
  audioUrl: r.audio_url ?? null,
  coverUrl: r.cover_url ?? null,
  sourceUrl: r.source_url ?? null,
  feedUrl: r.feed_url ?? null,
  episodeGuid: r.episode_guid ?? null,
  createdAt: r.created_at,
  segmentCount: r.segment_count ?? 0,
});

type LessonStats = { sentenceCount: number; dictSentenceCount: number; wordCount: number; duration: number };
/**
 * Cache danh sách bài của site trong RAM (invalidate ngay khi thêm / sửa / xoá / đổi trạng thái / cập nhật kênh).
 * Để trên globalThis như kết nối DB: Next nạp module này thành nhiều bản (mỗi route / API một bản) — cache riêng từng bản
 * thì API "Thêm bài" chỉ xoá cache của nó, trang /tieng-duc vẫn trả danh sách cũ tới lúc khởi động lại server.
 */
const lessonCaches = ((globalThis as unknown as { __lessonCaches?: { published: LessonSummary[] | null; all: LessonSummary[] | null; stats: Map<number, LessonStats> } })
  .__lessonCaches ??= { published: null, all: null, stats: new Map() });

/** Tăng mỗi lần bài học đổi → chỉ mục tìm từ trong lời thoại (lib/lesson-search.ts) biết để dựng lại */
const lessonsRev = ((globalThis as unknown as { __lessonsRev?: { n: number } }).__lessonsRev ??= { n: 0 });
export const lessonsRevision = () => lessonsRev.n;

function invalidateLessonsCache() {
  lessonCaches.published = null;
  lessonCaches.all = null;
  lessonsRev.n++;
}

/** Lời thoại mọi bài công khai của site (không gồm bài nháp, bài riêng của người dùng) */
export function* publishedLessonSegments(): Generator<{ id: number; title: string; slug: string; level: Level; videoId: string; audioUrl: string | null; segments: Segment[] }> {
  // Đọc từng bài một (không giữ câu lệnh đang mở): nơi dùng có thể nghỉ giữa chừng cho server làm việc khác
  const ids = conn().prepare("SELECT id FROM lessons WHERE owner_id IS NULL AND published = 1 ORDER BY id DESC").all() as { id: number }[];
  const one = conn().prepare(
    "SELECT id, title, slug, level, video_id AS videoId, audio_url AS audioUrl, segments FROM lessons WHERE id = ? AND owner_id IS NULL AND published = 1",
  );
  for (const { id } of ids) {
    const r = one.get(id) as { id: number; title: string; slug: string; level: Level; videoId: string; audioUrl: string | null; segments: string } | undefined;
    if (r) yield { ...r, segments: JSON.parse(r.segments) as Segment[] };
  }
}

export function listLessons({ includeDrafts = false } = {}): LessonSummary[] {
  const cached = includeDrafts ? lessonCaches.all : lessonCaches.published;
  if (cached) return cached.map((r) => ({ ...r }));
  const rows = conn()
    .prepare(
      `SELECT id, title, slug, video_id, description, level, published, dictation, open, owner_id, channel_title, channel_url, audio_url, cover_url, source_url, feed_url, episode_guid, created_at,
              json_array_length(segments) AS segment_count
       FROM lessons WHERE owner_id IS NULL ${includeDrafts ? "" : "AND published = 1"}
       ORDER BY created_at DESC, id DESC`,
    )
    .all() as Row[];
  const list = rows.map((r) => ({ ...toSummary(r), ...lessonStats(r.id) }));
  if (includeDrafts) lessonCaches.all = list;
  else lessonCaches.published = list;
  return list.map((r) => ({ ...r }));
}

/**
 * Số câu của bài sau khi gộp dòng phụ đề thành câu (đúng số màn học hiện "Câu 3/52"), số từ để chép và thời lượng.
 * Tính 1 lần mỗi bài rồi giữ trong bộ nhớ; deploy lại (có thể đổi cách gộp) thì tự tính lại.
 */
const statsCache = lessonCaches.stats;
function lessonStats(id: number) {
  let stats = statsCache.get(id);
  if (!stats) {
    const r = conn().prepare("SELECT segments FROM lessons WHERE id = ?").get(id) as { segments: string } | undefined;
    const segments: Segment[] = r ? JSON.parse(r.segments) : [];
    const sentences = mergeIntoSentences(segments);
    stats = {
      sentenceCount: sentences.length,
      dictSentenceCount: sentences.filter((s) => hasWords(s.text)).length,
      wordCount: sentences.reduce((n, s) => n + dictationWordCount(s.text), 0),
      duration: Math.max(0, ...segments.map((s) => s.end)),
    };
    statsCache.set(id, stats);
  }
  return stats;
}

export function getLesson(id: number): Lesson | null {
  const r = conn().prepare("SELECT * FROM lessons WHERE id = ?").get(id) as Row | undefined;
  if (!r) return null;
  const { segmentCount, ...rest } = toSummary(r);
  void segmentCount;
  return { ...rest, segments: JSON.parse(r.segments!) };
}

export function getLessonBySlug(slug: string): Lesson | null {
  const r = conn().prepare("SELECT id FROM lessons WHERE slug = ?").get(slug) as { id: number } | undefined;
  return r ? getLesson(r.id) : null;
}

/** slug: admin tự đặt (chuẩn hoá lại + tránh trùng); undefined → giữ slug cũ (API PATCH), "" → tự tạo từ tiêu đề */
export type PodcastSource = {
  audioUrl: string;
  coverUrl: string | null;
  sourceUrl: string | null;
  feedUrl: string | null;
  episodeGuid: string | null;
  channel: string | null; // tên podcast (kênh) — có sẵn từ RSS, không cần tra oEmbed
  channelUrl: string | null;
};
export type LessonInput = Omit<
  Lesson,
  "dictation" | "id" | "createdAt" | "slug" | "open" | "ownerId" | "channel" | "channelUrl" | "audioUrl" | "coverUrl" | "sourceUrl" | "feedUrl" | "episodeGuid"
> & { slug?: string; podcast?: PodcastSource | null };

const podcastCols = (p: PodcastSource | null | undefined) =>
  p ? [p.audioUrl, p.coverUrl, p.sourceUrl, p.feedUrl, p.episodeGuid] : [null, null, null, null, null];

export function createLesson(l: LessonInput): number {
  const db = conn();
  const res = db
    .prepare(
      `INSERT INTO lessons (title, slug, video_id, description, level, segments, published, dictation,
         audio_url, cover_url, source_url, feed_url, episode_guid, channel_title, channel_url) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    )
    .run(
      l.title, uniqueSlug(db, l.slug || l.title, null), l.videoId, l.description, l.level, JSON.stringify(l.segments), l.published ? 1 : 0, 1,
      ...podcastCols(l.podcast), l.podcast?.channel ?? null, l.podcast?.channelUrl ?? null,
    );
  invalidateLessonsCache();
  return Number(res.lastInsertRowid);
}

export function updateLesson(id: number, l: LessonInput) {
  const db = conn();
  // Đổi video → kênh cũ không còn đúng, lấy lại (SET dùng giá trị cũ của dòng nên so được video_id cũ)
  db.prepare(
    `UPDATE lessons SET channel_title = CASE WHEN video_id = ? THEN channel_title END, channel_url = CASE WHEN video_id = ? THEN channel_url END,
       title = ?, video_id = ?, description = ?, level = ?, segments = ?, published = ? WHERE id = ?`,
  ).run(l.videoId, l.videoId, l.title, l.videoId, l.description, l.level, JSON.stringify(l.segments), l.published ? 1 : 0, id);
  if (l.slug !== undefined) db.prepare("UPDATE lessons SET slug = ? WHERE id = ?").run(uniqueSlug(db, l.slug || l.title, id), id);
  // podcast: undefined = giữ nguyên (API sửa bài không đụng tới nguồn) · null = bài YouTube · có giá trị = ghi nguồn podcast + kênh từ RSS
  if (l.podcast !== undefined) {
    db.prepare("UPDATE lessons SET audio_url = ?, cover_url = ?, source_url = ?, feed_url = ?, episode_guid = ? WHERE id = ?").run(...podcastCols(l.podcast), id);
    if (l.podcast) db.prepare("UPDATE lessons SET channel_title = ?, channel_url = ? WHERE id = ?").run(l.podcast.channel, l.podcast.channelUrl, id);
  }
  statsCache.delete(id);
  invalidateLessonsCache();
}

export function deleteLesson(id: number) {
  statsCache.delete(id);
  invalidateLessonsCache();
  conn().prepare("DELETE FROM lessons WHERE id = ?").run(id);
  conn().prepare("DELETE FROM progress WHERE source = ?").run(`/lesson/${id}`);
  conn().prepare("DELETE FROM crazy_reps WHERE source = ?").run(`/lesson/${id}`);
  conn().prepare("DELETE FROM study_time WHERE source = ?").run(`/lesson/${id}`);
  conn().prepare("DELETE FROM lesson_unlocks WHERE lesson_id = ?").run(id); // ai đã trả điểm mở bài này được hoàn lại
}

/** Xoá hàng loạt nhiều bài học trong 1 transaction nguyên tử (kèm tiến độ, chính tả, thời gian học và lượt mở khoá) */
export function deleteLessons(ids: number[]): number {
  const clean = [...new Set(ids.filter((n) => Number.isInteger(n) && n > 0))];
  if (!clean.length) return 0;
  const db = conn();
  const delLesson = db.prepare("DELETE FROM lessons WHERE id = ?");
  const delProgress = db.prepare("DELETE FROM progress WHERE source = ?");
  const delReps = db.prepare("DELETE FROM crazy_reps WHERE source = ?");
  const delTime = db.prepare("DELETE FROM study_time WHERE source = ?");
  const delUnlock = db.prepare("DELETE FROM lesson_unlocks WHERE lesson_id = ?");
  db.exec("BEGIN IMMEDIATE");
  try {
    for (const id of clean) {
      const src = `/lesson/${id}`;
      delLesson.run(id);
      delProgress.run(src);
      delReps.run(src);
      delTime.run(src);
      delUnlock.run(id);
      statsCache.delete(id);
    }
    db.exec("COMMIT");
  } catch (e) {
    db.exec("ROLLBACK");
    throw e;
  }
  invalidateLessonsCache();
  return clean.length;
}

/** Video của các bài (của site) chưa biết kênh YouTube — bỏ bài podcast (kênh lấy từ RSS, không tra oEmbed được) */
export function videosMissingChannel(limit: number): string[] {
  return (
    conn()
      .prepare("SELECT DISTINCT video_id FROM lessons WHERE channel_title IS NULL AND owner_id IS NULL AND video_id NOT LIKE 'pod:%' LIMIT ?")
      .all(limit) as { video_id: string }[]
  ).map((r) => r.video_id);
}

const ALIGN_ATTEMPTS = 4;

/** Bài kế tiếp cần canh chữ theo audio: bài mới của site trước, rồi bài riêng (ai thêm trước làm trước), rồi bài lỗi đã chờ đủ lâu (1, 2, 3 giờ) */
export function nextLessonToAlign(): { id: number; title: string; videoId: string; audioUrl: string | null; segments: string } | null {
  return (
    (conn()
      .prepare(
        `SELECT l.id, l.title, l.video_id AS videoId, l.audio_url AS audioUrl, l.segments FROM lessons l LEFT JOIN lesson_align a ON a.lesson_id = l.id
         WHERE a.lesson_id IS NULL OR (a.status = 'error' AND a.attempts < ? AND a.updated_at < ? - a.attempts * 3600000)
         ORDER BY a.lesson_id IS NOT NULL, l.owner_id IS NOT NULL, CASE WHEN l.owner_id IS NULL THEN -l.id ELSE l.id END LIMIT 1`,
      )
      .get(ALIGN_ATTEMPTS, Date.now()) as { id: number; title: string; videoId: string; audioUrl: string | null; segments: string } | undefined) ?? null
  );
}

/** Ghi giờ đã canh. Phụ đề đã bị sửa trong lúc canh (khác `before`) → không ghi, trả false */
export function saveAlignedLesson(id: number, before: string, segments: Segment[], good: number): boolean {
  const db = conn();
  db.exec("BEGIN IMMEDIATE");
  try {
    const ok = db.prepare("UPDATE lessons SET segments = ? WHERE id = ? AND segments = ?").run(JSON.stringify(segments), id, before).changes === 1;
    if (ok) {
      db.prepare("INSERT OR REPLACE INTO lesson_align (lesson_id, status, good, updated_at) VALUES (?, 'done', ?, ?)").run(id, good, Date.now());
      moveSentences(db, id, sentenceMap(JSON.parse(before) as Segment[], segments));
    }
    db.exec("COMMIT");
    if (ok) {
      statsCache.delete(id);
      invalidateLessonsCache();
    }
    return ok;
  } catch (e) {
    db.exec("ROLLBACK");
    throw e;
  }
}

/** Chỗ ngắt câu của bài đổi → chuyển mọi thứ lưu theo câu (tiến độ, Exp, lịch sử, câu ⭐) của mọi người học sang câu mới */
function moveSentences(db: DatabaseSync, id: number, map: SentenceMap | null) {
  if (!map || map.same) return;
  const source = `/lesson/${id}`;
  moveProgress(db, source, map);
  movePoints(db, source, map);
  for (const table of ["dict_hints", "dict_point_events", "shadow_events", "study_events"]) {
    const save = db.prepare(`UPDATE ${table} SET idx = ? WHERE id = ?`);
    for (const r of db.prepare(`SELECT id, idx FROM ${table} WHERE source = ?`).all(source) as { id: number; idx: number }[])
      if (map.to(r.idx) !== r.idx) save.run(map.to(r.idx), r.id);
  }
  moveStars(db, source, map);
}

/** Câu mới gộp từ nhiều câu cũ chỉ tính là đã nghe / đã chép / đã nói khi mọi câu cũ trong đó đều đã xong */
function moveProgress(db: DatabaseSync, source: string, map: SentenceMap) {
  const rows = db.prepare("SELECT user_id, idx, seen, spoken, dict_pick, dict_done, dict_drafts, total FROM progress WHERE source = ?").all(source) as (ProgressRow & { user_id: number })[];
  const save = db.prepare("UPDATE progress SET idx = ?, total = ?, seen = ?, spoken = ?, dict_pick = ?, dict_done = ?, dict_drafts = ? WHERE user_id = ? AND source = ?");
  const news = map.after.map((_, k) => ({ k, old: map.from(k) }));
  for (const r of rows) {
    const list = (json: string, need: "every" | "some") => {
      const has = new Set(JSON.parse(json || "[]") as number[]);
      return JSON.stringify(news.filter(({ old }) => old.length > 0 && old[need]((i) => has.has(i))).map(({ k }) => k));
    };
    const done = JSON.parse(r.dict_done || "{}") as Record<string, DictResult>;
    const drafts = JSON.parse(r.dict_drafts || "{}") as Record<string, DictDraft>;
    const newDone: Record<string, DictResult> = {};
    const newDrafts: Record<string, DictDraft> = {};
    for (const { k, old } of news) {
      if (old.length && old.every((i) => done[i]))
        newDone[k] = { correct: old.reduce((n, i) => n + done[i].correct, 0), total: old.reduce((n, i) => n + done[i].total, 0) };
      // Chữ gõ dở lưu theo ô từ → nối các ô lại. Câu cũ bị tách đôi thì bỏ chữ gõ dở (không khớp ô)
      if (!old.some((i) => drafts[i]) || old.map((i) => map.before[i]).join(" ") !== map.after[k]) continue;
      const input: string[] = [];
      const revealed: number[] = [];
      for (const i of old) {
        revealed.push(...(drafts[i]?.revealed ?? []).map((n) => n + input.length));
        input.push(...slotsFromInput(map.before[i], drafts[i]?.input ?? ""));
      }
      newDrafts[k] = { input: input.join(" "), revealed };
    }
    save.run(
      map.to(r.idx), map.total, list(r.seen, "every"), list(r.spoken, "every"), list(r.dict_pick, "some"),
      JSON.stringify(newDone), JSON.stringify(newDrafts), r.user_id, source,
    );
  }
}

/** Exp của các câu cũ cộng dồn vào câu mới (tổng Exp không đổi); chỉ khép khi mọi câu cũ trong đó đều đã khép */
function movePoints(db: DatabaseSync, source: string, map: SentenceMap) {
  type Pt = { user_id: number; idx: number; at: number; pts: number; words: number; open: number };
  const rows = db.prepare("SELECT user_id, idx, at, pts, words, open FROM dict_points WHERE source = ?").all(source) as Pt[];
  if (!rows.length) return;
  const closed = new Set(rows.filter((r) => !r.open).map((r) => `${r.user_id}#${r.idx}`));
  const merged = new Map<string, Pt>();
  for (const r of rows) {
    const idx = map.to(r.idx);
    const key = `${r.user_id}#${idx}`;
    const m = merged.get(key) ?? { user_id: r.user_id, idx, at: 0, pts: 0, words: 0, open: map.from(idx).every((i) => closed.has(`${r.user_id}#${i}`)) ? 0 : 1 };
    merged.set(key, { ...m, at: Math.max(m.at, r.at), pts: m.pts + r.pts, words: m.words + (r.words || r.pts) });
  }
  db.prepare("DELETE FROM dict_points WHERE source = ?").run(source);
  const add = db.prepare("INSERT INTO dict_points (user_id, source, idx, at, pts, words, open) VALUES (?, ?, ?, ?, ?, ?, ?)");
  for (const m of merged.values()) add.run(m.user_id, source, m.idx, m.at, m.pts, m.words, m.open);
}

/** Câu ⭐ nhận ra theo chữ → đổi sang chữ của câu mới. Hai câu ⭐ gộp làm một → giữ câu đánh dấu trước, kèm bài đặt câu của cả hai */
function moveStars(db: DatabaseSync, source: string, map: SentenceMap) {
  const at = new Map(map.before.map((t, i) => [t.toLowerCase(), i]));
  const stars = db.prepare("SELECT id, user_id, text FROM starred_sentences WHERE source_url = ? ORDER BY id").all(source) as { id: number; user_id: number; text: string }[];
  for (const s of stars) {
    const i = at.get(s.text.toLowerCase());
    if (i === undefined) continue;
    const text = map.after[map.to(i)];
    if (text.toLowerCase() === s.text.toLowerCase()) continue;
    const twin = db.prepare("SELECT id FROM starred_sentences WHERE user_id = ? AND text = ?").get(s.user_id, text) as { id: number } | undefined;
    if (twin) {
      db.prepare("UPDATE sentence_writings SET star_id = ? WHERE star_id = ? AND user_id = ?").run(twin.id, s.id, s.user_id);
      db.prepare("DELETE FROM starred_sentences WHERE id = ?").run(s.id);
    } else db.prepare("UPDATE starred_sentences SET text = ?, pattern = '' WHERE id = ?").run(text, s.id); // mẫu câu AI tạo lại theo câu mới
  }
}

/** Phụ đề đã bị sửa trong lúc canh (khác `before`) → không ghi, để bài được canh lại với bản mới */
export function markLessonAlign(id: number, before: string, status: "skipped" | "error", reason: string, good: number | null = null) {
  conn()
    .prepare(
      `INSERT INTO lesson_align (lesson_id, status, good, reason, attempts, updated_at) SELECT id, ?, ?, ?, 1, ? FROM lessons WHERE id = ? AND segments = ?
       ON CONFLICT (lesson_id) DO UPDATE SET status = excluded.status, good = excluded.good, reason = excluded.reason, attempts = attempts + 1, updated_at = excluded.updated_at`,
    )
    .run(status, good, reason.slice(0, 300), Date.now(), id, before);
}

export type AlignFailure = { id: number; title: string; reason: string; attempts: number; retrying: boolean };

/** Bài canh chữ bị lỗi (retrying: còn lượt tự thử lại) — cho trang Sức khoẻ AI */
export function alignFailures(): AlignFailure[] {
  const rows = conn()
    .prepare("SELECT l.id, l.title, a.reason, a.attempts FROM lesson_align a JOIN lessons l ON l.id = a.lesson_id WHERE a.status = 'error' ORDER BY a.updated_at DESC LIMIT 50")
    .all() as Omit<AlignFailure, "retrying">[];
  return rows.map((r) => ({ ...r, retrying: r.attempts < ALIGN_ATTEMPTS }));
}

/** Admin bấm "Thử lại": mọi bài lỗi vào lại hàng chờ */
export function retryAlignFailures() {
  conn().prepare("DELETE FROM lesson_align WHERE status = 'error'").run();
}

/** Link audio mới của bài podcast (link cũ trong RSS đã đổi / hết hạn) */
export function setLessonAudioUrl(id: number, audioUrl: string) {
  conn().prepare("UPDATE lessons SET audio_url = ? WHERE id = ?").run(audioUrl, id);
  invalidateLessonsCache();
}

/** Ghi kênh YouTube cho mọi bài dùng video này */
export function setVideoChannel(videoId: string, title: string, url: string) {
  conn().prepare("UPDATE lessons SET channel_title = ?, channel_url = ? WHERE video_id = ?").run(title, url, videoId);
  invalidateLessonsCache();
}

// ---- Bài học riêng (người dùng tự tạo từ video YouTube) ----

/** Các bài riêng của 1 người, mới nhất trước */
export function listOwnLessons(userId: number): LessonSummary[] {
  const rows = conn()
    .prepare(
      `SELECT id, title, slug, video_id, description, level, published, dictation, open, owner_id, channel_title, channel_url, audio_url, cover_url, source_url, feed_url, episode_guid, created_at,
              json_array_length(segments) AS segment_count
       FROM lessons WHERE owner_id = ? ORDER BY created_at DESC, id DESC`,
    )
    .all(userId) as Row[];
  return rows.map((r) => ({ ...toSummary(r), ...lessonStats(r.id) }));
}

/** Bài riêng của người này làm từ video này (mỗi video 1 bài) */
export function ownLessonOfVideo(userId: number, videoId: string): { id: number; slug: string; title: string } | null {
  return (conn().prepare("SELECT id, slug, title FROM lessons WHERE owner_id = ? AND video_id = ? ORDER BY id LIMIT 1").get(userId, videoId) as
    | { id: number; slug: string; title: string }
    | undefined) ?? null;
}

/** Các video người này đã có bài riêng: bài cùng video trong kho thì ẩn với họ */
export function ownVideos(userId: number): Set<string> {
  const rows = conn().prepare("SELECT video_id FROM lessons WHERE owner_id = ?").all(userId) as { video_id: string }[];
  return new Set(rows.map((r) => r.video_id));
}

/**
 * Tạo bài riêng và trừ `cost` Exp trong cùng transaction (như buyLesson: không trừ 2 lần, không âm Exp).
 * Bài luôn published = 0. Trình độ ghi B1 cho đủ cột, không hiện ra. Xoá bài (admin) = hoàn Exp.
 */
export function createOwnLesson(
  userId: number,
  l: { title: string; videoId: string; channel: string | null; channelUrl: string | null; segments: Segment[] },
  cost: number,
): { id: number; slug: string; created: boolean } | "short" {
  const db = conn();
  db.exec("BEGIN IMMEDIATE");
  try {
    const existing = ownLessonOfVideo(userId, l.videoId);
    const short = !existing && cost > 0 && getPoints(userId).total < cost;
    if (existing || short) {
      db.exec("COMMIT");
      return existing ? { ...existing, created: false } : "short";
    }
    const slug = uniqueSlug(db, `rieng ${l.title}`.slice(0, 80), null);
    const id = Number(
      db
        .prepare(
          `INSERT INTO lessons (title, slug, video_id, description, level, segments, published, dictation, owner_id, channel_title, channel_url)
           VALUES (?, ?, ?, '', 'B1', ?, 0, 1, ?, ?, ?)`,
        )
        .run(l.title, slug, l.videoId, JSON.stringify(l.segments), userId, l.channel, l.channelUrl).lastInsertRowid,
    );
    if (cost > 0) db.prepare("INSERT INTO lesson_unlocks (user_id, lesson_id, kind, cost, at) VALUES (?, ?, 'buy', ?, ?)").run(userId, id, cost, Date.now());
    db.exec("COMMIT");
    return { id, slug, created: true };
  } catch (e) {
    db.exec("ROLLBACK");
    throw e;
  }
}

/** Cho /api/health: DB mở được và đọc được (ném lỗi nếu hỏng) */
export function pingDb() {
  conn().prepare("SELECT 1").get();
}

export function getCached<T>(key: string): T | null {
  const r = conn().prepare("SELECT data, expires_at FROM transcript_cache WHERE key = ?").get(key) as
    | { data: string; expires_at: number | null }
    | undefined;
  if (!r || (r.expires_at !== null && r.expires_at < Date.now())) return null;
  return JSON.parse(r.data);
}

let lastCachePrune = 0;

export function setCached(key: string, data: unknown, ttlMs: number | null) {
  const now = Date.now();
  const db = conn();
  db.prepare("INSERT OR REPLACE INTO transcript_cache (key, data, expires_at, updated_at) VALUES (?, ?, ?, ?)").run(
    key,
    JSON.stringify(data),
    ttlMs === null ? null : now + ttlMs,
    now,
  );
  if (now - lastCachePrune > 3600_000) {
    lastCachePrune = now;
    db.prepare("DELETE FROM transcript_cache WHERE expires_at IS NOT NULL AND expires_at < ?").run(now);
  }
}

// ---- Kênh YouTube đã lưu (trang admin "Kênh") ----

/** Cấu hình tự động đăng video mới của kênh thành bài học (lib/auto-post.ts) */
export type AutoPostConfig = {
  enabled: boolean;
  level: Level;
  published: boolean; // false = lưu nháp để admin duyệt
  whisper: boolean; // video chưa có phụ đề tiếng Đức → tạo bằng Whisper (tốn phí) thay vì chờ phụ đề
  minSec: number; // 0 = không giới hạn
  maxSec: number; // 0 = không giới hạn
};
export type ChannelKind = "youtube" | "podcast";
export type YtChannel = {
  id: number;
  kind: ChannelKind;
  channelId: string; // UC… (YouTube) · "pod:…" (podcast)
  feedUrl: string; // RSS (podcast)
  siteUrl: string; // trang web của podcast
  title: string;
  handle: string;
  avatar: string;
  createdAt: number;
  auto: AutoPostConfig;
  autoBaselineAt: number | null; // lúc chốt danh sách video có sẵn (chỉ video đăng sau mới tự làm bài)
  autoCheckedAt: number | null;
  autoError: string;
  corpus: boolean; // gom phụ đề mọi video / tập vào kho câu (/tra-cau)
  corpusAuto: boolean; // kho câu nhận cả phụ đề tự động của YouTube (thêm dấu câu bằng LLM)
  corpusCheckedAt: number | null;
  corpusError: string;
};
type ChannelRow = {
  id: number;
  channel_id: string;
  title: string;
  handle: string;
  avatar: string;
  created_at: number;
  auto_post: number;
  auto_level: string;
  auto_published: number;
  auto_dictation: number;
  auto_whisper: number;
  auto_min_sec: number;
  auto_max_sec: number;
  auto_baseline_at: number | null;
  auto_checked_at: number | null;
  auto_error: string;
  kind: string;
  feed_url: string;
  site_url: string;
  corpus: number;
  corpus_auto: number;
  corpus_checked_at: number | null;
  corpus_error: string;
};
const toChannel = (r: ChannelRow): YtChannel => ({
  id: r.id,
  kind: r.kind === "podcast" ? "podcast" : "youtube",
  channelId: r.channel_id,
  feedUrl: r.feed_url ?? "",
  siteUrl: r.site_url ?? "",
  title: r.title,
  handle: r.handle,
  avatar: r.avatar,
  createdAt: r.created_at,
  auto: {
    enabled: !!r.auto_post,
    level: (LEVELS as readonly string[]).includes(r.auto_level) ? (r.auto_level as Level) : "B1",
    published: !!r.auto_published,
    whisper: !!r.auto_whisper,
    minSec: r.auto_min_sec,
    maxSec: r.auto_max_sec,
  },
  autoBaselineAt: r.auto_baseline_at,
  autoCheckedAt: r.auto_checked_at,
  autoError: r.auto_error,
  corpus: !!r.corpus,
  corpusAuto: !!r.corpus_auto,
  corpusCheckedAt: r.corpus_checked_at,
  corpusError: r.corpus_error ?? "",
});

export function listChannels(): YtChannel[] {
  return (conn().prepare("SELECT * FROM yt_channels ORDER BY title COLLATE NOCASE").all() as ChannelRow[]).map(toChannel);
}

/** Tra ảnh đại diện kênh đã lưu (YouTube & Podcast) cho bài học: khớp feedUrl → @handle → channelId (UC…) → siteUrl → tên kênh */
export function channelAvatarLookup(channels: YtChannel[] = listChannels()) {
  const byFeed = new Map<string, string>();
  const byHandle = new Map<string, string>();
  const byId = new Map<string, string>();
  const bySite = new Map<string, string>();
  const byTitle = new Map<string, string>();
  const normUrl = (u: string) => u.trim().replace(/^https?:\/\//i, "").replace(/\/+$/, "").toLowerCase();
  for (const c of channels) {
    if (!c.avatar) continue;
    if (c.feedUrl) byFeed.set(normUrl(c.feedUrl), c.avatar);
    if (c.handle) byHandle.set(c.handle.trim().toLowerCase(), c.avatar);
    if (c.channelId) byId.set(c.channelId.trim().toLowerCase(), c.avatar);
    if (c.siteUrl) bySite.set(normUrl(c.siteUrl), c.avatar);
    if (c.title) byTitle.set(c.title.trim().toLowerCase(), c.avatar);
  }
  return (l: { feedUrl?: string | null; channelUrl?: string | null; channel?: string | null }): string | null => {
    if (l.feedUrl) {
      const hit = byFeed.get(normUrl(l.feedUrl));
      if (hit) return hit;
    }
    if (l.channelUrl) {
      const handle = l.channelUrl.match(/\/(@[^/?#]+)/)?.[1]?.toLowerCase();
      if (handle && byHandle.has(handle)) return byHandle.get(handle)!;
      const uc = l.channelUrl.match(/\/channel\/(UC[\w-]+)/i)?.[1]?.toLowerCase();
      if (uc && byId.has(uc)) return byId.get(uc)!;
      const site = bySite.get(normUrl(l.channelUrl));
      if (site) return site;
    }
    if (l.channel) {
      const t = byTitle.get(l.channel.trim().toLowerCase());
      if (t) return t;
    }
    return null;
  };
}

export function getChannel(id: number): YtChannel | null {
  const r = conn().prepare("SELECT * FROM yt_channels WHERE id = ?").get(id) as ChannelRow | undefined;
  return r ? toChannel(r) : null;
}

/** Thêm kênh; đã có (cùng mã UC… / pod:…) thì cập nhật tên / ảnh. Trả về id */
export function saveChannel(c: {
  channelId: string;
  title: string;
  handle: string;
  avatar: string;
  kind?: ChannelKind;
  feedUrl?: string;
  siteUrl?: string;
}): number {
  const db = conn();
  db.prepare(
    `INSERT INTO yt_channels (channel_id, title, handle, avatar, created_at, kind, feed_url, site_url, corpus, corpus_auto) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1, 1)
     ON CONFLICT(channel_id) DO UPDATE SET title = excluded.title, handle = excluded.handle, avatar = excluded.avatar,
       feed_url = CASE WHEN excluded.feed_url != '' THEN excluded.feed_url ELSE feed_url END,
       site_url = CASE WHEN excluded.feed_url != '' THEN excluded.site_url ELSE site_url END`,
  ).run(c.channelId, c.title, c.handle, c.avatar, Date.now(), c.kind ?? "youtube", c.feedUrl ?? "", c.siteUrl ?? "");
  return (db.prepare("SELECT id FROM yt_channels WHERE channel_id = ?").get(c.channelId) as { id: number }).id;
}

export function deleteChannel(id: number) {
  const db = conn();
  db.prepare("DELETE FROM yt_channels WHERE id = ?").run(id);
  db.prepare("DELETE FROM auto_post_videos WHERE channel_id = ?").run(id);
  if (db.prepare("DELETE FROM corpus_items WHERE channel_id = ? AND status = 'ok'").run(id).changes) bumpCorpusRevision();
  db.prepare("DELETE FROM corpus_items WHERE channel_id = ?").run(id);
}

/** Tăng mỗi lần kho câu đổi → chỉ mục tìm câu (lib/lesson-search.ts) dựng lại */
const corpusRev = ((globalThis as unknown as { __corpusRev?: { n: number } }).__corpusRev ??= { n: 0 });
export const corpusRevision = () => corpusRev.n;
export const bumpCorpusRevision = () => void corpusRev.n++;

/** Lưu cấu hình tự đăng. Bật lại từ trạng thái tắt → chốt lại mốc: video đã có lúc bật không bị đăng hàng loạt */
export function setChannelAutoPost(id: number, c: AutoPostConfig) {
  const db = conn();
  const was = db.prepare("SELECT auto_post FROM yt_channels WHERE id = ?").get(id) as { auto_post: number } | undefined;
  if (!was) return;
  db.prepare(
    `UPDATE yt_channels SET auto_post = ?, auto_level = ?, auto_published = ?, auto_whisper = ?, auto_min_sec = ?, auto_max_sec = ?,
       auto_baseline_at = CASE WHEN ? = 1 AND auto_post = 0 THEN NULL ELSE auto_baseline_at END, auto_error = CASE WHEN ? = 1 THEN auto_error ELSE '' END
     WHERE id = ?`,
  ).run(c.enabled ? 1 : 0, c.level, c.published ? 1 : 0, c.whisper ? 1 : 0, c.minSec, c.maxSec, c.enabled ? 1 : 0, c.enabled ? 1 : 0, id);
  // Bật lại: video còn đang chờ từ lần bật trước được coi như có sẵn
  if (c.enabled && !was.auto_post) db.prepare("UPDATE auto_post_videos SET status = 'baseline', updated_at = ? WHERE channel_id = ? AND status = 'pending'").run(Date.now(), id);
}

export function listAutoPostChannels(): YtChannel[] {
  return (conn().prepare("SELECT * FROM yt_channels WHERE auto_post = 1 ORDER BY id").all() as ChannelRow[]).map(toChannel);
}

export function setChannelAutoState(id: number, s: { baselineAt?: number; checkedAt: number; error: string }) {
  conn()
    .prepare("UPDATE yt_channels SET auto_baseline_at = COALESCE(?, auto_baseline_at), auto_checked_at = ?, auto_error = ? WHERE id = ?")
    .run(s.baselineAt ?? null, s.checkedAt, s.error.slice(0, 500), id);
}

export type AutoPostStatus = "baseline" | "pending" | "posted" | "skipped" | "failed";
export type AutoPostVideo = {
  videoId: string;
  channelId: number;
  title: string;
  status: AutoPostStatus;
  lessonId: number | null;
  reason: string;
  attempts: number;
  firstSeen: number;
  updatedAt: number;
};
type AutoPostRow = {
  video_id: string;
  channel_id: number;
  title: string;
  status: AutoPostStatus;
  lesson_id: number | null;
  reason: string;
  attempts: number;
  first_seen: number;
  updated_at: number;
};
const toAutoPost = (r: AutoPostRow): AutoPostVideo => ({
  videoId: r.video_id,
  channelId: r.channel_id,
  title: r.title,
  status: r.status,
  lessonId: r.lesson_id,
  reason: r.reason,
  attempts: r.attempts,
  firstSeen: r.first_seen,
  updatedAt: r.updated_at,
});

export function autoPostVideos(videoIds: string[]): Map<string, AutoPostVideo> {
  const out = new Map<string, AutoPostVideo>();
  if (!videoIds.length) return out;
  const rows = conn()
    .prepare(`SELECT * FROM auto_post_videos WHERE video_id IN (${videoIds.map(() => "?").join(",")})`)
    .all(...videoIds) as AutoPostRow[];
  for (const r of rows) out.set(r.video_id, toAutoPost(r));
  return out;
}

/** Nhật ký tự đăng của kênh (bỏ các video có sẵn lúc bật), mới nhất trước */
export function recentAutoPosts(channelId: number, limit = 12): AutoPostVideo[] {
  return (
    conn()
      .prepare("SELECT * FROM auto_post_videos WHERE channel_id = ? AND status != 'baseline' ORDER BY updated_at DESC LIMIT ?")
      .all(channelId, limit) as AutoPostRow[]
  ).map(toAutoPost);
}

export function upsertAutoPost(v: Omit<AutoPostVideo, "firstSeen" | "updatedAt"> & { firstSeen?: number }) {
  const now = Date.now();
  conn()
    .prepare(
      `INSERT INTO auto_post_videos (video_id, channel_id, title, status, lesson_id, reason, attempts, first_seen, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT(video_id) DO UPDATE SET channel_id = excluded.channel_id, title = excluded.title, status = excluded.status,
         lesson_id = excluded.lesson_id, reason = excluded.reason, attempts = excluded.attempts, updated_at = excluded.updated_at`,
    )
    .run(v.videoId, v.channelId, v.title.slice(0, 300), v.status, v.lessonId, v.reason.slice(0, 500), v.attempts, v.firstSeen ?? now, now);
}

/** videoId → bài đã có (kể cả nháp), để trang kênh đánh dấu video đã làm bài */
export function lessonsByVideoIds(videoIds: string[]): Map<string, { id: number; published: boolean }> {
  const out = new Map<string, { id: number; published: boolean }>();
  if (!videoIds.length) return out;
  const rows = conn()
    .prepare(`SELECT id, video_id, published FROM lessons WHERE owner_id IS NULL AND video_id IN (${videoIds.map(() => "?").join(",")}) ORDER BY id`)
    .all(...videoIds) as { id: number; video_id: string; published: number }[];
  for (const r of rows) if (!out.has(r.video_id)) out.set(r.video_id, { id: r.id, published: !!r.published });
  return out;
}

// ---- Phụ đề video YouTube đã lưu (trang admin) ----
// Khoá: "ytp:<videoId>:<default | mã track>" (phụ đề YouTube) và "yt:<videoId>:whisper-v2" (Whisper)

export type SavedTranscript = {
  key: string;
  videoId: string;
  title: string;
  languageCode: string;
  trackName: string;
  auto: boolean;
  lines: number;
  updatedAt: number | null;
};

const SAVED_WHERE = "(key GLOB 'ytp:*' OR key GLOB 'yt:*:whisper-v2')";

export function listSavedTranscripts(): SavedTranscript[] {
  const rows = conn()
    .prepare(
      `SELECT key, json_extract(data, '$.videoId') AS videoId, json_extract(data, '$.title') AS title,
              json_extract(data, '$.track.languageCode') AS languageCode, json_extract(data, '$.track.name') AS trackName,
              json_extract(data, '$.track.auto') AS auto, json_array_length(data, '$.segments') AS lines, updated_at AS updatedAt
       FROM transcript_cache WHERE ${SAVED_WHERE} ORDER BY updated_at DESC NULLS LAST, key`,
    )
    .all() as (Omit<SavedTranscript, "auto"> & { auto: number })[];
  return rows.map((r) => ({ ...r, auto: !!r.auto }));
}

export function savedTranscriptKeys(videoId: string): string[] {
  return (
    conn()
      .prepare(`SELECT key FROM transcript_cache WHERE ${SAVED_WHERE} AND (key GLOB ? OR key = ?)`)
      .all(`ytp:${videoId}:*`, `yt:${videoId}:whisper-v2`) as { key: string }[]
  ).map((r) => r.key);
}

export function deleteSavedTranscripts(videoId: string) {
  // "yt:…:whisper" = Whisper v1 cũ (không còn dùng), "ear:…" = lượt nghe thứ hai (lib/sub-check.ts) → dọn luôn
  for (const key of [...savedTranscriptKeys(videoId), `yt:${videoId}:whisper`, `ear:${videoId}`]) conn().prepare("DELETE FROM transcript_cache WHERE key = ?").run(key);
}

export type Role = "user" | "admin";

export type User = {
  id: number;
  email: string;
  name: string;
  role: Role;
  lang: string | null;
  hasPassword: boolean; // false = tài khoản tạo bằng Google / Apple, chưa đặt mật khẩu
  emailVerified: boolean; // false = tài khoản cũ, chưa chứng minh sở hữu email (xem account.ts)
  createdAt: string;
  avatarAt: number | null; // ms lúc đổi ảnh đại diện, null = chưa có
};

type UserRow = {
  id: number;
  email: string;
  name: string;
  password_hash: string;
  role: Role;
  lang: string | null;
  created_at: string;
  avatar_at: number | null;
  email_verified: number;
  session_version: number;
};

const toUser = (r: UserRow): User => ({
  id: r.id,
  email: r.email,
  name: r.name,
  role: r.role,
  lang: r.lang ?? null,
  hasPassword: !r.password_hash.startsWith(NO_PASSWORD),
  emailVerified: !!r.email_verified,
  createdAt: r.created_at,
  avatarAt: r.avatar_at ?? null,
});

/** Ghi / xoá (null) mốc ảnh đại diện */
export function setUserAvatar(id: number, at: number | null) {
  conn().prepare("UPDATE users SET avatar_at = ? WHERE id = ?").run(at, id);
}

/** Mở đầu password_hash của tài khoản chưa có mật khẩu (Google / Apple) — không khớp với mật khẩu nào */
export const NO_PASSWORD = "!";

export function getUserById(id: number): User | null {
  const r = conn().prepare("SELECT * FROM users WHERE id = ?").get(id) as UserRow | undefined;
  return r ? toUser(r) : null;
}

/** Trả về cả password_hash — chỉ dùng trong lib/auth (kiểm tra đăng nhập / chữ ký phiên) */
export function getUserWithHash(by: { email: string } | { id: number }): (User & { passwordHash: string; sessionVersion: number }) | null {
  const r = ("email" in by
    ? conn().prepare("SELECT * FROM users WHERE email = ?").get(by.email)
    : conn().prepare("SELECT * FROM users WHERE id = ?").get(by.id)) as UserRow | undefined;
  return r ? { ...toUser(r), passwordHash: r.password_hash, sessionVersion: r.session_version } : null;
}

export function emailTaken(email: string, exceptId?: number): boolean {
  return !!conn().prepare("SELECT 1 FROM users WHERE email = ? AND id != ?").get(email, exceptId ?? -1);
}

export function updateUserName(id: number, name: string) {
  conn().prepare("UPDATE users SET name = ? WHERE id = ?").run(name, id);
}

/** Đặt email mới — chỉ gọi sau khi đã xác nhận mã gửi tới email đó */
export function setVerifiedEmail(id: number, email: string) {
  conn().prepare("UPDATE users SET email = ?, email_verified = 1 WHERE id = ?").run(email, id);
}

export function markEmailVerified(id: number) {
  conn().prepare("UPDATE users SET email_verified = 1 WHERE id = ?").run(id);
}

export function setUserLang(id: number, lang: string) {
  conn().prepare("UPDATE users SET lang = ? WHERE id = ?").run(lang, id);
}

export function bumpSessionVersion(id: number) {
  conn().prepare("UPDATE users SET session_version = session_version + 1 WHERE id = ?").run(id);
}

export function setUserPassword(id: number, passwordHash: string) {
  conn().prepare("UPDATE users SET password_hash = ? WHERE id = ?").run(passwordHash, id);
}

/** Chỉ dùng khi email đã được xác minh (mã gửi qua email / Google, Apple xác nhận) */
export function createUser(u: { email: string; name: string; passwordHash: string; role: Role; lang?: string | null }): number {
  const res = conn()
    .prepare("INSERT INTO users (email, name, password_hash, role, lang, email_verified) VALUES (?, ?, ?, ?, ?, 1)")
    .run(u.email, u.name, u.passwordHash, u.role, u.lang ?? null);
  const id = Number(res.lastInsertRowid);
  if (sharesMailbox(id, u.email)) conn().prepare("UPDATE users SET free_picks = 0 WHERE id = ?").run(id);
  return id;
}

/** Hộp thư thật của email: bỏ phần "+abc"; Gmail bỏ cả dấu chấm (a.b+1@googlemail.com = ab@gmail.com) */
function mailbox(email: string): string {
  const [name, domain = ""] = email.toLowerCase().split("@");
  const base = name.split("+")[0];
  return domain === "gmail.com" || domain === "googlemail.com" ? `${base.replaceAll(".", "")}@gmail.com` : `${base}@${domain}`;
}

/** Hộp thư này đã có tài khoản khác → tài khoản phụ, không được chọn bài miễn phí lần nữa */
function sharesMailbox(id: number, email: string): boolean {
  const mine = mailbox(email);
  const others = conn().prepare("SELECT email FROM users WHERE id != ?").all(id) as { email: string }[];
  return others.some((o) => mailbox(o.email) === mine);
}

/** Tạo hoặc cập nhật tài khoản admin lấy từ biến môi trường (ADMIN_EMAIL + ADMIN_PASSWORD) */
export function upsertEnvAdmin(email: string, passwordHash: string): number {
  conn().prepare(
    `INSERT INTO users (email, name, password_hash, role) VALUES (?, 'Admin', ?, 'admin')
     ON CONFLICT(email) DO UPDATE SET password_hash = excluded.password_hash, role = 'admin'`,
  ).run(email, passwordHash);
  return (conn().prepare("SELECT id FROM users WHERE email = ?").get(email) as { id: number }).id;
}

// ---- Mã xác nhận email ----

export type EmailCode = { codeHash: string; expiresAt: number; sentAt: number; attempts: number };

export function getEmailCode(email: string): EmailCode | null {
  const r = conn().prepare("SELECT * FROM email_codes WHERE email = ?").get(email) as
    | { code_hash: string; expires_at: number; sent_at: number; attempts: number }
    | undefined;
  return r ? { codeHash: r.code_hash, expiresAt: r.expires_at, sentAt: r.sent_at, attempts: r.attempts } : null;
}

export function saveEmailCode(email: string, codeHash: string, expiresAt: number) {
  conn()
    .prepare(
      `INSERT INTO email_codes (email, code_hash, expires_at, sent_at, attempts) VALUES (?, ?, ?, ?, 0)
       ON CONFLICT(email) DO UPDATE SET code_hash = excluded.code_hash, expires_at = excluded.expires_at,
         sent_at = excluded.sent_at, attempts = 0`,
    )
    .run(email, codeHash, expiresAt, Date.now());
  // Dọn mã đã hết hạn của người khác
  conn().prepare("DELETE FROM email_codes WHERE expires_at < ?").run(Date.now() - 24 * 3600 * 1000);
}

export function deleteEmailCode(email: string) {
  conn().prepare("DELETE FROM email_codes WHERE email = ?").run(email);
}

/**
 * Kiểm tra mã xác nhận email nguyên tử trong BEGIN IMMEDIATE:
 * - Tự động kiểm tra hạn & số lần thử, tăng attempts khi sai, và xoá mã ngay khi khớp (nếu consumeOnMatch = true)
 *   để ngăn đua luồng TOCTOU khi gửi nhiều request song song.
 */
export function verifyAndStepEmailCode(
  emailKey: string,
  candidateHash: Buffer,
  maxTries: number,
  consumeOnMatch: boolean,
  now = Date.now(),
): "ok" | "expired" | "locked" | "wrong" {
  const db = conn();
  db.exec("BEGIN IMMEDIATE");
  try {
    const r = db
      .prepare("SELECT code_hash, expires_at, attempts FROM email_codes WHERE email = ?")
      .get(emailKey) as { code_hash: string; expires_at: number; attempts: number } | undefined;
    if (!r || r.expires_at < now) {
      db.exec("COMMIT");
      return "expired";
    }
    if (r.attempts >= maxTries) {
      db.exec("COMMIT");
      return "locked";
    }
    const stored = Buffer.from(r.code_hash, "hex");
    const ok = stored.length === candidateHash.length && timingSafeEqual(stored, candidateHash);
    if (!ok) {
      db.prepare("UPDATE email_codes SET attempts = attempts + 1 WHERE email = ?").run(emailKey);
      db.exec("COMMIT");
      return "wrong";
    }
    if (consumeOnMatch) {
      db.prepare("DELETE FROM email_codes WHERE email = ?").run(emailKey);
    }
    db.exec("COMMIT");
    return "ok";
  } catch (e) {
    db.exec("ROLLBACK");
    throw e;
  }
}

export function listUsers(): User[] {
  return (conn().prepare("SELECT * FROM users ORDER BY created_at DESC, id DESC").all() as UserRow[]).map(toUser);
}

export function setUserRole(id: number, role: Role) {
  conn().prepare("UPDATE users SET role = ? WHERE id = ?").run(role, id);
}

export function deleteUser(id: number) {
  const db = conn();
  db.exec("BEGIN IMMEDIATE");
  try {
    deleteOAuthLinks(id);
    conn().prepare("DELETE FROM vocab WHERE user_id = ?").run(id);
    conn().prepare("DELETE FROM vocab_examples WHERE user_id = ?").run(id);
    conn().prepare("DELETE FROM starred_sentences WHERE user_id = ?").run(id);
    conn().prepare("DELETE FROM sentence_writings WHERE user_id = ?").run(id);
    conn().prepare("DELETE FROM deck_learned WHERE user_id = ?").run(id);
    conn().prepare("DELETE FROM quiz_answers WHERE user_id = ?").run(id);
    conn().prepare("DELETE FROM grammar_progress WHERE user_id = ?").run(id);
    conn().prepare("DELETE FROM quiz_bookmarks WHERE user_id = ?").run(id);
    conn().prepare("DELETE FROM quiz_exams WHERE user_id = ?").run(id);
    conn().prepare("DELETE FROM quiz_prefs WHERE user_id = ?").run(id);
    conn().prepare("DELETE FROM notice_state WHERE user_id = ?").run(id);
    conn().prepare("DELETE FROM progress WHERE user_id = ?").run(id);
    conn().prepare("DELETE FROM study_time WHERE user_id = ?").run(id);
    conn().prepare("DELETE FROM crazy_reps WHERE user_id = ?").run(id);
    conn().prepare("DELETE FROM dict_points WHERE user_id = ?").run(id);
    conn().prepare("DELETE FROM dict_hints WHERE user_id = ?").run(id);
    conn().prepare("DELETE FROM dict_point_events WHERE user_id = ?").run(id);
    conn().prepare("DELETE FROM shadow_events WHERE user_id = ?").run(id);
    conn().prepare("DELETE FROM study_events WHERE user_id = ?").run(id);
    conn().prepare("DELETE FROM review_events WHERE user_id = ?").run(id);
    conn().prepare("DELETE FROM lesson_unlocks WHERE user_id = ?").run(id);
    for (const r of conn().prepare("SELECT id FROM lessons WHERE owner_id = ?").all(id) as { id: number }[]) deleteLesson(r.id); // bài riêng của người này
    conn().prepare("UPDATE feedback SET user_id = NULL, email = '' WHERE user_id = ?").run(id); // giữ nội dung góp ý, bỏ liên kết người gửi
    conn().prepare("DELETE FROM blog_ratings WHERE user_id = ?").run(id);
    // Bình luận: xoá hẳn; cái có người khác trả lời thì chỉ còn chỗ trống, không chữ, không tên
    conn()
      .prepare("DELETE FROM blog_comments WHERE user_id = ? AND NOT EXISTS (SELECT 1 FROM blog_comments r WHERE r.parent_id = blog_comments.id AND r.user_id IS NOT ?)")
      .run(id, id);
    conn().prepare("UPDATE blog_comments SET user_id = NULL, body = '', status = 'removed' WHERE user_id = ?").run(id);
    conn().prepare("DELETE FROM users WHERE id = ?").run(id);
    db.exec("COMMIT");
  } catch (e) {
    db.exec("ROLLBACK");
    throw e;
  }
  (globalThis as unknown as { __avatarCache?: Map<number, unknown> }).__avatarCache?.delete(id);
  rmSync(path.join(AVATAR_DIR, String(id)), { force: true }); // ảnh đại diện
}

/**
 * Bản sao toàn bộ dữ liệu của 1 người (quyền truy cập / mang dữ liệu theo GDPR) — không có mật khẩu băm hay token đăng nhập.
 * Dạng thô theo từng bảng: đủ để đọc / nhập sang công cụ khác, không phụ thuộc định dạng API của app.
 */
export function exportUserData(id: number): Record<string, unknown> | null {
  const user = getUserById(id);
  if (!user) return null;
  const rows = (sql: string) => conn().prepare(sql).all(id);
  return {
    exportedAt: new Date().toISOString(),
    account: { id: user.id, name: user.name, email: user.email, role: user.role, lang: user.lang, createdAt: user.createdAt, hasAvatar: !!user.avatarAt },
    signInWith: rows("SELECT provider, email, created_at FROM oauth_accounts WHERE user_id = ?"),
    vocab: rows("SELECT id, word, meaning, context, source_url, source_title, gender, singular, plural, srs_stage, due_at, lapses, created_at FROM vocab WHERE user_id = ? ORDER BY id"),
    vocabExamples: rows("SELECT vocab_id, context, source_url, source_title, created_at FROM vocab_examples WHERE user_id = ? ORDER BY id"),
    starredSentences: rows("SELECT text, source_url, source_title, created_at FROM starred_sentences WHERE user_id = ? ORDER BY id"),
    sentenceWritings: rows(
      "SELECT s.text AS starred, w.text, w.score, w.result, w.created_at FROM sentence_writings w JOIN starred_sentences s ON s.id = w.star_id WHERE w.user_id = ? ORDER BY w.id",
    ),
    deckLearned: rows("SELECT deck, word_key, at FROM deck_learned WHERE user_id = ? ORDER BY at"),
    quizAnswers: rows("SELECT module, qid, correct, wrong, last_ok, at FROM quiz_answers WHERE user_id = ? ORDER BY at"),
    grammarProgress: rows("SELECT slug, done, best, total, pts, pts_at, at FROM grammar_progress WHERE user_id = ? ORDER BY at"),
    quizBookmarks: rows("SELECT module, qid, at FROM quiz_bookmarks WHERE user_id = ? ORDER BY at"),
    quizPrefs: rows("SELECT module, key, value, at FROM quiz_prefs WHERE user_id = ? ORDER BY module, key"),
    quizExams: rows("SELECT module, kind, ref, license_class, correct, total, error_points, max_error_points, passed, fail_reason, duration_s, answers, at FROM quiz_exams WHERE user_id = ? ORDER BY at"),
    progress: rows("SELECT source, title, idx, total, mode, dict_level, dict_done, updated_at FROM progress WHERE user_id = ? ORDER BY updated_at DESC"),
    studyTime: rows("SELECT source, seconds, updated_at FROM study_time WHERE user_id = ? ORDER BY updated_at DESC"),
    reviewHistory: rows("SELECT vocab_id, at, mode, exercise, grade, recall, speaking, auto_clear, stage_before, stage_after FROM review_events WHERE user_id = ? ORDER BY at"),
    crazyReps: rows("SELECT source, idx, reps, passed, updated_at FROM crazy_reps WHERE user_id = ?"),
    dictationPoints: rows("SELECT source, idx, pts, at FROM dict_points WHERE user_id = ? ORDER BY at"),
    dictationHints: rows("SELECT source, idx, n, pts, at FROM dict_hints WHERE user_id = ? ORDER BY at"),
    shadowHistory: rows("SELECT source, idx, duration_ms, at FROM shadow_events WHERE user_id = ? ORDER BY at"),
    studyHistory: rows("SELECT source, idx, kind, correct, at FROM study_events WHERE user_id = ? ORDER BY at"),
    lessonUnlocks: rows("SELECT lesson_id, kind, cost, at FROM lesson_unlocks WHERE user_id = ?"),
    feedback: rows("SELECT kind, message, created_at FROM feedback WHERE user_id = ? ORDER BY id"),
    blogRatings: rows("SELECT slug, stars, at FROM blog_ratings WHERE user_id = ? ORDER BY at"),
    blogComments: rows("SELECT slug, body, status, at FROM blog_comments WHERE user_id = ? ORDER BY id"),
  };
}

// ---- Góp ý ----

export type FeedbackKind = "idea" | "bug" | "content" | "other";
export const FEEDBACK_KINDS: readonly FeedbackKind[] = ["idea", "bug", "content", "other"];
export type FeedbackStatus = "open" | "resolved";

export type Feedback = {
  id: number;
  userId: number | null;
  userName: string | null;
  kind: FeedbackKind;
  status: FeedbackStatus;
  message: string;
  email: string;
  device: string;
  createdAt: string;
};

export function saveFeedback(f: { userId: number | null; kind: FeedbackKind; message: string; email: string; device: string }): number {
  const r = conn()
    .prepare("INSERT INTO feedback (user_id, kind, message, email, device) VALUES (?, ?, ?, ?, ?)")
    .run(f.userId, f.kind, f.message, f.email, f.device);
  return Number(r.lastInsertRowid);
}

export function listFeedback(limit = 200): Feedback[] {
  const rows = conn()
    .prepare(
      `SELECT f.id, f.user_id, u.name AS user_name, f.kind, f.status, f.message, f.email, f.device, f.created_at
       FROM feedback f LEFT JOIN users u ON u.id = f.user_id ORDER BY f.id DESC LIMIT ?`,
    )
    .all(limit) as {
    id: number;
    user_id: number | null;
    user_name: string | null;
    kind: FeedbackKind;
    status: string | null;
    message: string;
    email: string;
    device: string;
    created_at: string;
  }[];
  return rows.map((r) => ({
    id: r.id,
    userId: r.user_id,
    userName: r.user_name,
    kind: r.kind,
    status: r.status === "resolved" ? "resolved" : "open",
    message: r.message,
    email: r.email,
    device: r.device,
    createdAt: r.created_at,
  }));
}

export function setFeedbackStatus(id: number, status: FeedbackStatus) {
  conn().prepare("UPDATE feedback SET status = ? WHERE id = ?").run(status, id);
}

export function deleteFeedback(id: number) {
  conn().prepare("DELETE FROM feedback WHERE id = ?").run(id);
}

// ---- Tài khoản Google / Apple ----

export type OAuthProvider = "google" | "apple";

export function getOAuthUserId(provider: OAuthProvider, subject: string): number | null {
  const r = conn().prepare("SELECT user_id FROM oauth_accounts WHERE provider = ? AND subject = ?").get(provider, subject) as
    | { user_id: number }
    | undefined;
  return r?.user_id ?? null;
}

export function linkOAuth(provider: OAuthProvider, subject: string, userId: number, email: string) {
  conn()
    .prepare("INSERT OR IGNORE INTO oauth_accounts (provider, subject, user_id, email) VALUES (?, ?, ?, ?)")
    .run(provider, subject, userId, email);
}

export function deleteOAuthLinks(userId: number) {
  conn().prepare("DELETE FROM oauth_accounts WHERE user_id = ?").run(userId);
}

export function setOAuthRefreshToken(provider: OAuthProvider, subject: string, token: string) {
  conn().prepare("UPDATE oauth_accounts SET refresh_token = ? WHERE provider = ? AND subject = ?").run(token, provider, subject);
}

/** Refresh token Apple của người dùng (để thu hồi khi xoá tài khoản) */
export function appleRefreshTokens(userId: number): string[] {
  return (
    conn().prepare("SELECT refresh_token FROM oauth_accounts WHERE user_id = ? AND provider = 'apple' AND refresh_token IS NOT NULL").all(userId) as {
      refresh_token: string;
    }[]
  ).map((r) => r.refresh_token);
}

// ---- Sổ từ vựng ----

export type VocabItem = {
  id: number;
  word: string;
  meaning: string;
  context: string;
  sourceUrl: string | null;
  sourceTitle: string;
  createdAt: string;
  stage: number; // mức nhớ 0 (mới) … SRS_MAX_STAGE
  dueAt: number | null; // ms, null = từ mới
  lapses: number; // số lần ôn sai
  mastery: Mastery; // suy ra từ mức nhớ + lịch sử ôn (review_events)
  examples: VocabExample[]; // câu ví dụ thêm (ngoài câu chính `context`), cũ → mới
  gender: NounGender; // danh từ: mạo từ; '-' = không phải danh từ; '' = chưa xác định
  singular: string; // danh từ: dạng số ít (không mạo từ) — "" nếu chưa biết / không phải danh từ
  plural: string; // danh từ: dạng số nhiều (không mạo từ), "" nếu không có / chưa biết
};
export type VocabExample = { id: number; context: string; sourceUrl: string | null; sourceTitle: string };
export type NounGender = "der" | "die" | "das" | "-" | "";

type VocabRow = {
  id: number;
  word: string;
  meaning: string;
  context: string;
  source_url: string | null;
  source_title: string;
  created_at: string;
  srs_stage: number;
  due_at: number | null;
  lapses: number;
  gender: NounGender;
  singular: string;
  plural: string;
};

const toVocab = (r: VocabRow, proven = false, examples: VocabExample[] = []): VocabItem => ({
  id: r.id,
  word: r.word,
  meaning: r.meaning,
  context: r.context,
  sourceUrl: r.source_url,
  sourceTitle: r.source_title,
  createdAt: r.created_at,
  stage: r.srs_stage,
  dueAt: r.due_at,
  lapses: r.lapses,
  mastery: masteryOf(r.srs_stage, proven),
  examples,
  gender: r.gender ?? "",
  singular: r.singular ?? "",
  plural: r.plural ?? "",
});

const MAX_EXAMPLES = 20; // câu ví dụ thêm tối đa mỗi mục

/** Câu ví dụ thêm của các mục (1 truy vấn cho cả sổ), nhóm theo mục */
function examplesOf(userId: number, vocabId?: number): Map<number, VocabExample[]> {
  const rows = conn()
    .prepare(
      `SELECT id, vocab_id, context, source_url, source_title FROM vocab_examples
       WHERE user_id = ? ${vocabId === undefined ? "" : "AND vocab_id = ?"} ORDER BY id`,
    )
    .all(...(vocabId === undefined ? [userId] : [userId, vocabId])) as {
    id: number;
    vocab_id: number;
    context: string;
    source_url: string | null;
    source_title: string;
  }[];
  const out = new Map<number, VocabExample[]>();
  for (const r of rows) {
    const list = out.get(r.vocab_id) ?? out.set(r.vocab_id, []).get(r.vocab_id)!;
    list.push({ id: r.id, context: r.context, sourceUrl: r.source_url, sourceTitle: r.source_title });
  }
  return out;
}

/**
 * Các mục đã "chứng minh" nhớ lâu: từng nhớ lại đúng sau khoảng cách ≥ MASTERY_GAP_DAYS ngày,
 * ở dạng bài không tự khai báo (thẻ lật "Tôi biết", tự chấm "recall-self", dạng lạ "other" không tính) và phải tự nhớ ra
 * (Luyện to "shadow" nghe mẫu rồi nói theo, nhớ lại có gợi ý "cued" không tính)
 */
function provenIds(userId: number): Set<number> {
  const rows = conn()
    .prepare(
      `SELECT DISTINCT vocab_id FROM review_events
       WHERE user_id = ? AND grade IN ('good', 'easy') AND exercise NOT IN ('flash', 'shadow', 'recall-self', 'cued', 'other') AND gap_days >= ?`,
    )
    .all(userId, MASTERY_GAP_DAYS) as { vocab_id: number }[];
  return new Set(rows.map((r) => r.vocab_id));
}

export function listVocab(userId: number): VocabItem[] {
  const rows = conn().prepare("SELECT * FROM vocab WHERE user_id = ? ORDER BY created_at DESC, id DESC").all(userId) as VocabRow[];
  const proven = provenIds(userId);
  const examples = examplesOf(userId);
  return rows.map((r) => toVocab(r, proven.has(r.id), examples.get(r.id)));
}

/** "heute" ↔ "Heute": cùng từ, chỉ khác viết hoa chữ cái đầu (đứng đầu câu / danh từ) */
const caseVariants = (w: string) => [...new Set([w, w[0].toLowerCase() + w.slice(1), w[0].toUpperCase() + w.slice(1)])];

/**
 * Lưu từ. Đã có (kể cả chỉ khác viết hoa chữ cái đầu, vd. từ đứng đầu câu "Heute" ~ "heute") → giữ mục cũ:
 * giữ nghĩa, giữ câu ví dụ + nguồn gốc (nghĩa được ghi theo câu đó); mục cũ chưa có câu ví dụ thì điền câu mới.
 * Mục cũ viết hoa mà lần này gặp dạng viết thường (giữa câu → chắc chắn không phải danh từ) → đổi về viết thường.
 * Trả về mục vừa lưu.
 */
export function saveVocab(
  userId: number,
  v: { word: string; context: string; sourceUrl: string | null; sourceTitle: string },
  opts: { exactCase?: boolean } = {},
): VocabItem {
  // Cụm từ không kèm câu ví dụ → lấy chính cụm làm ngữ cảnh (mục sổ từ luôn có ngữ cảnh nếu nhiều từ)
  const context = v.context.trim() || !/\s/.test(v.word.trim()) ? v.context : v.word;
  const variants = opts.exactCase ? [v.word] : caseVariants(v.word);
  const found = conn()
    .prepare(`SELECT id, word, context, gender FROM vocab WHERE user_id = ? AND word IN (${variants.map(() => "?").join(", ")})`)
    .all(userId, ...variants) as { id: number; word: string; context: string; gender: string }[];
  const lowerFirst = v.word[0] !== v.word[0].toUpperCase();
  // Mục cũ đã xác định là danh từ (der/die/das) mà lần này gặp dạng viết thường → từ khác ("essen" ≠ "Essen"), không gộp
  const isNoun = (f: { gender: string }) => f.gender === "der" || f.gender === "die" || f.gender === "das";
  const old =
    found.find((f) => f.word === v.word) ??
    (found.length === 1 && !(lowerFirst && isNoun(found[0])) ? found[0] : undefined);
  if (!old) {
    const r = conn()
      .prepare(`INSERT INTO vocab (user_id, word, context, source_url, source_title) VALUES (?, ?, ?, ?, ?) RETURNING *`)
      .get(userId, v.word, context, v.sourceUrl, v.sourceTitle) as VocabRow;
    return toVocab(r, false);
  }
  const word = old.word !== v.word && lowerFirst ? v.word : old.word;
  const r = conn()
    .prepare(
      `UPDATE vocab SET word = ?,
         source_url = CASE WHEN context = '' THEN ? ELSE source_url END,
         source_title = CASE WHEN context = '' THEN ? ELSE source_title END,
         context = CASE WHEN context = '' THEN ? ELSE context END
       WHERE id = ? RETURNING *`,
    )
    .get(word, v.sourceUrl, v.sourceTitle, context, old.id) as VocabRow;
  // Gặp lại ở câu khác → giữ thêm làm câu ví dụ (không trùng câu chính / câu đã có, tối đa MAX_EXAMPLES)
  const ctx = v.context.trim();
  if (old.context && ctx && ctx !== old.context.trim()) {
    const n = conn().prepare("SELECT COUNT(*) AS n FROM vocab_examples WHERE vocab_id = ?").get(old.id) as { n: number };
    if (n.n < MAX_EXAMPLES)
      conn()
        .prepare("INSERT OR IGNORE INTO vocab_examples (vocab_id, user_id, context, source_url, source_title) VALUES (?, ?, ?, ?, ?)")
        .run(old.id, userId, ctx, v.sourceUrl, v.sourceTitle);
  }
  return toVocab(r, provenIds(userId).has(r.id), examplesOf(userId, old.id).get(old.id));
}

// ---- Câu ⭐ (đánh dấu câu ở màn Shadowing, không thuộc sổ từ vựng) ----

export type StarredSentence = { id: number; text: string; sourceUrl: string | null; sourceTitle: string; createdAt: string };

type StarredRow = { id: number; text: string; source_url: string | null; source_title: string; created_at: string };
const toStarred = (r: StarredRow): StarredSentence => ({ id: r.id, text: r.text, sourceUrl: r.source_url, sourceTitle: r.source_title, createdAt: r.created_at });

export function listStarred(userId: number): StarredSentence[] {
  const rows = conn().prepare("SELECT * FROM starred_sentences WHERE user_id = ? ORDER BY id").all(userId) as StarredRow[];
  return rows.map(toStarred);
}

/** Đánh dấu câu (đã đánh dấu thì giữ mục cũ) */
export function starSentence(userId: number, s: { text: string; sourceUrl: string | null; sourceTitle: string }): StarredSentence {
  conn()
    .prepare("INSERT OR IGNORE INTO starred_sentences (user_id, text, source_url, source_title) VALUES (?, ?, ?, ?)")
    .run(userId, s.text, s.sourceUrl, s.sourceTitle);
  return toStarred(conn().prepare("SELECT * FROM starred_sentences WHERE user_id = ? AND text = ?").get(userId, s.text) as StarredRow);
}

/** false = không có câu này (của người này) */
export function unstarSentence(userId: number, id: number): boolean {
  const ok = conn().prepare("DELETE FROM starred_sentences WHERE id = ? AND user_id = ?").run(id, userId).changes > 0;
  if (ok) conn().prepare("DELETE FROM sentence_writings WHERE star_id = ? AND user_id = ?").run(id, userId);
  return ok;
}

export function getStarred(userId: number, id: number): (StarredSentence & { pattern: string }) | undefined {
  const r = conn().prepare("SELECT * FROM starred_sentences WHERE id = ? AND user_id = ?").get(id, userId) as (StarredRow & { pattern: string }) | undefined;
  return r && { ...toStarred(r), pattern: r.pattern };
}

export function setStarredPattern(userId: number, id: number, pattern: string): void {
  conn().prepare("UPDATE starred_sentences SET pattern = ? WHERE id = ? AND user_id = ?").run(pattern, id, userId);
}

export type SentenceWriting = { id: number; starId: number; text: string; result: string; score: number; createdAt: string };

/** Các câu đã viết theo câu ⭐ (mới nhất trước); starId bỏ trống → mọi câu ⭐ */
export function listSentenceWritings(userId: number, starId?: number): SentenceWriting[] {
  const rows = (
    starId === undefined
      ? conn().prepare("SELECT * FROM sentence_writings WHERE user_id = ? ORDER BY id DESC").all(userId)
      : conn().prepare("SELECT * FROM sentence_writings WHERE user_id = ? AND star_id = ? ORDER BY id DESC").all(userId, starId)
  ) as { id: number; star_id: number; text: string; result: string; score: number; created_at: string }[];
  return rows.map((r) => ({ id: r.id, starId: r.star_id, text: r.text, result: r.result, score: r.score, createdAt: r.created_at }));
}

export function addSentenceWriting(userId: number, starId: number, text: string, result: string, score: number): SentenceWriting {
  const r = conn()
    .prepare("INSERT INTO sentence_writings (user_id, star_id, text, result, score) VALUES (?, ?, ?, ?, ?)")
    .run(userId, starId, text, result, score);
  return listSentenceWritings(userId, starId).find((w) => w.id === Number(r.lastInsertRowid))!;
}

/** Số câu đã gửi AI chấm trong 24 giờ qua (hạn mức riêng của tính năng) */
export function countSentenceWritingsToday(userId: number): number {
  return (conn().prepare("SELECT COUNT(*) AS n FROM sentence_writings WHERE user_id = ? AND created_at > datetime('now', '-1 day')").get(userId) as { n: number }).n;
}

/** Trình độ CEFR của bài (nguồn câu ⭐ dạng /lesson/<id|slug>); "" nếu không rõ */
export function lessonLevelBySource(sourceUrl: string | null): string {
  const key = sourceUrl?.match(/^\/lesson\/([\w-]+)$/)?.[1];
  if (!key) return "";
  const r = conn().prepare("SELECT level FROM lessons WHERE id = ? OR slug = ?").get(/^\d+$/.test(key) ? Number(key) : -1, key) as { level: string } | undefined;
  return r?.level ?? "";
}

export function getVocab(userId: number, id: number): { word: string; context: string } | undefined {
  return conn().prepare("SELECT word, context FROM vocab WHERE id = ? AND user_id = ?").get(id, userId) as
    | { word: string; context: string }
    | undefined;
}

/** false = không có từ này (của người này) */
export function updateVocabMeaning(userId: number, id: number, meaning: string): boolean {
  return conn().prepare("UPDATE vocab SET meaning = ? WHERE id = ? AND user_id = ?").run(meaning, id, userId).changes > 0;
}

const DAY = 86_400_000;

export type ReviewInput = {
  grade: Grade;
  mode: "duolingo" | "crazy";
  exercise: string;
  recall: number | null;
  speaking: number | null;
  autoClear: number | null;
};

/**
 * Chấm 1 lần ôn (lịch: nextSchedule trong srs.ts) và ghi lại thành 1 sự kiện trong review_events.
 * null = không có từ này (của người này)
 */
export function reviewVocab(
  userId: number,
  id: number,
  ev: ReviewInput,
  now = Date.now(),
): { stage: number; dueAt: number; mastery: Mastery } | null {
  const r = conn().prepare("SELECT srs_stage, due_at FROM vocab WHERE id = ? AND user_id = ?").get(id, userId) as
    | { srs_stage: number; due_at: number | null }
    | undefined;
  if (!r) return null;
  const next = nextSchedule({ stage: r.srs_stage, dueAt: r.due_at }, ev.grade, now);
  const last = conn().prepare("SELECT MAX(at) AS at FROM review_events WHERE user_id = ? AND vocab_id = ?").get(userId, id) as {
    at: number | null;
  };
  conn()
    .prepare("UPDATE vocab SET srs_stage = ?, due_at = ?, lapses = lapses + ? WHERE id = ? AND user_id = ?")
    .run(next.stage, next.dueAt, next.lapse ? 1 : 0, id, userId);
  conn()
    .prepare(
      `INSERT INTO review_events (user_id, vocab_id, at, mode, exercise, grade, recall, speaking, auto_clear, stage_before, stage_after, gap_days)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    )
    .run(
      userId,
      id,
      now,
      ev.mode,
      ev.exercise,
      ev.grade,
      ev.recall,
      ev.speaking,
      ev.autoClear,
      r.srs_stage,
      next.stage,
      last.at == null ? null : (now - last.at) / DAY,
    );
  return { stage: next.stage, dueAt: next.dueAt, mastery: masteryOf(next.stage, provenIds(userId).has(id)) };
}

/** false = không có từ này (của người này) */
export function deleteVocab(userId: number, id: number): boolean {
  conn().prepare("DELETE FROM crazy_reps WHERE user_id = ? AND source = ?").run(userId, `/vocab/${id}`);
  conn().prepare("DELETE FROM review_events WHERE user_id = ? AND vocab_id = ?").run(userId, id);
  conn().prepare("DELETE FROM vocab_examples WHERE user_id = ? AND vocab_id = ?").run(userId, id);
  return conn().prepare("DELETE FROM vocab WHERE id = ? AND user_id = ?").run(id, userId).changes > 0;
}

/** Xoá nhiều mục 1 lần (1 giao dịch) → số mục đã xoá */
export function deleteVocabs(userId: number, ids: number[]): number {
  const db = conn();
  db.exec("BEGIN IMMEDIATE");
  try {
    let n = 0;
    for (const id of ids) if (deleteVocab(userId, id)) n++;
    db.exec("COMMIT");
    return n;
  } catch (e) {
    db.exec("ROLLBACK");
    throw e;
  }
}

/** Xoá 1 câu ví dụ thêm → false = không có (của người này) */
export function deleteVocabExample(userId: number, vocabId: number, exampleId: number): boolean {
  return conn().prepare("DELETE FROM vocab_examples WHERE id = ? AND vocab_id = ? AND user_id = ?").run(exampleId, vocabId, userId).changes > 0;
}

/** Các mục (của người này) chưa xác định có phải danh từ không — để AI xác định mạo từ */
export function vocabNounsUnknown(userId: number, ids: number[]): { id: number; word: string; context: string }[] {
  if (!ids.length) return [];
  return conn()
    .prepare(`SELECT id, word, context FROM vocab WHERE user_id = ? AND gender = '' AND id IN (${ids.map(() => "?").join(", ")})`)
    .all(userId, ...ids) as { id: number; word: string; context: string }[];
}

export function setVocabNoun(userId: number, id: number, n: { gender: NounGender; singular: string; plural: string }) {
  conn().prepare("UPDATE vocab SET gender = ?, singular = ?, plural = ? WHERE id = ? AND user_id = ?").run(n.gender, n.singular, n.plural, id, userId);
}

/** Từ đã có trong sổ (đúng hoa thường → nghĩa) + số mục / số mục đến hạn ôn / số từ mới */
export function vocabOverview(userId: number, now = Date.now()): { notes: Map<string, string>; total: number; due: number; fresh: number } {
  const rows = conn().prepare("SELECT word, meaning, srs_stage, due_at FROM vocab WHERE user_id = ?").all(userId) as {
    word: string;
    meaning: string;
    srs_stage: number;
    due_at: number | null;
  }[];
  let due = 0;
  let fresh = 0;
  for (const r of rows) {
    if (r.srs_stage === 0) fresh++;
    else if (isDue({ stage: r.srs_stage, dueAt: r.due_at }, now)) due++;
  }
  return {
    notes: new Map(rows.map((r) => [r.word, r.meaning])),
    total: rows.length,
    due,
    fresh,
  };
}

/** Tổng số từ, số từ đến hạn ôn và số từ mới — tổng hợp ngay trong SQL, không kéo cả bảng về JS */
export function vocabCounts(userId: number, now = Date.now()): { total: number; due: number; fresh: number } {
  return conn()
    .prepare(
      `SELECT
         COUNT(*) AS total,
         COALESCE(SUM(CASE WHEN srs_stage > 0 AND due_at IS NOT NULL AND due_at <= ? THEN 1 ELSE 0 END), 0) AS due,
         COALESCE(SUM(CASE WHEN srs_stage = 0 THEN 1 ELSE 0 END), 0) AS fresh
       FROM vocab WHERE user_id = ?`,
    )
    .get(now, userId) as { total: number; due: number; fresh: number };
}

/** Số từ đến hạn ôn (badge "Từ vựng" trên thanh điều hướng — đếm ngay trong SQL) */
export function dueCount(userId: number, now = Date.now()): number {
  const r = conn()
    .prepare("SELECT COUNT(*) AS n FROM vocab WHERE user_id = ? AND srs_stage > 0 AND due_at IS NOT NULL AND due_at <= ?")
    .get(userId, now) as { n: number };
  return r.n;
}

/** 1 mục của bộ từ cần đưa vào sổ — cách gộp nghĩa / phân biệt từ trùng do lib/decks quyết định */
export type DeckNoteInput = {
  word: string;
  gender: NounGender;
  plural: string;
  example: string;
  exactCase: boolean; // bộ có cả "essen" lẫn "Essen" → 2 mục riêng, không gộp theo viết hoa
  isNew: boolean; // chưa có trong sổ (để đếm số mục mới)
  mergeMeaning: (current: string) => string;
};

/**
 * Thêm các từ của 1 bộ từ vào sổ (1 giao dịch). Từ đã có thì giữ mục cũ (saveVocab). → số mục mới thêm
 * `tested`: vừa trả lời đúng ở dạng có kiểm tra (gõ / trắc nghiệm / nghe viết, không phải thẻ lật tự khai) →
 * tính là lần ôn đầu: từ mới lên mức 1, hẹn ôn ngày mai (khỏi dạy lại như từ chưa gặp ở phiên ôn).
 */
export function addDeckWords(userId: number, words: DeckNoteInput[], sourceTitle: string, tested = false): number {
  const db = conn();
  db.exec("BEGIN IMMEDIATE");
  try {
    let added = 0;
    for (const w of words) {
      if (w.isNew) added++;
      const item = saveVocab(userId, { word: w.word, context: w.example, sourceUrl: null, sourceTitle }, { exactCase: w.exactCase });
      const meaning = w.mergeMeaning(item.meaning);
      if (meaning && meaning !== item.meaning) updateVocabMeaning(userId, item.id, meaning.slice(0, 500));
      if (!item.gender && w.gender) setVocabNoun(userId, item.id, { gender: w.gender, singular: w.gender === "-" ? "" : w.word, plural: w.plural });
      if (tested && item.stage === 0)
        reviewVocab(userId, item.id, { grade: "good", mode: "duolingo", exercise: "deck", recall: null, speaking: null, autoClear: null });
    }
    db.exec("COMMIT");
    return added;
  } catch (e) {
    db.exec("ROLLBACK");
    throw e;
  }
}

/** Các mục đã học trong từng bộ: bộ → tập khoá từ */
export function listDeckLearned(userId: number): Map<string, Set<string>> {
  const rows = conn().prepare("SELECT deck, word_key FROM deck_learned WHERE user_id = ?").all(userId) as { deck: string; word_key: string }[];
  const out = new Map<string, Set<string>>();
  for (const r of rows) (out.get(r.deck) ?? out.set(r.deck, new Set()).get(r.deck)!).add(r.word_key);
  return out;
}

/** Lần học gần nhất của từng bộ từ (ms): slug → at */
export function deckLearnedAt(userId: number): Map<string, number> {
  const rows = conn().prepare("SELECT deck, MAX(at) AS at FROM deck_learned WHERE user_id = ? GROUP BY deck").all(userId) as { deck: string; at: number }[];
  return new Map(rows.map((r) => [r.deck, r.at]));
}

export function markDeckLearned(userId: number, deck: string, keys: string[], at = Date.now()) {
  const db = conn();
  const insert = db.prepare("INSERT OR IGNORE INTO deck_learned (user_id, deck, word_key, at) VALUES (?, ?, ?, ?)");
  db.exec("BEGIN IMMEDIATE");
  try {
    for (const key of keys) insert.run(userId, deck, key, at);
    db.exec("COMMIT");
  } catch (e) {
    db.exec("ROLLBACK");
    throw e;
  }
}

/** Mục sổ từ thêm từ bộ từ (không có nguồn bài / video, tên nguồn = tên bộ) — dựng lại tiến độ học lần đầu */
export function deckSourcedVocab(): { user_id: number; word: string; meaning: string; source_title: string }[] {
  return conn().prepare("SELECT user_id, word, meaning, source_title FROM vocab WHERE source_url IS NULL AND source_title != ''").all() as {
    user_id: number;
    word: string;
    meaning: string;
    source_title: string;
  }[];
}

// ---- Cài đặt chung ----

export function getSetting<T>(key: string): T | null {
  const r = conn().prepare("SELECT value FROM settings WHERE key = ?").get(key) as { value: string } | undefined;
  return r ? JSON.parse(r.value) : null;
}

export function setSetting(key: string, value: unknown) {
  conn().prepare("INSERT OR REPLACE INTO settings (key, value) VALUES (?, ?)").run(key, JSON.stringify(value));
}

const serverSecrets = new Map<string, string>();

/**
 * Khoá ngẫu nhiên 256-bit lưu bền vững trong bảng `settings` của SQLite (tạo 1 lần duy nhất cho mỗi mục đích),
 * giúp tách biệt khoá ký cho các token phụ (vd. signupToken) ngay cả khi server chưa đặt AUTH_SECRET riêng.
 */
export function getOrCreateServerSecret(name: string): string {
  const cached = serverSecrets.get(name);
  if (cached) return cached;
  const key = `secret:${name}`;
  const db = conn();
  const existing = db.prepare("SELECT value FROM settings WHERE key = ?").get(key) as { value: string } | undefined;
  if (existing) {
    const val = JSON.parse(existing.value) as string;
    serverSecrets.set(name, val);
    return val;
  }
  const fresh = randomBytes(32).toString("hex");
  db.prepare("INSERT OR IGNORE INTO settings (key, value) VALUES (?, ?)").run(key, JSON.stringify(fresh));
  const row = db.prepare("SELECT value FROM settings WHERE key = ?").get(key) as { value: string };
  const val = JSON.parse(row.value) as string;
  serverSecrets.set(name, val);
  return val;
}

// ---- Bài đã mở khoá ----

/** Các bài trong thư viện của người này (id → lúc thêm): chọn miễn phí, trả Exp, hoặc đã học từ trước — bài bị ẩn sau đó vẫn học được */
export function paidLessonIds(userId: number): Map<number, number> {
  return new Map(
    (conn().prepare("SELECT lesson_id, at FROM lesson_unlocks WHERE user_id = ?").all(userId) as { lesson_id: number; at: number }[]).map((r) => [r.lesson_id, r.at]),
  );
}

/** Số bài còn được chọn miễn phí (bài đã chọn bị xoá khỏi trang → được chọn lại) */
export function freePicksLeft(userId: number): number {
  const r = conn()
    .prepare("SELECT free_picks - (SELECT COUNT(*) FROM lesson_unlocks WHERE user_id = u.id AND kind = 'pick') AS n FROM users u WHERE id = ?")
    .get(userId) as { n: number } | undefined;
  return Math.max(0, r?.n ?? 0);
}

/** Thêm các bài vào thư viện bằng lượt chọn miễn phí: đủ lượt thì thêm hết, không đủ thì không thêm bài nào */
export function pickLessons(userId: number, lessonIds: number[]): boolean {
  const db = conn();
  db.exec("BEGIN IMMEDIATE");
  try {
    const have = paidLessonIds(userId);
    const fresh = [...new Set(lessonIds)].filter((id) => !have.has(id));
    const ok = fresh.length <= freePicksLeft(userId);
    const add = db.prepare("INSERT INTO lesson_unlocks (user_id, lesson_id, kind, cost, at) VALUES (?, ?, 'pick', 0, ?)");
    if (ok) for (const id of fresh) add.run(userId, id, Date.now());
    db.exec("COMMIT");
    return ok;
  } catch (e) {
    db.exec("ROLLBACK");
    throw e;
  }
}

/** Thêm bài vốn học được sẵn (bài học thử, admin) vào thư viện → false nếu đã có */
export function addFreeLesson(userId: number, lessonId: number): boolean {
  return (
    conn().prepare("INSERT OR IGNORE INTO lesson_unlocks (user_id, lesson_id, kind, cost, at) VALUES (?, ?, 'free', 0, ?)").run(userId, lessonId, Date.now()).changes > 0
  );
}

/** Trả `price` Exp để mở bài. Cùng transaction với đọc số dư → 2 máy bấm cùng lúc không trừ 2 lần, không âm Exp */
export function buyLesson(userId: number, lessonId: number, price: number): "bought" | "owned" | "short" {
  const db = conn();
  db.exec("BEGIN IMMEDIATE");
  try {
    const result = paidLessonIds(userId).has(lessonId) ? "owned" : getPoints(userId).total < price ? "short" : "bought";
    if (result === "bought")
      db.prepare(
        `INSERT INTO lesson_unlocks (user_id, lesson_id, kind, cost, at) VALUES (?, ?, 'buy', ?, ?)
         ON CONFLICT (user_id, lesson_id) DO UPDATE SET kind = 'buy', cost = excluded.cost, at = excluded.at`,
      ).run(userId, lessonId, price, Date.now());
    db.exec("COMMIT");
    return result;
  } catch (e) {
    db.exec("ROLLBACK");
    throw e;
  }
}

/** Số lượt mua bài + tổng Exp đã tiêu của mọi người (trang admin) */
export function lessonSalesStats(): { count: number; spent: number } {
  return conn().prepare("SELECT COUNT(*) AS count, COALESCE(SUM(cost), 0) AS spent FROM lesson_unlocks WHERE kind = 'buy'").get() as { count: number; spent: number };
}

/** Số bài học riêng người dùng tự tạo */
export function ownLessonCount(): number {
  return (conn().prepare("SELECT COUNT(*) AS n FROM lessons WHERE owner_id IS NOT NULL").get() as { n: number }).n;
}

export function setLessonPublished(id: number, published: boolean) {
  conn().prepare("UPDATE lessons SET published = ? WHERE id = ?").run(published ? 1 : 0, id);
  invalidateLessonsCache();
}

/** Cập nhật nhanh trạng thái đăng / mở khoá / trình độ cho 1 hoặc nhiều bài học trong 1 transaction */
export function bulkPatchLessons(ids: number[], patch: { published?: boolean; open?: boolean; level?: Level }): number {
  const clean = [...new Set(ids.filter((n) => Number.isInteger(n) && n > 0))];
  if (!clean.length) return 0;
  const sets: string[] = [];
  const vals: (number | string)[] = [];
  if (patch.published !== undefined) {
    sets.push("published = ?");
    vals.push(patch.published ? 1 : 0);
  }
  if (patch.open !== undefined) {
    sets.push("open = ?");
    vals.push(patch.open ? 1 : 0);
  }
  if (patch.level !== undefined && LEVELS.includes(patch.level)) {
    sets.push("level = ?");
    vals.push(patch.level);
  }
  if (!sets.length) return 0;
  const db = conn();
  const stmt = db.prepare(`UPDATE lessons SET ${sets.join(", ")} WHERE id = ?`);
  db.exec("BEGIN IMMEDIATE");
  try {
    for (const id of clean) stmt.run(...vals, id);
    db.exec("COMMIT");
  } catch (e) {
    db.exec("ROLLBACK");
    throw e;
  }
  invalidateLessonsCache();
  return clean.length;
}

// ---- Bản dịch câu ----

export function getTranslations(keys: string[]): Map<string, string> {
  const out = new Map<string, string>();
  const stmt = conn().prepare("SELECT translation FROM translations WHERE key = ?");
  for (const k of keys) {
    const r = stmt.get(k) as { translation: string } | undefined;
    if (r) out.set(k, r.translation);
  }
  return out;
}

/** Nhà cung cấp đã dịch từng câu trong kho (key → provider) */
export function getTranslationProviders(keys: string[]): Map<string, string> {
  const stmt = conn().prepare("SELECT provider FROM translations WHERE key = ?");
  return new Map(keys.flatMap((k) => ((r) => (r ? [[k, r.provider] as const] : []))(stmt.get(k) as { provider: string } | undefined)));
}

/** Bài cần dịch sẵn + soát: tạo trong `days` ngày qua (mới nhất trước), rồi tới bài cũ có người học trong `days` ngày qua */
export function lessonsToTranslate(days: number): { id: number; title: string; channel: string | null; segments: string }[] {
  return conn()
    .prepare(
      `SELECT id, title, channel_title AS channel, segments FROM lessons
       WHERE created_at > datetime('now', ?) OR id IN (SELECT CAST(substr(source, 9) AS INTEGER) FROM progress WHERE source LIKE '/lesson/%' AND updated_at > ?)
       ORDER BY created_at > datetime('now', ?) DESC, id DESC`,
    )
    .all(`-${days} days`, Date.now() - days * 86_400_000, `-${days} days`) as { id: number; title: string; channel: string | null; segments: string }[];
}

export function saveTranslations(rows: { key: string; text: string; translation: string; provider: string }[]) {
  const stmt = conn().prepare(
    "INSERT OR REPLACE INTO translations (key, text, translation, provider) VALUES (?, ?, ?, ?)",
  );
  const db = conn();
  db.exec("BEGIN IMMEDIATE");
  try {
    for (const r of rows) stmt.run(r.key, r.text, r.translation, r.provider);
    db.exec("COMMIT");
  } catch (e) {
    db.exec("ROLLBACK");
    throw e;
  }
}

// ---- Tiến độ học ----

export type DictResult = { correct: number; total: number };
export type Progress = {
  source: string;
  title: string;
  idx: number;
  total: number;
  mode: "shadow" | "dictation";
  dictLevel: string;
  dictDone: Record<string, DictResult>;
  seen: number[]; // các câu đã thực sự nghe (Shadowing) — % tiến độ tính theo số này
  spoken: number[]; // Chính tả: các câu đã luyện nói đạt (chỉ để hiện dấu Đạt, không ảnh hưởng % bài)
  dictPick: number[]; // Chính tả: các câu của lượt đang làm ([] = chưa chọn)
  dictRoundAt: number; // lúc bắt đầu lượt đang làm (ms, 0 = chưa biết)
  dictDrafts: Record<string, DictDraft>; // Chính tả: chữ đã gõ dở / từ đã xem của từng câu trong lượt
  completed: number; // số lần đã học xong cả bài (giữ lại khi "Học lại từ đầu")
  dictAt: number; // lần cuối chép Chính tả (ms) — luật tạm gác 7 ngày; 0 = chưa biết → dùng updatedAt
  updatedAt: number;
};
export type DictDraft = { input: string; revealed: number[] };

/** Số câu Chính tả đã XONG = đã chép (luyện nói không bắt buộc) — mọi % / hoàn thành tính theo số này */
export function dictCompleteCount(p: Pick<Progress, "dictDone">): number {
  return Object.keys(p.dictDone).length;
}

/**
 * Ghi thêm các câu đã nói đạt (từ Shadowing) mà không đụng câu đang học, chế độ hay mốc thời gian của bài.
 * Bài chưa có tiến độ → bỏ qua (false).
 */
export function addSpoken(userId: number, source: string, idxs: number[]): boolean {
  const p = getProgress(userId, source);
  if (!p) return false;
  const spoken = new Set(p.spoken);
  for (const i of idxs) if (Number.isInteger(i) && i >= 0 && i < p.total) spoken.add(i);
  if (spoken.size > p.spoken.length)
    conn()
      .prepare("UPDATE progress SET spoken = ? WHERE user_id = ? AND source = ?")
      .run(JSON.stringify([...spoken].sort((a, b) => a - b)), userId, source);
  return true;
}

type ProgressRow = {
  source: string;
  title: string;
  idx: number;
  total: number;
  mode: Progress["mode"];
  dict_level: string;
  dict_done: string;
  seen: string;
  spoken: string;
  dict_pick: string;
  dict_round_at: number;
  dict_drafts: string;
  completed: number;
  dict_at: number;
  updated_at: number;
};

const toProgress = (r: ProgressRow): Progress => ({
  source: r.source,
  title: r.title,
  idx: r.idx,
  total: r.total,
  mode: r.mode,
  dictLevel: r.dict_level,
  dictDone: JSON.parse(r.dict_done),
  seen: JSON.parse(r.seen ?? "[]"),
  spoken: JSON.parse(r.spoken ?? "[]"),
  dictPick: JSON.parse(r.dict_pick ?? "[]"),
  dictRoundAt: r.dict_round_at ?? 0,
  dictDrafts: JSON.parse(r.dict_drafts ?? "{}"),
  completed: r.completed ?? 0,
  dictAt: r.dict_at || r.updated_at,
  updatedAt: r.updated_at,
});

export function getProgress(userId: number, source: string): Progress | null {
  const r = conn().prepare("SELECT * FROM progress WHERE user_id = ? AND source = ?").get(userId, source) as ProgressRow | undefined;
  return r ? toProgress(r) : null;
}

/** Mọi bài người này đã học, mới nhất trước */
export function listProgress(userId: number): Progress[] {
  return (conn().prepare("SELECT * FROM progress WHERE user_id = ? ORDER BY updated_at DESC").all(userId) as ProgressRow[]).map(toProgress);
}

/** Chỉ để chặn DB phình vô hạn — phải lớn hơn hẳn số bài của thư viện, không thì người học nhiều bị mất tiến độ bài cũ */
const MAX_PROGRESS = 5000;

/** Lưu tiến độ — cột completed không đổi ở đây (chỉ resetProgress tăng) */
export function saveProgress(userId: number, p: Omit<Progress, "updatedAt" | "completed" | "dictAt">) {
  const now = Date.now();
  const dictDone = JSON.stringify(p.dictDone);
  const dictDrafts = JSON.stringify(p.dictDrafts);
  // dict_at chỉ đổi khi phần Chính tả thực sự đổi; không đổi thì giữ mốc cũ (hàng cũ chưa có mốc → lấy updated_at cũ)
  conn()
    .prepare(
      `INSERT INTO progress (user_id, source, title, idx, total, mode, dict_level, dict_done, seen, spoken, dict_pick, dict_round_at, dict_drafts, dict_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT(user_id, source) DO UPDATE SET title = excluded.title, idx = excluded.idx, total = excluded.total,
         mode = excluded.mode, dict_level = excluded.dict_level, dict_done = excluded.dict_done, seen = excluded.seen, spoken = excluded.spoken,
         dict_pick = excluded.dict_pick, dict_round_at = excluded.dict_round_at,
         dict_drafts = excluded.dict_drafts,
         dict_at = CASE
           WHEN excluded.dict_done != progress.dict_done OR excluded.dict_drafts != progress.dict_drafts OR excluded.spoken != progress.spoken THEN ?
           WHEN progress.dict_at > 0 THEN progress.dict_at
           ELSE progress.updated_at END,
         updated_at = excluded.updated_at`,
    )
    .run(
      userId, p.source, p.title, p.idx, p.total, p.mode, p.dictLevel, dictDone, JSON.stringify(p.seen), JSON.stringify(p.spoken), JSON.stringify(p.dictPick),
      p.dictRoundAt, dictDrafts, dictDone !== "{}" || dictDrafts !== "{}" ? now : 0, now, now,
    );
  // Chỉ giữ MAX_PROGRESS bài học gần nhất / người (không giới hạn thì DB phình mãi)
  conn()
    .prepare(
      `DELETE FROM progress WHERE user_id = ? AND source NOT IN
         (SELECT source FROM progress WHERE user_id = ? ORDER BY updated_at DESC LIMIT ?)`,
    )
    .run(userId, userId, MAX_PROGRESS);
}

/**
 * Tổng số câu đã chép chính tả — không tụt khi "Học lại từ đầu" / bị cắt bởi MAX_PROGRESS:
 * hợp của dict_points (giữ vĩnh viễn, câu được Exp) với tiến độ hiện tại (cả câu không được Exp, vd. đã xem hết từ / bài riêng).
 */
export function dictSentenceTotal(userId: number, progress: Progress[] = listProgress(userId)): number {
  const keys = new Set(
    (conn().prepare("SELECT source, idx FROM dict_points WHERE user_id = ?").all(userId) as { source: string; idx: number }[]).map(
      (r) => `${r.source}#${r.idx}`,
    ),
  );
  for (const p of progress) for (const k of Object.keys(p.dictDone)) keys.add(`${p.source}#${k}`);
  return keys.size;
}

export function deleteProgress(userId: number, source: string) {
  conn().prepare("DELETE FROM progress WHERE user_id = ? AND source = ?").run(userId, source);
}

/**
 * "Học lại từ đầu": xoá tiến độ lượt đang học. Đã học xong (lượt này hoặc trước đó) → giữ hàng với completed tăng
 * để danh sách bài vẫn hiện "Đã hoàn thành"; chưa xong lần nào → xoá hẳn như cũ.
 */
export function resetProgress(userId: number, source: string, finished: boolean) {
  const prev = getProgress(userId, source);
  const completed = (prev?.completed ?? 0) + (finished ? 1 : 0);
  if (!prev || !completed) return deleteProgress(userId, source);
  conn()
    .prepare(
      `UPDATE progress SET idx = 0, dict_done = '{}', seen = '[]', spoken = '[]', dict_pick = '[]', dict_round_at = 0, dict_drafts = '{}',
         completed = ?, updated_at = ? WHERE user_id = ? AND source = ?`,
    )
    .run(completed, Date.now(), userId, source);
}

// ---- Thời gian học ----

/** Tổng số giây đã học bài này */
export function getStudyTime(userId: number, source: string): number {
  const r = conn().prepare("SELECT seconds FROM study_time WHERE user_id = ? AND source = ?").get(userId, source) as { seconds: number } | undefined;
  return r?.seconds ?? 0;
}

/** Cộng thêm thời gian học → tổng mới */
export function addStudyTime(userId: number, source: string, seconds: number): number {
  conn()
    .prepare(
      `INSERT INTO study_time (user_id, source, seconds, updated_at) VALUES (?, ?, ?, ?)
       ON CONFLICT(user_id, source) DO UPDATE SET seconds = seconds + excluded.seconds, updated_at = excluded.updated_at`,
    )
    .run(userId, source, seconds, Date.now());
  return getStudyTime(userId, source);
}

// ---- Điểm chính tả ----

/** total: Exp đang có (đã trừ Exp mua bài) · earned: tổng Exp kiếm được (xếp hạng) · today: kiếm được hôm nay, theo giờ máy người học */
export type Points = { total: number; earned: number; today: number };

/**
 * Kiếm được = các câu chính tả đúng + bài ngữ pháp đạt − điểm trừ khi xem từ; đang có = kiếm được − Exp đã trả để mở bài.
 * tzOffset: phút, như Date.getTimezoneOffset() (VN = -420)
 */
export function getPoints(userId: number, tzOffset = 0, now = Date.now()): Points {
  const dayStart = Date.parse(new Date(now - tzOffset * 60_000).toISOString().slice(0, 10)) + tzOffset * 60_000;
  const r = conn()
    .prepare(
      `SELECT COALESCE(SUM(pts), 0) AS earned, COALESCE(SUM(CASE WHEN at >= ? THEN pts END), 0) AS today FROM (
         SELECT pts, at FROM dict_points WHERE user_id = ?
         UNION ALL SELECT -n * pts, at FROM dict_hints WHERE user_id = ?
         UNION ALL SELECT pts, pts_at FROM grammar_progress WHERE user_id = ? AND pts > 0
       )`,
    )
    .get(dayStart, userId, userId, userId) as { earned: number; today: number };
  const { spent } = conn().prepare("SELECT COALESCE(SUM(cost), 0) AS spent FROM lesson_unlocks WHERE user_id = ? AND kind = 'buy'").get(userId) as { spent: number };
  return { total: r.earned - spent, earned: r.earned, today: r.today };
}

/**
 * Exp theo tuần (thứ Hai → Chủ nhật, theo giờ máy người học) của `weeks` tuần gần nhất, cũ → mới; phần tử cuối = tuần này.
 * Cùng nguồn điểm với getPoints().earned (chính tả − xem từ + ngữ pháp).
 */
export function weeklyPoints(userId: number, tzOffset = 0, weeks = 8, now = Date.now()): number[] {
  const local = new Date(now - tzOffset * 60_000);
  const daysSinceMonday = (local.getUTCDay() + 6) % 7;
  const thisWeek = Date.parse(local.toISOString().slice(0, 10)) - daysSinceMonday * 86_400_000 + tzOffset * 60_000;
  const start = thisWeek - (weeks - 1) * 7 * 86_400_000;
  const rows = conn()
    .prepare(
      `SELECT pts, at FROM dict_points WHERE user_id = ? AND at >= ?
       UNION ALL SELECT -n * pts, at FROM dict_hints WHERE user_id = ? AND at >= ?
       UNION ALL SELECT pts, pts_at FROM grammar_progress WHERE user_id = ? AND pts > 0 AND pts_at >= ?`,
    )
    .all(userId, start, userId, start, userId, start) as { pts: number; at: number }[];
  const out = Array<number>(weeks).fill(0);
  for (const r of rows) {
    const i = Math.floor((r.at - start) / (7 * 86_400_000));
    if (i >= 0 && i < weeks) out[i] += r.pts;
  }
  return out;
}

export type LeaderboardEntry = { rank: number; id: number; name: string; total: number };
/** top: những người đứng đầu · me.rank: null = chưa có hạng (điểm ≤ 0) · players: số người có hạng */
export type Leaderboard = { top: LeaderboardEntry[]; me: { rank: number | null; total: number }; players: number };

const LEADERBOARD_TTL_MS = 15_000;
let leaderboardCache: { rows: LeaderboardEntry[]; byUser: Map<number, LeaderboardEntry>; exp: number } | null = null;

function readLeaderboardSnapshot(now = Date.now()) {
  if (leaderboardCache && leaderboardCache.exp > now) return leaderboardCache;
  const rows = conn()
    .prepare(
      `SELECT RANK() OVER (ORDER BY t.total DESC) AS rank, u.id, u.name, t.total FROM (
         SELECT user_id, SUM(pts) AS total FROM (
           SELECT user_id, pts FROM dict_points
           UNION ALL SELECT user_id, -n * pts FROM dict_hints
           UNION ALL SELECT user_id, pts FROM grammar_progress
         ) GROUP BY user_id -- xếp theo Exp kiếm được: tiền mở bài không trừ hạng
       ) t JOIN users u ON u.id = t.user_id
       WHERE t.total > 0 AND u.role != 'admin' -- admin không lên bảng
       ORDER BY t.total DESC, u.id`,
    )
    .all() as LeaderboardEntry[];
  const byUser = new Map<number, LeaderboardEntry>(rows.map((r) => [r.id, r]));
  leaderboardCache = { rows, byUser, exp: now + LEADERBOARD_TTL_MS };
  return leaderboardCache;
}

/** Tìm hạng tức thì của 1 mức điểm trên mảng giảm dần `rows` (O(log N)) */
function rankForTotal(rows: LeaderboardEntry[], total: number): number {
  let lo = 0;
  let hi = rows.length;
  while (lo < hi) {
    const mid = (lo + hi) >>> 1;
    if (rows[mid].total > total) lo = mid + 1;
    else hi = mid;
  }
  return lo + 1;
}

/** "Lan Nguyễn" → "Lan": chỉ từ đầu của tên; ai đặt tên bằng email thì bỏ từ @ trở đi */
const shortName = (name: string) => name.trim().split(/[\s@]+/).find(Boolean) ?? "?";

/**
 * Bảng xếp hạng theo Exp kiếm được (getPoints().earned — mua bài không tụt hạng): chỉ người có điểm > 0, không tính admin (me.rank = null), bằng điểm thì cùng hạng.
 * Danh sách top được cache 15 giây trong RAM để tránh quét toàn bảng dưới tải cao; riêng điểm & hạng của user đang xem
 * luôn đọc tức thì theo index. Không có email; tên người khác chỉ còn từ đầu (shortName), trừ khi fullNames (chỉ dùng ở trang admin).
 * Khách (userId ≤ 0) không nhận danh sách: chính sách bảo mật hứa tên và điểm chỉ người đăng nhập thấy.
 */
export function getLeaderboard(userId: number, limit = 10, fullNames = false): Leaderboard {
  const snap = readLeaderboardSnapshot();
  const top = snap.rows.slice(0, limit).map((r) => (fullNames || r.id === userId ? r : { ...r, name: shortName(r.name) }));
  if (userId <= 0) {
    return { top: [], me: { rank: null, total: 0 }, players: snap.rows.length };
  }
  const myTotal = getPoints(userId).earned;
  const cachedMine = snap.byUser.get(userId);
  if (myTotal <= 0 || (!cachedMine && getUserById(userId)?.role === "admin")) {
    return { top, me: { rank: null, total: myTotal }, players: snap.rows.length };
  }
  const rank = cachedMine && cachedMine.total === myTotal ? cachedMine.rank : rankForTotal(snap.rows, myTotal);
  return { top, me: { rank, total: myTotal }, players: snap.rows.length };
}

/** Các câu của 1 bài đã tính đủ điểm */
export function getPointIdx(userId: number, source: string): number[] {
  return (conn().prepare("SELECT idx FROM dict_points WHERE user_id = ? AND source = ? AND open = 0 ORDER BY idx").all(userId, source) as { idx: number }[]).map(
    (r) => r.idx,
  );
}

/** Các câu của 1 bài mới được điểm một phần: câu → số điểm đã cộng */
export function getOpenPoints(userId: number, source: string): Record<number, number> {
  const rows = conn().prepare("SELECT idx, pts FROM dict_points WHERE user_id = ? AND source = ? AND open = 1").all(userId, source) as { idx: number; pts: number }[];
  return Object.fromEntries(rows.map((r) => [r.idx, r.pts]));
}

/** Các câu của 1 bài mới được điểm một phần: câu → số từ đúng đã tính điểm */
export function getOpenWords(userId: number, source: string): Record<number, number> {
  const rows = conn()
    .prepare("SELECT idx, CASE WHEN words > 0 THEN words ELSE pts END AS words FROM dict_points WHERE user_id = ? AND source = ? AND open = 1")
    .all(userId, source) as { idx: number; words: number }[];
  return Object.fromEntries(rows.map((r) => [r.idx, r.words]));
}

/** Chuỗi từ đúng liên tiếp hiện tại của người học */
export function getDictStreak(userId: number): number {
  const r = conn().prepare("SELECT dict_streak FROM users WHERE id = ?").get(userId) as { dict_streak: number } | undefined;
  return r?.dict_streak ?? 0;
}

/** Đứt chuỗi từ đúng liên tiếp (khi bấm Kiểm tra còn sai hoặc bỏ dở từ sai sang ô/câu khác) */
export function resetDictStreak(userId: number) {
  conn().prepare("UPDATE users SET dict_streak = 0 WHERE id = ? AND dict_streak != 0").run(userId);
}

/** Số từ đã bấm xem của từng câu trong 1 bài (dùng để chặn kiếm lại điểm cho từ đã xem khi bấm "Làm lại") */
export function getHintedWords(userId: number, source: string): Record<number, number> {
  const rows = conn().prepare("SELECT idx, SUM(n) AS n FROM dict_hints WHERE user_id = ? AND source = ? GROUP BY idx").all(userId, source) as { idx: number; n: number }[];
  return Object.fromEntries(rows.map((r) => [r.idx, r.n]));
}

/** Điểm của lượt đang làm (để hiện lại khi mở lại bài): các câu được điểm + số từ đã xem của từng câu, tính từ lúc bắt đầu lượt */
export function getRoundPoints(userId: number, source: string, p: Progress): { dictRoundEarned: number[]; dictRoundPts: Record<number, number>; dictRoundSpent: Record<number, number> } {
  if (!p.dictRoundAt) return { dictRoundEarned: [], dictRoundPts: {}, dictRoundSpent: {} }; // lượt bắt đầu trước khi có dict_round_at
  const inRound = new Set(p.dictPick);
  const events = conn()
    .prepare("SELECT idx, SUM(pts) AS pts FROM dict_point_events WHERE user_id = ? AND source = ? AND at >= ? GROUP BY idx")
    .all(userId, source, p.dictRoundAt) as { idx: number; pts: number }[];
  const earned = events.length
    ? events
    : (conn().prepare("SELECT idx, pts FROM dict_points WHERE user_id = ? AND source = ? AND at >= ?").all(userId, source, p.dictRoundAt) as { idx: number; pts: number }[]);
  const spent = conn()
    .prepare("SELECT idx, SUM(n) AS n FROM dict_hints WHERE user_id = ? AND source = ? AND at >= ? GROUP BY idx")
    .all(userId, source, p.dictRoundAt) as { idx: number; n: number }[];
  return {
    dictRoundEarned: earned.flatMap((r) => (inRound.has(r.idx) ? [r.idx] : [])),
    dictRoundPts: Object.fromEntries(earned.flatMap((r) => (inRound.has(r.idx) ? [[r.idx, r.pts]] : []))),
    dictRoundSpent: Object.fromEntries(spent.flatMap((r) => (inRound.has(r.idx) ? [[r.idx, r.n]] : []))),
  };
}

/** Trần Exp chính tả. Người học chăm nhất tới 2026-12-31: 230 Exp / 10 phút, 2.249 Exp / ngày */
const EXP_PACE = [
  { ms: 10 * 60_000, max: 600 },
  { ms: 24 * 3600_000, max: 3000 },
];
/** Đã nhận Exp chính tả nhanh hơn người gõ thật (script chép hộ): không cộng thêm tới khi qua khoảng thời gian đó */
export function expTooFast(userId: number, now = Date.now()): boolean {
  const sum = conn().prepare("SELECT COALESCE(SUM(pts), 0) AS n FROM dict_point_events WHERE user_id = ? AND at > ?");
  return EXP_PACE.some((p) => (sum.get(userId, now - p.ms) as { n: number }).n >= p.max);
}

/**
 * Câu idx hiện có `correctWords` / `totalWords` từ đúng: chỉ phần từ đúng mới vượt mốc `words` đã ghi nhận mới được cộng điểm + nối chuỗi combo.
 * Gõ xoá gõ lại không tăng `words` nên không cộng thêm. Các từ đã bấm xem trước đó bị trừ khỏi trần điểm của câu nên "Làm lại" không kiếm lại được điểm của từ đã xem.
 * Nếu đang ở mức Dễ (`totalWords < sentenceMaxWords`), câu vẫn giữ `open = 1` để chuyển sang Khó vẫn kiếm được phần từ còn lại.
 * `clientStreak` (chuỗi phía client sau khi gõ) dùng để hạ chuỗi nếu phía client vừa đứt chuỗi, nhưng luôn bị chặn trên bởi `serverStreak`.
 */
export function awardDictWords(
  userId: number,
  source: string,
  idx: number,
  correctWords: number,
  totalWords: number,
  clientStreak?: number,
  tzOffset = 0,
  sentenceMaxWords = totalWords,
): Points & { awarded: boolean; streak: number; gain: number } {
  const db = conn();
  db.exec("BEGIN IMMEDIATE");
  try {
    const cur = db
      .prepare("SELECT pts, words, open FROM dict_points WHERE user_id = ? AND source = ? AND idx = ?")
      .get(userId, source, idx) as { pts: number; words: number; open: number } | undefined;
    const u = db.prepare("SELECT dict_streak FROM users WHERE id = ?").get(userId) as { dict_streak: number } | undefined;
    const serverStreak = u?.dict_streak ?? 0;
    const prevWords = cur ? (cur.words || cur.pts) : 0;
    const hinted = (
      db.prepare("SELECT COALESCE(SUM(n), 0) AS n FROM dict_hints WHERE user_id = ? AND source = ? AND idx = ?").get(userId, source, idx) as { n: number }
    ).n;
    const maxTotal = Math.max(totalWords, sentenceMaxWords);
    const levelCap = Math.max(prevWords, totalWords);
    const sentenceCap = Math.max(prevWords, maxTotal - hinted);
    const effectiveCorrect = Math.min(correctWords, levelCap, sentenceCap);
    if ((cur && !cur.open) || effectiveCorrect <= prevWords) {
      if (cur && cur.open && prevWords >= sentenceCap) {
        db.prepare("UPDATE dict_points SET open = 0 WHERE user_id = ? AND source = ? AND idx = ?").run(userId, source, idx);
      }
      db.exec("COMMIT");
      return { ...getPoints(userId, tzOffset), awarded: false, streak: serverStreak, gain: 0 };
    }
    const newWords = effectiveCorrect - prevWords;
    const baseStreak =
      typeof clientStreak === "number" && Number.isFinite(clientStreak)
        ? Math.max(0, Math.min(serverStreak, Math.floor(clientStreak) - newWords))
        : serverStreak;
    const gain = comboGain(baseStreak, newWords);
    const nextStreak = baseStreak + newWords;
    const nextPts = (cur?.pts ?? 0) + gain;
    const nextOpen = effectiveCorrect < sentenceCap ? 1 : 0;
    const now = Date.now();
    db.prepare(
      `INSERT INTO dict_points (user_id, source, idx, at, pts, words, open) VALUES (?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT (user_id, source, idx) DO UPDATE SET at = excluded.at, pts = excluded.pts, words = excluded.words, open = excluded.open`,
    ).run(userId, source, idx, now, nextPts, effectiveCorrect, nextOpen);
    db.prepare("INSERT INTO dict_point_events (user_id, source, idx, pts, at) VALUES (?, ?, ?, ?, ?)").run(userId, source, idx, gain, now);
    db.prepare("UPDATE users SET dict_streak = ? WHERE id = ?").run(nextStreak, userId);
    db.exec("COMMIT");
    return { ...getPoints(userId, tzOffset), awarded: true, streak: nextStreak, gain };
  } catch (e) {
    db.exec("ROLLBACK");
    throw e;
  }
}

/** Xem n từ của câu idx → các từ đó không được Exp nữa (không trừ điểm) và đứt chuỗi đúng liên tiếp về 0 */
export function chargeDictHints(userId: number, source: string, idx: number, n: number, tzOffset = 0): Points & { streak: number } {
  const db = conn();
  db.exec("BEGIN IMMEDIATE");
  try {
    db.prepare("INSERT INTO dict_hints (user_id, source, idx, n, at, pts) VALUES (?, ?, ?, ?, ?, 0)").run(userId, source, idx, n, Date.now());
    db.prepare("UPDATE users SET dict_streak = 0 WHERE id = ? AND dict_streak != 0").run(userId);
    db.exec("COMMIT");
  } catch (e) {
    db.exec("ROLLBACK");
    throw e;
  }
  return { ...getPoints(userId, tzOffset), streak: 0 };
}

// ---- Ngữ pháp tiếng Đức ----

export type GrammarProgress = { done: string[]; best: Record<string, { correct: number; total: number }> };

/** Bài ngữ pháp đã xong + lượt làm bài tập tốt nhất của từng bài */
export function getGrammarProgress(userId: number): GrammarProgress {
  const rows = conn().prepare("SELECT slug, done, best, total FROM grammar_progress WHERE user_id = ? ORDER BY at").all(userId) as {
    slug: string;
    done: number;
    best: number;
    total: number;
  }[];
  return {
    done: rows.filter((r) => r.done).map((r) => r.slug),
    best: Object.fromEntries(rows.filter((r) => r.total > 0).map((r) => [r.slug, { correct: r.best, total: r.total }])),
  };
}

/** Tự đánh dấu / bỏ đánh dấu đã học — không cộng Exp, không đổi Exp đã có */
export function setGrammarDone(userId: number, slugs: string[], done: boolean, now = Date.now()) {
  const stmt = conn().prepare(
    `INSERT INTO grammar_progress (user_id, slug, done, at) VALUES (?, ?, ?, ?)
     ON CONFLICT (user_id, slug) DO UPDATE SET done = excluded.done, at = excluded.at WHERE done != excluded.done`,
  );
  for (const slug of slugs) stmt.run(userId, slug, done ? 1 : 0, now);
}

/** Ghi 1 lượt làm bài tập (server đã chấm). Đạt → bài tự tính là xong; Exp chỉ cộng ở lần đạt đầu tiên. → số Exp vừa cộng */
export function recordGrammarQuiz(userId: number, slug: string, correct: number, total: number, now = Date.now()): number {
  const db = conn();
  const passed = isGrammarPass(correct, total);
  db.exec("BEGIN IMMEDIATE");
  try {
    const cur = db.prepare("SELECT best, total, pts FROM grammar_progress WHERE user_id = ? AND slug = ?").get(userId, slug) as
      | { best: number; total: number; pts: number }
      | undefined;
    const gain = passed && !cur?.pts ? correct * GRAMMAR_EXP_PER_ANSWER : 0;
    // Số câu của bài có thể đổi khi soạn thêm → so theo tỉ lệ đúng
    const better = !cur?.total || correct * cur.total >= cur.best * total;
    db.prepare(
      `INSERT INTO grammar_progress (user_id, slug, done, best, total, pts, pts_at, at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT (user_id, slug) DO UPDATE SET done = MAX(done, excluded.done), best = excluded.best, total = excluded.total,
         pts = pts + excluded.pts, pts_at = MAX(pts_at, excluded.pts_at), at = excluded.at`,
    ).run(userId, slug, passed ? 1 : 0, better ? correct : cur!.best, better ? total : cur!.total, gain, gain ? now : 0, now);
    db.exec("COMMIT");
    return gain;
  } catch (e) {
    db.exec("ROLLBACK");
    throw e;
  }
}

// ---- Thống kê học tập (màn Thống kê trên app) ----

export type Rate = { n: number; ok: number }; // ok = nhớ được (good / easy) trên n lần ôn
export type Stats = {
  dueToday: number; // mục tới hạn ôn
  streak: number; // số ngày liên tiếp có ôn (tính tới hôm nay, hoặc hôm qua nếu hôm nay chưa ôn)
  studiedToday: boolean; // hôm nay (giờ máy người học) đã có học chưa — chưa thì chuỗi ngày sắp đứt
  recall30: Rate & { duolingo: Rate; crazy: Rate }; // nhớ lại trong 30 ngày qua
  retention7: Rate; // lần ôn cách lần trước ≥ 7 ngày — còn nhớ không
  retention30: Rate; // … ≥ 30 ngày
  days: { day: string; reviews: number }[]; // 14 ngày gần nhất (theo giờ máy người học), cũ → mới
  mastery: Record<Mastery, number>;
  speaking: { reps: number; sentences: number; totalSentences: number }; // lượt nói (Luyện câu ⭐) · số câu đã luyện / có
  forgotten: { id: number; word: string; meaning: string; lapses: number }[]; // hay quên nhất
  points: Points; // điểm chính tả
  activity: Activity; // lịch ngày đã học + số liệu cho cột mốc
};

/** Hoạt động của 1 ngày: Exp kiếm được (chính tả, ngữ pháp) + số lượt ôn / học từ + số câu nói theo Shadowing */
export type DayActivity = { day: string; exp: number; reviews: number; spoken?: number };
export type Activity = {
  calendar: DayActivity[]; // các ngày có học trong 53 tuần gần nhất (cũ → mới) — client tự dựng lưới, ngày trống không gửi
  activeDays: number; // tổng số ngày đã học
  bestStreak: number; // chuỗi ngày học dài nhất từ trước tới nay
  typedWords: number; // tổng số từ đã gõ đúng khi chép chính tả (mỗi từ của câu tính 1 lần, giữ vĩnh viễn)
};

const rate = (rows: { grade: string }[]): Rate => ({ n: rows.length, ok: rows.filter((r) => r.grade === "good" || r.grade === "easy").length });

/**
 * Mọi ngày có học (giờ máy người học) → hoạt động ngày đó.
 * Ngày có học = ôn từ, học bộ từ, chép chính tả được điểm, đạt bài ngữ pháp mới, hoặc nói theo Shadowing ≥ 3 câu khác nhau (mỗi bản ghi ≥ 1,5 giây).
 * dict_point_events ghi từng lần được Exp; dict_points chỉ giữ lần cuối của mỗi câu nhưng có cả câu được điểm trước khi có bảng events.
 */
function studyDays(userId: number, tzOffset: number): Map<string, DayActivity> {
  const rows = conn()
    .prepare(
      `SELECT date((at - ? * 60000) / 1000, 'unixepoch') AS day, SUM(exp) AS exp, SUM(rev) AS reviews, SUM(spk) AS spoken FROM (
         SELECT at, 0 AS exp, 1 AS rev, 0 AS spk FROM review_events WHERE user_id = ?
         UNION ALL SELECT at, 0, 1, 0 FROM deck_learned WHERE user_id = ?
         UNION ALL SELECT at, 0, 0, 0 FROM dict_points WHERE user_id = ?
         UNION ALL SELECT at, pts, 0, 0 FROM dict_point_events WHERE user_id = ?
         UNION ALL SELECT pts_at, pts, 0, 0 FROM grammar_progress WHERE user_id = ? AND pts > 0
         UNION ALL SELECT MIN(at) AS at, 0, 0, COUNT(DISTINCT source || ':' || idx) FROM shadow_events
           WHERE user_id = ? AND duration_ms >= ?
           GROUP BY date((at - ? * 60000) / 1000, 'unixepoch')
           HAVING COUNT(DISTINCT source || ':' || idx) >= 3
       ) GROUP BY day ORDER BY day`,
    )
    .all(tzOffset, userId, userId, userId, userId, userId, userId, SHADOW_MIN_DURATION_MS, tzOffset) as DayActivity[];
  return new Map(rows.map((r) => [r.day, r]));
}

const dayKey = (ms: number, tzOffset: number) => new Date(ms - tzOffset * 60_000).toISOString().slice(0, 10);

/** Ghi nhận 1 câu đã ghi âm Shadowing (≥ 1,5 giây) và trả về chuỗi ngày học hiện tại + số câu đã nói theo hôm nay */
export function recordShadowSentence(
  userId: number,
  source: string,
  idx: number,
  durationMs: number,
  tzOffset = 0,
  now = Date.now(),
): { dayStreak: number; studiedToday: boolean; todaySpoken: number } {
  const db = conn();
  if (durationMs >= SHADOW_MIN_DURATION_MS) {
    db.prepare("INSERT INTO shadow_events (user_id, source, idx, duration_ms, at) VALUES (?, ?, ?, ?, ?)").run(
      userId,
      source,
      idx,
      Math.min(durationMs, 600_000),
      now,
    );
  }
  const today = dayKey(now, tzOffset);
  const { n: todaySpoken } = db
    .prepare(
      `SELECT COUNT(DISTINCT source || ':' || idx) AS n FROM shadow_events
       WHERE user_id = ? AND duration_ms >= ? AND date((at - ? * 60000) / 1000, 'unixepoch') = ?`,
    )
    .get(userId, SHADOW_MIN_DURATION_MS, tzOffset, today) as { n: number };
  const { streak: dayStreak, studiedToday } = streakInfo(userId, tzOffset, now);
  return { dayStreak, studiedToday, todaySpoken };
}

const HEARD_AGAIN_MS = 6 * 3_600_000; // nghe lại câu đó trong chừng này → khỏi ghi thêm dòng

/**
 * Ghi giờ học khi lưu tiến độ (gọi trước saveProgress). `heard`: câu vừa nghe — cả câu cũ nghe lại, để ôn bài cũ vẫn tính cho hôm nay.
 * `dictDone`: kết quả chính tả client gửi (luôn gửi cả bài) → chỉ ghi câu mới hoặc có kết quả khác bản đã lưu `prevDone`.
 */
export function recordStudyEvents(
  userId: number,
  source: string,
  heard: number[],
  dictDone: Record<string, DictResult>,
  prevDone: Record<string, DictResult> = {},
  now = Date.now(),
) {
  const db = conn();
  const add = db.prepare("INSERT INTO study_events (user_id, source, idx, kind, correct, at) VALUES (?, ?, ?, ?, ?, ?)");
  const recent = db.prepare("SELECT 1 FROM study_events WHERE user_id = ? AND at > ? AND source = ? AND idx = ? AND kind = 'heard' LIMIT 1");
  // Một giao dịch cho cả lượt: ghi từng dòng riêng thì vài nghìn câu làm cả server đứng nhiều giây
  db.exec("BEGIN IMMEDIATE");
  try {
    for (const i of new Set(heard)) if (!recent.get(userId, now - HEARD_AGAIN_MS, source, i)) add.run(userId, source, i, "heard", 0, now);
    for (const [k, r] of Object.entries(dictDone)) {
      const old = prevDone[k];
      if (r.correct > 0 && (old?.correct !== r.correct || old.total !== r.total)) add.run(userId, source, Number(k), "dict", r.correct, now);
    }
    db.exec("COMMIT");
  } catch (e) {
    db.exec("ROLLBACK");
    throw e;
  }
}

export type TodayStudy = { shadow: number; dictSentences: number; dictWords: number };

/** Hôm nay (theo giờ máy người học): số câu Shadowing khác nhau đã nghe hoặc đã ghi âm · số câu và số từ chính tả chép đúng */
export function todayStudy(userId: number, tzOffset: number, now = Date.now()): TodayStudy {
  const dayStart = Date.parse(dayKey(now, tzOffset)) + tzOffset * 60_000;
  const db = conn();
  const { shadow } = db
    .prepare(
      `SELECT COUNT(*) AS shadow FROM (
         SELECT source, idx FROM shadow_events WHERE user_id = ? AND at >= ? AND duration_ms >= ?
         UNION SELECT source, idx FROM study_events WHERE user_id = ? AND at >= ? AND kind = 'heard')`,
    )
    .get(userId, dayStart, SHADOW_MIN_DURATION_MS, userId, dayStart) as { shadow: number };
  const dict = db
    .prepare(
      `SELECT COUNT(*) AS n, COALESCE(SUM(c), 0) AS words FROM (
         SELECT MAX(correct) AS c FROM study_events WHERE user_id = ? AND at >= ? AND kind = 'dict' GROUP BY source, idx)`,
    )
    .get(userId, dayStart) as { n: number; words: number };
  return { shadow, dictSentences: dict.n, dictWords: dict.words };
}

/** Chuỗi hiện tại (tính tới hôm nay, hoặc hôm qua nếu hôm nay chưa học) + hôm nay đã học chưa */
function currentStreak(days: Map<string, unknown>, tzOffset: number, now: number): { streak: number; studiedToday: boolean } {
  const studiedToday = days.has(dayKey(now, tzOffset));
  let streak = 0;
  for (let i = studiedToday ? 0 : 1; days.has(dayKey(now - i * DAY, tzOffset)); i++) streak++;
  return { streak, studiedToday };
}

/**
 * Chuỗi ngày học + hôm nay đã học chưa. Lấy mọi ngày có học (không giới hạn 90 ngày) để chuỗi dài không bị cắt.
 * Nhẹ hơn getStats — dùng cho chuông nhắc nhở.
 */
export function streakInfo(userId: number, tzOffset: number, now = Date.now()): { streak: number; studiedToday: boolean } {
  return currentStreak(studyDays(userId, tzOffset), tzOffset, now);
}

/** Lịch ngày đã học (53 tuần) + chuỗi dài nhất + số từ đã gõ đúng */
function activityOf(userId: number, days: Map<string, DayActivity>, tzOffset: number, now: number): Activity {
  const from = dayKey(now - 53 * 7 * DAY, tzOffset);
  let bestStreak = 0;
  let run = 0;
  let prev = "";
  for (const day of days.keys()) {
    // Ngày trước đó đúng 1 ngày → nối chuỗi (so chuỗi ngày UTC: các khoá đã là ngày địa phương dạng YYYY-MM-DD)
    run = prev && Date.parse(day) - Date.parse(prev) === DAY ? run + 1 : 1;
    bestStreak = Math.max(bestStreak, run);
    prev = day;
  }
  const typed = conn()
    .prepare("SELECT COALESCE(SUM(CASE WHEN words > 0 THEN words ELSE pts END), 0) AS n FROM dict_points WHERE user_id = ?")
    .get(userId) as { n: number };
  return {
    calendar: [...days.values()].filter((d) => d.day >= from),
    activeDays: days.size,
    bestStreak,
    typedWords: typed.n,
  };
}

/** tzOffset: phút, như Date.getTimezoneOffset() của máy người học (VN = -420) — để chia ngày đúng giờ địa phương */
export function getStats(userId: number, tzOffset: number, now = Date.now()): Stats {
  const dayOf = (ms: number) => new Date(ms - tzOffset * 60_000).toISOString().slice(0, 10);
  const events = conn()
    .prepare("SELECT at, grade, mode, exercise, gap_days FROM review_events WHERE user_id = ? AND at >= ?")
    .all(userId, now - 90 * DAY) as { at: number; grade: Grade; mode: string; exercise: string; gap_days: number | null }[];

  // Tỉ lệ nhớ lại không tính lượt Luyện to (nghe mẫu rồi nói theo, không phải tự nhớ ra)
  const recalls = events.filter((e) => e.exercise !== "shadow");
  const last30 = recalls.filter((e) => e.at >= now - 30 * DAY);
  const counts = new Map<string, number>();
  for (const e of events) counts.set(dayOf(e.at), (counts.get(dayOf(e.at)) ?? 0) + 1);
  const days = Array.from({ length: 14 }, (_, i) => {
    const day = dayOf(now - (13 - i) * DAY);
    return { day, reviews: counts.get(day) ?? 0 };
  });
  // Chuỗi ngày: hôm nay chưa ôn thì vẫn giữ chuỗi tới hôm qua.
  // Lấy mọi ngày có học (không chỉ 90 ngày như trên) để chuỗi dài hơn 90 ngày không bị cắt.
  // Ngày có học = ôn từ, học bộ từ hoặc chép chính tả được điểm — cùng nguồn với "+N Exp" ở TodayStrip
  const studied = studyDays(userId, tzOffset);
  const { streak, studiedToday } = currentStreak(studied, tzOffset, now);

  const words = listVocab(userId);
  const mastery: Record<Mastery, number> = { saved: 0, learning: 0, active: 0, mastered: 0 };
  for (const v of words) mastery[v.mastery]++;
  const sp = conn()
    .prepare("SELECT COALESCE(SUM(reps), 0) AS reps, COUNT(*) AS n FROM crazy_reps WHERE user_id = ? AND source LIKE '/vocab/%'")
    .get(userId) as { reps: number; n: number };

  return {
    dueToday: words.filter((v) => isDue(v, now)).length,
    streak,
    studiedToday,
    recall30: { ...rate(last30), duolingo: rate(last30.filter((e) => e.mode === "duolingo")), crazy: rate(last30.filter((e) => e.mode === "crazy")) },
    retention7: rate(recalls.filter((e) => (e.gap_days ?? 0) >= 7)),
    retention30: rate(recalls.filter((e) => (e.gap_days ?? 0) >= 30)),
    days,
    mastery,
    speaking: { reps: sp.reps, sentences: sp.n, totalSentences: listStarred(userId).length },
    forgotten: words
      .filter((v) => v.lapses > 0)
      .sort((a, b) => b.lapses - a.lapses)
      .slice(0, 5)
      .map((v) => ({ id: v.id, word: v.word, meaning: v.meaning, lapses: v.lapses })),
    points: getPoints(userId, tzOffset, now),
    activity: activityOf(userId, studied, tzOffset, now),
  };
}

// ---- Lái xe / Leben in Deutschland: tiến độ trả lời ----

export type QuizModule = "fuehrerschein" | "lid";
export const QUIZ_MODULES: readonly QuizModule[] = ["fuehrerschein", "lid"];
export type QuizStat = { correct: number; wrong: number; lastOk: boolean };

/** Ghi 1 lần trả lời (nhiều câu một lúc, vd. nộp bài thi thử) */
export function recordQuizAnswers(userId: number, module: QuizModule, answers: { qid: string; ok: boolean }[]) {
  const db = conn();
  const upsert = db.prepare(
    `INSERT INTO quiz_answers (user_id, module, qid, correct, wrong, last_ok, at) VALUES (?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT (user_id, module, qid) DO UPDATE SET
       correct = correct + excluded.correct, wrong = wrong + excluded.wrong, last_ok = excluded.last_ok, at = excluded.at`,
  );
  const now = Date.now();
  db.exec("BEGIN IMMEDIATE");
  try {
    for (const a of answers) upsert.run(userId, module, a.qid, a.ok ? 1 : 0, a.ok ? 0 : 1, a.ok ? 1 : 0, now);
    db.exec("COMMIT");
  } catch (e) {
    db.exec("ROLLBACK");
    throw e;
  }
}

/** Kết quả từng câu đã trả lời: qid → thống kê */
export function quizStats(userId: number, module: QuizModule): Record<string, QuizStat> {
  const rows = conn()
    .prepare("SELECT qid, correct, wrong, last_ok FROM quiz_answers WHERE user_id = ? AND module = ?")
    .all(userId, module) as { qid: string; correct: number; wrong: number; last_ok: number }[];
  return Object.fromEntries(rows.map((r) => [r.qid, { correct: r.correct, wrong: r.wrong, lastOk: !!r.last_ok }]));
}

/** Kết quả từng câu (như quizStats) + lần trả lời gần nhất (ms) — 1 truy vấn, để biết chương / bộ câu nào đang học gần đây nhất */
export function quizProgress(userId: number, module: QuizModule): { stats: Record<string, QuizStat>; at: Map<string, number> } {
  const rows = conn()
    .prepare("SELECT qid, correct, wrong, last_ok, at FROM quiz_answers WHERE user_id = ? AND module = ?")
    .all(userId, module) as { qid: string; correct: number; wrong: number; last_ok: number; at: number }[];
  return {
    stats: Object.fromEntries(rows.map((r) => [r.qid, { correct: r.correct, wrong: r.wrong, lastOk: !!r.last_ok }])),
    at: new Map(rows.map((r) => [r.qid, r.at])),
  };
}

/** Đã từng học gì chưa (bài video, sổ từ, bộ từ, Lái xe, LiD) — phân biệt "chưa bắt đầu" với "xong hết" */
export function hasLearned(userId: number): boolean {
  return !!conn()
    .prepare(
      `SELECT EXISTS (SELECT 1 FROM progress WHERE user_id = ?) OR EXISTS (SELECT 1 FROM vocab WHERE user_id = ?)
          OR EXISTS (SELECT 1 FROM deck_learned WHERE user_id = ?) OR EXISTS (SELECT 1 FROM quiz_answers WHERE user_id = ?)
          OR EXISTS (SELECT 1 FROM grammar_progress WHERE user_id = ?) AS v`,
    )
    .get(userId, userId, userId, userId, userId)!.v;
}

/** Xoá tiến độ của 1 phần (bắt đầu lại từ đầu) · all: xoá cả câu đánh dấu và lịch sử thi */
export function resetQuiz(userId: number, module: QuizModule, all = false) {
  conn().prepare("DELETE FROM quiz_answers WHERE user_id = ? AND module = ?").run(userId, module);
  if (!all) return;
  conn().prepare("DELETE FROM quiz_bookmarks WHERE user_id = ? AND module = ?").run(userId, module);
  conn().prepare("DELETE FROM quiz_exams WHERE user_id = ? AND module = ?").run(userId, module);
}

/** Lựa chọn học đã lưu trên tài khoản (hạng bằng / bang), chưa có → null */
export function getQuizPref(userId: number, module: QuizModule, key: string): string | null {
  const r = conn().prepare("SELECT value FROM quiz_prefs WHERE user_id = ? AND module = ? AND key = ?").get(userId, module, key) as { value: string } | undefined;
  return r?.value ?? null;
}

export function setQuizPref(userId: number, module: QuizModule, key: string, value: string) {
  conn()
    .prepare("INSERT INTO quiz_prefs (user_id, module, key, value, at) VALUES (?, ?, ?, ?, ?) ON CONFLICT (user_id, module, key) DO UPDATE SET value = excluded.value, at = excluded.at")
    .run(userId, module, key, value, Date.now());
}

/** Mục tiêu Exp mỗi ngày (khối "Hôm nay" ở trang chủ) — lưu trong quiz_prefs, module "home" */
export const DAILY_GOALS = [20, 50, 100] as const;
export const DEFAULT_DAILY_GOAL = 50;
export function getDailyGoal(userId: number): number {
  const r = conn().prepare("SELECT value FROM quiz_prefs WHERE user_id = ? AND module = 'home' AND key = 'goal_exp'").get(userId) as { value: string } | undefined;
  const n = Number(r?.value);
  return (DAILY_GOALS as readonly number[]).includes(n) ? n : DEFAULT_DAILY_GOAL;
}
export function setDailyGoal(userId: number, goal: number) {
  if (!(DAILY_GOALS as readonly number[]).includes(goal)) return;
  conn()
    .prepare(
      "INSERT INTO quiz_prefs (user_id, module, key, value, at) VALUES (?, 'home', 'goal_exp', ?, ?) ON CONFLICT (user_id, module, key) DO UPDATE SET value = excluded.value, at = excluded.at",
    )
    .run(userId, String(goal), Date.now());
}

/** Tự lưu từ vừa tra (bấm vào từ trong bài học) vào sổ từ vựng — cài đặt cá nhân, mặc định tắt; lưu trong quiz_prefs, module "vocab" */
export function getVocabAutoSave(userId: number): boolean {
  const r = conn().prepare("SELECT value FROM quiz_prefs WHERE user_id = ? AND module = 'vocab' AND key = 'auto_save'").get(userId) as { value: string } | undefined;
  return r?.value === "1";
}
export function setVocabAutoSave(userId: number, on: boolean) {
  conn()
    .prepare(
      "INSERT INTO quiz_prefs (user_id, module, key, value, at) VALUES (?, 'vocab', 'auto_save', ?, ?) ON CONFLICT (user_id, module, key) DO UPDATE SET value = excluded.value, at = excluded.at",
    )
    .run(userId, on ? "1" : "0", Date.now());
}

/** Câu đã đánh dấu (mới nhất trước) */
export function quizBookmarks(userId: number, module: QuizModule): string[] {
  const rows = conn().prepare("SELECT qid FROM quiz_bookmarks WHERE user_id = ? AND module = ? ORDER BY at DESC").all(userId, module) as { qid: string }[];
  return rows.map((r) => r.qid);
}

export function setQuizBookmark(userId: number, module: QuizModule, qid: string, on: boolean) {
  if (on) conn().prepare("INSERT OR IGNORE INTO quiz_bookmarks (user_id, module, qid, at) VALUES (?, ?, ?, ?)").run(userId, module, qid, Date.now());
  else conn().prepare("DELETE FROM quiz_bookmarks WHERE user_id = ? AND module = ? AND qid = ?").run(userId, module, qid);
}

export type QuizExamInput = {
  kind: "random" | "bogen";
  ref: string;
  cls: string;
  correct: number;
  total: number;
  errorPoints: number;
  maxErrorPoints: number;
  passed: boolean;
  failReason: string | null;
  durationS: number;
  answers: { qid: string; picked: string[]; order: number[] }[];
};

type ExamRow = {
  id: number;
  kind: "random" | "bogen";
  ref: string;
  license_class: string;
  correct: number;
  total: number;
  error_points: number;
  max_error_points: number;
  passed: number;
  fail_reason: string | null;
  duration_s: number;
  answers: string;
  at: number;
};

const examFromRow = (r: ExamRow) => ({
  id: r.id,
  kind: r.kind,
  ref: r.ref,
  cls: r.license_class,
  correct: r.correct,
  total: r.total,
  errorPoints: r.error_points,
  maxErrorPoints: r.max_error_points,
  passed: !!r.passed,
  failReason: r.fail_reason as "tooManyErrors" | "twoFivePointErrors" | null,
  durationS: r.duration_s,
  at: r.at,
});

/** Lưu 1 bài thi (đã chấm ở server) + ghi kết quả từng câu đã làm vào tiến độ. Trả về id bài */
export function recordQuizExam(userId: number, module: QuizModule, e: QuizExamInput, results: { qid: string; ok: boolean }[]): number {
  const db = conn();
  const answersJson = JSON.stringify(e.answers);
  // Gửi lại cùng một bài (app gửi lại sau lỗi mạng / 5xx, web bấm "Thử lại") → trả bài đã lưu, không tạo bản trùng
  const dup = db
    .prepare("SELECT id FROM quiz_exams WHERE user_id = ? AND module = ? AND answers = ? AND at > ? ORDER BY id DESC LIMIT 1")
    .get(userId, module, answersJson, Date.now() - 6 * 3600_000) as { id: number } | undefined;
  if (dup) return dup.id;
  let id: number;
  db.exec("BEGIN IMMEDIATE");
  try {
    id = Number(
      db
        .prepare(
          `INSERT INTO quiz_exams (user_id, module, kind, ref, license_class, correct, total, error_points, max_error_points, passed, fail_reason, duration_s, answers, at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        )
        .run(userId, module, e.kind, e.ref, e.cls, e.correct, e.total, e.errorPoints, e.maxErrorPoints, e.passed ? 1 : 0, e.failReason, e.durationS, answersJson, Date.now()).lastInsertRowid,
    );
    db.prepare(
      `DELETE FROM quiz_exams WHERE user_id = ? AND module = ? AND id NOT IN (SELECT id FROM quiz_exams WHERE user_id = ? AND module = ? ORDER BY at DESC, id DESC LIMIT 100)`,
    ).run(userId, module, userId, module);
    db.exec("COMMIT");
  } catch (err) {
    db.exec("ROLLBACK");
    throw err;
  }
  // Bài thi đã lưu chắc chắn; tiến độ từng câu ghi sau (recordQuizAnswers tự mở transaction riêng)
  if (results.length) recordQuizAnswers(userId, module, results);
  return id;
}

/** Lịch sử thi (mới nhất trước) */
export function listQuizExams(userId: number, module: QuizModule, limit = 100) {
  const rows = conn()
    .prepare("SELECT * FROM quiz_exams WHERE user_id = ? AND module = ? ORDER BY at DESC, id DESC LIMIT ?")
    .all(userId, module, limit) as ExamRow[];
  return rows.map(examFromRow);
}

/** 1 bài thi kèm câu trả lời (để xem lại) */
export function getQuizExam(userId: number, module: QuizModule, id: number) {
  const r = conn().prepare("SELECT * FROM quiz_exams WHERE user_id = ? AND module = ? AND id = ?").get(userId, module, id) as ExamRow | undefined;
  if (!r) return null;
  let answers: QuizExamInput["answers"] = [];
  try {
    answers = JSON.parse(r.answers);
  } catch {}
  return { ...examFromRow(r), answers };
}

/** Đề mẫu: 3 lần làm gần nhất (mới trước) + đã từng đậu chưa · số đề → kết quả */
export function bogenProgress(userId: number, module: QuizModule): Record<string, { last: boolean[]; everPassed: boolean }> {
  const rows = conn()
    .prepare("SELECT ref, passed FROM quiz_exams WHERE user_id = ? AND module = ? AND kind = 'bogen' ORDER BY at DESC, id DESC")
    .all(userId, module) as { ref: string; passed: number }[];
  const out: Record<string, { last: boolean[]; everPassed: boolean }> = {};
  for (const r of rows) {
    const p = (out[r.ref] ??= { last: [], everPassed: false });
    if (p.last.length < 3) p.last.push(!!r.passed);
    if (r.passed) p.everPassed = true;
  }
  return out;
}

// ---- Admin: quản lý người dùng ----

/** Mốc hoạt động gần nhất (ms) của 1 người = lần ghi dữ liệu học mới nhất ở mọi bảng (không có bảng nhật ký đăng nhập) */
const LAST_ACTIVE_SQL = `(SELECT MAX(t) FROM (
  SELECT MAX(updated_at) AS t FROM progress WHERE user_id = u.id
  UNION ALL SELECT MAX(at) FROM review_events WHERE user_id = u.id
  UNION ALL SELECT MAX(at) FROM dict_points WHERE user_id = u.id
  UNION ALL SELECT MAX(at) FROM shadow_events WHERE user_id = u.id
  UNION ALL SELECT MAX(at) FROM deck_learned WHERE user_id = u.id
  UNION ALL SELECT MAX(at) FROM quiz_answers WHERE user_id = u.id
  UNION ALL SELECT MAX(at) FROM quiz_exams WHERE user_id = u.id
  UNION ALL SELECT MAX(at) FROM grammar_progress WHERE user_id = u.id
  UNION ALL SELECT MAX(updated_at) FROM crazy_reps WHERE user_id = u.id
))`;

const ACTIVE_LEARNERS_TTL = 10 * 60_000;
let activeLearnersCache: { n: number; at: number } | null = null;

/** Số tài khoản có học trong 7 ngày qua (cùng cách tính với trang admin) — hiện ở chân trang mọi trang nên nhớ đệm 10 phút */
export function activeLearners7d(): number {
  const now = Date.now();
  if (activeLearnersCache && now - activeLearnersCache.at < ACTIVE_LEARNERS_TTL) return activeLearnersCache.n;
  const { n } = conn()
    .prepare(`SELECT COUNT(*) AS n FROM users u WHERE ${LAST_ACTIVE_SQL} >= ?`)
    .get(now - 7 * 86_400_000) as { n: number };
  activeLearnersCache = { n, at: now };
  return n;
}

export type AdminUserRow = User & {
  providers: OAuthProvider[]; // đăng nhập bằng Google / Apple
  lastActive: number | null; // ms, null = chưa học gì
  points: number; // Exp hiện có (như huy hiệu)
  vocab: number; // số từ trong sổ
  lessons: number; // số bài / video đã học
  quiz: number; // số câu Lái xe + LiD đã trả lời
  exams: number; // số bài thi thử đã nộp
  feedback: number; // số góp ý đã gửi
};

/** Danh sách người dùng kèm số liệu tóm tắt (1 truy vấn) — cho trang admin */
export function adminListUsers(): AdminUserRow[] {
  const rows = conn()
    .prepare(
      `SELECT u.*,
         (SELECT group_concat(provider) FROM oauth_accounts WHERE user_id = u.id) AS providers,
         ${LAST_ACTIVE_SQL} AS last_active,
         (SELECT COALESCE(SUM(p), 0) FROM (
            SELECT pts AS p FROM dict_points WHERE user_id = u.id
            UNION ALL SELECT -n * pts FROM dict_hints WHERE user_id = u.id
            UNION ALL SELECT pts FROM grammar_progress WHERE user_id = u.id
            UNION ALL SELECT -cost FROM lesson_unlocks WHERE user_id = u.id AND kind = 'buy')) AS points,
         (SELECT COUNT(*) FROM vocab WHERE user_id = u.id) AS vocab_n,
         (SELECT COUNT(*) FROM progress WHERE user_id = u.id) AS lessons_n,
         (SELECT COUNT(*) FROM quiz_answers WHERE user_id = u.id) AS quiz_n,
         (SELECT COUNT(*) FROM quiz_exams WHERE user_id = u.id) AS exams_n,
         (SELECT COUNT(*) FROM feedback WHERE user_id = u.id) AS feedback_n
       FROM users u ORDER BY u.created_at DESC, u.id DESC`,
    )
    .all() as (UserRow & {
    providers: string | null;
    last_active: number | null;
    points: number;
    vocab_n: number;
    lessons_n: number;
    quiz_n: number;
    exams_n: number;
    feedback_n: number;
  })[];
  return rows.map((r) => ({
    ...toUser(r),
    providers: (r.providers?.split(",") ?? []) as OAuthProvider[],
    lastActive: r.last_active,
    points: r.points,
    vocab: r.vocab_n,
    lessons: r.lessons_n,
    quiz: r.quiz_n,
    exams: r.exams_n,
    feedback: r.feedback_n,
  }));
}

/** Tài khoản Google / Apple đã liên kết của 1 người */
export function userOAuthAccounts(userId: number): { provider: OAuthProvider; email: string; createdAt: string }[] {
  return (
    conn().prepare("SELECT provider, email, created_at FROM oauth_accounts WHERE user_id = ? ORDER BY created_at").all(userId) as {
      provider: OAuthProvider;
      email: string;
      created_at: string;
    }[]
  ).map((r) => ({ provider: r.provider, email: r.email, createdAt: r.created_at }));
}

/** Lái xe / LiD của 1 người: số câu đã làm, đang đúng, số bài thi, số bài đậu */
export function userQuizSummary(userId: number): Record<QuizModule, { answered: number; ok: number; exams: number; passed: number; bookmarks: number; lastAt: number | null }> {
  const out = {} as Record<QuizModule, { answered: number; ok: number; exams: number; passed: number; bookmarks: number; lastAt: number | null }>;
  for (const m of QUIZ_MODULES) {
    const a = conn()
      .prepare("SELECT COUNT(*) AS answered, COALESCE(SUM(last_ok), 0) AS ok, MAX(at) AS last FROM quiz_answers WHERE user_id = ? AND module = ?")
      .get(userId, m) as { answered: number; ok: number; last: number | null };
    const e = conn()
      .prepare("SELECT COUNT(*) AS exams, COALESCE(SUM(passed), 0) AS passed FROM quiz_exams WHERE user_id = ? AND module = ?")
      .get(userId, m) as { exams: number; passed: number };
    const b = conn().prepare("SELECT COUNT(*) AS n FROM quiz_bookmarks WHERE user_id = ? AND module = ?").get(userId, m) as { n: number };
    out[m] = { answered: a.answered, ok: a.ok, exams: e.exams, passed: e.passed, bookmarks: b.n, lastAt: a.last };
  }
  return out;
}

/** Góp ý của 1 người (mới nhất trước) */
export function userFeedback(userId: number): { id: number; kind: FeedbackKind; message: string; device: string; createdAt: string }[] {
  return (
    conn().prepare("SELECT id, kind, message, device, created_at FROM feedback WHERE user_id = ? ORDER BY id DESC").all(userId) as {
      id: number;
      kind: FeedbackKind;
      message: string;
      device: string;
      created_at: string;
    }[]
  ).map((r) => ({ id: r.id, kind: r.kind, message: r.message, device: r.device, createdAt: r.created_at }));
}

/** Số bài đã mở khoá + Exp đã trả */
export function userUnlockSummary(userId: number): { count: number; spent: number } {
  return conn().prepare("SELECT COUNT(*) AS count, COALESCE(SUM(cost), 0) AS spent FROM lesson_unlocks WHERE user_id = ?").get(userId) as {
    count: number;
    spent: number;
  };
}

/** Admin đánh dấu email đã / chưa xác minh */
export function setUserEmailVerified(id: number, verified: boolean) {
  conn().prepare("UPDATE users SET email_verified = ? WHERE id = ?").run(verified ? 1 : 0, id);
}


/** Mốc hoạt động gần nhất (ms) của 1 người, null = chưa học gì */
export function userLastActive(userId: number): number | null {
  return (conn().prepare(`SELECT ${LAST_ACTIVE_SQL} AS t FROM users u WHERE u.id = ?`).get(userId) as { t: number | null } | undefined)?.t ?? null;
}

// ---- Admin: tổng quan, kho nội dung chuẩn & hệ thống ----

/** Badge đếm nhanh trên Admin Sidebar */
export function adminSidebarCounts(): { draftLessons: number; openFeedback: number; pendingComments: number } {
  const db = conn();
  const draftLessons = (db.prepare("SELECT COUNT(*) AS n FROM lessons WHERE owner_id IS NULL AND published = 0").get() as { n: number }).n;
  const openFeedback = (db.prepare("SELECT COUNT(*) AS n FROM feedback WHERE status != 'resolved'").get() as { n: number }).n;
  const pendingComments = (db.prepare("SELECT COUNT(*) AS n FROM blog_comments WHERE status = 'pending'").get() as { n: number }).n;
  return { draftLessons, openFeedback, pendingComments };
}

export type AdminDashboardStats = {
  users: { total: number; new7: number; active7: number; active30: number; unverified: number };
  lessons: { total: number; published: number; draft: number; dictation: number; ownTotal: number; channels: number; byLevel: Record<Level, number> };
  quizzes: { exams30: number; passed30: number; laixeExams: number; laixePassed: number; lidExams: number; lidPassed: number; answersTotal: number };
  learning: { vocabTotal: number; deckLearnedTotal: number; reviewEvents30: number };
  feedback: { total: number; open: number; bugOpen: number };
  transcripts: number;
};

/** Toàn cảnh số liệu cho Bảng điều khiển /admin */
export function adminDashboardStats(now = Date.now()): AdminDashboardStats {
  const db = conn();
  const since7 = now - 7 * DAY;
  const since30 = now - 30 * DAY;
  const sql7 = new Date(since7).toISOString().slice(0, 19).replace("T", " ");

  const uRow = db
    .prepare(
      `SELECT COUNT(*) AS total,
         SUM(CASE WHEN created_at >= ? THEN 1 ELSE 0 END) AS new7,
         SUM(CASE WHEN email_verified = 0 THEN 1 ELSE 0 END) AS unverified
       FROM users`,
    )
    .get(sql7) as { total: number; new7: number | null; unverified: number | null };

  const activeRows = db.prepare(`SELECT ${LAST_ACTIVE_SQL} AS t FROM users u`).all() as { t: number | null }[];
  let active7 = 0;
  let active30 = 0;
  for (const r of activeRows) {
    if (r.t && r.t >= since7) active7++;
    if (r.t && r.t >= since30) active30++;
  }

  const lRow = db
    .prepare(
      `SELECT
         SUM(CASE WHEN owner_id IS NULL THEN 1 ELSE 0 END) AS total,
         SUM(CASE WHEN owner_id IS NULL AND published = 1 THEN 1 ELSE 0 END) AS published,
         SUM(CASE WHEN owner_id IS NULL AND published = 0 THEN 1 ELSE 0 END) AS draft,
         SUM(CASE WHEN owner_id IS NULL THEN 1 ELSE 0 END) AS dictation,
         SUM(CASE WHEN owner_id IS NOT NULL THEN 1 ELSE 0 END) AS own_total
       FROM lessons`,
    )
    .get() as { total: number | null; published: number | null; draft: number | null; dictation: number | null; own_total: number | null };

  const byLevel: Record<Level, number> = { A1: 0, A2: 0, B1: 0, B2: 0, C1: 0, C2: 0 };
  for (const r of db.prepare("SELECT level, COUNT(*) AS n FROM lessons WHERE owner_id IS NULL GROUP BY level").all() as { level: Level; n: number }[]) {
    if (r.level in byLevel) byLevel[r.level] = r.n;
  }
  const channels = (db.prepare("SELECT COUNT(*) AS n FROM yt_channels").get() as { n: number }).n;

  const qRow = db
    .prepare(
      `SELECT
         SUM(CASE WHEN at >= ? THEN 1 ELSE 0 END) AS exams30,
         SUM(CASE WHEN at >= ? AND passed = 1 THEN 1 ELSE 0 END) AS passed30,
         SUM(CASE WHEN module = 'fuehrerschein' THEN 1 ELSE 0 END) AS lx_exams,
         SUM(CASE WHEN module = 'fuehrerschein' AND passed = 1 THEN 1 ELSE 0 END) AS lx_passed,
         SUM(CASE WHEN module = 'lid' THEN 1 ELSE 0 END) AS lid_exams,
         SUM(CASE WHEN module = 'lid' AND passed = 1 THEN 1 ELSE 0 END) AS lid_passed
       FROM quiz_exams`,
    )
    .get(since30, since30) as {
    exams30: number | null;
    passed30: number | null;
    lx_exams: number | null;
    lx_passed: number | null;
    lid_exams: number | null;
    lid_passed: number | null;
  };
  const answersTotal = (db.prepare("SELECT COALESCE(SUM(correct + wrong), 0) AS n FROM quiz_answers").get() as { n: number }).n;

  const vocabTotal = (db.prepare("SELECT COUNT(*) AS n FROM vocab").get() as { n: number }).n;
  const deckLearnedTotal = (db.prepare("SELECT COUNT(*) AS n FROM deck_learned").get() as { n: number }).n;
  const reviewEvents30 = (db.prepare("SELECT COUNT(*) AS n FROM review_events WHERE at >= ?").get(since30) as { n: number }).n;

  const fbRow = db
    .prepare(
      `SELECT COUNT(*) AS total,
         SUM(CASE WHEN status != 'resolved' THEN 1 ELSE 0 END) AS open_n,
         SUM(CASE WHEN status != 'resolved' AND kind = 'bug' THEN 1 ELSE 0 END) AS bug_open
       FROM feedback`,
    )
    .get() as { total: number; open_n: number | null; bug_open: number | null };

  const transcripts = (db.prepare(`SELECT COUNT(DISTINCT json_extract(data, '$.videoId')) AS n FROM transcript_cache WHERE ${SAVED_WHERE}`).get() as { n: number }).n;

  return {
    users: { total: uRow.total, new7: uRow.new7 ?? 0, active7, active30, unverified: uRow.unverified ?? 0 },
    lessons: {
      total: lRow.total ?? 0,
      published: lRow.published ?? 0,
      draft: lRow.draft ?? 0,
      dictation: lRow.dictation ?? 0,
      ownTotal: lRow.own_total ?? 0,
      channels,
      byLevel,
    },
    quizzes: {
      exams30: qRow.exams30 ?? 0,
      passed30: qRow.passed30 ?? 0,
      laixeExams: qRow.lx_exams ?? 0,
      laixePassed: qRow.lx_passed ?? 0,
      lidExams: qRow.lid_exams ?? 0,
      lidPassed: qRow.lid_passed ?? 0,
      answersTotal,
    },
    learning: { vocabTotal, deckLearnedTotal, reviewEvents30 },
    feedback: { total: fbRow.total, open: fbRow.open_n ?? 0, bugOpen: fbRow.bug_open ?? 0 },
    transcripts,
  };
}

export type AdminActivityDay = { day: string; deutsch: number; laixe: number; lid: number; total: number };

/**
 * Lượt học mỗi ngày theo 3 mảng (UTC); có userId → chỉ của người đó.
 * Lái xe / LiD: mỗi câu tính vào ngày trả lời gần nhất (quiz_answers chỉ giữ 1 dòng / câu) + mỗi bài thi 1 lượt.
 */
export function adminActivityDays(days = 30, now = Date.now(), userId?: number): AdminActivityDay[] {
  const db = conn();
  const since = now - days * DAY;
  const where = userId === undefined ? "at >= ?" : "at >= ? AND user_id = ?";
  const args = userId === undefined ? [since] : [since, userId];
  const deRows = db
    .prepare(
      `SELECT date(at / 1000, 'unixepoch') AS day, COUNT(*) AS n FROM (
         SELECT at FROM review_events WHERE ${where}
         UNION ALL SELECT at FROM dict_points WHERE ${where}
         UNION ALL SELECT at FROM deck_learned WHERE ${where}
         UNION ALL SELECT at FROM grammar_progress WHERE ${where}
         UNION ALL SELECT at FROM study_events WHERE kind = 'heard' AND ${where}
       ) GROUP BY day`,
    )
    .all(...args, ...args, ...args, ...args, ...args) as { day: string; n: number }[];
  const quizRows = db
    .prepare(
      `SELECT date(at / 1000, 'unixepoch') AS day, module, COUNT(*) AS n FROM (
         SELECT at, module FROM quiz_answers WHERE ${where}
         UNION ALL SELECT at, module FROM quiz_exams WHERE ${where}
       ) GROUP BY day, module`,
    )
    .all(...args, ...args) as { day: string; module: QuizModule; n: number }[];

  const deMap = new Map(deRows.map((r) => [r.day, r.n]));
  const lxMap = new Map<string, number>();
  const lidMap = new Map<string, number>();
  for (const r of quizRows) {
    if (r.module === "fuehrerschein") lxMap.set(r.day, r.n);
    else if (r.module === "lid") lidMap.set(r.day, r.n);
  }

  return Array.from({ length: days }, (_, i) => {
    const day = new Date(now - (days - 1 - i) * DAY).toISOString().slice(0, 10);
    const deutsch = deMap.get(day) ?? 0;
    const laixe = lxMap.get(day) ?? 0;
    const lid = lidMap.get(day) ?? 0;
    return { day, deutsch, laixe, lid, total: deutsch + laixe + lid };
  });
}

export type AdminQuizModuleStats = {
  exams: number;
  passed: number;
  answers: number;
  uniqueUsers: number;
  bookmarks: number;
  topWrong: { qid: string; wrong: number; correct: number; users: number }[];
};

/** Thống kê học thật cho Kho nội dung chuẩn (/admin/catalog) */
export function adminCatalogStats(): {
  laixe: AdminQuizModuleStats;
  lid: AdminQuizModuleStats & { statePrefs: { state: string; count: number }[] };
  decks: Record<string, { learnedCount: number; users: number }>;
} {
  const db = conn();
  const quizMod = (module: QuizModule): AdminQuizModuleStats => {
    const e = db
      .prepare("SELECT COUNT(*) AS exams, COALESCE(SUM(passed), 0) AS passed FROM quiz_exams WHERE module = ?")
      .get(module) as { exams: number; passed: number };
    const a = db
      .prepare("SELECT COALESCE(SUM(correct + wrong), 0) AS answers, COUNT(DISTINCT user_id) AS users FROM quiz_answers WHERE module = ?")
      .get(module) as { answers: number; users: number };
    const b = db.prepare("SELECT COUNT(*) AS n FROM quiz_bookmarks WHERE module = ?").get(module) as { n: number };
    const topWrong = db
      .prepare(
        `SELECT qid, SUM(wrong) AS wrong, SUM(correct) AS correct, COUNT(*) AS users
         FROM quiz_answers WHERE module = ? AND wrong > 0
         GROUP BY qid ORDER BY wrong DESC, users DESC LIMIT 10`,
      )
      .all(module) as { qid: string; wrong: number; correct: number; users: number }[];
    return { exams: e.exams, passed: e.passed, answers: a.answers, uniqueUsers: a.users, bookmarks: b.n, topWrong };
  };

  const statePrefs = db
    .prepare("SELECT value AS state, COUNT(*) AS count FROM quiz_prefs WHERE module = 'lid' AND key = 'state' GROUP BY value ORDER BY count DESC")
    .all() as { state: string; count: number }[];

  const deckRows = db
    .prepare("SELECT deck, COUNT(*) AS learned_count, COUNT(DISTINCT user_id) AS users FROM deck_learned GROUP BY deck")
    .all() as { deck: string; learned_count: number; users: number }[];
  const decks: Record<string, { learnedCount: number; users: number }> = {};
  for (const r of deckRows) decks[r.deck] = { learnedCount: r.learned_count, users: r.users };

  return {
    laixe: quizMod("fuehrerschein"),
    lid: { ...quizMod("lid"), statePrefs },
    decks,
  };
}

/** Số liệu bảng SQLite và cache cho trang Hệ thống (/admin/system) */
export function adminSystemStats() {
  const db = conn();
  const countOf = (table: string) => (db.prepare(`SELECT COUNT(*) AS n FROM ${table}`).get() as { n: number }).n;
  const tables = [
    { name: "users", label: "Người dùng", count: countOf("users") },
    { name: "lessons", label: "Bài học (site + riêng)", count: countOf("lessons") },
    { name: "yt_channels", label: "Kênh YouTube", count: countOf("yt_channels") },
    { name: "vocab", label: "Mục sổ từ vựng", count: countOf("vocab") },
    { name: "review_events", label: "Lượt ôn tập SRS", count: countOf("review_events") },
    { name: "progress", label: "Tiến độ bài học", count: countOf("progress") },
    { name: "quiz_answers", label: "Câu Lái xe / LiD đã làm", count: countOf("quiz_answers") },
    { name: "grammar_progress", label: "Bài ngữ pháp đã học", count: countOf("grammar_progress") },
    { name: "quiz_exams", label: "Đề thi thử đã nộp", count: countOf("quiz_exams") },
    { name: "lesson_unlocks", label: "Lượt mở khoá bài", count: countOf("lesson_unlocks") },
    { name: "feedback", label: "Góp ý & báo lỗi", count: countOf("feedback") },
    { name: "blog_comments", label: "Bình luận Góc tiếng Đức", count: countOf("blog_comments") },
  ];
  const byProvider = db
    .prepare("SELECT COALESCE(NULLIF(provider, ''), 'khác') AS provider, COUNT(*) AS count FROM translations GROUP BY provider ORDER BY count DESC")
    .all() as { provider: string; count: number }[];
  const translationsTotal = byProvider.reduce((s, r) => s + r.count, 0);
  const trRow = db
    .prepare(
      `SELECT COUNT(*) AS total,
         SUM(CASE WHEN key LIKE 'yt:%:whisper%' THEN 1 ELSE 0 END) AS whisper,
         SUM(CASE WHEN key LIKE 'ytp:%' THEN 1 ELSE 0 END) AS youtube
       FROM transcript_cache`,
    )
    .get() as { total: number; whisper: number | null; youtube: number | null };

  return {
    tables,
    translations: { total: translationsTotal, byProvider },
    transcriptCache: { total: trRow.total, whisper: trRow.whisper ?? 0, youtube: trRow.youtube ?? 0 },
  };
}
