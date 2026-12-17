import random
from .database import Base, engine, SessionLocal
from .models import Shot

PLAYERS = {
    "Stephen Curry": ("GSW", 0.43),
    "Jayson Tatum": ("BOS", 0.37),
    "Luka Doncic": ("DAL", 0.38),
}
ZONES = ["Restricted Area", "Paint", "Mid-Range", "Left Corner 3", "Right Corner 3", "Above the Break 3"]

def seed():
    Base.metadata.create_all(bind=engine)
    db = SessionLocal()
    try:
        if db.query(Shot).count():
            print("Database already contains shots; skipping demo seed.")
            return
        random.seed(21)
        rows = []
        for player, (team, rate) in PLAYERS.items():
            for i in range(160):
                is_three = random.random() < 0.48
                zone = random.choices(ZONES, weights=[20, 10, 12, 8, 8, 42])[0]
                if zone in ("Left Corner 3", "Right Corner 3", "Above the Break 3"):
                    is_three = True
                elif zone != "Unknown":
                    is_three = False
                # Coordinates are illustrative half-court coordinates in feet.
                if zone == "Restricted Area":
                    x, y = random.uniform(-6, 6), random.uniform(2, 9)
                elif zone == "Paint":
                    x, y = random.uniform(-8, 8), random.uniform(9, 18)
                elif zone == "Mid-Range":
                    x, y = random.uniform(-20, 20), random.uniform(8, 22)
                elif zone == "Left Corner 3":
                    x, y = random.uniform(-23, -21), random.uniform(4, 13)
                elif zone == "Right Corner 3":
                    x, y = random.uniform(21, 23), random.uniform(4, 13)
                else:
                    x, y = random.uniform(-22, 22), random.uniform(20, 30)
                rows.append(Shot(
                    player=player, team=team, season="2024-25", game_date=f"2025-03-{(i%28)+1:02d}",
                    period=(i%4)+1, shot_type="3PT" if is_three else "2PT", zone=zone,
                    x=x, y=y, made=(random.random() < (rate if is_three else min(rate+0.12, 0.62)))
                ))
        db.add_all(rows)
        db.commit()
        print(f"Inserted {len(rows)} synthetic demo shots.")
    finally:
        db.close()

if __name__ == "__main__":
    seed()
