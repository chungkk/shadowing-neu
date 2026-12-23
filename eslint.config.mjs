import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    "mobile/**", // app Expo có cấu hình lint riêng
    "extension/**", // Chrome Extension MV3 (plain JS, chạy với global chrome.*)
    "out/**",
    "data/**", // dữ liệu + script đo thử trên máy, không vào git
    "build/**",
    "next-env.d.ts",
  ]),
]);

export default eslintConfig;
