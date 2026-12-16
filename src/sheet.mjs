// Liest die Orte aus dem Google Sheet „Nudistinsider“.
// Quelle ist entweder die Umgebungsvariable SHEET_CSV_URL (Sheet als CSV veröffentlicht)
// oder die Datei data/places.csv im Repository (Export desselben Sheets).

import { readFileSync, existsSync } from "node:fs";

// Deutsche Ländernamen aus dem Sheet -> ISO-Code
export const COUNTRY_ISO = {
  "Albanien": "AL", "Belgien": "BE", "Bulgarien": "BG", "Dänemark": "DK", "Deutschland": "DE",
  "Estland": "EE", "Finnland": "FI", "Frankreich": "FR", "Griechenland": "GR", "Irland": "IE",
  "Italien": "IT", "Kroatien": "HR", "Lettland": "LV", "Litauen": "LT", "Luxemburg": "LU",
  "Montenegro": "ME", "Niederlande": "NL", "Norwegen": "NO", "Österreich": "AT", "Polen": "PL",
  "Portugal": "PT", "Rumänien": "RO", "Russland": "RU", "Schweden": "SE", "Serbien": "RS",
  "Slowakei": "SK", "Spanien": "ES", "Vereinigtes Königreich": "GB", "Großbritannien": "GB", "Zypern": "CY",
};

// Kategorie im Sheet (deutsch) -> interner Code
const CATEGORY = {
  "strand": "beach", "badesee": "lake", "see": "lake", "campingplatz": "campsite", "camping": "campsite",
  "resort": "resort", "hotel": "resort", "sauna": "sauna", "therme": "sauna",
};

// Minimaler CSV-Parser (Anführungszeichen, Zeilenumbrüche in Feldern)
export function parseCsv(text) {
  const rows = []; let row = [], field = "", q = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) {
      if (c === '"' && text[i + 1] === '"') { field += '"'; i++; }
      else if (c === '"') q = false;
      else field += c;
    } else if (c === '"') q = true;
    else if (c === ",") { row.push(field); field = ""; }
    else if (c === "\n" || c === "\r") {
      if (c === "\r" && text[i + 1] === "\n") i++;
      row.push(field); rows.push(row); row = []; field = "";
    } else field += c;
  }
  if (field !== "" || row.length) { row.push(field); rows.push(row); }
  const [head, ...body] = rows.filter((r) => r.some((v) => v.trim() !== ""));
  return body.map((r) => Object.fromEntries(head.map((h, i) => [h.trim(), (r[i] ?? "").trim()])));
}

const num = (v) => {
  const n = parseFloat(String(v).replace(",", "."));
  return Number.isFinite(n) ? n : NaN;
};

export async function loadPlaces(root) {
  let text;
  if (process.env.SHEET_CSV_URL) {
    const res = await fetch(process.env.SHEET_CSV_URL);
    if (!res.ok) throw new Error(`Sheet nicht abrufbar: HTTP ${res.status}`);
    text = await res.text();
    console.log("Daten aus dem veröffentlichten Google Sheet geladen.");
  } else {
    const file = `${root}/data/places.csv`;
    if (!existsSync(file)) throw new Error("data/places.csv fehlt");
    text = readFileSync(file, "utf8");
  }
  const seen = new Set();
  const places = [];
  for (const r of parseCsv(text)) {
    const site = (r["Seite"] || "FKK").toLowerCase();
    if (site === "swinger") continue; // gehört auf die getrennte Swinger-Seite
    const country = COUNTRY_ISO[r["Land"]];
    const id = r["ID"];
    if (!r["Name"] || !country || !id || seen.has(id)) continue;
    seen.add(id);
    places.push({
      id,
      name: r["Name"],
      type: CATEGORY[(r["Kategorie"] || "strand").toLowerCase()] || "beach",
      country,
      region: r["Region"] || "",
      town: r["Ort"] || "",
      lat: num(r["Lat"]),
      lng: num(r["Lng"]),
      precision: r["Koordinaten-Genauigkeit"] || "",
      status: r["Status / Hinweis"] || "",
      source: r["Quelle"] || "",
      website: r["Webseite"] || "",
      verified: /^(ja|yes|x|true)$/i.test(r["Geprüft"] || ""),
      description: { de: r["Beschreibung"] || "", en: r["Beschreibung EN"] || "" },
      youtube: (r["YouTube"] || "").replace(/^.*(?:v=|youtu\.be\/|embed\/)([\w-]{11}).*$/, "$1"),
      photo: r["Foto URL"] || "",
      photoCredit: r["Foto Credit"] || "",
    });
  }
  return places;
}
