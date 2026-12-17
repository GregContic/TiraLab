import type { Shot } from "./api";

export default function Court({shots}:{shots:Shot[]}) {
  // Coordinates are displayed as a half-court view. Dataset coordinate systems may need normalization.
  const px = (x:number) => 250 + (x / 25) * 220;
  const py = (y:number) => 420 - (y / 47) * 390;
  return <svg viewBox="0 0 500 440" className="court" role="img" aria-label="Shot chart court">
    <rect x="20" y="20" width="460" height="400" rx="4" className="court-fill"/>
    <path d="M20 420H480 M20 20H480 M20 20V420 M480 20V420" className="court-line"/>
    <path d="M170 420V300H330V420 M170 300 A80 80 0 0 0 330 300" className="court-line"/>
    <circle cx="250" cy="300" r="60" className="court-line"/>
    <path d="M90 420 A160 160 0 0 1 410 420" className="court-line"/>
    <path d="M90 420V380 M410 420V380" className="court-line"/>
    <circle cx="250" cy="395" r="9" className="rim"/>
    {shots.map(s => <circle key={s.id} cx={px(s.x)} cy={py(s.y)} r="5.2" className={s.made ? "shot-made" : "shot-missed"}><title>{`${s.made ? "Made" : "Missed"} ${s.shot_type} · ${s.zone}`}</title></circle>)}
  </svg>;
}
