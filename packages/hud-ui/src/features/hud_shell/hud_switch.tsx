interface HudSwitchProps {
  checked: boolean;
  onChange: (next: boolean) => void;
  disabled?: boolean;
  ariaLabel?: string;
}

/** Accessible tactile switch control matching the HUD accent token system. */
export function HudSwitch({ checked, onChange, disabled = false, ariaLabel }: HudSwitchProps) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={ariaLabel}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full border transition-colors cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed ${
        checked
          ? "bg-hud-accent border-hud-accent"
          : "bg-hud-subtle border-hud-hairline hover:border-hud-muted"
      }`}
    >
      <span
        className={`inline-block h-3.5 w-3.5 rounded-full transition-transform ${
          checked ? "translate-x-[18px] bg-hud-accent-fg" : "translate-x-[3px] bg-hud-text"
        }`}
      />
    </button>
  );
}
