import tempfile,unittest,sys
from pathlib import Path
import pandas as pd
sys.path.insert(0,str(Path(__file__).resolve().parents[1]))
from shotlab_eda import load_shots,analyze,write_outputs
class EdaTests(unittest.TestCase):
 def setUp(self):
  self.tmp=tempfile.TemporaryDirectory(); self.root=Path(self.tmp.name); self.csv=self.root/"shots.csv"
  pd.DataFrame([{"PLAYER_NAME":"A","SEASON_2":"2023-24","SHOT_MADE":True,"SHOT_TYPE":"2PT","BASIC_ZONE":"Paint","LOC_X":1,"LOC_Y":2,"SHOT_DISTANCE":2},{"PLAYER_NAME":"A","SEASON_2":"2023-24","SHOT_MADE":False,"SHOT_TYPE":"3PT","BASIC_ZONE":"Arc","LOC_X":3,"LOC_Y":4,"SHOT_DISTANCE":25},{"PLAYER_NAME":"B","SEASON_2":"2024-25","SHOT_MADE":"Made Shot","SHOT_TYPE":"3PT","BASIC_ZONE":"Arc","LOC_X":5,"LOC_Y":6,"SHOT_DISTANCE":26},{"PLAYER_NAME":"B","SEASON_2":"2024-25","SHOT_MADE":"Missed Shot","SHOT_TYPE":"2PT","BASIC_ZONE":"Midrange","LOC_X":None,"LOC_Y":None,"SHOT_DISTANCE":14}]).to_csv(self.csv,index=False)
 def tearDown(self): self.tmp.cleanup()
 def test_quality(self):
  d,a=load_shots(self.csv); self.assertEqual(len(d),4); self.assertEqual(a["rows_without_coordinates"],1); self.assertEqual(int(d.made.sum()),2)
 def test_metrics(self):
  d,_=load_shots(self.csv); s=analyze(d,1); self.assertAlmostEqual(s["seasons"].iloc[0].fg_pct,.5); self.assertIn("distance",s); self.assertEqual(len(s["players"]),2)
 def test_exports(self):
  d,a=load_shots(self.csv); s=analyze(d,1); p=write_outputs(d,a,s,self.root/"out",1); self.assertTrue(p.exists()); self.assertTrue((self.root/"out"/"season_trends.png").exists())
if __name__=="__main__": unittest.main()
