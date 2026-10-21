"use client";

import { useRouter } from "next/navigation";
import { useEffect, useId, useState, useSyncExternalStore, type ReactNode } from "react";
import { Bell, Download, Smartphone, Trash2, WifiLow } from "lucide-react";
import { api } from "@/lib/api/client";
import { errorMessage } from "@/lib/api/errors";
import { useT } from "@/lib/i18n/client";
import { setLowDataMode, useLowData, type LowDataMode } from "@/lib/low-data";
import { currentPushSubscription, disablePush, enablePush, forgetThisDevice, isStandalone, pushSupport, type PushSupport } from "@/lib/pwa";

const noSubscribe = () => () => {};
import { toast } from "@/lib/toast-store";
import { buttonStyles, chipStyles } from "@/components/ui/button";
import { LanguagePicker } from "@/components/language-picker";
import { useInstall } from "@/components/pwa/install";

function Section({ icon, title, hint, children }: { icon: ReactNode; title: string; hint: string; children: ReactNode }) {
  const id = useId();
  return (
    <section aria-labelledby={id} className="border-t border-line py-8 first:border-t-0 first:pt-0">
      <h2 id={id} className="flex items-center gap-2 text-xl font-bold tracking-[-0.01em]">
        {icon}
        {title}
      </h2>
      <p className="mt-1 max-w-prose text-subdued">{hint}</p>
      <div className="mt-4">{children}</div>
    </section>
  );
}

export function SettingsView({ isStaff }: { isStaff: boolean }) {
  const t = useT();
  return (
    <div>
      <Section icon={<span aria-hidden className="text-subdued">Aa</span>} title={t("settings.language")} hint={t("settings.languageHint")}>
        <LanguagePicker showLabel={false} />
        <p className="mt-3 text-sm text-subdued">{t("settings.languageDraft")}</p>
      </Section>
      <Section icon={<Bell className="size-5 text-subdued" aria-hidden />} title={t("settings.notifications")} hint={t("settings.notificationsHint")}>
        <PushSettings />
      </Section>
      <Section icon={<WifiLow className="size-5 text-subdued" aria-hidden />} title={t("settings.lowData")} hint={t("settings.lowDataHint")}>
        <LowDataSettings />
      </Section>
      <InstallSection />
      <Section icon={<Download className="size-5 text-subdued" aria-hidden />} title={t("settings.yourData")} hint={t("settings.exportHint")}>
        <a href="/api/me/export" download="sokoni-my-data.json" className={buttonStyles("outline", "sm")}>
          <Download className="-ml-1 size-4" aria-hidden />
          {t("settings.export")}
        </a>
      </Section>
      <Section icon={<Trash2 className="size-5 text-negative" aria-hidden />} title={t("settings.delete")} hint={t("settings.deleteHint")}>
        {isStaff ? <p className="text-subdued">{t("settings.deleteStaff")}</p> : <DeleteAccount />}
      </Section>
    </div>
  );
}

function PushSettings() {
  const t = useT();
  const [support, setSupport] = useState<PushSupport | null>(null);
  const [on, setOn] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    // Browser-only facts: read after mount so the server render and hydration agree.
    let live = true;
    (async () => {
      const s = pushSupport();
      const sub = s === "ready" ? await currentPushSubscription() : null;
      if (live) {
        setSupport(s);
        setOn(Boolean(sub));
      }
    })();
    return () => {
      live = false;
    };
  }, []);

  if (support === null) return <p className="text-subdued" aria-busy="true">…</p>;
  if (support === "unsupported") return <p className="text-subdued">{t("settings.pushUnsupported")}</p>;
  if (support === "install-first") return <p className="text-subdued">{t("settings.pushInstallFirst")}</p>;
  if (support === "denied") return <p className="text-subdued">{t("settings.pushDenied")}</p>;

  async function toggle() {
    setBusy(true);
    try {
      if (on) {
        await disablePush();
        setOn(false);
      } else {
        const result = await enablePush();
        if (result === "on") setOn(true);
        else if (result === "denied") setSupport("denied");
        else toast(t("settings.pushUnavailable"));
      }
    } catch (error) {
      toast(errorMessage(error));
    } finally {
      setBusy(false);
    }
  }

  async function test() {
    try {
      const { devices } = await api<{ devices: number }>("/me/push-subscriptions/test", { method: "POST" });
      toast(devices ? t("settings.pushTestSent") : t("settings.pushTestNone"));
    } catch (error) {
      toast(errorMessage(error));
    }
  }

  return (
    <div className="flex flex-wrap items-center gap-3">
      <p role="status" className="mr-2 font-semibold">
        {on ? t("settings.pushIsOn") : t("settings.pushIsOff")}
      </p>
      <button type="button" onClick={toggle} disabled={busy} className={buttonStyles(on ? "outline" : "primary", "sm")}>
        {on ? t("settings.pushOff") : t("settings.pushOn")}
      </button>
      {on && (
        <button type="button" onClick={test} className={buttonStyles("ghost", "sm")}>
          {t("settings.pushTest")}
        </button>
      )}
    </div>
  );
}

