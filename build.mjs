// Statischer Seitengenerator für das Naturisten-Verzeichnis.
// Liest config.json, src/i18n.json und data/places.json und schreibt die fertige Seite nach dist/.
// Keine externen Abhängigkeiten: `node build.mjs` genügt.

import { readFileSync, writeFileSync, mkdirSync, rmSync, copyFileSync } from "node:fs";
import { dirname, join } from "node:path";

const ROOT = new URL(".", import.meta.url).pathname;
const DIST = join(ROOT, "dist");

const config = JSON.parse(readFileSync(join(ROOT, "config.json"), "utf8"));
const i18n = JSON.parse(readFileSync(join(ROOT, "src/i18n.json"), "utf8"));
const places = JSON.parse(readFileSync(join(ROOT, "data/places.json"), "utf8"));

const LANGS = config.languages;
const CATS = config.categories;
const BASE = config.baseUrl.replace(/\/$/, "");
const LEAFLET = "https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4";

// ---------- Hilfsfunktionen ----------

const esc = (s = "") =>
  String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

const slugify = (s) =>
  s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase()
    .replace(/ß/g, "ss").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");

const t = (lang, key, vars = {}) => {
  const raw = i18n[lang][key] ?? i18n[config.defaultLanguage][key] ?? key;
  return raw.replace(/\{(\w+)\}/g, (_, k) => vars[k] ?? "");
};

const countryName = (lang, code) => i18n[lang].countryNames[code] ?? code;
const countrySlug = (lang, code) => slugify(countryName(lang, code));
const catName = (lang, cat) => i18n[lang].categories[cat];
const desc = (lang, p) => p.description?.[lang] ?? p.description?.[config.defaultLanguage] ?? "";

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

function layout({ lang, title, description, pathFor, body, mapPoints = null, jsonLd = null }) {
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
  <script defer src="${LEAFLET}/leaflet.min.js"></script>`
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
  <meta name="theme-color" content="#0e7c86">
  <link rel="stylesheet" href="/assets/styles.css">
  ${mapAssets}
  ${jsonLd ? `<script type="application/ld+json">${JSON.stringify(jsonLd)}</script>` : ""}
</head>
<body>
<header class="site-header">
  <div class="wrap">
    <a class="logo" href="${paths.home(lang)}"><span class="logo-mark" aria-hidden="true"></span>${esc(config.siteName)}</a>
    <nav class="lang-switch" aria-label="Language">${langLinks}</nav>
  </div>
</header>
<main>
${body}
</main>
<footer class="site-footer">
  <div class="wrap">
    <div>© ${new Date().getFullYear()} ${esc(config.siteName)} · ${esc(t(lang, "footerNote"))}</div>
    <div><a href="${paths.imprint(lang)}">${esc(t(lang, "imprint"))}</a><a href="${paths.privacy(lang)}">${esc(t(lang, "privacy"))}</a></div>
  </div>
</footer>
${mapScript}
</body>
</html>
`;
}

const card = (lang, p) => `
    <a class="card" href="${paths.place(lang, p)}" data-cat="${p.type}">
      <div class="card-visual ${p.type}"><span class="badge">${esc(catName(lang, p.type))}</span></div>
      <div class="card-body">
        <p class="card-title">${esc(p.name)}</p>
        <p class="card-meta">${esc(p.town)} · ${esc(countryName(lang, p.country))}</p>
      </div>
    </a>`;

const chips = (lang, list) => {
  const present = CATS.filter((c) => list.some((p) => p.type === c));
  return `<div class="chips" role="group">
      <button class="chip" data-filter="all" aria-pressed="true">${esc(t(lang, "filterAll"))}</button>
      ${present.map((c) => `<button class="chip" data-filter="${c}" aria-pressed="false">${esc(i18n[lang].categoriesPlural[c])}</button>`).join("\n      ")}
    </div>`;
};

