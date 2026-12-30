import { defineConfig, loadEnv } from "vite";
import tailwindcss from "@tailwindcss/vite";
import tsConfigPaths from "vite-tsconfig-paths";
import { tanstackStart } from "@tanstack/react-start/plugin/vite";
import { nitro } from "nitro/vite";
import viteReact from "@vitejs/plugin-react";

/**
 * Vite configuration for the Kian Kesht portal.
 *
 * The build produces a Cloudflare Worker (Nitro `cloudflare-module` preset) that keeps
 * its data in D1 and its files in R2 — the storage of the site itself.
 */
export default defineConfig(async ({ command, mode }) => {
  const plugins: unknown[] = [
    tailwindcss(),
    tsConfigPaths({ projects: ["./tsconfig.json"] }),
    tanstackStart({
      importProtection: {
        behavior: "error",
        client: { files: ["**/server/**"], specifiers: ["server-only"] },
      },
      // Redirect TanStack Start's bundled server entry to src/server.ts (our SSR error wrapper).
      server: { entry: "server" },
    }),
  ];

  if (command === "build") {
    plugins.push(
      nitro({
        preset: "cloudflare-module",
        cloudflare: { nodeCompat: true, deployConfig: true },
      }),
    );
  }

  plugins.push(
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
    viteReact(),
  );

  const envDefine: Record<string, string> = {};
  for (const [key, value] of Object.entries(loadEnv(mode, process.cwd(), "VITE_"))) {
    envDefine[`import.meta.env.${key}`] = JSON.stringify(value);
  }

  // The demo is exclusively a development-server feature, even if a build
  // environment accidentally inherits the preview flag.
  if (command === "build") envDefine["import.meta.env.VITE_PORTAL_DEMO"] = '"false"';

  return {
    define: envDefine,
    resolve: {
      alias: { "@": `${process.cwd()}/src` },
      dedupe: [
        "react",
        "react-dom",
        "react/jsx-runtime",
        "react/jsx-dev-runtime",
        "@tanstack/react-query",
        "@tanstack/query-core",
      ],
    },
    optimizeDeps: {
      include: [
        "react",
        "react-dom",
        "react-dom/client",
        "react/jsx-runtime",
        "react/jsx-dev-runtime",
        "@radix-ui/react-checkbox",
        "@radix-ui/react-slot",
        "@radix-ui/react-dialog",
        "@radix-ui/react-tabs",
        "lucide-react",
        "hyperformula",
      ],
      ignoreOutdatedRequests: true,
    },
    server: { host: "127.0.0.1", port: 4321 },
    plugins: plugins as never[],
  };
});
