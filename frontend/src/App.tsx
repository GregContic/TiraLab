
import { useEffect, useMemo, useState } from "react";
import type { ReactNode } from "react";
import {
  Activity,
  Target,
  Crosshair,
  TrendingUp,
  RefreshCw,
  Users,
  Filter,
  X,
} from "lucide-react";

import Court from "./court";
import Analytics from "./Analytics";
import { getJson, type Shot, type Summary } from "./api";

type Zone = {
  zone: string;
  attempts: number;
  made: number;
  fg_pct: number;
};

type OutcomeFilter = "all" | "made" | "missed";
type ShotTypeFilter = "all" | "2PT" | "3PT";

function calculateSummary(shots: Shot[]): Summary {
  const fga = shots.length;
  const fgm = shots.filter((s) => s.made).length;
  const threes = shots.filter((s) => s.shot_type === "3PT");
  const three_pa = threes.length;
  const three_pm = threes.filter((s) => s.made).length;

  return {
    fga,
    fgm,
    fg_pct: fga ? fgm / fga : 0,
    three_pa,
    three_pm,
    three_pct: three_pa ? three_pm / three_pa : 0,
  };
}

function calculateZones(shots: Shot[]): Zone[] {
  const grouped = new Map<string, Shot[]>();

  shots.forEach((shot) => {
    const current = grouped.get(shot.zone) ?? [];
    current.push(shot);
    grouped.set(shot.zone, current);
  });

  return Array.from(grouped.entries())
    .map(([zone, attempts]) => {
      const made = attempts.filter((s) => s.made).length;

      return {
        zone,
        attempts: attempts.length,
        made,
        fg_pct: attempts.length ? made / attempts.length : 0,
      };
    })
    .sort((a, b) => b.attempts - a.attempts);
}

function applyFilters(
  shots: Shot[],
  outcome: OutcomeFilter,
  shotType: ShotTypeFilter,
  quarter: string,
  zone: string
) {
  return shots.filter((shot) => {
    if (outcome === "made" && !shot.made) return false;
    if (outcome === "missed" && shot.made) return false;

    if (shotType !== "all" && shot.shot_type !== shotType) {
      return false;
    }

    if (quarter !== "all" && String(shot.period) !== quarter) {
      return false;
    }

    if (zone !== "all" && shot.zone !== zone) {
      return false;
    }

    return true;
  });
}