const points = (lang, list) =>
  list.map((p) => ({ n: p.name, t: p.type, c: catName(lang, p.type), la: p.lat, ln: p.lng, u: paths.place(lang, p) }));

// ---------- Seiten ----------

rmSync(DIST, { recursive: true, force: true });
mkdirSync(join(DIST, "assets"), { recursive: true });
copyFileSync(join(ROOT, "src/styles.css"), join(DIST, "assets/styles.css"));
copyFileSync(join(ROOT, "src/map.js"), join(DIST, "assets/map.js"));

const countries = [...new Set(places.map((p) => p.country))];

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
    mapPoints: points(lang, places),
    body: `
<div class="hero"><div class="wrap">
  <h1>${esc(t(lang, "heroTitle"))}</h1>
  <p>${esc(t(lang, "heroText"))}</p>
  ${chips(lang, places)}
  <div id="map" class="map"></div>
</div></div>
<section><div class="wrap">
  <h2>${esc(t(lang, "countries"))}</h2>
  <div class="country-list">
      ${countryLinks}
  </div>
</div></section>
<section><div class="wrap">
  <h2>${esc(t(lang, "allPlaces"))}</h2>
  <div class="grid" id="cards">${places.map((p) => card(lang, p)).join("")}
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
    const nearby = places
      .filter((o) => o.id !== p.id)
      .map((o) => ({ o, d: distanceKm(p, o) }))
      .sort((a, b) => a.d - b.d)
      .slice(0, 3)
      .map(({ o }) => o);
    const schemaType = { beach: "Beach", campsite: "Campground", resort: "Resort", sauna: "TouristAttraction" }[p.type];
    write(paths.place(lang, p), layout({
      lang,
      title: `${p.name} – ${catName(lang, p.type)}, ${p.town} | ${config.siteName}`,
      description: desc(lang, p) || `${p.name}: ${catName(lang, p.type)} in ${p.town}, ${cName}.`,
      pathFor: (l) => paths.place(l, p),
      mapPoints: points(lang, [p]),
      jsonLd: {
        "@context": "https://schema.org",
        "@type": schemaType,
        name: p.name,
        description: desc(lang, p),
        address: { "@type": "PostalAddress", addressLocality: p.town, addressRegion: p.region, addressCountry: p.country },
        geo: { "@type": "GeoCoordinates", latitude: p.lat, longitude: p.lng },
        ...(p.website ? { url: p.website } : {}),
      },
      body: `
<div class="hero"><div class="wrap">
  <div class="breadcrumb"><a href="${paths.home(lang)}">${esc(t(lang, "home"))}</a> › <a href="${paths.country(lang, p.country)}">${esc(cName)}</a> › ${esc(p.name)}</div>
  <h1>${esc(p.name)}</h1>
  <div class="place-head">
    <span class="pill">${esc(catName(lang, p.type))}</span>
    <span class="pill">${esc(p.town)}, ${esc(p.region)}</span>
    ${p.verified ? "" : `<span class="pill warn">${esc(t(lang, "unverified"))}</span>`}
  </div>
</div></div>
<section><div class="wrap place-layout">
  <div>
    <p class="lead">${esc(desc(lang, p))}</p>
    <div id="map" class="map small"></div>
  </div>
  <aside class="facts">
    <dl>
      <dt>${esc(t(lang, "type"))}</dt><dd>${esc(catName(lang, p.type))}</dd>
      <dt>${esc(t(lang, "location"))}</dt><dd>${esc(p.town)}, ${esc(cName)}</dd>
    </dl>
    <div class="btn-row">
      <a class="btn" href="https://www.google.com/maps/dir/?api=1&destination=${p.lat},${p.lng}" target="_blank" rel="noopener">${esc(t(lang, "directions"))}</a>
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
  <p>Platzhalter: Die Datenschutzerklärung wird vor dem Livegang ergänzt (Hosting bei Cloudflare, Kartenkacheln von OpenStreetMap, Leaflet über cdnjs).</p>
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
