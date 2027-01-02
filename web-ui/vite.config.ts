import { svelte } from "@sveltejs/vite-plugin-svelte";
import { defineConfig } from "vite";

export default defineConfig({
  plugins: [
    svelte({
      compilerOptions: {
        css: "injected",
        runes: true,
      },
    }),
  ],
  build: {
    outDir: "../bundle",
    emptyOutDir: true,
    lib: {
      entry: "src/register-mesh-plugin-ui.ts",
      formats: ["es"],
      fileName: () => "register-mesh-plugin-ui.js",
    },
    minify: true,
    sourcemap: false,
  },
});