function LowDataSettings() {
  const t = useT();
  const router = useRouter();
  const saved = useLowData().mode;
  // Shown at once; the server re-renders every photo with it a moment later.
  const [chosen, setChosen] = useState<LowDataMode | null>(null);
  const mode = chosen ?? saved;
  const options: { value: LowDataMode; label: string }[] = [
    { value: "auto", label: t("settings.lowDataAuto") },
    { value: "on", label: t("settings.lowDataOn") },
    { value: "off", label: t("settings.lowDataOff") },
  ];
  return (
    <div>
      <div role="radiogroup" aria-label={t("settings.lowData")} className="flex flex-wrap gap-2">
        {options.map((o) => (
          <button
            key={o.value}
            type="button"
            role="radio"
            aria-checked={mode === o.value}
            onClick={() => {
              setChosen(o.value);
              setLowDataMode(o.value);
              router.refresh();
            }}
            className={chipStyles(mode === o.value)}
          >
            {o.label}
          </button>
        ))}
      </div>
      {mode === "auto" && <p className="mt-3 text-sm text-subdued">{t("settings.lowDataAutoHint")}</p>}
    </div>
  );
}

function InstallSection() {
  const t = useT();
  const { mode, install } = useInstall();
  // Read from the browser; the server render assumes not installed.
  const installed = useSyncExternalStore(noSubscribe, isStandalone, () => false);
  if (mode === "none" && !installed) return null;
  return (
    <Section icon={<Smartphone className="size-5 text-subdued" aria-hidden />} title={t("settings.install")} hint={t("settings.installHint")}>
      {installed ? (
        <p className="font-semibold">{t("settings.installed")}</p>
      ) : mode === "prompt" ? (
        <button type="button" onClick={install} className={buttonStyles("primary", "sm")}>
          {t("install.button")}
        </button>
      ) : (
        <p className="text-subdued">
          {t("install.iosBefore")} <strong className="font-semibold text-fg">{t("install.iosShare")}</strong> {t("install.iosThen")}{" "}
          <strong className="font-semibold text-fg">{t("install.iosAdd")}</strong>.
        </p>
      )}
    </Section>
  );
}

function DeleteAccount() {
  const t = useT();
  const id = useId();
  const [confirm, setConfirm] = useState("");
  const [busy, setBusy] = useState(false);

  async function remove() {
    setBusy(true);
    try {
      // Push first, while still signed in; the API then erases the rest.
      await forgetThisDevice();
      await api("/me", { method: "DELETE", body: { confirm } });
      await fetch("/auth/session", { method: "DELETE" }).catch(() => {});
      // A full load: nothing of the account may stay on the page.
      // eslint-disable-next-line @next/next/no-location-assign-relative-destination
      window.location.assign("/");
    } catch (error) {
      toast(errorMessage(error));
      setBusy(false);
    }
  }

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        void remove();
      }}
      className="flex flex-wrap items-end gap-3"
    >
      <div>
        <label htmlFor={id} className="block text-sm font-semibold">
          {t("settings.deleteConfirmLabel")}
        </label>
        <input
          id={id}
          value={confirm}
          onChange={(e) => setConfirm(e.target.value)}
          autoComplete="off"
          autoCapitalize="characters"
          spellCheck={false}
          className="mt-2 h-10 w-48 rounded-md bg-surface px-3 font-semibold text-fg outline-none ring-1 ring-faint focus-visible:ring-2 focus-visible:ring-fg"
        />
      </div>
      <button type="submit" disabled={confirm !== "DELETE" || busy} className={buttonStyles("outline", "sm", "border-negative text-negative disabled:opacity-50")}>
        <Trash2 className="-ml-1 size-4" aria-hidden />
        {t("settings.deleteButton")}
      </button>
    </form>
  );
}
