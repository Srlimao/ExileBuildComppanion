import type { HudContextMode, SupportedGameId } from "@exile-hud/core";
import { ExileRelayBrandIcon, useHudI18n } from "@exile-hud/hud-ui";
import { Play } from "lucide-react";
import { useState } from "react";
import { DesktopCompanionDownloadCard } from "../desktop_download/desktop_companion_download_card.js";
import type { ConnectionPhase } from "./edge_websocket_room_client.js";
import { LandingThemePlaygroundBar } from "./landing_theme_playground_bar.js";
import { RoomPairingFormCard } from "./room_pairing_form_card.js";

interface QrPinJoinModalProps {
  initialRoomId: string;
  initialPin: string;
  connectionPhase?: ConnectionPhase;
  errorMessage: string | null;
  onJoinRoom: (roomId: string, pin: string) => void;
  onStartDemo: (initialMode?: HudContextMode, gameId?: SupportedGameId) => void;
}

/** Editorial Grid landing & room pairing view with clear single-primary CTA hierarchy. */
export function QrPinJoinModal({
  initialRoomId,
  initialPin,
  connectionPhase = "idle",
  errorMessage,
  onJoinRoom,
  onStartDemo,
}: QrPinJoinModalProps) {
  const { msg, appMsg } = useHudI18n();
  const [demoGame, setDemoGame] = useState<SupportedGameId>("poe1");

  return (
    <div className="min-h-screen bg-hud-bg text-hud-text flex flex-col justify-center pt-[max(1.25rem,env(safe-area-inset-top))] pb-[max(1.25rem,env(safe-area-inset-bottom))] pl-[max(1rem,env(safe-area-inset-left))] pr-[max(1rem,env(safe-area-inset-right))] sm:pl-[max(1.5rem,env(safe-area-inset-left))] sm:pr-[max(1.5rem,env(safe-area-inset-right))] transition-colors">
      <div className="w-full max-w-5xl mx-auto">
        <header className="flex flex-col md:flex-row md:items-center md:justify-between gap-3 pb-4 border-b border-hud-hairline">
          <div className="flex items-center gap-3 min-w-0">
            <ExileRelayBrandIcon className="h-8 w-8 shrink-0" />
            <div className="min-w-0">
              <div className="flex items-center gap-2.5">
                <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-hud-text">Exile Relay</h1>
                <span className="font-mono text-xs text-hud-muted">
                  {appMsg.pwa.pairingBadge}
                </span>
              </div>
              <p className="text-xs text-hud-muted mt-0.5">{appMsg.pwa.landingSubtitle}</p>
            </div>
          </div>

          <LandingThemePlaygroundBar />
        </header>

        <main id="hud-main-content" className="grid grid-cols-1 lg:grid-cols-12 gap-0 items-stretch border-b border-hud-hairline">
          <section className="lg:col-span-7 order-2 lg:order-1 py-5 lg:pr-7 border-t lg:border-t-0 border-hud-hairline flex flex-col justify-between gap-5">
            <h2 className="sr-only">{msg.a11y.showcaseSectionTitle}</h2>

            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-xs">
                  <span className="font-mono text-hud-accent font-semibold">01</span>
                  <div
                    role="group"
                    aria-label={appMsg.poe2.demoGameToggleTitle}
                    className="inline-flex items-center gap-0.5 rounded-lg border border-hud-hairline p-0.5"
                  >
                    {(["poe1", "poe2"] as const).map((g) => (
                      <button
                        key={g}
                        type="button"
                        aria-pressed={demoGame === g}
                        onClick={() => setDemoGame(g)}
                        className={`px-2.5 py-1 rounded-md text-xs font-semibold transition-colors cursor-pointer ${
                          demoGame === g
                            ? "bg-hud-accent text-hud-accent-fg"
                            : "text-hud-muted hover:text-hud-text"
                        }`}
                      >
                        {appMsg.poe2.gameShortLabels[g]}
                      </button>
                    ))}
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => onStartDemo(undefined, demoGame)}
                  className="rounded-lg border border-hud-hairline hover:border-hud-accent bg-hud-subtle/40 hover:bg-hud-subtle px-3.5 py-1.5 text-xs font-semibold text-hud-text transition-colors inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Play className="h-3.5 w-3.5 text-hud-accent shrink-0" />
                  <span>{demoGame === "poe2" ? appMsg.poe2.launchPoe2Demo : appMsg.pwa.launchDemo}</span>
                </button>
              </div>

              <button
                type="button"
                onClick={() => onStartDemo(undefined, demoGame)}
                className="w-full rounded-lg border border-hud-hairline hover:border-hud-accent/60 overflow-hidden bg-hud-bg transition-colors text-left cursor-pointer block"
                title={appMsg.pwa.openDemoTitle}
              >
                <img
                  src="/preview-modes-showcase.png"
                  alt={appMsg.pwa.showcaseAlt}
                  width={1360}
                  height={696}
                  decoding="async"
                  className="w-full h-auto block"
                />
              </button>
            </div>

            <DesktopCompanionDownloadCard />
          </section>

          <RoomPairingFormCard
            initialRoomId={initialRoomId}
            initialPin={initialPin}
            connectionPhase={connectionPhase}
            errorMessage={errorMessage}
            onJoinRoom={onJoinRoom}
          />
        </main>

        <footer className="pt-4 text-center text-xs text-hud-dim">{appMsg.legalDisclaimer}</footer>
      </div>
    </div>
  );
}
