import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { VitePWA } from "vite-plugin-pwa";

export default defineConfig({
  plugins: [
    react(),
    VitePWA({
      registerType: "prompt",
      includeAssets: [],
      manifest: {
        name: "AurqythGuard — Field Intelligence",
        short_name: "AurqythGuard",
        description: "Trusted field workforce management and verified business activity.",
        theme_color: "#080d18",
        background_color: "#080d18",
        display: "standalone",
        start_url: "/",
        icons: [
          { src: "/pwa-icon.svg", sizes: "any", type: "image/svg+xml", purpose: "any maskable" }
        ]
      },
      workbox: {
        navigateFallbackDenylist: [/^\/api\//],
        globPatterns: ["**/*.{js,css,html,svg,woff2,png,ico}"]
      }
    })
  ],
  server: { port: 5173 },
});
