
import sys
import zipfile
from pathlib import Path

import pandas as pd

from .database import Base, engine, SessionLocal
from .models import Shot


BATCH_SIZE = 5000

REQUIRED_COLUMNS = [
    "PLAYER_NAME",
    "SEASON_2",
    "SHOT_MADE",
    "SHOT_TYPE",
    "BASIC_ZONE",
    "LOC_X",
    "LOC_Y",
]


def normalize_made(value):
    return str(value).strip().lower() in {
        "true", "1", "yes", "made", "made shot"
    }


def normalize_shot_type(value):
    value = str(value).strip().upper()
    return "3PT" if value.startswith("3") else "2PT"


def safe_text(value):
    return "" if pd.isna(value) else str(value)


def get_input_files(path):
    if path.is_file():
        return [path]

    if not path.is_dir():
        raise FileNotFoundError(f"Path does not exist: {path}")

    selected = {}

    for file in path.glob("NBA_*_Shots.csv*"):
        name = file.name
        key = name.removesuffix(".zip").removesuffix(".csv")

        if key not in selected or file.suffix.lower() == ".csv":
            selected[key] = file

    files = sorted(selected.values())

    if not files:
        raise FileNotFoundError(
            f"No NBA shot CSV or ZIP files found in {path}"
        )

    return files


def read_shot_file(file_path):
    """
    Reads a regular CSV or extracts the actual dataset CSV
    from a ZIP archive, ignoring macOS metadata files.
    """

    if file_path.suffix.lower() != ".zip":
        return pd.read_csv(file_path)

    with zipfile.ZipFile(file_path, "r") as archive:

        csv_files = [
            name
            for name in archive.namelist()
            if name.lower().endswith(".csv")
            and not name.startswith("__MACOSX/")
            and not name.split("/")[-1].startswith("._")
        ]

        if len(csv_files) != 1:
            raise ValueError(
                f"Expected exactly one dataset CSV in "
                f"{file_path.name}, found: {csv_files}"
            )

        print(f"Extracting dataset: {csv_files[0]}")

        with archive.open(csv_files[0]) as csv_file:
            return pd.read_csv(csv_file)


def import_file(file_path, db):
    print(f"\nReading: {file_path.name}")

    df = read_shot_file(file_path)

    missing = [
        col for col in REQUIRED_COLUMNS
        if col not in df.columns
    ]

    if missing:
        raise ValueError(
            f"{file_path.name} is missing columns: {missing}"
        )

    df["LOC_X"] = pd.to_numeric(
        df["LOC_X"], errors="coerce"
    )

    df["LOC_Y"] = pd.to_numeric(
        df["LOC_Y"], errors="coerce"
    )

    df = df.dropna(
        subset=[
            "PLAYER_NAME",
            "SEASON_2",
            "LOC_X",
            "LOC_Y",
        ]
    )

    seasons = df["SEASON_2"].dropna().unique()

    if len(seasons) != 1:
        raise ValueError(
            f"Expected exactly one season in "
            f"{file_path.name}, found: {seasons}"
        )

    season = str(seasons[0])

    print(f"Season: {season}")
    print(f"Valid shots: {len(df):,}")

    # Replace only this season.
    # All other imported seasons remain untouched.
    db.query(Shot).filter(
        Shot.season == season
    ).delete(synchronize_session=False)

    db.commit()

    batch = []
    imported = 0

    for row in df.to_dict("records"):

        quarter = pd.to_numeric(
            row.get("QUARTER", 1),
            errors="coerce"
        )

        if pd.isna(quarter):
            quarter = 1

        shot = Shot(
            player=safe_text(row["PLAYER_NAME"]),
            team=safe_text(row.get("TEAM_NAME", "")),
            season=season,
            game_date=safe_text(row.get("GAME_DATE", "")),
            period=int(quarter),
            shot_type=normalize_shot_type(row["SHOT_TYPE"]),
            zone=safe_text(row["BASIC_ZONE"]),
            x=float(row["LOC_X"]),
            y=float(row["LOC_Y"]),
            made=normalize_made(row["SHOT_MADE"]),
        )

        batch.append(shot)

        if len(batch) >= BATCH_SIZE:
            db.add_all(batch)
            db.commit()

            imported += len(batch)
            batch.clear()

            print(f"Progress: {imported:,} shots imported...")

    if batch:
        db.add_all(batch)
        db.commit()
        imported += len(batch)

    print(
        f"Successfully imported {imported:,} shots "
        f"for {season}."
    )

    return imported


def main(path):
    Base.metadata.create_all(bind=engine)

    files = get_input_files(path)

    print(f"Found {len(files)} season file(s).")

    db = SessionLocal()

    total_imported = 0
    successful_files = 0
    failed_files = []

    try:
        for index, file_path in enumerate(files, start=1):

            print(f"\n========== [{index}/{len(files)}] ==========")

            try:
                imported = import_file(file_path, db)

                total_imported += imported
                successful_files += 1

            except Exception as error:
                db.rollback()

                failed_files.append(
                    (file_path.name, str(error))
                )

                print(f"ERROR importing {file_path.name}: {error}")

        print("\n========== IMPORT SUMMARY ==========")
        print(f"Successful files: {successful_files}/{len(files)}")
        print(f"Total imported: {total_imported:,}")

        print("\nAvailable seasons:")

        seasons = (
            db.query(Shot.season)
            .distinct()
            .order_by(Shot.season)
            .all()
        )

        for season in seasons:
            count = (
                db.query(Shot)
                .filter(Shot.season == season[0])
                .count()
            )

            print(f"- {season[0]}: {count:,} shots")

        if failed_files:
            print("\nFailed files:")

            for filename, error in failed_files:
                print(f"- {filename}: {error}")

    finally:
        db.close()


if __name__ == "__main__":

    if len(sys.argv) != 2:
        print("Usage: python -m app.import_csv data")
        raise SystemExit(2)

    main(Path(sys.argv[1]))
