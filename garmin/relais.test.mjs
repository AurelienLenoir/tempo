/* Tests hors ligne, aucune clé requise : node --test garmin/relais.test.mjs */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { beforeEach, test } from "node:test";
import relay from "./relais.mjs";

const CODE = "c".repeat(43);
const fixtures = JSON.parse(
  readFileSync(new URL("./fixtures/activities.json", import.meta.url)),
);
let env,
  calls,
  n = 0;
let garmin;

beforeEach(() => {
  // Une clé par test : le jeton gardé en mémoire ne passe pas de l’un à l’autre.
  env = { TEMPO_CODE: CODE, GARMIN_KEY: "secret-" + ++n };
  calls = [];
  garmin = (url) =>
    url.pathname.endsWith("/token")
      ? new Response("jeton\n")
      : Response.json(
          fixtures.slice(
            +url.searchParams.get("start"),
            +url.searchParams.get("start") + 2,
          ),
        );
  globalThis.fetch = async (url, options) => {
    calls.push({ url: new URL(url), options });
    return garmin(new URL(url), options);
  };
});
const ask = (query = "from=2027-01-01&to=2027-01-31", code = CODE, init = {}) =>
  relay.fetch(
    new Request("https://relais.test/activities?" + query, {
      headers: { Authorization: "Bearer " + code },
      ...init,
    }),
    env,
  );

test("rend les sorties de la période, sans doublon ni donnée privée", async () => {
  const response = await ask();
  assert.equal(response.status, 200);
  const text = await response.text(),
    { activities } = JSON.parse(text);
  assert.deepEqual(
    activities.map((a) => [a.id, a.sport, a.minutes, a.distanceKm]),
    [
      ["garmin_10001", "run", 30, 5.1],
      ["garmin_10002", "bike", 60, 25.5],
      ["garmin_10003", "strength", 15, 0],
    ],
  );
  assert.doesNotMatch(text, /Latitude|fictif|synthétique|jeton|secret/);
  assert.equal(
    calls[0].options.headers.Authorization,
    "ApiKey " + env.GARMIN_KEY,
  );
  assert.equal(calls[1].options.headers.Authorization, "Bearer jeton");
  assert.ok(calls.every((c) => c.options.redirect === "manual"));
});
test("refuse un mauvais code sans contacter Garmin", async () => {
  for (const code of ["", "x", CODE + "c"]) {
    const response = await ask(undefined, code);
    assert.equal(response.status, 401);
  }
  assert.equal(calls.length, 0);
});
test("refuse de servir sans secrets ou avec un code trop court", async () => {
  for (const broken of [
    {},
    { ...env, GARMIN_KEY: "" },
    { ...env, TEMPO_CODE: "court" },
  ]) {
    env = broken;
    assert.equal(
      (await ask(undefined, broken.TEMPO_CODE ?? "undefined")).status,
      503,
    );
  }
  assert.equal(calls.length, 0);
});
test("refuse les dates invalides ou trop étendues", async () => {
  for (const q of [
    "",
    "from=2027-02-30&to=2027-03-01",
    "from=2027-02-02&to=2027-02-01",
    "from=2027-01-01&to=2027-02-01",
  ])
    assert.equal((await ask(q)).status, 400);
  assert.equal(calls.length, 0);
});
test("renouvelle une seule fois un jeton expiré", async () => {
  await ask();
  let tokens = 0;
  const normal = garmin;
  garmin = (url, options) => {
    if (url.pathname.endsWith("/token"))
      return (tokens++, new Response("neuf"));
    return options.headers.Authorization === "Bearer neuf"
      ? normal(url)
      : new Response("", { status: 401 });
  };
  assert.equal((await ask()).status, 200);
  assert.equal(tokens, 1);
});
test("traduit les erreurs Garmin sans recopier sa réponse", async () => {
  for (const [status, code] of [
    [401, "garmin_key"],
    [429, "garmin_limit"],
    [302, "garmin_down"],
    [500, "garmin_down"],
  ]) {
    garmin = () => new Response("détail secret", { status });
    assert.deepEqual(await (await ask()).json(), { error: code });
  }
  garmin = () => {
    throw new Error("réseau");
  };
  assert.deepEqual(await (await ask()).json(), { error: "garmin_down" });
});
test("arrête une pagination qui se répète", async () => {
  garmin = (url) =>
    url.pathname.endsWith("/token")
      ? new Response("j")
      : Response.json(fixtures);
  assert.deepEqual(await (await ask()).json(), { error: "garmin_format" });
});
test("ignore une activité inexploitable sans bloquer les autres", async () => {
  const [first] = fixtures;
  const list = [
    null,
    {},
    { ...first, activityId: 1, duration: null },
    { ...first, activityId: 2, startTimeLocal: "?" },
    { ...first, activityId: 3, distance: null },
  ];
  garmin = (url) =>
    url.pathname.endsWith("/token")
      ? new Response("j")
      : Response.json(list.slice(+url.searchParams.get("start")));
  const { activities } = await (await ask()).json();
  assert.deepEqual(
    activities.map((a) => [a.id, a.distanceKm]),
    [["garmin_3", 0]],
  );
});
test("n’autorise que le site de Tempo", async () => {
  const response = await ask("", "", { method: "OPTIONS", headers: {} });
  assert.equal(response.status, 204);
  assert.equal(
    response.headers.get("Access-Control-Allow-Origin"),
    "https://aurelienlenoir.github.io",
  );
  assert.equal((await ask("", CODE, { method: "POST" })).status, 404);
});
