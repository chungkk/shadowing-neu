# HalloVN — app di động

App Expo (React Native) gộp Tiếng Đức (bài nghe, ngữ pháp, từ vựng) + Lái xe + Leben in Deutschland, bundle `com.chungkk.hallovn`.

- Mã màn hình: `src/app/` (Expo Router), thành phần: `src/components/`, logic: `src/lib/`.
- Dùng chung code và dữ liệu với web qua alias `@shared/*` (`../src/lib`) và `@content/*` (`../src/content`) — xem `metro.config.js`, `tsconfig.json`.
- Cấu hình cố định ở `app.json`; phần phụ thuộc `.env` (Google Sign-In) ở `app.config.js`.

```bash
npm install
npx expo run:ios          # bản dev trên simulator / máy thật
npx tsc --noEmit && npx expo lint
```

Build và nộp App Store qua EAS (`eas.json`, profile `production`).
