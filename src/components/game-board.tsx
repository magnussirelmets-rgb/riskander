import { ActionCard } from "@/components/action-card";
import { EconomyTracks } from "@/components/economy-tracks";
import { ParodyNotice } from "@/components/parody-notice";
import { PlayerPanel } from "@/components/player-panel";
import { BOARD_CONTENT, FRESH_CONTRACTOR_LABELS, MARKET_CONDITION_LABELS, ROLES } from "@/game/content";
import type { GameAction } from "@/game/reducer";
import type { GameState, RegionId } from "@/game/types";

type GameBoardProps = {
  game: GameState;
  dispatch(action: GameAction): void;
};

const currency = new Intl.NumberFormat("et-EE", {
  style: "currency",
  currency: "EUR",
  maximumFractionDigits: 0,
});

export function GameBoard({ game, dispatch }: GameBoardProps) {
  const activePlayer = game.players[game.activePlayerIndex];
  const regionNames = new Map<RegionId, string>(game.regions.map((region) => [region.id, region.name]));

  return (
    <section className="game-board" aria-labelledby="active-game-title">
      <header className="game-board__masthead">
        <div>
          <span className="section-code">{BOARD_CONTENT.currentTurn}</span>
          <h2 id="active-game-title">{BOARD_CONTENT.title}</h2>
        </div>
        <div className="turn-readout" aria-label={`${game.round}. voor, ${activePlayer?.name ?? "—"} kord`}>
          <span>{game.round}. voor</span>
          <strong>{activePlayer ? `${activePlayer.name} kord` : "—"}</strong>
        </div>
      </header>

      <div className="game-board__layout">
        <div className="game-board__primary">
          <ActionCard game={game} dispatch={dispatch} />
          <Projects game={game} regionNames={regionNames} />
        </div>

        <aside className="game-board__rail" aria-label="Mänguseisu juhtpaneel">
          <EconomyTracks debt={game.sharedDebt} />
          <section className="players-section" aria-labelledby="players-heading">
            <header className="section-heading">
              <span className="section-code" aria-hidden="true">T / 04</span>
              <h3 id="players-heading">{BOARD_CONTENT.playersHeading}</h3>
            </header>
            <div className="players-list">
              {game.players.map((player, index) => (
                <PlayerPanel key={player.id} player={player} active={index === game.activePlayerIndex} />
              ))}
            </div>
          </section>
          <Regions game={game} />
        </aside>
      </div>

      <ParodyNotice compact />
    </section>
  );
}

function Regions({ game }: { game: GameState }) {
  return (
    <section className="regions-section" aria-labelledby="regions-heading">
      <header className="section-heading">
        <span className="section-code" aria-hidden="true">R / 04</span>
        <h3 id="regions-heading">{BOARD_CONTENT.regionsHeading}</h3>
      </header>
      <p className="fictional-state">{BOARD_CONTENT.fictionalRegions}</p>
      <div className="region-grid">
        {game.regions.map((region) => (
          <article key={region.id} className="region-card">
            <h4>{region.name}</h4>
            <p>{MARKET_CONDITION_LABELS[region.marketCondition]}</p>
            <dl>
              <div><dt>{BOARD_CONTENT.trust}</dt><dd>{region.trust}%</dd></div>
              <div>
                <dt>{BOARD_CONTENT.contractorAvailability}</dt>
                <dd>{contractorAvailability(region.contractorModifier)}</dd>
              </div>
            </dl>
          </article>
        ))}
      </div>
    </section>
  );
}

function contractorAvailability(modifier: number) {
  if (modifier > 0) return `Parem saadavus (+${modifier})`;
  if (modifier < 0) return `Vähem saadavust (−${Math.abs(modifier)})`;
  return "Tavapärane saadavus (0)";
}

function Projects({ game, regionNames }: { game: GameState; regionNames: Map<RegionId, string> }) {
  const activeProjects = game.projects.filter((project) => project.active);
  return (
    <section className="projects-section" aria-labelledby="projects-heading">
      <header className="section-heading">
        <span className="section-code" aria-hidden="true">O / {String(activeProjects.length).padStart(2, "0")}</span>
        <h3 id="projects-heading">{BOARD_CONTENT.projectsHeading}</h3>
      </header>
      {activeProjects.length === 0 ? <p className="empty-note">{BOARD_CONTENT.noProjects}</p> : (
        <div className="project-grid">
          {activeProjects.map((project) => (
            <article key={project.id} className="project-card">
              <header><h4>{project.name}</h4><span>{project.id}</span></header>
              <dl>
                <div><dt>{BOARD_CONTENT.fixedRegion}</dt><dd>{regionNames.get(project.regionId)}</dd></div>
                <div><dt>{BOARD_CONTENT.progress}</dt><dd>{project.progress}%</dd></div>
                <div><dt>{BOARD_CONTENT.paymentAvailable}</dt><dd>{currency.format(project.paymentAvailable)}</dd></div>
                {project.freshContractorStatus !== "idle" ? (
                  <div><dt>{BOARD_CONTENT.freshContractor}</dt><dd>{FRESH_CONTRACTOR_LABELS[project.freshContractorStatus]}{project.freshContractorEffectiveTotal === null ? "" : ` (${project.freshContractorEffectiveTotal})`}</dd></div>
                ) : null}
                <div>
                  <dt>{BOARD_CONTENT.roles}</dt>
                  <dd>{project.requiredRoleIds.map((roleId) => ROLES.find((role) => role.id === roleId)?.name).join(", ")}</dd>
                </div>
              </dl>
              <progress aria-label={`${project.name} progress`} max={100} value={project.progress} />
            </article>
          ))}
        </div>
      )}
    </section>
  );
}
