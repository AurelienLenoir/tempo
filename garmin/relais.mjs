/* Relais Garmin → Tempo, pour un Worker Cloudflare (installation : README.md).
   Deux secrets à créer dans Cloudflare, jamais dans ce fichier :
   GARMIN_KEY (clé personnelle Garmin) et TEMPO_CODE (code créé par Tempo). */
const SITE = "https://aurelienlenoir.github.io";
const GARMIN = "https://personal.connectapi.garmin.com";
const TOKEN_PATH =
  "/personalapitoken-service/personal-api/personal-api-key/token";
const ACTIVITIES_PATH = "/activitylist-service/activities/search/activities";
const PAGE_SIZE = 50;
const MAX_PAGES = 20;
const MAX_DAYS = 31;
const DAY_MS = 86400000;
const TITLES = {
  run: "Course Garmin",
  bike: "Vélo Garmin",
  strength: "Renforcement Garmin",
  other: "Activité Garmin",
};

/** Erreur transmise à Tempo sous forme de code, sans détail venant de Garmin. */
class RelayError extends Error {
  constructor(code, status) {
    super(code);
    this.status = status;
  }
}

// Gardé en mémoire seulement, pour ne pas redemander un jeton à chaque ouverture.
let cached = { key: "", token: "" };

const headers = {
  "Access-Control-Allow-Origin": SITE,
  "Cache-Control": "no-store",
  "Content-Type": "application/json; charset=utf-8",
  "X-Content-Type-Options": "nosniff",
  Vary: "Origin",
};
const reply = (body, status = 200) =>
  new Response(JSON.stringify(body), { status, headers });

/** Compare les empreintes : la durée ne révèle rien du code attendu. */
async function sameSecret(a, b) {
  const digest = async (text) =>
    new Uint8Array(
      await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text)),
    );
  const [x, y] = await Promise.all([digest(a), digest(b)]);
  return x.reduce((diff, byte, i) => diff | (byte ^ y[i]), 0) === 0;
}

async function callGarmin(path, options) {
  let response;
  try {
    response = await fetch(GARMIN + path, {
      ...options,
      // Une redirection emporterait l’en-tête d’authentification.
      redirect: "manual",
      signal: AbortSignal.timeout(20000),
    });
  } catch {
    throw new RelayError("garmin_down", 502);
  }
  if (response.ok) return response;
  if (response.status === 401 || response.status === 403)
    throw new RelayError("garmin_key", 502);
  if (response.status === 429) throw new RelayError("garmin_limit", 503);
  throw new RelayError("garmin_down", 502);
}

async function getToken(key) {
  if (cached.key === key && cached.token) return cached.token;
  const response = await callGarmin(TOKEN_PATH, {
    method: "POST",
    headers: {
      Authorization: "ApiKey " + key,
      Accept: "*/*",
      "User-Agent": "Tempo-Personal-Export/1",
    },
  });
  const token = (await response.text()).trim();
  if (!token || /\s/.test(token)) throw new RelayError("garmin_format", 502);
  cached = { key, token };
  return token;
}

function sportOf(type) {
  const key = String(type?.typeKey ?? "").toLowerCase();
  if (/cycling|biking/.test(key) || key === "bike" || key === "virtual_ride")
    return "bike";
  if (key.includes("running") || key === "run" || key === "trail_run")
    return "run";
  if (
    key.includes("strength") ||
    key === "fitness_equipment" ||
    key === "core_training"
  )
    return "strength";
  return "other";
}

/** Liste blanche : ni nom de parcours, ni position, ni fréquence cardiaque.
    Rend null si l’activité est inexploitable, pour ne pas bloquer les autres. */