export default function App() {
  const [activeView, setActiveView] = useState<"overview" | "analytics">("overview");
  const [players, setPlayers] = useState<string[]>([]);
  const [playerSearch, setPlayerSearch] = useState("");
  const [seasons, setSeasons] = useState<string[]>([]);

  const [player, setPlayer] = useState("Stephen Curry");
  const [season, setSeason] = useState("2024-25");

  const [shots, setShots] = useState<Shot[]>([]);
  const [comparisonPlayer, setComparisonPlayer] = useState("");
  const [comparisonShots, setComparisonShots] = useState<Shot[]>([]);

  const [loading, setLoading] = useState(true);
  const [comparisonLoading, setComparisonLoading] = useState(false);
  const [error, setError] = useState("");

  const [outcome, setOutcome] = useState<OutcomeFilter>("all");
  const [shotType, setShotType] = useState<ShotTypeFilter>("all");
  const [quarter, setQuarter] = useState("all");
  const [zone, setZone] = useState("all");
  const [showFilters, setShowFilters] = useState(true);
  const [showComparison, setShowComparison] = useState(true);

  // Load available players and seasons.
  useEffect(() => {
    getJson<string[]>("/players")
      .then((availablePlayers) => {
        setPlayers(availablePlayers);

        if (availablePlayers.length) {
          setPlayer(
            availablePlayers.includes("Stephen Curry")
              ? "Stephen Curry"
              : availablePlayers[0]
          );

          const defaultComparison = availablePlayers.includes("LeBron James")
            ? "LeBron James"
            : availablePlayers.find((p) => p !== "Stephen Curry") ?? "";

          setComparisonPlayer(defaultComparison);
        }

      })
      .catch((e) => setError(e.message));
  }, []);

  // Only offer seasons in which the selected player has shot records.
  useEffect(() => {
    if (!player) return;
    let active = true;
    getJson<string[]>(`/seasons?player=${encodeURIComponent(player)}`)
      .then((availableSeasons) => {
        if (!active) return;
        setSeasons(availableSeasons);
        setSeason((current) => availableSeasons.includes(current)
          ? current
          : availableSeasons.includes("2024-25") ? "2024-25" : availableSeasons[0] ?? "");
      })
      .catch((e) => { if (active) setError(e.message); });
    return () => { active = false; };
  }, [player]);

  // Load primary player's shots.
  useEffect(() => {
    if (!player || !season) return;

    let active = true;

    setLoading(true);
    setError("");
    setShots([]);

    getJson<Shot[]>(
      `/shots?player=${encodeURIComponent(player)}&season=${encodeURIComponent(season)}`
    )
      .then((data) => {
        if (active) setShots(data);
      })
      .catch((e) => {
        if (active) setError(e.message);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [player, season]);

  // Load comparison player's shots.
  useEffect(() => {
    if (!comparisonPlayer || !season || comparisonPlayer === player) {
      setComparisonShots([]);
      return;
    }

    let active = true;

    setComparisonLoading(true);
    setComparisonShots([]);

    getJson<Shot[]>(
      `/shots?player=${encodeURIComponent(comparisonPlayer)}&season=${encodeURIComponent(season)}`
    )
      .then((data) => {
        if (active) setComparisonShots(data);
      })
      .catch((e) => {
        if (active) setError(e.message);
      })
      .finally(() => {
        if (active) setComparisonLoading(false);
      });

    return () => {
      active = false;
    };
  }, [comparisonPlayer, season, player]);

  const filteredShots = useMemo(
    () => applyFilters(shots, outcome, shotType, quarter, zone),
    [shots, outcome, shotType, quarter, zone]
  );

  const filteredComparisonShots = useMemo(
    () =>
      applyFilters(
        comparisonShots,
        outcome,
        shotType,
        quarter,
        zone
      ),
    [comparisonShots, outcome, shotType, quarter, zone]
  );

  const summary = useMemo(
    () => calculateSummary(filteredShots),
    [filteredShots]
  );

  const comparisonSummary = useMemo(
    () => calculateSummary(filteredComparisonShots),
    [filteredComparisonShots]
  );

  const zones = useMemo(
    () => calculateZones(filteredShots),
    [filteredShots]
  );

  const matchingPlayers = useMemo(() => {
    const query = playerSearch.trim().toLowerCase();
    return players.filter((name) => name.toLowerCase().includes(query));
  }, [players, playerSearch]);

  const availableZones = useMemo(
    () => [...new Set(shots.map((s) => s.zone))].sort(),
    [shots]
  );

  const availableQuarters = useMemo(
    () => [...new Set(shots.map((s) => String(s.period)))].sort(),
    [shots]
  );

  const pct = (n: number) => `${(n * 100).toFixed(1)}%`;

  const threeRate = summary.fga
    ? summary.three_pa / summary.fga
    : 0;

  const comparisonThreeRate = comparisonSummary.fga
    ? comparisonSummary.three_pa / comparisonSummary.fga
    : 0;

  const resetFilters = () => {
    setOutcome("all");
    setShotType("all");
    setQuarter("all");
    setZone("all");
  };

  const activeFilters =
    outcome !== "all" ||
    shotType !== "all" ||
    quarter !== "all" ||
    zone !== "all";

  return (
    <main className="shell">
      <header className="site-nav">
        <div className="site-brand"><div className="brand-mark">S</div><div className="brand">SHOT<span>LAB</span></div></div>
        <nav className="site-links" aria-label="Main navigation">
          <a className={activeView === "overview" ? "selected" : ""} href="#overview" onClick={() => setActiveView("overview")}><Activity size={15}/> Overview</a>
          <a href="#comparison" onClick={() => setActiveView("overview")}><Users size={15}/> Player comparison</a>
          <a href="#shot-explorer" onClick={() => setActiveView("overview")}><Crosshair size={15}/> Shot explorer</a>
          <a className={activeView === "analytics" ? "selected" : ""} href="#analytics" onClick={(e) => { e.preventDefault(); setActiveView("analytics"); }}><TrendingUp size={15}/> Analytics</a>
        </nav>
        <div className="site-live"><i/> NBA DATA</div>
      </header>
      <section className="main" id="overview" style={{ display: activeView === "analytics" ? "none" : undefined }}>
        <header className="topbar">
          <div>
            <div className="eyebrow">
              NBA ANALYTICS / SHOT INTELLIGENCE
            </div>
            <h1>Shooting overview</h1>
            <p className="sub">
              Understand the game beyond the box score.
            </p>
          </div>

          <div className="top-right">
            <span className="status">
              <i /> API CONNECTED
            </span>
            <div className="avatar">SL</div>
          </div>
        </header>

        <div className="dashboard-grid"><div className="dashboard-left">
        {/* Main player and season selectors */}
        <div className="toolbar">
          <label className="player-picker">
            PLAYER
            <input className="player-search" type="search" placeholder="Search players..." value={playerSearch} onChange={(e) => setPlayerSearch(e.target.value)} aria-label="Search players" />
            <select
              value={player}
              onChange={(e) => setPlayer(e.target.value)}
            >
              {matchingPlayers.map((p) => (
                <option key={p} value={p}>
                  {p}
                </option>
              ))}
            </select>
          </label>

          <label>
            SEASON
            <select
              value={season}
              onChange={(e) => setSeason(e.target.value)}
            >
              {seasons.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </label>

          <button
            className="refresh"
            onClick={() => {
              setSeason((current) => current);
              setPlayer((current) => current);
              window.location.reload();
            }}
          >
            <RefreshCw size={15} />
            Refresh
          </button>
        </div>

        {error && (
          <div className="error">
            Can't reach the API: {error}. Check that the backend is running.
          </div>
        )}

        {/* Interactive filters */}
        <section className="panel filters-panel" id="shot-explorer">
          <div className="section-heading">
            <div>
              <div className="eyebrow">
                <Filter size={12} /> SHOT EXPLORER
              </div>
              <h2>Interactive filters</h2>
              <p className="muted">
                Narrow down the shots displayed on the court.
              </p>
            </div>

            <div className="filter-actions">
              {activeFilters && (
                <button className="text-button" onClick={resetFilters}>
                  <X size={13} /> Clear filters
                </button>
              )}

              <button
                className="outline-button"
                onClick={() => setShowFilters((v) => !v)}
              >
                {showFilters ? "Hide filters" : "Show filters"}
              </button>
            </div>
          </div>

          {showFilters && (
            <div className="filter-controls">
              <label>
                SHOT RESULT
                <select
                  value={outcome}
                  onChange={(e) =>
                    setOutcome(e.target.value as OutcomeFilter)
                  }
                >
                  <option value="all">All attempts</option>
                  <option value="made">Made shots</option>
                  <option value="missed">Missed shots</option>
                </select>
              </label>

              <label>
                SHOT TYPE
                <select
                  value={shotType}
                  onChange={(e) =>
                    setShotType(e.target.value as ShotTypeFilter)
                  }
                >
                  <option value="all">All shot types</option>
                  <option value="2PT">2-pointers</option>
                  <option value="3PT">3-pointers</option>
                </select>
              </label>

              <label>
                QUARTER
                <select
                  value={quarter}
                  onChange={(e) => setQuarter(e.target.value)}
                >
                  <option value="all">All quarters</option>
                  {availableQuarters.map((q) => (
                    <option key={q} value={q}>
                      {q === "5" ? "Overtime" : `Quarter ${q}`}
                    </option>
                  ))}
                </select>
              </label>

              <label>
                SHOT ZONE
                <select
                  value={zone}
                  onChange={(e) => setZone(e.target.value)}
                >
                  <option value="all">All zones</option>
                  {availableZones.map((z) => (
                    <option key={z} value={z}>
                      {z}
                    </option>
                  ))}
                </select>
              </label>
            </div>
          )}

          <div className="filter-result">
            Showing <strong>{filteredShots.length.toLocaleString()}</strong>{" "}
            of {shots.length.toLocaleString()} attempts
            {activeFilters && <span> · Filters active</span>}
          </div>
        </section>

        {/* Metrics */}
        <div className="metrics">
          <Metric
            icon={<Target />}
            label="FIELD GOALS"
            value={summary.fga.toLocaleString()}
            detail={`${summary.fgm.toLocaleString()} made`}
          />

          <Metric
            icon={<Activity />}
            label="FIELD GOAL %"
            value={pct(summary.fg_pct)}
            detail="Filtered shot attempts"
          />

          <Metric
            icon={<Crosshair />}
            label="3-POINT %"
            value={pct(summary.three_pct)}
            detail={`${summary.three_pm} / ${summary.three_pa} made`}
          />

          <Metric
            icon={<TrendingUp />}
            label="3-POINT RATE"
            value={pct(threeRate)}
            detail="Share of attempts"
          />
        </div>

        <section className="panel zones-panel left-zones-panel">
          <div className="eyebrow">EFFICIENCY BREAKDOWN</div>
          <h2>Shot zones</h2>
          <p className="muted">Attempts and conversion by area</p>
          <div className="zone-list">
            {zones.map((z) => (
              <div className="zone" key={z.zone}>
                <div className="zone-top"><b>{z.zone}</b><span>{pct(z.fg_pct)}</span></div>
                <div className="bar"><i style={{ width: `${Math.min(z.fg_pct * 100, 100)}%` }} /></div>
                <small>{z.made} / {z.attempts} made</small>
              </div>
            ))}
            {!zones.length && <p className="muted">No shots match these filters.</p>}
          </div>
        </section>

        </div><div className="dashboard-right">
        {/* Shot chart */}
        <div className="content-grid">
          <section className="panel chart-panel">
            <div className="panel-head">
              <div>
                <div className="eyebrow">SHOT DISTRIBUTION</div>
                <h2>{player}</h2>
              </div>
              <span className="count">
                {filteredShots.length.toLocaleString()} SHOTS
              </span>
            </div>

            {loading ? (
              <div className="loading">Loading shot data…</div>
            ) : (
              <Court shots={filteredShots} />
            )}

            <div className="legend">
              <span>
                <i className="made" /> Made
              </span>
              <span>
                <i className="missed" /> Missed
              </span>
              <small>Half-court view · filtered attempts</small>
            </div>
          </section>


        </div></div>
        </div>

        {/* Player comparison */}
        <section className="panel comparison-panel" id="comparison">
          <div className="section-heading">
            <div>
              <div className="eyebrow">
                <Users size={12} /> PLAYER ANALYTICS
              </div>
              <h2>Player comparison</h2>
              <p className="muted">
                Compare two players using the same season and filters.
              </p>
            </div>

            <button
              className="outline-button"
              onClick={() => setShowComparison((v) => !v)}
            >
              {showComparison ? "Hide comparison" : "Show comparison"}
            </button>
          </div>

          {showComparison && (
            <>
              <div className="comparison-selectors">
                <div className="comparison-player primary-player">
                  <span>PLAYER 1</span>
                  <strong>{player}</strong>
                </div>

                <div className="versus">VS</div>

                <label className="comparison-player">
                  <span>PLAYER 2</span>
                  <select
                    value={comparisonPlayer}
                    onChange={(e) => setComparisonPlayer(e.target.value)}
                  >
                    <option value="">Select a player</option>
                    {players
                      .filter((p) => p !== player)
                      .map((p) => (
                        <option key={p} value={p}>
                          {p}
                        </option>
                      ))}
                  </select>
                </label>
              </div>

              {comparisonLoading ? (
                <div className="loading comparison-loading">
                  Loading comparison data…
                </div>
              ) : comparisonPlayer ? (
                <div className="comparison-table-wrap">
                  <table className="comparison-table">
                    <thead>
                      <tr>
                        <th>STATISTIC</th>
                        <th>{player}</th>
                        <th>{comparisonPlayer}</th>
                      </tr>
                    </thead>
                    <tbody>
                      <ComparisonRow
                        label="Field goal attempts"
                        first={summary.fga.toLocaleString()}
                        second={comparisonSummary.fga.toLocaleString()}
                        firstValue={summary.fga}
                        secondValue={comparisonSummary.fga}
                      />

                      <ComparisonRow
                        label="Field goals made"
                        first={summary.fgm.toLocaleString()}
                        second={comparisonSummary.fgm.toLocaleString()}
                        firstValue={summary.fgm}
                        secondValue={comparisonSummary.fgm}
                      />

                      <ComparisonRow
                        label="Field goal percentage"
                        first={pct(summary.fg_pct)}
                        second={pct(comparisonSummary.fg_pct)}
                        firstValue={summary.fg_pct}
                        secondValue={comparisonSummary.fg_pct}
                        percentage
                      />

                      <ComparisonRow
                        label="3-point attempts"
                        first={summary.three_pa.toLocaleString()}
                        second={comparisonSummary.three_pa.toLocaleString()}
                        firstValue={summary.three_pa}
                        secondValue={comparisonSummary.three_pa}
                      />

                      <ComparisonRow
                        label="3-point percentage"
                        first={pct(summary.three_pct)}
                        second={pct(comparisonSummary.three_pct)}
                        firstValue={summary.three_pct}
                        secondValue={comparisonSummary.three_pct}
                        percentage
                      />

                      <ComparisonRow
                        label="3-point rate"
                        first={pct(threeRate)}
                        second={pct(comparisonThreeRate)}
                        firstValue={threeRate}
                        secondValue={comparisonThreeRate}
                        percentage
                      />
                    </tbody>
                  </table>

                  <div className="comparison-courts">
                    <div className="comparison-chart">
                      <div className="eyebrow">{player.toUpperCase()}</div>
                      <Court shots={filteredShots} />
                      <span>{filteredShots.length.toLocaleString()} attempts</span>
                    </div>

                    <div className="comparison-chart">
                      <div className="eyebrow">
                        {comparisonPlayer.toUpperCase()}
                      </div>
                      <Court shots={filteredComparisonShots} />
                      <span>
                        {filteredComparisonShots.length.toLocaleString()} attempts
                      </span>
                    </div>
                  </div>
                </div>
              ) : (
                <p className="muted comparison-empty">
                  Select another player to start comparing.
                </p>
              )}
            </>
          )}
        </section>

        <footer>
          SHOTLAB · NBA SHOT ANALYTICS
          <span>Data source: NBA shot location dataset</span>
        </footer>
      </section>
      {activeView === "analytics" && <Analytics />}
    </main>
  );
}

function Metric({
  icon,
  label,
  value,
  detail,
}: {
  icon: ReactNode;
  label: string;
  value: string | number;
  detail: string;
}) {
  return (
    <div className="metric">
      <div className="metric-top">
        <span>{label}</span>
        <i>{icon}</i>
      </div>
      <strong>{value}</strong>
      <small>{detail}</small>
    </div>
  );
}

function ComparisonRow({
  label,
  first,
  second,
  firstValue,
  secondValue,
  percentage = false,
}: {
  label: string;
  first: string;
  second: string;
  firstValue: number;
  secondValue: number;
  percentage?: boolean;
}) {
  let winner = "tie";

  if (firstValue > secondValue) winner = "first";
  if (secondValue > firstValue) winner = "second";

  return (
    <tr>
      <td>{label}</td>
      <td className={winner === "first" ? "comparison-winner" : ""}>
        {first}
        {winner === "first" && <span className="winner-mark"> ↑</span>}
      </td>
      <td className={winner === "second" ? "comparison-winner" : ""}>
        {second}
        {winner === "second" && <span className="winner-mark"> ↑</span>}
      </td>
    </tr>
  );
}
