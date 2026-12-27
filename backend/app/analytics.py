"""SQL-side analytical endpoints for NBA shot data."""
from fastapi import APIRouter, Depends, Query
from sqlalchemy import and_, case, func
from sqlalchemy.orm import Session
from .database import get_db
from .models import Shot

router = APIRouter(prefix="/analytics", tags=["analytics"])

def aggregate_query(db: Session, season: str | None = None):
    query = db.query(
        func.count(Shot.id).label("attempts"),
        func.coalesce(func.sum(case((Shot.made.is_(True), 1), else_=0)), 0).label("made"),
        func.coalesce(func.sum(case((and_(Shot.made.is_(True), Shot.shot_type == "3PT"), 1), else_=0)), 0).label("threes_made"),
        func.coalesce(func.sum(case((Shot.shot_type == "3PT", 1), else_=0)), 0).label("three_attempts"),
    )
    return query.filter(Shot.season == season) if season else query

def metrics(attempts, made, threes_made, three_attempts):
    attempts, made = int(attempts or 0), int(made or 0)
    threes_made, three_attempts = int(threes_made or 0), int(three_attempts or 0)
    return {
        "attempts": attempts, "made": made, "missed": attempts - made,
        "fg_pct": made / attempts if attempts else 0,
        "three_attempts": three_attempts, "three_made": threes_made,
        "three_pct": threes_made / three_attempts if three_attempts else 0,
        "three_rate": three_attempts / attempts if attempts else 0,
        "efg_pct": (made + 0.5 * threes_made) / attempts if attempts else 0,
        "points_per_shot": (2 * made + threes_made) / attempts if attempts else 0,
    }

@router.get("/seasons")
def analytics_seasons(db: Session = Depends(get_db)):
    return [row[0] for row in db.query(Shot.season).distinct().order_by(Shot.season).all()]

@router.get("/overview")
def analytics_overview(season: str | None = Query(default=None), db: Session = Depends(get_db)):
    row = aggregate_query(db, season).one()
    return metrics(row.attempts, row.made, row.threes_made, row.three_attempts)

@router.get("/trends")
def analytics_trends(db: Session = Depends(get_db)):
    rows = db.query(
        Shot.season.label("season"), func.count(Shot.id).label("attempts"),
        func.coalesce(func.sum(case((Shot.made.is_(True), 1), else_=0)), 0).label("made"),
        func.coalesce(func.sum(case((and_(Shot.made.is_(True), Shot.shot_type == "3PT"), 1), else_=0)), 0).label("threes_made"),
        func.coalesce(func.sum(case((Shot.shot_type == "3PT", 1), else_=0)), 0).label("three_attempts"),
    ).group_by(Shot.season).order_by(Shot.season).all()
    return [{"season": row.season, **metrics(row.attempts, row.made, row.threes_made, row.three_attempts)} for row in rows]

@router.get("/zones")
def analytics_zones(season: str | None = Query(default=None), db: Session = Depends(get_db)):
    query = db.query(
        Shot.zone.label("zone"), func.count(Shot.id).label("attempts"),
        func.coalesce(func.sum(case((Shot.made.is_(True), 1), else_=0)), 0).label("made"),
        func.coalesce(func.sum(case((and_(Shot.made.is_(True), Shot.shot_type == "3PT"), 1), else_=0)), 0).label("threes_made"),
    )
    if season:
        query = query.filter(Shot.season == season)
    rows = query.group_by(Shot.zone).order_by(func.count(Shot.id).desc()).all()
    result = []
    for row in rows:
        attempts, made, threes = int(row.attempts), int(row.made), int(row.threes_made)
        result.append({
            "zone": row.zone or "Unknown", "attempts": attempts, "made": made,
            "fg_pct": made / attempts if attempts else 0,
            "points_per_shot": (2 * made + threes) / attempts if attempts else 0,
        })
    total = sum(item["attempts"] for item in result)
    for item in result:
        item["attempt_share"] = item["attempts"] / total if total else 0
    return result

@router.get("/players")
def analytics_players(
    season: str | None = Query(default=None),
    min_attempts: int = Query(default=25, ge=1, le=1000000),
    limit: int = Query(default=20, ge=1, le=100),
    db: Session = Depends(get_db),
):
    query = db.query(
        Shot.player.label("player"), func.count(Shot.id).label("attempts"),
        func.coalesce(func.sum(case((Shot.made.is_(True), 1), else_=0)), 0).label("made"),
        func.coalesce(func.sum(case((and_(Shot.made.is_(True), Shot.shot_type == "3PT"), 1), else_=0)), 0).label("threes_made"),
        func.coalesce(func.sum(case((Shot.shot_type == "3PT", 1), else_=0)), 0).label("three_attempts"),
    )
    if season:
        query = query.filter(Shot.season == season)
    rows = query.group_by(Shot.player).having(func.count(Shot.id) >= min_attempts).all()
    players = [{"player": row.player, **metrics(row.attempts, row.made, row.threes_made, row.three_attempts)} for row in rows]
    players.sort(key=lambda item: (item["efg_pct"], item["attempts"]), reverse=True)
    return players[:limit]
