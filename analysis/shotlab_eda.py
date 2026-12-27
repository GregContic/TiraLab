"""Reproducible EDA for raw NBA shot-location CSV/ZIP exports."""
import argparse,json,math
from pathlib import Path
import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
import pandas as pd
ALIASES={"player":["PLAYER_NAME","player"],"season":["SEASON_2","SEASON_1","season"],"made":["SHOT_MADE","made"],"shot_type":["SHOT_TYPE","shot_type"],"zone":["BASIC_ZONE","zone"],"x":["LOC_X","x"],"y":["LOC_Y","y"],"distance":["SHOT_DISTANCE","distance"],"position":["POSITION_GROUP","POSITION","position"],"team":["TEAM_NAME","team"],"quarter":["QUARTER","quarter"],"minutes_left":["MINS_LEFT","minutes_left"],"seconds_left":["SECS_LEFT","seconds_left"]}
REQUIRED=["player","season","made","shot_type","zone"]
def load_shots(input_path):
 p=Path(input_path); files=[p] if p.is_file() else sorted(list(p.glob("*.csv"))+list(p.glob("*.zip"))) if p.is_dir() else []
 if not files: raise FileNotFoundError(f"No CSV/ZIP inputs found: {p}")
 frames=[pd.read_csv(f,compression="infer",low_memory=False).assign(__source_file=f.name) for f in files]
 raw=pd.concat(frames,ignore_index=True,sort=False); lookup={str(c).strip().lower():str(c) for c in raw.columns}; mapping={}
 for k,aliases in ALIASES.items():
  for alias in aliases:
   if alias.lower() in lookup: mapping[k]=lookup[alias.lower()]; break
 missing=[k for k in REQUIRED if k not in mapping]
 if missing: raise ValueError("Missing required fields: "+", ".join(missing))
 d=pd.DataFrame(index=raw.index)
 for k,c in mapping.items(): d[k]=raw[c]
 d["source_file"]=raw["__source_file"].astype(str)
 for k in ("player","season","zone","position","team"):
  if k in d: d[k]=d[k].astype("string").str.strip().replace({"":pd.NA,"nan":pd.NA})
 truth={"true","1","yes","made","made shot","y"}; false={"false","0","no","missed","missed shot","n"}
 v=d.made.astype("string").str.strip().str.lower()
 d["made"]=v.map(lambda x:True if x in truth else False if x in false else pd.NA).astype("boolean")
 v=d.shot_type.astype("string").str.strip().str.upper()
 d["shot_type"]=v.map(lambda x:"3PT" if str(x).startswith("3") else "2PT" if str(x).startswith("2") else pd.NA)
 for k in ("x","y","distance","quarter","minutes_left","seconds_left"):
  if k in d: d[k]=pd.to_numeric(d[k],errors="coerce")
 dup_mask=raw.drop(columns=["__source_file"]).duplicated(); dup=int(dup_mask.sum()); d=d.loc[~dup_mask].copy()
 missingness={k:int(d[k].isna().sum()) for k in REQUIRED}; bad=d[REQUIRED].isna().any(axis=1); dropped=int(bad.sum()); d=d.loc[~bad].copy()
 d["made"]=d.made.astype(bool); d["shot_value"]=d.shot_type.map({"2PT":2,"3PT":3}).astype(int); d["points"]=d.shot_value*d.made.astype(int)
 d["loc_valid"]=d.x.notna()&d.y.notna() if {"x","y"}.issubset(d.columns) else pd.Series(False,index=d.index)
 audit={"source_files":[f.name for f in files],"raw_rows":len(raw),"exact_duplicates_removed":dup,"rows_missing_required_fields_removed":dropped,"missing_required_fields_before_filter":missingness,"clean_rows":len(d),"rows_without_coordinates":int((~d["loc_valid"]).sum()),"coordinate_coverage_pct":round(float(d.loc_valid.mean()*100),2) if len(d) else 0,"seasons":sorted(d.season.astype(str).unique().tolist()),"players":int(d.player.nunique()),"column_mapping":mapping}
 return d.reset_index(drop=True),audit
def summarize(d,group):
 g=d.groupby(group,dropna=False).agg(attempts=("made","size"),made=("made","sum"),three_attempts=("shot_type",lambda s:int((s=="3PT").sum())),three_made=("points",lambda s:int(((d.loc[s.index,"shot_type"]=="3PT")&d.loc[s.index,"made"]).sum())),points=("points","sum")).reset_index()
 div=lambda a,b:a/b.where(b.ne(0))
 g["fg_pct"]=div(g.made,g.attempts); g["three_pct"]=div(g.three_made,g.three_attempts); g["three_rate"]=div(g.three_attempts,g.attempts); g["efg_pct"]=div(g.made+.5*g.three_made,g.attempts); g["points_per_shot"]=div(g.points,g.attempts)
 return g.sort_values("attempts",ascending=False).reset_index(drop=True)
