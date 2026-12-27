from fastapi import FastAPI, Depends, Query
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy.orm import Session
from sqlalchemy import func, Integer
from .database import Base, engine, get_db
from .models import Shot
from .analytics import router as analytics_router
import os
Base.metadata.create_all(bind=engine)
app = FastAPI(title="ShotLab API", version="0.2.0")
app.include_router(analytics_router)
allowed_origins = [
    "http://localhost:5173",
    "http://127.0.0.1:5173",
]

frontend_url = os.getenv("FRONTEND_URL")
if frontend_url:
    allowed_origins.append(frontend_url)

app.add_middleware(
    CORSMiddleware,
    allow_origins=allowed_origins,
    allow_origin_regex=r"https://.*\.vercel\.app",
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

@app.get("/api/health")
def health():
    return {"status": "ok", "service": "ShotLab API"}

@app.get("/api/players")
def players(db: Session = Depends(get_db)):
    rows = db.query(Shot.player).distinct().order_by(Shot.player).all()
    return [r[0] for r in rows]

@app.get("/api/seasons")
def seasons(player: str = Query(...), db: Session = Depends(get_db)):
    rows = (
        db.query(Shot.season)
        .filter(Shot.player == player)
        .distinct()
        .order_by(Shot.season.desc())
        .all()
    )
    return [r[0] for r in rows]

@app.get("/api/shots")
def shots(
    player: str = Query(...),
    season: str = Query("2024-25"),
    db: Session = Depends(get_db),
):
    rows = db.query(Shot).filter(Shot.player == player, Shot.season == season).all()
    return [{
        "id": s.id, "player": s.player, "team": s.team, "season": s.season,
        "period": s.period, "shot_type": s.shot_type, "zone": s.zone,
        "x": s.x, "y": s.y, "made": s.made
    } for s in rows]

@app.get("/api/summary")
def summary(player: str, season: str = "2024-25", db: Session = Depends(get_db)):
    q = db.query(Shot).filter(Shot.player == player, Shot.season == season)
    total = q.count()
    made = q.filter(Shot.made.is_(True)).count()
    threes = q.filter(Shot.shot_type == "3PT")
    three_a = threes.count()
    three_m = threes.filter(Shot.made.is_(True)).count()
    return {
        "fga": total, "fgm": made, "fg_pct": made / total if total else 0,
        "three_pa": three_a, "three_pm": three_m,
        "three_pct": three_m / three_a if three_a else 0
    }

@app.get("/api/zones")
def zones(player: str, season: str = "2024-25", db: Session = Depends(get_db)):
    rows = db.query(
        Shot.zone, func.count(Shot.id), func.sum(Shot.made.cast(Integer))
    ).filter(Shot.player == player, Shot.season == season).group_by(Shot.zone).all()
    return [{"zone": z, "attempts": int(a), "made": int(m or 0),
             "fg_pct": (int(m or 0) / int(a)) if a else 0} for z, a, m in rows]
