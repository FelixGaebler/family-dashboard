// Open-Meteo forecast fields as returned by GET /api/weather.
export type Weather = {
  current: { temperature_2m: number; weather_code: number };
  daily: { time: string[]; weather_code: number[]; temperature_2m_max: number[]; temperature_2m_min: number[] };
};

// WMO weather codes, grouped. https://open-meteo.com/en/docs
export function weatherLabel(code: number): string {
  if (code === 0) return "Klar";
  if (code <= 2) return "Leicht bewölkt";
  if (code === 3) return "Bewölkt";
  if (code <= 48) return "Nebel";
  if (code <= 57) return "Niesel";
  if (code <= 67 || (code >= 80 && code <= 82)) return "Regen";
  if (code <= 77 || code === 85 || code === 86) return "Schnee";
  return "Gewitter";
}
