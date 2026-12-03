// @lovable.dev/vite-tanstack-config already includes the following — do NOT add them manually
// or the app will break with duplicate plugins:
//   - TanStack devtools (dev-only, first), tanstackStart, viteReact, tailwindcss, tsConfigPaths,
//     nitro (build-only using cloudflare as a default target), VITE_* env injection, @ path alias,
//     React/TanStack dedupe, error logger plugins, and sandbox detection (port/host/strictPort).
// You can pass additional config via defineConfig({ vite: { ... }, etc... }) if needed.
import { defineConfig } from "@lovable.dev/vite-tanstack-config";
import { VitePWA } from "vite-plugin-pwa";
import { mcpPlugin } from '@lovable.dev/mcp-js/stacks/tanstack/vite';

export default defineConfig({
  vite: {
    server: { allowedHosts: true },
    // Dev-only source tagging adds data-tsd-source to every JSX element; three.js scene
    // objects reject unknown attributes and blank the 3D view, so strip it from that folder.
    plugins: [
      mcpPlugin(),
      // Offline support for the published app. Registration happens only from
      // src/lib/pwa-register.ts, which refuses dev/preview hosts — so injectRegister
      // stays null and devOptions stay disabled.
      VitePWA({
        registerType: "autoUpdate",
        injectRegister: null,
        devOptions: { enabled: false },
        filename: "sw.js",
        manifest: false, // we ship our own public/manifest.webmanifest
        workbox: {
          globPatterns: ["**/*.{js,css,html,png,jpg,svg,woff2,webmanifest}"],
          navigateFallback: "/",
          navigateFallbackDenylist: [/^\/~oauth/, /^\/api\//, /^\/mcp(?:\/|$)/, /^\/\.well-known\//, /^\/\.lovable\/oauth\//, /^\/login(?:\/|$)/],
          runtimeCaching: [
            {
              // HTML navigations: network first, fall back to cache offline.
              urlPattern: ({ request, url }: { request: Request; url: URL }) => request.mode === "navigate" && !/^\/(?:mcp(?:\/|$)|\.well-known\/|\.lovable\/oauth\/|login(?:\/|$)|api\/)/.test(url.pathname),
              handler: "NetworkFirst",
              options: { cacheName: "html-pages", networkTimeoutSeconds: 5 },
            },
            {
              // Same-origin hashed build assets: cache first.
              urlPattern: ({ url, request }: { url: URL; request: Request }) =>
                url.origin === self.location.origin &&
                request.destination !== "document" &&
                /\/assets\/.+\.(?:js|css|png|jpg|svg|woff2?)$/.test(url.pathname),
              handler: "CacheFirst",
              options: {
                cacheName: "build-assets",
                expiration: { maxEntries: 200, maxAgeSeconds: 60 * 60 * 24 * 30 },
              },
            },
            {
              // Persian web fonts.
              urlPattern: /^https:\/\/fonts\.(?:googleapis|gstatic)\.com\/.*/i,
              handler: "CacheFirst",
              options: {
                cacheName: "web-fonts",
                expiration: { maxEntries: 30, maxAgeSeconds: 60 * 60 * 24 * 365 },
              },
            },
          ],
        },
      }),
      {
        name: "strip-tsd-source-from-three",
        transform(code: string, id: string) {
          if (!id.includes("/src/components/three/") || !code.includes("data-tsd-source")) return null;
          return {
            code: code
              .replace(/\s+data-tsd-source="[^"]*"/g, "")
              .replace(/["']data-tsd-source["']\s*:\s*["'][^"']*["']\s*,?/g, ""),
            map: null,
          };
        },
      },
    ],
    // Prebundle newly used UI dependencies with React on startup, rather than
    // introducing a second optimized React graph during the first page render.
    optimizeDeps: {
      include: ["@radix-ui/react-checkbox", "@radix-ui/react-slot", "@radix-ui/react-dialog", "@radix-ui/react-tabs", "lucide-react", "hyperformula"],
    },
  },
  tanstackStart: {
    // Redirect TanStack Start's bundled server entry to src/server.ts (our SSR error wrapper).
    // nitro/vite builds from this
    server: { entry: "server" },
  },
});
