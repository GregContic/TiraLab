
import sys
import pandas as pd

from .database import Base, engine, SessionLocal
from .models import Shot


def normalize_made(value):
    return str(value).strip().lower() in {
        "true", "1", "yes", "made"
    }


def normalize_shot_type(value):
    value = str(value).strip().upper()
    return "3PT" if value.startswith("3") else "2PT"


def main(path):
    print(f"Reading CSV: {path}")

    df = pd.read_csv(path)

    required = [
        "PLAYER_NAME",
        "SEASON_2",
        "SHOT_MADE",
        "SHOT_TYPE",
        "BASIC_ZONE",
        "LOC_X",
        "LOC_Y",
    ]

    missing = [col for col in required if col not in df.columns]

    if missing:
        print("Missing required columns:", missing)
        print("Available columns:", list(df.columns))
        raise SystemExit(1)

    # Convert coordinates and remove invalid rows.
    df["LOC_X"] = pd.to_numeric(df["LOC_X"], errors="coerce")
    df["LOC_Y"] = pd.to_numeric(df["LOC_Y"], errors="coerce")
    df = df.dropna(subset=["LOC_X", "LOC_Y", "PLAYER_NAME"])

    Base.metadata.create_all(bind=engine)

    db = SessionLocal()

    try:
        # This starter importer replaces the existing shot data.
        db.query(Shot).delete()
        db.commit()

        batch = []

        for row in df.to_dict("records"):
            batch.append(
                Shot(
                    player=str(row["PLAYER_NAME"]),
                    team=str(row.get("TEAM_NAME", "")),
                    season=str(row["SEASON_2"]),
                    game_date=str(row.get("GAME_DATE", "")),
                    period=int(row.get("QUARTER", 1) or 1),
                    shot_type=normalize_shot_type(row["SHOT_TYPE"]),
                    zone=str(row["BASIC_ZONE"]),
                    x=float(row["LOC_X"]),
                    y=float(row["LOC_Y"]),
                    made=normalize_made(row["SHOT_MADE"]),
                )
            )

            if len(batch) >= 5000:
                db.add_all(batch)
                db.commit()
                batch.clear()

        if batch:
            db.add_all(batch)
            db.commit()

        print(f"Successfully imported {len(df):,} shots.")

        print("\nAvailable players:")
        for player in sorted(df["PLAYER_NAME"].dropna().unique())[:20]:
            print("-", player)

        print("\nAvailable seasons:")
        print(sorted(df["SEASON_2"].dropna().unique()))

    except Exception:
        db.rollback()
        raise

    finally:
        db.close()


if __name__ == "__main__":
    if len(sys.argv) != 2:
        print("Usage: python -m app.import_csv data/shots.csv")
        raise SystemExit(2)

    main(sys.argv[1])
