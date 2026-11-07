// Offline service-worker registration wrapper.
// Registers /sw.js only in the real published app — never in dev, iframes,
// or Lovable preview hosts, so previews never serve stale cached HTML.

const SW_URL = "/sw.js";

function isPreviewHost(hostname: string): boolean {
  const h = hostname.toLowerCase();
  // id-preview--<id>, preview-<n>--<id> on lovable.app / gpt-eng.com / gptengineer.run
  if (/^(?:id-preview|preview)(?:-[a-z0-9]+)?--.+\.(lovable\.app|gpt-eng\.com|gptengineer\.run)$/.test(h)) return true;
  // project--<id>-dev dev hosts
  if (/^project--.+-dev\.(lovable\.app|gpt-eng\.com|gptengineer\.run)$/.test(h)) return true;
  if (h === "lovableproject.com" || h.endsWith(".lovableproject.com")) return true;
  if (h === "lovableproject-dev.com" || h.endsWith(".lovableproject-dev.com")) return true;
  if (h === "beta.lovable.dev" || h.endsWith(".beta.lovable.dev")) return true;
  return false;
}

async function unregisterAppServiceWorkers(): Promise<void> {
  if (!("serviceWorker" in navigator)) return;
  try {
    const registrations = await navigator.serviceWorker.getRegistrations();
    await Promise.all(
      registrations
        .filter((reg) => {
          const script = reg.active?.scriptURL ?? reg.waiting?.scriptURL ?? reg.installing?.scriptURL ?? "";
          return script.endsWith(SW_URL);
        })
        .map((reg) => reg.unregister()),
    );
  } catch {
    // Best effort only.
  }
}

export function registerAppServiceWorker(): void {
  if (typeof window === "undefined" || !("serviceWorker" in navigator)) return;

  const refused =
    !import.meta.env.PROD ||
    window.self !== window.top ||
    isPreviewHost(window.location.hostname) ||
    new URLSearchParams(window.location.search).get("sw") === "off";

  if (refused) {
    // In dev/preview, make sure no stale app service worker survives.
    void unregisterAppServiceWorkers();
    return;
  }

  window.addEventListener("load", () => {
    navigator.serviceWorker.register(SW_URL).catch(() => {
      // Offline support is an enhancement; never break the app over it.
    });
  });
}
