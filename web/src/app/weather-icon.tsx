import { Cloud, CloudFog, CloudLightning, CloudRain, CloudSnow, CloudSun, Sun } from "lucide-react";

// WMO weather codes (Open-Meteo) to a glyph; only the sun gets the warm accent.
export function WeatherIcon({ code, className }: { code: number; className?: string }) {
  const [Icon, warm] =
    code <= 1 ? [Sun, true] :
    code === 2 ? [CloudSun, true] :
    code === 3 ? [Cloud, false] :
    code === 45 || code === 48 ? [CloudFog, false] :
    (code >= 71 && code <= 77) || code === 85 || code === 86 ? [CloudSnow, false] :
    code >= 95 ? [CloudLightning, false] :
    [CloudRain, false];
  return <Icon aria-hidden className={`${className ?? ""} ${warm ? "text-accent" : "text-muted-foreground"}`} strokeWidth={1.6} />;
}
