import { useHudI18n } from "@exile-hud/hud-ui";
import { Download, ExternalLink, Monitor } from "lucide-react";
import { useLatestDesktopReleaseInfo } from "./github_latest_release_client.js";

/** Flush editorial Windows PC companion download block wired to latest GitHub release assets. */
export function DesktopCompanionDownloadCard() {
  const { appMsg } = useHudI18n();
  const release = useLatestDesktopReleaseInfo();

  return (
    <div className="pt-4 border-t border-hud-hairline space-y-2.5">
      <div className="flex items-baseline justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <Monitor className="h-4 w-4 text-hud-accent shrink-0" />
          <span className="text-xs font-semibold uppercase tracking-[0.08em] text-hud-text truncate">
            {appMsg.pwa.pcHostCardTitle}
          </span>
        </div>
        <span className="shrink-0 text-xs font-mono tabular-nums text-hud-muted">
          {release.tagName ?? appMsg.pwa.latestTag}
          {release.portableSizeLabel ? ` · ${release.portableSizeLabel}` : ""}
        </span>
      </div>

      <p className="text-xs leading-relaxed text-hud-muted">
        {appMsg.pwa.pcHostCardDescPrefix} <code className="text-hud-text font-mono">Client.txt</code>
        {appMsg.pwa.pcHostCardDescMid} <kbd className="font-mono text-hud-text">F7</kbd>{" "}
        {appMsg.pwa.pcHostCardDescSuffix}
      </p>

      <div className="flex flex-wrap items-center justify-between gap-2.5 pt-0.5">
        <a
          href={release.portableUrl}
          className="rounded-lg border border-hud-hairline hover:border-hud-accent bg-hud-subtle/40 hover:bg-hud-subtle font-semibold py-2 px-3.5 text-xs text-hud-text transition-colors inline-flex items-center gap-2"
        >
          <Download className="h-3.5 w-3.5 text-hud-accent shrink-0" />
          <span>{appMsg.pwa.downloadPortable}</span>
        </a>

        <div className="flex items-center gap-4 text-xs text-hud-muted">
          <a href={release.setupUrl} className="hover:text-hud-text underline underline-offset-4">
            {appMsg.pwa.windowsInstaller}
          </a>
          <a
            href={release.releasePageUrl}
            target="_blank"
            rel="noreferrer"
            className="hover:text-hud-text inline-flex items-center gap-1"
          >
            <span>{appMsg.pwa.releaseNotes}</span>
            <ExternalLink className="h-3 w-3" />
          </a>
        </div>
      </div>
    </div>
  );
}
