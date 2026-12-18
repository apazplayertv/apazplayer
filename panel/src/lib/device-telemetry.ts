/* Extraction de la télémétrie technique (pays, ville approximative, modèle matériel)
 * à partir des en-têtes Vercel et du User-Agent — aucune donnée personnelle stockée.
 */

export interface DeviceTelemetry {
  country_code: string | null;
  city: string | null;
  latitude: number | null;
  longitude: number | null;
  device_model: string | null;
}

const FIRE_TV_MODELS: Record<string, string> = {
  AFTCA002: "Fire TV Stick 4K Select (Vega)",
  AFTCL001: "Fire TV Stick HD 2e gén (Vega)",
  AFTCR001: "Fire TV Stick 4K (Vega)",
  AFTKM: "Fire TV Stick 4K Max",
  AFTKA: "Fire TV Stick 4K Max",
  AFTMM: "Fire TV Stick 4K",
  AFTSS: "Fire TV Stick (3e gén)",
  AFTB: "Fire TV",
  AFTS: "Fire TV",
  AFTN: "Fire TV",
  AFTGAZL: "Fire TV Cube",
};

function safeDecodeHeader(raw: string | null): string | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  try {
    return decodeURIComponent(trimmed).slice(0, 80);
  } catch {
    return trimmed.slice(0, 80);
  }
}

export function parseDeviceModel(
  userAgent: string | null,
  platform: string,
  appVersion: string
): string | null {
  const ua = (userAgent || "").trim();

  // Détection Vega OS via app_version ou UA
  if (/vega/i.test(appVersion) || /Vega|Kepler/i.test(ua)) {
    for (const [code, label] of Object.entries(FIRE_TV_MODELS)) {
      if (ua.includes(code)) return label;
    }
    return "Amazon Fire TV (Vega OS)";
  }

  if (platform === "ps5" || /PlayStation 5|PS5/i.test(ua)) {
    return "PlayStation 5";
  }

  // Android / Android TV / Fire TV : extraire le modèle entre "; " et " Build/" ou ")"
  if (/Android/i.test(ua)) {
    const androidVer = ua.match(/Android\s+([0-9.]+)/i)?.[1];
    const buildMatch = ua.match(/Android\s+[0-9.]+;\s*([^;)]+?)\s+Build\//i);
    let model = buildMatch?.[1]?.trim() || "";
    if (!model) {
      const parenMatch = ua.match(/Android\s+[0-9.]+;\s*([^;)]+)\)/i);
      model = parenMatch?.[1]?.trim() || "";
    }
    if (model && model !== "K" && model !== "wv") {
      for (const [code, label] of Object.entries(FIRE_TV_MODELS)) {
        if (model.toUpperCase().startsWith(code)) {
          return androidVer ? `${label} (Android ${androidVer})` : label;
        }
      }
      return androidVer ? `${model.slice(0, 48)} (Android ${androidVer})` : model.slice(0, 64);
    }
    return androidVer ? `Android ${androidVer}` : null;
  }

  // Samsung Tizen
  if (platform === "tizen" || /Tizen/i.test(ua)) {
    const ver = ua.match(/Tizen\s+([0-9.]+)/i)?.[1];
    return ver ? `Samsung Smart TV (Tizen ${ver})` : "Samsung Smart TV";
  }

  // LG webOS
  if (platform === "webos" || /Web0S|webOS/i.test(ua)) {
    return "LG Smart TV (webOS)";
  }

  // Windows / Electron / Node
  if (platform === "windows" || /Windows NT/i.test(ua)) {
    if (/Windows NT 10\.0/i.test(ua)) return "Windows 10/11";
    if (/Electron/i.test(ua)) return "Windows Desktop";
    return "Windows PC";
  }

  if (platform === "macos" || /Macintosh|Mac OS X/i.test(ua)) {
    return "macOS";
  }

  return null;
}

function parseCoord(raw: string | null, min: number, max: number): number | null {
  if (!raw) return null;
  const n = Number.parseFloat(raw.trim());
  if (!Number.isFinite(n) || n < min || n > max) return null;
  return Math.round(n * 10000) / 10000;
}

export function extractDeviceTelemetry(
  request: Request,
  platform: string,
  appVersion: string
): DeviceTelemetry {
  const countryRaw = request.headers.get("x-vercel-ip-country")?.trim().toUpperCase() || "";
  const country_code = /^[A-Z]{2}$/.test(countryRaw) ? countryRaw : null;
  const city = safeDecodeHeader(request.headers.get("x-vercel-ip-city"));
  const latitude = parseCoord(request.headers.get("x-vercel-ip-latitude"), -90, 90);
  const longitude = parseCoord(request.headers.get("x-vercel-ip-longitude"), -180, 180);
  const device_model = parseDeviceModel(request.headers.get("user-agent"), platform, appVersion);

  return { country_code, city, latitude, longitude, device_model };
}
