# ShotLab Exploratory Data Analysis

A reproducible source-data-first workflow complementing the interactive dashboard. It analyzes original shot-location exports and optional fields such as distance, player position, and game clock when present.

## Run

From the repository root:

```bash
python -m pip install -r analysis/requirements.txt
python analysis/shotlab_eda.py --input backend/data --output analysis/outputs --min-player-attempts 100
```

Or open shotlab_eda.ipynb in JupyterLab and run all cells. Set INPUT_PATH to your raw CSV, ZIP, or folder of season files.

## Outputs

- findings_report.md: generated executive summary, findings, methodology and limitations.
- data_quality.json: source files, column mapping, missingness, duplicate removal and coordinate coverage.
- Season, zone and player summary CSVs.
- Optional distance, position and game-phase summary CSVs when source fields exist.
- PNG charts for season trends, zone efficiency and top shooters.

Generated outputs are ignored by Git; generate them from your local dataset copy. Rows missing coordinates remain in overall metrics but are not suitable for location analyses. Player rankings use a configurable attempt threshold.

FG% = FGM/FGA; 3P% = 3PM/3PA; 3-point rate = 3PA/FGA; eFG% = (FGM + 0.5 × 3PM)/FGA; points per shot = field-goal points/FGA.

This is shot-attempt data, not possession-level data. It does not independently measure defensive pressure, assists, rebounds, possessions, or complete player scoring. Free throws are excluded. Findings are descriptive, not causal. Verify source provenance, definitions, coverage, and redistribution terms before publishing.
