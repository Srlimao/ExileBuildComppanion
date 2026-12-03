import { ThemeSelectorPopover, useHudI18n, type HudLocale } from "@exile-hud/hud-ui";

const LOCALE_PILLS: ReadonlyArray<{ id: HudLocale; label: string }> = [
  { id: "pt-BR", label: "PT" },
  { id: "en", label: "EN" },
];

/** Compact editorial language toggle paired with a single ThemeSelectorPopover trigger. */
export function LandingThemePlaygroundBar() {
  const { locale, setLocale, msg } = useHudI18n();

  return (
    <div
      data-testid="landing-theme-playground"
      className="inline-flex items-center gap-2 shrink-0"
    >
      <div
        className="inline-flex items-center rounded-lg border border-hud-hairline p-0.5"
        role="group"
        aria-label={msg.theme.languageLabel}
      >
        {LOCALE_PILLS.map((opt) => {
          const active = locale === opt.id;
          return (
            <button
              key={opt.id}
              type="button"
              aria-pressed={active}
              data-testid={`landing-locale-${opt.id}`}
              onClick={() => setLocale(opt.id)}
              className={`px-2.5 py-1 rounded-md text-xs leading-none transition-colors cursor-pointer ${
                active
                  ? "bg-hud-accent text-hud-accent-fg font-semibold"
                  : "text-hud-muted hover:text-hud-text hover:bg-hud-subtle"
              }`}
            >
              {opt.label}
            </button>
          );
        })}
      </div>

      <span className="h-4 w-px bg-hud-hairline" aria-hidden="true" />

      <ThemeSelectorPopover />
    </div>
  );
}
