import type { BuildCatalogEntry } from "@exile-hud/core";
import { useHudI18n } from "@exile-hud/hud-ui";
import { Download, ExternalLink } from "lucide-react";

interface BuildFinderResultCardProps {
  entry: BuildCatalogEntry;
  latestPatch: string;
  importing: boolean;
  onImportBuild: (entry: BuildCatalogEntry) => void;
  onOpenGuide: (url: string) => void;
}

/** Clean editorial card rendering a build catalog entry with single-line metadata and 3-tag cap. */
export function BuildFinderResultCard({
  entry,
  latestPatch,
  importing,
  onImportBuild,
  onOpenGuide,
}: BuildFinderResultCardProps) {
  const { appMsg } = useHudI18n();
  const msg = appMsg.buildFinder;
  const isStalePatch =
    Boolean(latestPatch) && Boolean(entry.patchVersion) && entry.patchVersion !== latestPatch;

  const combinedTags = [
    ...entry.playstyleTags.map((tag) => msg.playstyleLabels[tag]),
    ...entry.goalTags.map((tag) => msg.goalLabels[tag]),
  ].slice(0, 3);

  return (
    <article className="rounded-lg bg-hud-bg border border-hud-hairline hover:border-hud-accent/60 p-3.5 flex flex-col justify-between gap-2.5 transition-colors">
      <div className="space-y-1.5">
        <div className="flex items-start justify-between gap-2">
          <h3 className="text-xs font-semibold text-hud-text leading-snug line-clamp-2">
            {entry.title}
          </h3>
          <span
            className={`shrink-0 font-mono text-[11px] font-semibold ${
              entry.hasPobImport ? "text-hud-accent" : "text-hud-muted"
            }`}
          >
            {entry.hasPobImport ? msg.pobReadyBadge : msg.guideOnlyBadge}
          </span>
        </div>

        <div className="text-[11px] font-mono text-hud-muted truncate">
          <span className="text-hud-text font-medium">{entry.ascendancy || entry.baseClass}</span>
          {entry.patchVersion && (
            <>
              <span> · </span>
              <span className={isStalePatch ? "text-hud-warn" : ""}>{entry.patchVersion}</span>
            </>
          )}
          <span> · {msg.sourceLabels[entry.source]}</span>
          {entry.author && <span> · {entry.author}</span>}
        </div>

        {entry.excerpt && (
          <p className="text-xs text-hud-muted leading-snug line-clamp-2">{entry.excerpt}</p>
        )}

        {combinedTags.length > 0 && (
          <div className="flex flex-wrap gap-1.5 pt-0.5">
            {combinedTags.map((label) => (
              <span
                key={label}
                className="rounded bg-hud-subtle px-1.5 py-0.5 text-[11px] text-hud-muted"
              >
                {label}
              </span>
            ))}
          </div>
        )}
      </div>

      <div className="flex items-center justify-between gap-2 pt-2.5 border-t border-hud-hairline">
        <button
          type="button"
          onClick={() => onOpenGuide(entry.guideUrl)}
          title={msg.openGuideBtn}
          className="rounded-lg border border-hud-hairline hover:border-hud-accent px-2.5 py-1.5 text-[11px] text-hud-muted hover:text-hud-text inline-flex items-center gap-1 cursor-pointer transition-colors"
        >
          <ExternalLink className="h-3 w-3" />
          {msg.openGuideBtn}
        </button>

        {entry.hasPobImport && (
          <button
            type="button"
            disabled={importing}
            onClick={() => onImportBuild(entry)}
            className="rounded-lg bg-hud-accent text-hud-accent-fg hover:opacity-90 disabled:opacity-50 px-3 py-1.5 text-[11px] font-semibold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Download className="h-3 w-3" />
            {importing ? msg.importingBuildBtn : msg.importBuildBtn}
          </button>
        )}
      </div>
    </article>
  );
}
