// Statischer Seitengenerator für das Naturisten-Verzeichnis.
// Liest config.json, src/i18n.json und die Orte aus dem Google Sheet (bzw. data/places.csv) und schreibt die fertige Seite nach dist/.
// Keine externen Abhängigkeiten: `node build.mjs` genügt.

import { readFileSync, writeFileSync, mkdirSync, rmSync, copyFileSync, cpSync, existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { loadPlaces } from "./src/sheet.mjs";
import { illustration } from "./src/illustration.mjs";

const ROOT = new URL(".", import.meta.url).pathname;
const DIST = join(ROOT, "dist");

const config = JSON.parse(readFileSync(join(ROOT, "config.json"), "utf8"));
const i18n = JSON.parse(readFileSync(join(ROOT, "src/i18n.json"), "utf8"));
const places = await loadPlaces(ROOT);

const LANGS = config.languages;
const CATS = config.categories;
const BASE = config.baseUrl.replace(/\/$/, "");
const LEAFLET = "https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4";
const CLUSTER = "https://cdnjs.cloudflare.com/ajax/libs/leaflet.markercluster/1.5.3";

// ---------- Hilfsfunktionen ----------

const esc = (s = "") =>
  String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

const slugify = (s) =>
  s.replace(/ä/g, "ae").replace(/ö/g, "oe").replace(/ü/g, "ue").replace(/Ä/g, "Ae").replace(/Ö/g, "Oe").replace(/Ü/g, "Ue")
    .normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase()
    .replace(/ß/g, "ss").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");

const t = (lang, key, vars = {}) => {
  const raw = i18n[lang][key] ?? i18n[config.defaultLanguage][key] ?? key;
  return raw.replace(/\{(\w+)\}/g, (_, k) => vars[k] ?? "");
};

const countryName = (lang, code) => i18n[lang].countryNames[code] ?? code;
const countrySlug = (lang, code) => slugify(countryName(lang, code));
const catName = (lang, cat) => i18n[lang].categories[cat];
const hasGeo = (p) => Number.isFinite(p.lat) && Number.isFinite(p.lng);
// Eigene Beschreibung aus dem Sheet, sonst ein sachlicher Standardsatz aus den Stammdaten
const desc = (lang, p) =>
  p.description?.[lang] ||
  t(lang, "descTemplate", {
    name: p.name,
    cat: lang === "de" || lang === "nl" ? catName(lang, p.type) : catName(lang, p.type).toLowerCase(),
    town: p.town || p.region,
    region: p.region || "",
    country: countryName(lang, p.country),
  }).replace(/, \(/, " (").replace(/ in ,/, " in");

const paths = {
  home: (lang) => `/${lang}/`,
  country: (lang, code) => `/${lang}/${countrySlug(lang, code)}/`,
  place: (lang, p) => `/${lang}/${countrySlug(lang, p.country)}/${p.id}/`,
  imprint: (lang) => `/${lang}/imprint/`,
  privacy: (lang) => `/${lang}/privacy/`,
};

const write = (urlPath, html) => {
  const file = join(DIST, urlPath.endsWith("/") ? urlPath + "index.html" : urlPath);
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, html);
};

const distanceKm = (a, b) => {
  const r = (d) => (d * Math.PI) / 180;
  const dLat = r(b.lat - a.lat), dLng = r(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(r(a.lat)) * Math.cos(r(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 6371 * 2 * Math.asin(Math.sqrt(h));
};

const sitemap = [];

// ---------- Layout ----------

function layout({ lang, title, description, pathFor, body, mapPoints = null, jsonLd = null, ogImage = "/assets/hero.jpg" }) {
  const canonical = BASE + pathFor(lang);
  const alternates = LANGS.map(
    (l) => `<link rel="alternate" hreflang="${l}" href="${BASE + pathFor(l)}">`
  ).join("\n  ");
  const langLinks = LANGS.map(
    (l) => `<a href="${pathFor(l)}" hreflang="${l}"${l === lang ? ' aria-current="true"' : ""}>${l.toUpperCase()}</a>`
  ).join("");
  sitemap.push({ loc: canonical, alternates: LANGS.map((l) => ({ lang: l, href: BASE + pathFor(l) })) });

  const mapAssets = mapPoints
    ? `<link rel="stylesheet" href="${LEAFLET}/leaflet.min.css">
  <link rel="stylesheet" href="${CLUSTER}/MarkerCluster.min.css">
  <link rel="stylesheet" href="${CLUSTER}/MarkerCluster.Default.min.css">
  <script defer src="${LEAFLET}/leaflet.min.js"></script>
  <script defer src="${CLUSTER}/leaflet.markercluster.min.js"></script>`
    : "";
  const mapScript = mapPoints
    ? `<script>window.MAP_POINTS=${JSON.stringify(mapPoints)};</script>
<script defer src="/assets/map.js"></script>`
    : "";

  return `<!DOCTYPE html>
<html lang="${lang}">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${esc(title)}</title>
  <meta name="description" content="${esc(description)}">
  <link rel="canonical" href="${canonical}">
  ${alternates}
  <link rel="alternate" hreflang="x-default" href="${BASE + pathFor(config.defaultLanguage)}">
  <meta property="og:title" content="${esc(title)}">
  <meta property="og:description" content="${esc(description)}">
  <meta property="og:type" content="website">
  <meta property="og:url" content="${canonical}">
  ${ogImage ? `<meta property="og:image" content="${BASE + ogImage}">` : ""}
  <meta name="theme-color" content="#0e7c86">
  <link rel="icon" type="image/png" href="/assets/favicon.png">
<link rel="apple-touch-icon" href="/assets/favicon.png">
<link rel="stylesheet" href="/assets/styles.css">
  ${mapAssets}
  ${jsonLd ? `<script type="application/ld+json">${JSON.stringify(jsonLd)}</script>` : ""}
</head>
<body>
<header class="site-header">
  <div class="wrap">
    <a class="logo" href="${paths.home(lang)}"><img class="logo-mark" src="/assets/logo.png" alt="" height="46"><span class="logo-a">Nudist</span><span class="logo-b">Insider</span></a>
    <nav class="lang-switch" aria-label="Language">${langLinks}</nav>
  </div>
</header>
<main>
${body}
</main>
<footer class="site-footer">
  <div class="wrap"><img class="footer-logo" src="/assets/logo-full.png" alt="Nudist Insider" height="56" loading="lazy"></div>
  <div class="wrap">
    <div>© ${new Date().getFullYear()} ${esc(config.siteName)} · ${esc(t(lang, "footerNote"))}</div>
    <div><a href="${paths.imprint(lang)}">${esc(t(lang, "imprint"))}</a><a href="${paths.privacy(lang)}">${esc(t(lang, "privacy"))}</a></div>
  </div>
</footer>
${mapScript}
<script defer src="/assets/embeds.js"></script>
</body>
</html>
`;
}

const card = (lang, p) => `
    <a class="card" href="${paths.place(lang, p)}" data-cat="${p.type}">
      <div class="card-visual ${p.type}"><img src="${cardPath(p)}" alt="${esc(p.name)}" loading="lazy" width="900" height="675"><span class="badge">${esc(catName(lang, p.type))}</span></div>
      <div class="card-body">
        <p class="card-title">${esc(p.name)}</p>
        <p class="card-meta">${esc([p.town || p.region, countryName(lang, p.country)].filter(Boolean).join(" · "))}</p>
      </div>
    </a>`;

const chips = (lang, list) => {
  const present = CATS.filter((c) => list.some((p) => p.type === c));
  return `<div class="chips" role="group">
      <button class="chip" data-filter="all" aria-pressed="true">${esc(t(lang, "filterAll"))}</button>
      ${present.map((c) => `<button class="chip" data-filter="${c}" aria-pressed="false">${esc(i18n[lang].categoriesPlural[c])}</button>`).join("\n      ")}
    </div>`;
};

const imgPath = (p) => p.photo || `/img/${p.id}.svg`;
// Kleine Version (Karten, Profilbild): eigene Fotos liegen als -sm.jpg daneben
const thumbPath = (p) => (p.photo ? p.photo.replace(/^(\/photos\/[^/]+)\.jpg$/, "$1-sm.jpg") : `/img/${p.id}.svg`);
const cardPath = (p) => (p.photo ? p.photo.replace(/^(\/photos\/[^/]+)\.jpg$/, "$1-card.jpg") : `/img/${p.id}.svg`);
const credit = (p) => p.photoCredit ? (p.photoSource ? `<a href="${esc(p.photoSource)}" rel="noopener">${esc(p.photoCredit)}</a>` : esc(p.photoCredit)) : "";
const imgLabel = (p) => [...new Set([p.town, p.region].filter(Boolean))].join(" · ");

const TOP_IDS = ["es-trenc", "maspalomas-fkk-bereich", "plage-du-village-naturiste-cap-d-agde", "plage-chm-montalivet", "plage-d-euronat", "koversada", "elia", "super-paradise", "playa-de-papagayo", "playa-de-sotavento", "nugal", "fkk-strand-prora", "sylt-fkk-strande-u-a-abessinien-buhne-16", "praia-do-meco", "plage-de-pampelonne-fkk-teile"];
// Relevanz: echtes Titelbild, bekannte Orte, geprüft, Video, offiziell, genaue Koordinaten
const score = (p) => (p.photo ? 100 : 0) + (TOP_IDS.includes(p.id) ? 50 : 0) + (p.verified ? 30 : 0) + (p.youtube ? 20 : 0)
  + (/offiziell/i.test(p.status || "") ? 15 : 0) + (p.precision === "Ort genau" ? 10 : 0) + (p.website ? 5 : 0);
const points = (lang, list, full = false) =>
  list.filter(hasGeo).map((p) => ({ n: p.name, t: p.type, c: catName(lang, p.type), la: p.lat, ln: p.lng, u: paths.place(lang, p),
    ...(full ? { i: cardPath(p), m: [p.town || p.region, countryName(lang, p.country)].filter(Boolean).join(" · "), s: score(p) } : {}) }));

// ---------- Seiten ----------

rmSync(DIST, { recursive: true, force: true });
mkdirSync(join(DIST, "assets"), { recursive: true });
copyFileSync(join(ROOT, "src/styles.css"), join(DIST, "assets/styles.css"));
copyFileSync(join(ROOT, "src/map.js"), join(DIST, "assets/map.js"));

const countries = [...new Set(places.map((p) => p.country))];
mkdirSync(join(DIST, "img"), { recursive: true });
for (const p of places) writeFileSync(join(DIST, "img", `${p.id}.svg`), illustration(p, imgLabel(p)));
copyFileSync(join(ROOT, "src/embeds.js"), join(DIST, "assets/embeds.js"));
for (const f of ["logo.png", "favicon.png", "logo-full.png"]) copyFileSync(join(ROOT, "src/img", f), join(DIST, "assets", f));
if (existsSync(join(ROOT, "src/photos"))) cpSync(join(ROOT, "src/photos"), join(DIST, "photos"), { recursive: true });
for (const f of ["hero", "lake", "campsite", "resort"]) for (const v of ["", "-sm"]) copyFileSync(join(ROOT, `src/img/${f}${v}.jpg`), join(DIST, `assets/${f}${v}.jpg`));
// Kategorie-Kacheln der Startseite (Bild aus ElevenLabs)
const TILES = [["beach", "hero"], ["lake", "lake"], ["campsite", "campsite"], ["resort", "resort"]];
// Startseite: offizielle Orte mit genauen Koordinaten, je Land höchstens zwei, insgesamt zwölf
const featured = (() => {
  const pick = [], perCountry = {};
  const pool = places.filter((p) => hasGeo(p) && /offiziell/i.test(p.status || "") && p.precision === "Ort genau");
  for (const p of [...places.filter((x) => x.photo), ...pool, ...places.filter(hasGeo)]) {
    if (pick.length >= 12) break;
    if (pick.includes(p) || (perCountry[p.country] || 0) >= 2) continue;
    perCountry[p.country] = (perCountry[p.country] || 0) + 1;
    pick.push(p);
  }
  return pick;
})();

// Slideshow der Startseite: alle Orte mit echtem Foto (Top-FKK-Strände)
const SLIDE_ORDER = ["cala-macarella", "platja-des-cavallet", "torre-salsa-funcitedda", "vera-playa", "lokrum-fkk-strand", "plaka-fkk-teil"];
const slides = places.filter((p) => p.photo && p.type === "beach")
  .sort((a, b) => ((SLIDE_ORDER.indexOf(a.id) + 1) || 99) - ((SLIDE_ORDER.indexOf(b.id) + 1) || 99));
for (const lang of LANGS) {
  // Startseite
  const countryLinks = countries
    .map((c) => ({ c, name: countryName(lang, c), n: places.filter((p) => p.country === c).length }))
    .sort((a, b) => a.name.localeCompare(b.name, lang))
    .map(({ c, name, n }) => `<a class="country-link" href="${paths.country(lang, c)}">${esc(name)} <span>${n} ${esc(t(lang, n === 1 ? "place" : "places"))}</span></a>`)
    .join("\n      ");

  write(paths.home(lang), layout({
    lang,
    title: `${config.siteName} – ${t(lang, "tagline")}`,
    description: t(lang, "heroText"),
    pathFor: paths.home,
    mapPoints: points(lang, places, true),
    body: `
<div class="cover" style="background-image:url('/assets/hero.jpg')"><div class="wrap">
  <h1>${esc(t(lang, "heroTitle"))}</h1>
  <p>${esc(t(lang, "heroText"))}</p>
  <a class="btn" href="#map">${esc(t(lang, "toMap"))}</a>
</div></div>
<section><div class="wrap">
  <h2>${esc(t(lang, "mapTitle"))}</h2>
  <div class="chips" role="group">
    <button class="chip" data-filter="all" aria-pressed="true">${esc(t(lang, "filterAll"))} <small>${places.length}</small></button>
    ${TILES.map(([cat, img]) => `<button class="chip chip-img" data-filter="${cat}" aria-pressed="false"><img src="/assets/${img}-sm.jpg" alt="" width="28" height="28">${esc(i18n[lang].categoriesPlural[cat])} <small>${places.filter((p) => p.type === cat).length}</small></button>`).join("\n    ")}
  </div>
  <div id="map" class="map"></div>
</div></section>
<section><div class="wrap">
  <div class="sec-head"><h2>${esc(t(lang, "resultsTitle"))}</h2><span class="results-count" id="results-count" data-tpl="${esc(t(lang, "resultsCount"))}"></span></div>
  <div class="grid results" id="results" data-empty="${esc(t(lang, "resultsEmpty"))}"></div>
</div></section>
<section><div class="wrap">
  <h2>${esc(t(lang, "countries"))}</h2>
  <div class="country-list">
      ${countryLinks}
  </div>
</div></section>`,
  }));

  // Länderseiten
  for (const c of countries) {
    const list = places.filter((p) => p.country === c);
    const name = countryName(lang, c);
    write(paths.country(lang, c), layout({
      lang,
      title: `${t(lang, "placesIn", { country: name })} | ${config.siteName}`,
      description: t(lang, "countryIntro", { count: list.length, country: name }),
      pathFor: (l) => paths.country(l, c),
      mapPoints: points(lang, list),
      body: `
<div class="hero"><div class="wrap">
  <div class="breadcrumb"><a href="${paths.home(lang)}">${esc(t(lang, "home"))}</a> › ${esc(name)}</div>
  <h1>${esc(t(lang, "placesIn", { country: name }))}</h1>
  <p>${esc(t(lang, "countryIntro", { count: list.length, country: name }))}</p>
  ${chips(lang, list)}
  <div id="map" class="map"></div>
</div></div>
<section><div class="wrap">
  <div class="grid" id="cards">${list.map((p) => card(lang, p)).join("")}
  </div>
</div></section>`,
    }));
  }

  // Ortsseiten
  for (const p of places) {
    const cName = countryName(lang, p.country);
    const nearby = !hasGeo(p) ? [] : places
      .filter((o) => o.id !== p.id && hasGeo(o))
      .map((o) => ({ o, d: distanceKm(p, o) }))
      .sort((a, b) => a.d - b.d)
      .slice(0, 3)
      .map(({ o }) => o);
    const schemaType = { beach: "Beach", lake: "LakeBodyOfWater", campsite: "Campground", resort: "Resort", sauna: "TouristAttraction" }[p.type] || "TouristAttraction";
    const where = [p.town, p.region].filter(Boolean).join(", ");
    write(paths.place(lang, p), layout({
      lang,
      title: `${p.name} – ${catName(lang, p.type)}, ${p.town || p.region || cName} | ${config.siteName}`,
      description: desc(lang, p) || `${p.name}: ${catName(lang, p.type)} in ${p.town}, ${cName}.`,
      pathFor: (l) => paths.place(l, p),
      mapPoints: points(lang, [p]),
      jsonLd: {
        "@context": "https://schema.org",
        "@type": schemaType,
        name: p.name,
        description: desc(lang, p),
        address: { "@type": "PostalAddress", addressLocality: p.town, addressRegion: p.region, addressCountry: p.country },
        ...(hasGeo(p) ? { geo: { "@type": "GeoCoordinates", latitude: p.lat, longitude: p.lng } } : {}),
        ...(p.website ? { url: p.website } : {}),
      },
      body: `
<div class="hero"><div class="wrap">
  <div class="breadcrumb"><a href="${paths.home(lang)}">${esc(t(lang, "home"))}</a> › <a href="${paths.country(lang, p.country)}">${esc(cName)}</a> › ${esc(p.name)}</div>
  <div class="title-row">${p.photo ? `<img class="avatar" src="${thumbPath(p)}" alt="" width="96" height="96">` : ""}<h1>${esc(p.name)}</h1></div>
  <div class="place-head">
    <span class="pill">${esc(catName(lang, p.type))}</span>
    ${where ? `<span class="pill">${esc(where)}</span>` : ""}
    ${lang === "de" && p.status && p.status !== catName(lang, p.type) ? `<span class="pill">${esc(p.status)}</span>` : ""}
    ${p.verified ? "" : `<span class="pill warn">${esc(t(lang, "unverified"))}</span>`}
  </div>
</div></div>
<section><div class="wrap place-layout">
  <div>
    <figure class="hero-img"><img src="${imgPath(p)}" alt="${esc(p.name)}" width="${p.photo ? 1600 : 1200}" height="900">${p.photo && p.photoCredit ? `<figcaption>${credit(p)}</figcaption>` : ""}</figure>
    <p class="lead">${esc(desc(lang, p))}</p>
    ${hasGeo(p) ? `<div id="map" class="map small"></div>` : ""}
    ${hasGeo(p) && p.precision !== "Ort genau" ? `<p class="card-meta">${esc(t(lang, "precisionApprox"))}</p>` : ""}
    ${hasGeo(p) ? `<h2 class="sub">${esc(t(lang, "gmapsTitle"))}</h2>
    <div class="consent" data-embed="https://maps.google.com/maps?q=${p.lat},${p.lng}&amp;z=15&amp;t=k&amp;output=embed&amp;hl=${lang}" data-title="Google Maps">
      <p>${esc(t(lang, "gmapsText"))}</p><button type="button" class="btn secondary">${esc(t(lang, "loadExternal"))}</button></div>` : ""}
    ${p.youtube ? `<h2 class="sub">${esc(t(lang, "videoTitle"))}</h2>
    <div class="consent video" data-embed="https://www.youtube-nocookie.com/embed/${esc(p.youtube)}?rel=0" data-title="YouTube">
      <p>${esc(t(lang, "videoText"))}</p><button type="button" class="btn secondary">${esc(t(lang, "loadExternal"))}</button></div>` : ""}
  </div>
  <aside class="facts">
    <dl>
      <dt>${esc(t(lang, "type"))}</dt><dd>${esc(catName(lang, p.type))}</dd>
      <dt>${esc(t(lang, "location"))}</dt><dd>${esc([p.town, cName].filter(Boolean).join(", "))}</dd>
      ${p.source ? `<dt>${esc(t(lang, "source"))}</dt><dd>${esc(p.source)}</dd>` : ""}
    </dl>
    <div class="btn-row">
      ${hasGeo(p) ? `<a class="btn" href="https://www.google.com/maps/dir/?api=1&destination=${p.lat},${p.lng}" target="_blank" rel="noopener">${esc(t(lang, "directions"))}</a>` : ""}
      ${p.website ? `<a class="btn secondary" href="${esc(p.website)}" target="_blank" rel="noopener">${esc(t(lang, "website"))}</a>` : ""}
    </div>
  </aside>
</div></section>
<section><div class="wrap">
  <h2>${esc(t(lang, "nearby"))}</h2>
  <div class="grid">${nearby.map((o) => card(lang, o)).join("")}
  </div>
</div></section>`,
    }));
  }

  // Impressum und Datenschutz (Inhalt vorerst auf Deutsch, rechtlich maßgeblich)
  const im = config.imprint;
  write(paths.imprint(lang), layout({
    lang,
    title: `${t(lang, "imprint")} | ${config.siteName}`,
    description: t(lang, "imprint"),
    pathFor: paths.imprint,
    body: `
<section><div class="wrap legal">
  <h1>${esc(t(lang, "imprint"))}</h1>
  <p>Angaben gemäß § 5 DDG</p>
  <p>${esc(im.company)}<br>${esc(im.street)}<br>${esc(im.city)}<br>${esc(im.country)}</p>
  <p>${esc(im.register)}<br>USt-IdNr.: ${esc(im.vatId)}</p>
  <p>E-Mail: <a href="mailto:${esc(im.email)}">${esc(im.email)}</a></p>
</div></section>`,
  }));
  write(paths.privacy(lang), layout({
    lang,
    title: `${t(lang, "privacy")} | ${config.siteName}`,
    description: t(lang, "privacy"),
    pathFor: paths.privacy,
    body: `
<section><div class="wrap legal">
  <h1>${esc(t(lang, "privacy"))}</h1>
  <h2 class="sub">Verantwortlicher</h2>
  <p>${esc(im.company)}, ${esc(im.street)}, ${esc(im.city)}, E-Mail: <a href="mailto:${esc(im.email)}">${esc(im.email)}</a></p>
  <h2 class="sub">Hosting</h2>
  <p>Diese Seite wird bei Cloudflare, Inc. (101 Townsend St, San Francisco, CA 94107, USA) gehostet. Beim Aufruf verarbeitet Cloudflare technisch notwendige Daten wie IP-Adresse, Zeitpunkt und aufgerufene Seite, um die Seite auszuliefern und vor Angriffen zu schützen (Art. 6 Abs. 1 lit. f DSGVO). Cloudflare ist unter dem EU-US Data Privacy Framework zertifiziert. Wir setzen keine Cookies und keine Analyse-Werkzeuge ein.</p>
  <h2 class="sub">Karten (OpenStreetMap, cdnjs)</h2>
  <p>Für die Karten laden wir die Bibliothek Leaflet über cdnjs (Cloudflare) und Kartenkacheln von der OpenStreetMap Foundation (St John’s Innovation Centre, Cambridge, CB4 0WS, Großbritannien). Dabei wird Ihre IP-Adresse an diese Anbieter übertragen. Rechtsgrundlage ist unser berechtigtes Interesse an einer übersichtlichen Darstellung (Art. 6 Abs. 1 lit. f DSGVO).</p>
  <h2 class="sub">Google Maps und YouTube</h2>
  <p>Auf den Seiten einzelner Orte können Sie Google Maps und YouTube-Videos laden. Diese Inhalte werden erst geladen, wenn Sie auf „Inhalt laden“ klicken. Erst dann werden Daten wie Ihre IP-Adresse an Google Ireland Limited (Gordon House, Barrow Street, Dublin 4, Irland) übertragen. Rechtsgrundlage ist Ihre Einwilligung durch den Klick (Art. 6 Abs. 1 lit. a DSGVO). YouTube-Videos binden wir im erweiterten Datenschutzmodus (youtube-nocookie.com) ein. Weitere Informationen: <a href="https://policies.google.com/privacy" rel="noopener">policies.google.com/privacy</a>.</p>
  <h2 class="sub">Ihre Rechte</h2>
  <p>Sie haben das Recht auf Auskunft, Berichtigung, Löschung, Einschränkung der Verarbeitung, Datenübertragbarkeit und Widerspruch sowie das Recht auf Beschwerde bei einer Datenschutz-Aufsichtsbehörde, zum Beispiel dem Bayerischen Landesamt für Datenschutzaufsicht.</p>
  <h2 class="sub">Bildnachweise</h2>
  <p>Die Illustrationen der Orte sind eigene, automatisch erzeugte Grafiken. Fotos von Wikimedia Commons sind am Bild mit Urheber und Lizenz gekennzeichnet.</p>
</div></section>`,
  }));
}

// ---------- Einstieg, Sitemap, Robots ----------

const rootAlternates = LANGS.map((l) => `<link rel="alternate" hreflang="${l}" href="${BASE}/${l}/">`).join("\n  ");
writeFileSync(join(DIST, "index.html"), `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${esc(config.siteName)}</title>
  ${rootAlternates}
  <link rel="alternate" hreflang="x-default" href="${BASE}/${config.defaultLanguage}/">
  <script>
    (function () {
      var langs = ${JSON.stringify(LANGS)};
      var pref = (navigator.languages || [navigator.language || ""]).map(function (l) { return l.slice(0, 2).toLowerCase(); });
      var hit = pref.find(function (l) { return langs.indexOf(l) !== -1; }) || "${config.defaultLanguage}";
      location.replace("/" + hit + "/");
    })();
  </script>
</head>
<body>
  ${LANGS.map((l) => `<a href="/${l}/">${esc(i18n[l].langName)}</a>`).join(" · ")}
</body>
</html>
`);

writeFileSync(join(DIST, "sitemap.xml"), `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">
${sitemap.map((u) => `  <url>
    <loc>${u.loc}</loc>
${u.alternates.map((a) => `    <xhtml:link rel="alternate" hreflang="${a.lang}" href="${a.href}"/>`).join("\n")}
  </url>`).join("\n")}
</urlset>
`);

writeFileSync(join(DIST, "robots.txt"), `User-agent: *\nAllow: /\n\nSitemap: ${BASE}/sitemap.xml\n`);
writeFileSync(join(DIST, "_headers"), `/assets/*\n  Cache-Control: public, max-age=86400\n`);

console.log(`Fertig: ${sitemap.length} Seiten in ${LANGS.length} Sprachen, ${places.length} Orte, ${countries.length} Länder.`);
