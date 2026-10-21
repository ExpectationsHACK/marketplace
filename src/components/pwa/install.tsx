"use client";

import { useEffect, useSyncExternalStore } from "react";
import { Share, X } from "lucide-react";
import { buttonStyles, iconButtonStyles } from "@/components/ui/button";
import { LogoMark } from "@/components/shell/logo";
import { isIos, isStandalone, registerServiceWorker } from "@/lib/pwa";
import { useT } from "@/lib/i18n/client";

// Installing Sokoni to the home screen. Chrome, Edge and Samsung Internet offer
// a prompt we can trigger (beforeinstallprompt); iPhone and iPad only install
// from Safari's Share menu, so they get the steps instead.

interface InstallPromptEvent extends Event {
  prompt(): Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

let deferred: InstallPromptEvent | null = null;
let installed = false;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());
let snapshot = { canPrompt: false, installed: false };
function refresh() {
  snapshot = { canPrompt: Boolean(deferred), installed };
  emit();
}

/** Registers the service worker and listens for the browser's install offer. Mounted once, in the root layout. */
export function PwaSetup() {
  useEffect(() => {
    registerServiceWorker();
    const offer = (event: Event) => {
      event.preventDefault();
      deferred = event as InstallPromptEvent;
      refresh();
    };
    const done = () => {
      deferred = null;
      installed = true;
      refresh();
    };
    window.addEventListener("beforeinstallprompt", offer);
    window.addEventListener("appinstalled", done);
    return () => {
      window.removeEventListener("beforeinstallprompt", offer);
      window.removeEventListener("appinstalled", done);
    };
  }, []);
  return null;
}

const SERVER = { canPrompt: false, installed: false };

/**
 * - `prompt`: the browser can install it; call install().
 * - `ios`: show the Share → Add to Home Screen steps.
 * - `none`: already installed, or this browser can't.
 */
export function useInstall(): { mode: "prompt" | "ios" | "none"; install: () => Promise<void> } {
  const state = useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => snapshot,
    () => SERVER,
  );
  const standalone = typeof window !== "undefined" && isStandalone();
  const mode = state.installed || standalone ? "none" : state.canPrompt ? "prompt" : typeof window !== "undefined" && isIos() ? "ios" : "none";
  return {
    mode,
    install: async () => {
      if (!deferred) return;
      await deferred.prompt();
      await deferred.userChoice;
      deferred = null;
      refresh();
    },
  };
}

const DISMISS_KEY = "sokoni:install-dismissed";
const DISMISS_DAYS = 30;

function dismissedRecently() {
  try {
    const at = Number(localStorage.getItem(DISMISS_KEY) ?? 0);
    return Date.now() - at < DISMISS_DAYS * 86_400_000;
  } catch {
    return false;
  }
}

const dismissListeners = new Set<() => void>();

/** The home feed's invitation to install. Hidden for 30 days after "Not now". */
export function InstallBanner() {
  const t = useT();
  const { mode, install } = useInstall();
  const dismissed = useSyncExternalStore(
    (l) => {
      dismissListeners.add(l);
      return () => dismissListeners.delete(l);
    },
    dismissedRecently,
    () => true,
  );
  if (mode === "none" || dismissed) return null;

  const dismiss = () => {
    try {
      localStorage.setItem(DISMISS_KEY, String(Date.now()));
    } catch {
      // private mode: it just shows again next time
    }
    dismissListeners.forEach((l) => l());
  };

  return (
    <aside aria-labelledby="install-title" className="relative mb-6 flex items-start gap-4 rounded-lg bg-surface p-4 pr-12">
      <LogoMark size={40} />
      <div className="min-w-0">
        <h2 id="install-title" className="font-bold">
          {t("install.title")}
        </h2>
        {mode === "prompt" ? (
          <>
            <p className="mt-1 text-sm text-subdued">{t("install.body")}</p>
            <button type="button" onClick={install} className={buttonStyles("primary", "sm", "mt-3")}>
              {t("install.button")}
            </button>
          </>
        ) : (
          <p className="mt-1 text-sm text-subdued">
            {t("install.iosBefore")} <Share className="inline size-4 align-[-3px]" aria-label={t("install.iosShare")} /> {t("install.iosThen")}{" "}
            <strong className="font-semibold text-fg">{t("install.iosAdd")}</strong>. {t("install.iosAfter")}
          </p>
        )}
      </div>
      <button type="button" onClick={dismiss} aria-label={t("install.dismiss")} className={iconButtonStyles("sm", "absolute right-2 top-2")}>
        <X className="size-4" aria-hidden />
      </button>
    </aside>
  );
}
