import { defineConfig } from "vite";
import { VitePWA } from "vite-plugin-pwa";
export default defineConfig({
  plugins: [
    VitePWA({
      registerType: "autoUpdate",
      manifest: {
        name: "CartZippi",
        short_name: "CartZippi",
        theme_color: "#6939ed",
        background_color: "#ffffff",
        display: "standalone",
        icons: [192, 512].map((size) => ({
          src: "/icon-" + size + ".png",
          sizes: size + "x" + size,
          type: "image/png",
        })),
      },
      workbox: {
        globIgnores: ["ocr/**"],
        globPatterns: ["**/*.{js,html,css,svg,woff2,webp,png}"],
        navigateFallbackDenylist: [/^\/__/],
      },
    }),
  ],
});
