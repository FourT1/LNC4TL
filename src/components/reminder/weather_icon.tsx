// ============================================================================
// reminder/weather_icon.tsx — Biểu tượng ứng với mã thời tiết WMO
// ============================================================================
import {
  Cloud,
  CloudDrizzle,
  CloudFog,
  CloudLightning,
  CloudMoon,
  CloudRain,
  CloudSun,
  Moon,
  Snowflake,
  Sun,
} from 'lucide-react';
import { describeWmoCode } from '../../data/weather_service';

export function renderWeatherIcon(code: number, isDay: boolean, className = 'w-6 h-6') {
  const { icon } = describeWmoCode(code, isDay);
  switch (icon) {
    case 'sun':
      return <Sun className={`${className} text-accent-fg`} strokeWidth={1.5} />;
    case 'moon':
      return <Moon className={`${className} text-indigo-700`} strokeWidth={1.5} />;
    case 'partly-cloudy-day':
      return <CloudSun className={`${className} text-accent-fg`} strokeWidth={1.5} />;
    case 'partly-cloudy-night':
      return <CloudMoon className={`${className} text-sky-700`} strokeWidth={1.5} />;
    case 'fog':
      return <CloudFog className={`${className} text-ink-soft`} strokeWidth={1.5} />;
    case 'drizzle':
      return <CloudDrizzle className={`${className} text-sky-700`} strokeWidth={1.5} />;
    case 'rain':
      return <CloudRain className={`${className} text-sky-700`} strokeWidth={1.5} />;
    case 'storm':
      return <CloudLightning className={`${className} text-rose-700`} strokeWidth={1.5} />;
    case 'snow':
      return <Snowflake className={`${className} text-cyan-700`} strokeWidth={1.5} />;
    case 'cloud':
    default:
      return <Cloud className={`${className} text-ink-soft`} strokeWidth={1.5} />;
  }
}
