// Builds the site's pages to dist/. The Worker (src/index.js) serves them and writes in the
// figures that change; wrangler.toml runs this build before every deploy.
import { defineConfig } from "astro/config";
import tailwindcss from "@tailwindcss/vite";

export default defineConfig({
  site: "https://economy.travel-info.co.zw",
  srcDir: "./site",
  output: "static",
  // One file per page (dist/growth.html), which is the name the Worker asks for.
  build: { format: "file" },
  trailingSlash: "never",
  // Keep the spaces between words and links in the markup.
  compressHTML: true,
  devToolbar: { enabled: false },
  vite: { plugins: [tailwindcss()] },
});
