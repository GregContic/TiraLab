const API = import.meta.env.VITE_API_URL || `http://${window.location.hostname}:8000/api`;

export type Shot = {
  id: number;
  player: string;
  team: string;
  season: string;
  period: number;
  shot_type: string;
  zone: string;
  x: number;
  y: number;
  made: boolean;
};

export type Summary = {
  fga: number;
  fgm: number;
  fg_pct: number;
  three_pa: number;
  three_pm: number;
  three_pct: number;
};

export async function getJson<T>(path: string): Promise<T> {
  const response = await fetch(`${API}${path}`);

  if (!response.ok) {
    throw new Error(`API error: ${response.status}`);
  }

  return response.json();
}