def analyze(d,min_attempts=100):
 out={"seasons":summarize(d,"season").sort_values("season"),"zones":summarize(d,"zone"),"players":summarize(d,"player")}
 out["players"]=out["players"].query("attempts >= @min_attempts").sort_values(["efg_pct","attempts"],ascending=False)
 if "distance" in d and d.distance.notna().any():
  x=d.dropna(subset=["distance"]).copy(); x["distance_band"]=pd.cut(x.distance,[-math.inf,4,8,16,24,math.inf],labels=["0–4 ft","4–8 ft","8–16 ft","16–24 ft","24+ ft"]); out["distance"]=summarize(x,"distance_band")
 if "position" in d and d.position.notna().any(): out["positions"]=summarize(d.dropna(subset=["position"]),"position")
 if {"quarter","minutes_left","seconds_left"}.issubset(d.columns):
  x=d.dropna(subset=["quarter","minutes_left","seconds_left"]).copy(); sec=x.minutes_left*60+x.seconds_left; x["game_phase"]="Other"; x.loc[(x.quarter>=4)&(sec<=300),"game_phase"]="Final 5 minutes (Q4/OT)"; out["game_phase"]=summarize(x,"game_phase")
 return out
def _chart(path,draw):
 fig,ax=plt.subplots(figsize=(10,5.5)); draw(ax); fig.tight_layout(); fig.savefig(path,dpi=160,bbox_inches="tight"); plt.close(fig)
def write_outputs(d,a,s,outdir,min_attempts=100):
 out=Path(outdir); out.mkdir(parents=True,exist_ok=True); (out/"data_quality.json").write_text(json.dumps(a,indent=2),encoding="utf-8")
 for name,frame in s.items(): frame.to_csv(out/f"{name}_summary.csv",index=False)
 _chart(out/"season_trends.png",lambda ax:(ax.bar(s["seasons"].season.astype(str),s["seasons"].attempts),ax.set_title("Shot attempts by season"),ax.tick_params(axis="x",rotation=45)))
 _chart(out/"zone_efficiency.png",lambda ax:(ax.barh(s["zones"].zone.astype(str),s["zones"].points_per_shot),ax.set_title("Points per shot by zone"),ax.set_xlabel("Points per shot"),ax.invert_yaxis()))
 top=s["players"].head(15).sort_values("efg_pct"); _chart(out/"top_shooters.png",lambda ax:(ax.barh(top.player.astype(str),top.efg_pct*100),ax.set_title(f"Top shooters by eFG% (minimum {min_attempts} attempts)"),ax.set_xlabel("eFG%")))
 z=s["zones"].query("attempts >= @min_attempts").sort_values("points_per_shot",ascending=False).head(1)
 best=f"{z.iloc[0]['zone']} led eligible zones at {z.iloc[0]['points_per_shot']:.3f} points/shot ({int(z.iloc[0]['attempts']):,} attempts)." if len(z) else "No zone met the minimum-attempt threshold."
 seasons=s["seasons"]; trend="Season comparison unavailable."
 if len(seasons)>1:
  first,last=seasons.iloc[0],seasons.iloc[-1]; trend=f"Attempts changed from {int(first.attempts):,} in {first.season} to {int(last.attempts):,} in {last.season}; eFG% changed from {first.efg_pct:.1%} to {last.efg_pct:.1%}."
 report=f"""# ShotLab — Exploratory Data Analysis

## Executive summary
- Clean records: {len(d):,}
- Players: {d.player.nunique():,}
- Seasons: {d.season.nunique():,}
- Coordinate coverage: {a['coordinate_coverage_pct']:.1f}%

## Findings
- {trend}
- {best}
- Player rankings use at least {min_attempts:,} attempts and rank by eFG%; interpret efficiency alongside volume.

## Data quality
- Raw rows: {a['raw_rows']:,}
- Exact duplicates removed: {a['exact_duplicates_removed']:,}
- Rows removed for missing required fields: {a['rows_missing_required_fields_removed']:,}
- Rows without coordinates: {a['rows_without_coordinates']:,}
- See data_quality.json for field-level missingness and source-column mapping.

## Metrics
FG% = FGM/FGA. 3P% = 3PM/3PA. 3-point rate = 3PA/FGA. eFG% = (FGM + 0.5 × 3PM)/FGA. Points per shot = field-goal points/FGA.

## Limitations
This is shot-attempt data, not possession-level data. It does not independently measure defensive pressure, assists, rebounds, possessions, or complete player scoring. Free throws are excluded. Findings are descriptive, not causal, and apply only to supplied source files. Verify source provenance, definitions, coverage, and redistribution terms before publishing.
"""
 report_path=out/"findings_report.md"; report_path.write_text(report,encoding="utf-8"); return report_path
def run_eda(input_path,output_dir="analysis/outputs",min_attempts=100):
 d,a=load_shots(input_path); s=analyze(d,min_attempts); report=write_outputs(d,a,s,output_dir,min_attempts); return {"data":d,"quality":a,"summaries":s,"report_path":report}
def main():
 p=argparse.ArgumentParser(description="Run reproducible ShotLab NBA shot EDA."); p.add_argument("--input",required=True); p.add_argument("--output",default="analysis/outputs"); p.add_argument("--min-player-attempts",type=int,default=100); a=p.parse_args(); r=run_eda(a.input,a.output,a.min_player_attempts); print(f"EDA complete: {len(r['data']):,} clean records. Report: {r['report_path']}")
if __name__=="__main__": main()
