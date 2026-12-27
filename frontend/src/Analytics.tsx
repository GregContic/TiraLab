import { useEffect, useMemo, useState } from "react";
import type { ReactNode } from "react";
import { Activity, BarChart3, Target, TrendingUp, Award } from "lucide-react";
import { getJson } from "./api";

type Metrics = { attempts:number; made:number; missed:number; fg_pct:number; three_attempts:number; three_made:number; three_pct:number; three_rate:number; efg_pct:number; points_per_shot:number };
type Trend = Metrics & { season:string };
type Zone = { zone:string; attempts:number; made:number; fg_pct:number; points_per_shot:number; attempt_share:number };
type Player = Metrics & { player:string };
const pct = (value:number) => (value*100).toFixed(1) + "%";
const number = (value:number) => value.toLocaleString();

export default function Analytics() {
  const [seasons,setSeasons] = useState<string[]>([]);
  const [season,setSeason] = useState("all");
  const [overview,setOverview] = useState<Metrics|null>(null);
  const [trends,setTrends] = useState<Trend[]>([]);
  const [zones,setZones] = useState<Zone[]>([]);
  const [players,setPlayers] = useState<Player[]>([]);
  const [loading,setLoading] = useState(true);
  const [error,setError] = useState("");

  useEffect(() => {
    getJson<string[]>("/analytics/seasons").then(items => {
      setSeasons(items);
      setSeason(items.length ? items[items.length-1] : "all");
    }).catch(e => setError(e.message));
  }, []);

  useEffect(() => {
    let active = true;
    setLoading(true); setError("");
    const query = season === "all" ? "" : "?season=" + encodeURIComponent(season);
    const playerQuery = season === "all" ? "?limit=12&min_attempts=25" : query + "&limit=12&min_attempts=25";
    Promise.all([
      getJson<Metrics>("/analytics/overview" + query),
      getJson<Trend[]>("/analytics/trends"),
      getJson<Zone[]>("/analytics/zones" + query),
      getJson<Player[]>("/analytics/players" + playerQuery)
    ]).then(([summary,trendRows,zoneRows,playerRows]) => {
      if (!active) return;
      setOverview(summary); setTrends(trendRows); setZones(zoneRows); setPlayers(playerRows);
    }).catch(e => { if (active) setError(e.message); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [season]);

  const maxAttempts = useMemo(() => Math.max(1,...zones.map(z => z.attempts)),[zones]);
  const maxTrend = useMemo(() => Math.max(1,...trends.map(t => t.attempts)),[trends]);

  return <section className="analytics-page">
    <header className="analytics-heading">
      <div><div className="eyebrow"><BarChart3 size={13}/> DATA INTELLIGENCE / LEAGUE ANALYSIS</div><h1>Analytics &amp; insights</h1><p className="sub">Turn shot-level records into measurable basketball insights.</p></div>
      <label className="analytics-season">SEASON<select value={season} onChange={e => setSeason(e.target.value)}><option value="all">All available seasons</option>{seasons.map(item => <option key={item} value={item}>{item}</option>)}</select></label>
    </header>
    {error && <div className="error">Analytics could not load: {error}. Confirm the API is running and the database has been imported.</div>}
    {loading && <div className="analytics-loading">Aggregating shot data…</div>}
    {!loading && overview && <>
      <div className="analytics-kpis">
        <AnalyticsMetric icon={<Activity/>} label="SHOT ATTEMPTS" value={number(overview.attempts)} note={number(overview.made) + " made · " + number(overview.missed) + " missed"}/>
        <AnalyticsMetric icon={<Target/>} label="FIELD GOAL %" value={pct(overview.fg_pct)} note="Makes divided by attempts"/>
        <AnalyticsMetric icon={<TrendingUp/>} label="EFFECTIVE FG %" value={pct(overview.efg_pct)} note="Credits the added value of 3-pointers"/>
        <AnalyticsMetric icon={<BarChart3/>} label="3-POINT RATE" value={pct(overview.three_rate)} note={number(overview.three_attempts) + " attempts · " + pct(overview.three_pct) + " accuracy"}/>
      </div>
      <div className="analytics-grid">
        <section className="panel analytics-panel trend-panel">
          <div className="panel-head"><div><div className="eyebrow">LEAGUE EVOLUTION</div><h2>Shot volume by season</h2><p className="muted">Recorded shot volume and effective shooting efficiency.</p></div><span className="count">{trends.length} seasons</span></div>
          <div className="trend-chart">{trends.map(item => <div className="trend-column" key={item.season} title={item.season + ": " + number(item.attempts) + " attempts · eFG " + pct(item.efg_pct)}><div className="trend-bar-track"><i style={{height:Math.max(3,item.attempts/maxTrend*100) + "%"}}/></div><span>{item.season.slice(2,4)}</span><small>{pct(item.efg_pct)}</small></div>)}</div>
          <p className="chart-footnote">Bar height = attempts · label = effective field goal percentage. Select a season above to inspect its profile.</p>
        </section>
        <section className="panel analytics-panel">
          <div className="panel-head"><div><div className="eyebrow">SHOT SELECTION</div><h2>Efficiency by court zone</h2><p className="muted">Volume, accuracy and points per attempt.</p></div></div>
          <div className="analytics-zone-list">{zones.map(item => <div className="analytics-zone" key={item.zone}><div className="analytics-zone-head"><strong>{item.zone}</strong><span>{pct(item.fg_pct)}</span></div><div className="bar"><i style={{width:(item.attempts/maxAttempts*100) + "%"}}/></div><small>{number(item.attempts)} attempts · {pct(item.attempt_share)} of shots · {item.points_per_shot.toFixed(2)} pts/shot</small></div>)}{!zones.length && <p className="muted">No zone records for this selection.</p>}</div>
        </section>
      </div>
      <section className="panel analytics-panel leaderboard-panel">
        <div className="panel-head"><div><div className="eyebrow"><Award size={12}/> PLAYER EFFICIENCY</div><h2>Most efficient high-volume shooters</h2><p className="muted">Ranked by effective field goal percentage, minimum 25 recorded attempts.</p></div><span className="count">TOP {players.length}</span></div>
        <div className="table-scroll"><table className="analytics-table"><thead><tr><th>RANK</th><th>PLAYER</th><th>FGA</th><th>FG%</th><th>3P%</th><th>3P RATE</th><th>eFG%</th><th>PTS / SHOT</th></tr></thead><tbody>{players.map((p,index) => <tr key={p.player}><td>{String(index+1).padStart(2,"0")}</td><td className="analytics-player-name">{p.player}</td><td>{number(p.attempts)}</td><td>{pct(p.fg_pct)}</td><td>{pct(p.three_pct)}</td><td>{pct(p.three_rate)}</td><td className="analytics-highlight">{pct(p.efg_pct)}</td><td>{p.points_per_shot.toFixed(2)}</td></tr>)}</tbody></table></div>
        <p className="chart-footnote">Efficiency is not scoring volume. Consider attempts alongside percentages when interpreting rankings.</p>
      </section>
      <div className="analytics-method"><strong>Methodology:</strong> eFG% = (FGM + 0.5 × 3PM) ÷ FGA. Points per shot = (2 × FGM + 3PM) ÷ FGA. Free throws are excluded because they are not represented in this shot-location dataset. Results describe the records currently loaded in ShotLab.</div>
    </>}
  </section>;
}

function AnalyticsMetric({icon,label,value,note}:{icon:ReactNode;label:string;value:string;note:string}) {
  return <div className="metric analytics-metric"><div className="metric-top"><span>{label}</span><i>{icon}</i></div><strong>{value}</strong><small>{note}</small></div>;
}
