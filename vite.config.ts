import { defineConfig } from "vite";

// base "./" lets the app work from any GitHub Pages sub-path.
export default defineConfig({
  base: "./",
  build: { target: "es2022" },
  test: { environment: "node" },
});
