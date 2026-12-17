import { useEffect, useMemo, useState } from "react";
import type { ReactNode } from "react";
import { Activity, Target, Crosshair, TrendingUp, RefreshCw } from "lucide-react";
import Court from "./court";
import { getJson, type Shot, type Summary } from "./api";

export default function App() {
  const [players,setPlayers] = useState<string[]>([]);
  const [seasons,setSeasons] = useState<string[]>([]);
  const [player,setPlayer] = useState("Stephen Curry");
  const [season,setSeason] = useState("2024-25");
  const [shots,setShots] = useState<Shot[]>([]);
  const [summary,setSummary] = useState<Summary | null>(null);
  const [zones,setZones] = useState<{zone:string;attempts:number;made:number;fg_pct:number}[]>([]);
  const [error,setError] = useState("");
  const [loading,setLoading] = useState(true);

  useEffect(() => {
    Promise.all([getJson<string[]>("/players"),getJson<string[]>("/seasons")])
      .then(([p,s]) => { setPlayers(p); setSeasons(s); if(p.length) setPlayer(p[0]); if(s.length) setSeason(s[0]); })
      .catch(e => setError(e.message));
  },[]);
  useEffect(() => {
    if(!player || !season) return;
    setLoading(true); setError("");
    Promise.all([
      getJson<Shot[]>(`/shots?player=${encodeURIComponent(player)}&season=${encodeURIComponent(season)}`),
      getJson<Summary>(`/summary?player=${encodeURIComponent(player)}&season=${encodeURIComponent(season)}`),
      getJson<typeof zones>(`/zones?player=${encodeURIComponent(player)}&season=${encodeURIComponent(season)}`)
    ]).then(([a,b,c]) => {setShots(a);setSummary(b);setZones(c.sort((x,y)=>y.attempts-x.attempts));})
      .catch(e => setError(e.message)).finally(()=>setLoading(false));
  },[player,season]);

  const pct = (n:number) => `${(n*100).toFixed(1)}%`;
  const threeRate = useMemo(()=>summary?.three_pa ? summary.three_pa/summary.fga : 0,[summary]);
  return <main className="shell">
    <aside className="sidebar">
      <div className="brand-mark">S</div><div className="brand">SHOT<span>LAB</span></div>
      <div className="side-label">WORKSPACE</div>
      <div className="nav active"><Activity size={17}/> Shooting overview</div>
      <div className="nav"><Target size={17}/> Player profiles</div>
      <div className="nav"><Crosshair size={17}/> Shot explorer</div>
      <div className="side-bottom"><div className="live-dot"/> LOCAL DATA MODE</div>
    </aside>
    <section className="main">
      <header className="topbar"><div><div className="eyebrow">NBA ANALYTICS / SHOT INTELLIGENCE</div><h1>Shooting overview</h1><p className="sub">Understand the game beyond the box score.</p></div><div className="top-right"><span className="status"><i/> API CONNECTED</span><div className="avatar">SL</div></div></header>
      <div className="toolbar">
        <label>PLAYER<select value={player} onChange={e=>setPlayer(e.target.value)}>{players.map(p=><option key={p}>{p}</option>)}</select></label>
        <label>SEASON<select value={season} onChange={e=>setSeason(e.target.value)}>{seasons.map(s=><option key={s}>{s}</option>)}</select></label>
        <button className="refresh" onClick={()=>{setLoading(true);getJson<Shot[]>(`/shots?player=${encodeURIComponent(player)}&season=${encodeURIComponent(season)}`).then(setShots).finally(()=>setLoading(false));}}><RefreshCw size={15}/> Refresh</button>
      </div>
      {error && <div className="error">Can't reach the API: {error}. Start the backend and seed the database.</div>}
      <div className="metrics">
        <Metric icon={<Target/>} label="FIELD GOALS" value={summary?.fga ?? "—"} detail={`${summary?.fgm ?? 0} made`} />
        <Metric icon={<Activity/>} label="FIELD GOAL %" value={summary ? pct(summary.fg_pct) : "—"} detail="All shot attempts"/>
        <Metric icon={<Crosshair/>} label="3-POINT %" value={summary ? pct(summary.three_pct) : "—"} detail={`${summary?.three_pm ?? 0} / ${summary?.three_pa ?? 0} made`}/>
        <Metric icon={<TrendingUp/>} label="3-POINT RATE" value={summary ? pct(threeRate) : "—"} detail="Share of attempts"/>
      </div>
      <div className="content-grid">
        <section className="panel chart-panel"><div className="panel-head"><div><div className="eyebrow">SHOT DISTRIBUTION</div><h2>{player}</h2></div><span className="count">{shots.length} SHOTS</span></div>
          {loading ? <div className="loading">Loading shot data…</div> : <Court shots={shots}/>}
          <div className="legend"><span><i className="made"/> Made</span><span><i className="missed"/> Missed</span><small>Half-court view · illustrative coordinates</small></div>
        </section>
        <section className="panel zones-panel"><div className="eyebrow">EFFICIENCY BREAKDOWN</div><h2>Shot zones</h2><p className="muted">Attempts and conversion by area</p>
          <div className="zone-list">{zones.map(z=><div className="zone" key={z.zone}><div className="zone-top"><b>{z.zone}</b><span>{pct(z.fg_pct)}</span></div><div className="bar"><i style={{width:`${Math.min(z.fg_pct*100,100)}%`}}/></div><small>{z.made} / {z.attempts} made</small></div>)}</div>
        </section>
      </div>
      <footer>SHOTLAB · MVP BUILD <span>Demo data until a real shot dataset is imported.</span></footer>
    </section>
  </main>;
}
function Metric({icon,label,value,detail}:{icon:ReactNode;label:string;value:string|number;detail:string}) {
  return <div className="metric"><div className="metric-top"><span>{label}</span><i>{icon}</i></div><strong>{value}</strong><small>{detail}</small></div>;
}
