import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";

export default defineConfig([
  ...nextVitals,
  globalIgnores([".next/**", ".worktrees/**", "coverage/**", "playwright-report/**", "next-env.d.ts"]),
]);
