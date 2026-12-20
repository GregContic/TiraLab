
import sqlite3
from pathlib import Path

DB_PATH = Path(__file__).parent / "shotlab.db"

if not DB_PATH.exists():
    raise FileNotFoundError(f"Database not found: {DB_PATH}")

connection = sqlite3.connect(
    f"file:{DB_PATH.resolve()}?mode=ro",
    uri=True
)

cursor = connection.cursor()

print("\n========== SHOTLAB DATABASE AUDIT ==========\n")

print(f"Database file: {DB_PATH}")
print(f"File size: {DB_PATH.stat().st_size / (1024 ** 2):,.2f} MB")

page_size = cursor.execute("PRAGMA page_size").fetchone()[0]
page_count = cursor.execute("PRAGMA page_count").fetchone()[0]
free_pages = cursor.execute("PRAGMA freelist_count").fetchone()[0]

print(f"SQLite page size: {page_size:,} bytes")
print(f"Total pages: {page_count:,}")
print(f"Unused pages: {free_pages:,}")
print(f"Allocated database size: {page_size * page_count / (1024 ** 2):,.2f} MB")
print(f"Unused allocated space: {page_size * free_pages / (1024 ** 2):,.2f} MB")

print("\n========== RECORD COUNTS ==========\n")

total = cursor.execute("SELECT COUNT(*) FROM shots").fetchone()[0]
seasons = cursor.execute(
    "SELECT season, COUNT(*) FROM shots GROUP BY season ORDER BY season"
).fetchall()

print(f"Total shots: {total:,}")
print(f"Total seasons: {len(seasons)}")

for season, count in seasons:
    print(f"{season}: {count:,}")

print("\n========== INDEXES ==========\n")

indexes = cursor.execute("""
    SELECT name, sql
    FROM sqlite_master
    WHERE type = 'index' AND tbl_name = 'shots'
""").fetchall()

for name, sql in indexes:
    print(f"{name}: {sql}")

print("\n========== STORAGE BY TABLE / INDEX ==========\n")

try:
    storage = cursor.execute("""
        SELECT name, SUM(pgsize)
        FROM dbstat
        GROUP BY name
        ORDER BY SUM(pgsize) DESC
    """).fetchall()

    for name, size in storage:
        print(f"{name}: {size / (1024 ** 2):,.2f} MB")

except sqlite3.OperationalError as error:
    print(f"Detailed storage report unavailable: {error}")

print("\n========== AUDIT COMPLETE ==========\n")

connection.close()
