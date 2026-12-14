// Builds the Freebuff Sites deploy manifest from the Nitro Cloudflare Worker output.
//
// Sites receives prepared artifacts, not source: it needs an explicit list of every
// Worker module (`name` must equal the module's own path, because the bundle imports
// each other with those specifiers) plus the directory holding the static assets the
// Worker serves through `env.ASSETS`.
//
// The bundle is staged in `sites-build/`: Sites refuses any path segment that starts
// with a dot, so `.output/...` cannot be uploaded directly.
//
// Usage: bun run build:sites   (vite build && node scripts/sites-manifest.mjs)
import { copyFile, mkdir, readFile, readdir, rm, stat, writeFile } from "node:fs/promises";
import { dirname, join, relative } from "node:path";

const ROOT = process.cwd();
const SERVER_DIR = join(ROOT, ".output", "server");
const ASSETS_DIR = join(ROOT, ".output", "public");
const WRANGLER = join(SERVER_DIR, "wrangler.json");
const BUILD_DIR = join(ROOT, "sites-build");
const MANIFEST = join(ROOT, "sites-manifest.json");

const MODULE_EXTENSIONS = [".mjs", ".js", ".wasm"];
const MAX_MODULES = 100;

const toPosix = (value) => value.split("\\").join("/");

async function listFiles(dir) {
  const entries = await readdir(dir, { withFileTypes: true });
  const files = [];
  for (const entry of entries) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) {
      files.push(...(await listFiles(full)));
    } else if (entry.isFile()) {
      files.push(full);
    }
  }
  return files;
}

async function totalBytes(paths) {
  const sizes = await Promise.all(paths.map(async (file) => (await stat(file)).size));
  return sizes.reduce((sum, size) => sum + size, 0);
}

const mib = (bytes) => `${(bytes / 1024 / 1024).toFixed(2)} MiB`;

// Nitro emits dozens of unminified modules. Sites uploads every module inline, so
// collapse the graph into one minified ESM file (Node builtins stay external and are
// provided by the nodejs_compat flag at runtime).
async function bundleWorker(entry, output) {
  const { build } = await import("esbuild").catch(() => {
    throw new Error("esbuild نصب نیست؛ برای آماده‌سازی بستهٔ انتشار لازم است.");
  });
  const result = await build({
    entryPoints: [entry],
    outfile: output,
    bundle: true,
    write: true,
    format: "esm",
    platform: "neutral",
    target: "es2022",
    minify: true,
    legalComments: "none",
    sourcemap: false,
    external: ["node:*", "cloudflare:*"],
    logLevel: "silent",
  });
  if (result.errors.length > 0) {
    throw new Error(result.errors.map((error) => error.text).join("; "));
  }
}

async function stageAssets(source, target, files) {
  for (const file of files) {
    const destination = join(target, toPosix(relative(source, file)));
    await mkdir(dirname(destination), { recursive: true });
    await copyFile(file, destination);
  }
}

async function main() {
  let config;
  try {
    config = JSON.parse(await readFile(WRANGLER, "utf8"));
  } catch {
    throw new Error(
      "ساختار .output/server/wrangler.json پیدا نشد؛ اول «bun run build» را اجرا کنید.",
    );
  }

  const entrypoint = config.main;
  if (typeof entrypoint !== "string") {
    throw new Error("wrangler.json فیلد main (entrypoint) ندارد.");
  }

  const serverFiles = await listFiles(SERVER_DIR);
  const moduleFiles = serverFiles
    .filter((file) => MODULE_EXTENSIONS.some((extension) => file.endsWith(extension)))
    .sort((a, b) => toPosix(a).localeCompare(toPosix(b)));

  const names = moduleFiles.map((file) => toPosix(relative(SERVER_DIR, file)));
  if (!names.includes(entrypoint)) {
    throw new Error(`entrypoint «${entrypoint}» در فهرست ماژول‌ها نیست.`);
  }
  if (names.length > MAX_MODULES) {
    throw new Error(
      `ورکر ${names.length} ماژول دارد و سقف Sites ${MAX_MODULES} است؛ لازم است باندل ادغام شود.`,
    );
  }
  const hidden = names.filter((name) => name.split("/").some((part) => part.startsWith(".")));
  if (hidden.length > 0) {
    throw new Error(`ماژول با مسیر مخفی مجاز نیست: ${hidden[0]}`);
  }

  const assetFiles = await listFiles(ASSETS_DIR).catch(() => []);
  if (assetFiles.length === 0) {
    throw new Error("پوشهٔ .output/public خالی است؛ فایل‌های استاتیک ساخته نشدند.");
  }

  await rm(BUILD_DIR, { recursive: true, force: true });
  const workerFile = join(BUILD_DIR, "worker.js");
  await mkdir(BUILD_DIR, { recursive: true });
  await bundleWorker(join(SERVER_DIR, entrypoint), workerFile);
  await stageAssets(ASSETS_DIR, join(BUILD_DIR, "public"), assetFiles);

  const manifest = {
    entrypoint: "worker.js",
    compatibilityDate: config.compatibility_date,
    compatibilityFlags: config.compatibility_flags ?? [],
    modules: [{ name: "worker.js", type: "esm", path: "sites-build/worker.js" }],
    assetsDirectory: "sites-build/public",
    spa: false,
    realtime: true,
  };

  await writeFile(MANIFEST, `${JSON.stringify(manifest, null, 2)}\n`, "utf8");

  const [moduleBytes, assetBytes] = await Promise.all([
    totalBytes([workerFile]),
    totalBytes(assetFiles),
  ]);
  console.log(
    `sites-manifest.json نوشته شد: ۱ باندل ورکر (${mib(moduleBytes)}) از ${names.length} ماژول نیترو، ` +
      `${assetFiles.length} فایل استاتیک (${mib(assetBytes)})، ` +
      `compatibilityDate=${manifest.compatibilityDate}، flags=[${manifest.compatibilityFlags.join(", ")}]`,
  );
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