function normalize(raw) {
  const id = String(raw?.activityId ?? ""),
    date = String(raw?.startTimeLocal ?? "").slice(0, 10),
    minutes = Math.round((raw?.duration / 60) * 100) / 100,
    distanceKm = Math.round((raw?.distance ?? 0) / 10) / 100;
  if (
    !/^[0-9]{1,30}$/.test(id) ||
    !isDate(date) ||
    typeof raw.duration !== "number" ||
    !(minutes >= 0 && minutes <= 10080) ||
    !(distanceKm >= 0 && distanceKm <= 5000)
  )
    return null;
  const sport = sportOf(raw.activityType);
  return {
    id: "garmin_" + id,
    date,
    title: TITLES[sport],
    sport,
    minutes,
    distanceKm,
    intensity: 3,
    source: "Garmin",
  };
}

function isDate(text) {
  if (!/^20\d\d-\d\d-\d\d$/.test(text)) return false;
  const time = Date.parse(text + "T00:00:00Z");
  return (
    Number.isFinite(time) && new Date(time).toISOString().slice(0, 10) === text
  );
}

async function readActivities(token, from, to) {
  const found = new Map(),
    seen = new Set();
  let start = 0;
  for (let page = 0; page < MAX_PAGES; page++) {
    const query = new URLSearchParams({
      start: String(start),
      limit: String(PAGE_SIZE),
      startDate: from,
      endDate: to,
    });
    const response = await callGarmin(ACTIVITIES_PATH + "?" + query, {
      headers: {
        Authorization: "Bearer " + token,
        Accept: "application/json",
        "User-Agent": "Tempo-Personal-Export/1",
      },
    });
    const list = await response.json().catch(() => null);
    if (!Array.isArray(list)) throw new RelayError("garmin_format", 502);
    const before = seen.size;
    for (const raw of list) {
      seen.add(String(raw?.activityId));
      const activity = normalize(raw);
      if (activity && activity.date >= from && activity.date <= to)
        found.set(activity.id, activity);
    }
    // Garmin peut plafonner la page : seule une page vide marque la fin.
    if (!list.length) return [...found.values()];
    if (seen.size === before) throw new RelayError("garmin_format", 502);
    start += list.length;
  }
  throw new RelayError("garmin_format", 502);
}

async function handle(request, env) {
  const url = new URL(request.url);
  if (request.method === "OPTIONS")
    return new Response(null, {
      status: 204,
      headers: {
        ...headers,
        "Access-Control-Allow-Methods": "GET",
        "Access-Control-Allow-Headers": "Authorization",
        "Access-Control-Max-Age": "86400",
      },
    });
  if (request.method !== "GET" || url.pathname !== "/activities")
    throw new RelayError("not_found", 404);
  const code = (env.TEMPO_CODE ?? "").trim(),
    key = (env.GARMIN_KEY ?? "").trim();
  if (code.length < 32 || !key) throw new RelayError("setup", 503);
  const given = request.headers.get("Authorization") ?? "";
  if (!(await sameSecret(given, "Bearer " + code)))
    throw new RelayError("code", 401);

  const from = url.searchParams.get("from") ?? "",
    to = url.searchParams.get("to") ?? "";
  if (
    !isDate(from) ||
    !isDate(to) ||
    from > to ||
    (Date.parse(to) - Date.parse(from)) / DAY_MS >= MAX_DAYS
  )
    throw new RelayError("dates", 400);

  const reused = cached.key === key && !!cached.token;
  let activities;
  try {
    activities = await readActivities(await getToken(key), from, to);
  } catch (error) {
    // Un jeton gardé en mémoire a pu expirer : un seul nouvel essai.
    if (!reused || error.message !== "garmin_key") throw error;
    cached = { key: "", token: "" };
    activities = await readActivities(await getToken(key), from, to);
  }
  return reply({ garminTempo: 1, activities });
}

export default {
  async fetch(request, env) {
    try {
      return await handle(request, env);
    } catch (error) {
      return error instanceof RelayError
        ? reply({ error: error.message }, error.status)
        : reply({ error: "internal" }, 500);
    }
  },
};
