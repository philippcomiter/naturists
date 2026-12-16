// Erzeugt für jeden Ort eine eigene Illustration (SVG) im ruhigen, warmen Reise-Stil.
// Variiert nach Kategorie, geografischer Breite und einem Zufallswert aus der ID,
// damit keine zwei Orte gleich aussehen. Keine Menschen, keine Fotos.

const esc = (s = "") => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

function rng(seed) {
  let h = 2166136261;
  for (const c of seed) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return () => {
    h += 0x6d2b79f5;
    let t = h;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const MOODS = [
  { name: "morgen", sky: ["#fde7d4", "#bfe3f0"], sun: "#ffd29a", sea: ["#5fb8cf", "#1f7f99"], sand: ["#f6e3c0", "#e9c992"] },
  { name: "mittag", sky: ["#d9f1fb", "#8fd0ea"], sun: "#fff3c4", sea: ["#3fb4c9", "#0e7c86"], sand: ["#f7e8c8", "#ecd29e"] },
  { name: "abend", sky: ["#ffd3b0", "#f3a07f"], sun: "#ffe0a3", sea: ["#4f9fb8", "#245f7e"], sand: ["#f3d6ae", "#e3b37c"] },
  { name: "dunst", sky: ["#eef3f2", "#c9e2e4"], sun: "#fff8e6", sea: ["#79c2c9", "#2f8f99"], sand: ["#f2e6cf", "#dcc59b"] },
];

const tree = (x, y, s, south, col) =>
  south
    ? `<g transform="translate(${x} ${y}) scale(${s})"><path d="M0 0 C 4 -60 8 -110 2 -160" stroke="#8a6a4a" stroke-width="9" fill="none" stroke-linecap="round"/>
       <g fill="${col}"><path d="M2 -160 C -40 -175 -80 -160 -100 -130 C -60 -150 -30 -150 2 -158Z"/><path d="M2 -160 C 40 -180 85 -165 105 -135 C 65 -152 35 -152 2 -158Z"/>
       <path d="M2 -160 C -20 -200 -55 -215 -80 -210 C -45 -195 -20 -185 2 -162Z"/><path d="M2 -160 C 25 -205 60 -215 85 -205 C 50 -195 25 -183 2 -162Z"/></g></g>`
    : `<g transform="translate(${x} ${y}) scale(${s})"><rect x="-5" y="-40" width="10" height="40" rx="4" fill="#7a5b40"/>
       <path d="M0 -190 L 45 -95 L 22 -95 L 60 -35 L -60 -35 L -22 -95 L -45 -95 Z" fill="${col}"/></g>`;

export function illustration(p, label = "") {
  const r = rng(p.id);
  const pick = (a) => a[Math.floor(r() * a.length)];
  const mood = pick(MOODS);
  const W = 1200, H = 900;
  const south = Number.isFinite(p.lat) ? p.lat < 41 : r() < 0.5;
  const lake = p.type === "lake";
  const horizon = 330 + Math.floor(r() * 70);
  const sunX = 180 + Math.floor(r() * 840), sunY = 120 + Math.floor(r() * 120), sunR = 46 + Math.floor(r() * 30);
  const shoreY = horizon + 170 + Math.floor(r() * 90);
  const curve = (r() - 0.5) * 220;
  const green = pick(["#4f9a6a", "#3f8a5c", "#5ea777", "#2f7a4f"]);
  const parts = [];

  // Himmel, Sonne, Wolken
  parts.push(`<rect width="${W}" height="${H}" fill="url(#sky)"/>`);
  parts.push(`<circle cx="${sunX}" cy="${sunY}" r="${sunR * 2.2}" fill="${mood.sun}" opacity="0.25"/><circle cx="${sunX}" cy="${sunY}" r="${sunR}" fill="${mood.sun}"/>`);
  for (let i = 0; i < 2 + Math.floor(r() * 3); i++) {
    const cx = Math.floor(r() * W), cy = 60 + Math.floor(r() * 180), w = 90 + Math.floor(r() * 120);
    parts.push(`<g fill="#ffffff" opacity="0.8"><ellipse cx="${cx}" cy="${cy}" rx="${w}" ry="${w * 0.22}"/><ellipse cx="${cx - w * 0.3}" cy="${cy - 12}" rx="${w * 0.45}" ry="${w * 0.25}"/></g>`);
  }

  // Hintergrund: Hügel, Berge oder Klippen
  const back = lake ? "forest" : pick(south ? ["hills", "cliffs", "headland", "none"] : ["dunes", "hills", "forest", "none"]);
  if (back === "hills") parts.push(`<path d="M0 ${horizon} C 200 ${horizon - 90} 380 ${horizon - 40} 560 ${horizon - 70} C 760 ${horizon - 110} 980 ${horizon - 30} ${W} ${horizon - 60} L ${W} ${horizon + 5} L 0 ${horizon + 5}Z" fill="${green}" opacity="0.55"/>`);
  if (back === "cliffs") parts.push(`<path d="M${W} ${horizon - 130} C ${W - 120} ${horizon - 140} ${W - 220} ${horizon - 80} ${W - 300} ${horizon - 20} L ${W - 330} ${horizon + 40} L ${W} ${horizon + 60}Z" fill="#c98d63"/><path d="M${W} ${horizon - 130} C ${W - 120} ${horizon - 140} ${W - 200} ${horizon - 100} ${W - 260} ${horizon - 60}" stroke="${green}" stroke-width="22" fill="none" stroke-linecap="round"/>`);
  if (back === "headland") parts.push(`<path d="M0 ${horizon - 80} C 140 ${horizon - 110} 260 ${horizon - 40} 360 ${horizon + 10} L 0 ${horizon + 20}Z" fill="${green}" opacity="0.8"/>`);
  if (back === "forest") for (let x = -20; x < W + 40; x += 38 + Math.floor(r() * 20)) parts.push(tree(x, horizon + 8, 0.45 + r() * 0.3, false, green));

  // Wasser
  parts.push(`<rect y="${horizon}" width="${W}" height="${H - horizon}" fill="url(#sea)"/>`);
  for (let i = 0; i < 6; i++) {
    const y = horizon + 30 + i * 28 + Math.floor(r() * 10), x = Math.floor(r() * W);
    parts.push(`<path d="M${x} ${y} q 30 -8 60 0 t 60 0" stroke="#ffffff" stroke-width="4" fill="none" opacity="0.45" stroke-linecap="round"/>`);
  }
  if (!lake && r() < 0.5) {
    const bx = 150 + Math.floor(r() * 900), by = horizon + 40 + Math.floor(r() * 40);
    parts.push(`<g transform="translate(${bx} ${by})"><path d="M-40 0 L 40 0 L 30 14 L -30 14Z" fill="#ffffff"/><path d="M0 -4 L 0 -70 L 34 -6Z" fill="#ffffff"/><path d="M-2 -4 L -2 -58 L -28 -6Z" fill="#ff7a6b"/></g>`);
  }

  // Ufer: Sand bzw. Wiese am See
  const shoreFill = lake ? "url(#meadow)" : "url(#sand)";
  parts.push(`<path d="M0 ${shoreY + curve * 0.4} C ${W * 0.3} ${shoreY - curve} ${W * 0.65} ${shoreY + curve} ${W} ${shoreY - curve * 0.3} L ${W} ${H} L 0 ${H}Z" fill="${shoreFill}"/>`);
  parts.push(`<path d="M0 ${shoreY + curve * 0.4} C ${W * 0.3} ${shoreY - curve} ${W * 0.65} ${shoreY + curve} ${W} ${shoreY - curve * 0.3}" stroke="#ffffff" stroke-width="10" fill="none" opacity="0.6"/>`);

  // Vordergrund: Bäume, Steg, Schirm, Handtuch, Dünengras
  if (lake) {
    const jx = 200 + Math.floor(r() * 700);
    parts.push(`<path d="M${jx} ${shoreY + 10} L ${jx + 30} ${horizon + 70} L ${jx + 70} ${horizon + 70} L ${jx + 60} ${shoreY + 10}Z" fill="#b07a4e"/>`);
    parts.push(tree(60 + Math.floor(r() * 60), H - 40, 1.4, false, green), tree(W - 80 - Math.floor(r() * 60), H - 30, 1.6, false, green));
  } else {
    if (south && r() < 0.7) parts.push(tree(r() < 0.5 ? 90 : W - 110, H - 40, 1.5 + r() * 0.4, true, green));
    if (!south) for (let i = 0; i < 9; i++) {
      const gx = Math.floor(r() * W), gy = shoreY + 60 + Math.floor(r() * (H - shoreY - 80));
      parts.push(`<path d="M${gx} ${gy} q -6 -30 -16 -44 M${gx} ${gy} q 2 -34 6 -50 M${gx} ${gy} q 10 -26 22 -36" stroke="#8aa86a" stroke-width="4" fill="none" stroke-linecap="round"/>`);
    }
    const ux = 300 + Math.floor(r() * 600), uy = shoreY + 120 + Math.floor(r() * 40);
    const uc = pick(["#ff5a5f", "#0e7c86", "#f2a93b", "#3b82c4"]);
    if (p.type !== "campsite" && p.type !== "resort") parts.push(`<g transform="translate(${ux} ${uy})"><line x1="0" y1="0" x2="0" y2="-120" stroke="#6b4f3a" stroke-width="6"/>
      <path d="M-95 -110 Q 0 -190 95 -110 Z" fill="${uc}"/><path d="M-95 -110 Q -30 -150 0 -112 Q 30 -150 95 -110" fill="#ffffff" opacity="0.35"/>
      <rect x="40" y="10" width="120" height="44" rx="10" fill="${pick(["#ffffff", "#ffd6a5", "#bde0fe"])}" transform="rotate(-6)"/></g>`);
  }

  // Motiv je Kategorie: Zelt für Campingplätze, Haus mit Pool für Hotels/Resorts
  if (p.type === "campsite") {
    const tx = 720 + Math.floor(r() * 220), ty = H - 215;
    const tc = pick(["#fff7ea", "#ffe8cc", "#f4f1e8"]);
    parts.push(`<g transform="translate(${tx} ${ty})"><ellipse cx="0" cy="6" rx="190" ry="20" fill="#000" opacity="0.12"/>
      <path d="M-170 0 L0 -230 L170 0 Z" fill="${tc}"/><path d="M0 -230 L170 0 L60 0 Z" fill="#000" opacity="0.07"/>
      <path d="M-46 0 L0 -120 L46 0 Z" fill="#6b4f3a" opacity="0.75"/><line x1="0" y1="-230" x2="0" y2="-262" stroke="#6b4f3a" stroke-width="5"/>
      <path d="M0 -262 l34 10 l-34 10 Z" fill="#ff5a5f"/></g>`);
  } else if (p.type === "resort") {
    const hx = 600 + Math.floor(r() * 200), hy = H - 200;
    parts.push(`<g transform="translate(${hx} ${hy})"><rect x="-10" y="-210" width="380" height="210" rx="8" fill="#fbfaf6"/>
      <rect x="-10" y="-226" width="380" height="22" rx="6" fill="#e9e2d4"/>
      ${[0, 1, 2, 3].map((i) => `<rect x="${20 + i * 88}" y="-180" width="52" height="60" rx="26" fill="#7fb7d0"/><rect x="${20 + i * 88}" y="-90" width="52" height="70" rx="4" fill="#7fb7d0"/>`).join("")}
      <rect x="-120" y="6" width="420" height="58" rx="14" fill="#5ec4d6"/><path d="M-100 30 q30 -10 60 0 t60 0 t60 0 t60 0" stroke="#fff" stroke-width="4" fill="none" opacity="0.6"/></g>`);
  }

  // Beschriftung
  const name = p.name.length > 34 ? p.name.slice(0, 32) + "…" : p.name;
  const size = name.length > 24 ? 50 : 60;
  parts.push(`<rect x="0" y="${H - 190}" width="${W}" height="190" fill="url(#shade)"/>`);
  parts.push(`<text x="56" y="${H - 86}" font-family="Inter, Helvetica, Arial, sans-serif" font-weight="800" font-size="${size}" fill="#ffffff">${esc(name)}</text>`);
  if (label) parts.push(`<text x="58" y="${H - 40}" font-family="Inter, Helvetica, Arial, sans-serif" font-weight="600" font-size="30" fill="#ffffff" opacity="0.92">${esc(label)}</text>`);

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="${esc(p.name)}">
<defs>
<linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${mood.sky[1]}"/><stop offset="1" stop-color="${mood.sky[0]}"/></linearGradient>
<linearGradient id="sea" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${mood.sea[1]}"/><stop offset="1" stop-color="${mood.sea[0]}"/></linearGradient>
<linearGradient id="sand" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${mood.sand[0]}"/><stop offset="1" stop-color="${mood.sand[1]}"/></linearGradient>
<linearGradient id="meadow" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#9fd18b"/><stop offset="1" stop-color="#5f9f63"/></linearGradient>
<linearGradient id="shade" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity="0.45"/></linearGradient>
</defs>
${parts.join("\n")}
</svg>`;
}
