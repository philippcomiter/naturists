// Karte mit gruppierten Markern und Kategorie-Filter. Erwartet window.MAP_POINTS: [{n, t, c, la, ln, u}]
(function () {
  function init() {
    var el = document.getElementById("map");
    var pts = window.MAP_POINTS || [];
    if (!el || !window.L || !pts.length) return;

    var map = L.map(el, { scrollWheelZoom: false, maxZoom: 18 });
    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
      maxZoom: 18,
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
    }).addTo(map);

    var group = L.markerClusterGroup ? L.markerClusterGroup({ showCoverageOnHover: false, maxClusterRadius: 45 }) : L.layerGroup();
    group.addTo(map);

    // Symbole je Kategorie (weiß auf farbigem Pin)
    var ICONS = {
      beach: '<path d="M4 12a8 8 0 0 1 16 0Z"/><path d="M12 4v15" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round"/><path d="M5 21h14" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round"/>',
      lake: '<g fill="none" stroke="#fff" stroke-width="2.2" stroke-linecap="round"><path d="M3 8c2-2 4-2 6 0s4 2 6 0 4-2 6 0"/><path d="M3 13c2-2 4-2 6 0s4 2 6 0 4-2 6 0"/><path d="M3 18c2-2 4-2 6 0s4 2 6 0 4-2 6 0"/></g>',
      campsite: '<path d="M12 4 3 20h18Z"/><path d="M12 12l-3.5 8h7Z" fill="rgba(0,0,0,.35)"/><path d="M12 4l2-2.5M12 4l-2-2.5" fill="none" stroke="#fff" stroke-width="1.8" stroke-linecap="round"/>',
      resort: '<path d="M3 20V9l9-5 9 5v11h-6v-6H9v6Z"/><rect x="10.5" y="8.5" width="3" height="3" rx=".6" fill="rgba(0,0,0,.35)"/>',
      sauna: '<g fill="none" stroke="#fff" stroke-width="2.2" stroke-linecap="round"><path d="M7 4c2 2-2 4 0 6s-2 4 0 6"/><path d="M12 4c2 2-2 4 0 6s-2 4 0 6"/><path d="M17 4c2 2-2 4 0 6s-2 4 0 6"/><path d="M4 20h16"/></g>'
    };
    function pinHtml(t) { return '<div class="pin pin-' + t + '"><svg viewBox="0 0 24 24" width="16" height="16" fill="#fff" aria-hidden="true">' + (ICONS[t] || ICONS.beach) + '</svg></div>'; }
    window.NI_PIN = pinHtml;

    var markers = pts.map(function (p) {
      var icon = L.divIcon({ className: "", html: pinHtml(p.t), iconSize: [34, 34], iconAnchor: [17, 34], popupAnchor: [0, -32] });
      var m = L.marker([p.la, p.ln], { icon: icon });
      var a = document.createElement("a");
      a.href = p.u; a.textContent = p.n;
      var wrap = document.createElement("div");
      wrap.appendChild(a); wrap.appendChild(document.createElement("br"));
      var small = document.createElement("small"); small.textContent = p.c; wrap.appendChild(small);
      m.bindPopup(wrap);
      m.cat = p.t; m.p = p;
      m.on("click", function () { focus = m.getLatLng(); update(); });
      return m;
    });

    // Ergebnisliste unter der Karte: die 20 relevantesten Orte im sichtbaren Ausschnitt,
    // nach Klick auf einen Ort die 20 nächstgelegenen
    var box = document.getElementById("results"), countEl = document.getElementById("results-count");
    var current = [], focus = null;
    function update() {
      if (!box) return;
      var b = map.getBounds();
      var inView = current.filter(function (m) { return b.contains(m.getLatLng()); });
      var c = focus || map.getCenter();
      inView.forEach(function (m) { m.d = map.distance(c, m.getLatLng()); });
      inView.sort(focus ? function (x, y) { return x.d - y.d; } : function (x, y) { return (y.p.s - x.p.s) || (x.d - y.d); });
      var top = inView.slice(0, 20);
      box.textContent = "";
      if (!top.length) { var e = document.createElement("p"); e.className = "card-meta"; e.textContent = box.getAttribute("data-empty"); box.appendChild(e); }
      top.forEach(function (m) {
        var p = m.p, a = document.createElement("a"); a.className = "card"; a.href = p.u;
        var v = document.createElement("div"); v.className = "card-visual " + p.t;
        var img = document.createElement("img"); img.src = p.i; img.alt = ""; img.loading = "lazy"; v.appendChild(img);
        var bd = document.createElement("span"); bd.className = "badge"; bd.textContent = p.c; v.appendChild(bd);
        var body = document.createElement("div"); body.className = "card-body";
        var t1 = document.createElement("p"); t1.className = "card-title"; t1.textContent = p.n;
        var t2 = document.createElement("p"); t2.className = "card-meta"; t2.textContent = p.m;
        body.appendChild(t1); body.appendChild(t2); a.appendChild(v); a.appendChild(body); box.appendChild(a);
      });
      if (countEl) countEl.textContent = countEl.getAttribute("data-tpl").replace("%n", top.length).replace("%t", inView.length);
    }
    map.on("moveend", update);
    map.on("zoomstart dragstart", function () { focus = null; });

    function show(list) {
      current = list; focus = null;
      group.clearLayers();
      if (group.addLayers) group.addLayers(list); else list.forEach(function (m) { group.addLayer(m); });
      if (!list.length) { update(); return; }
      if (list.length === 1) { map.setView(list[0].getLatLng(), 11); return; }
      if (list.length > 300) { map.setView([47.5, 9], window.innerWidth < 700 ? 3 : 4); return; } // ganz Europa statt Weltkarte
      map.fitBounds(L.featureGroup(list).getBounds().pad(0.1), { maxZoom: 9 });
    }
    show(markers);

    document.querySelectorAll(".chip[data-filter]").forEach(function (c) {
      var f = c.getAttribute("data-filter"); if (!ICONS[f]) return;
      var old = c.querySelector("img"); if (old) old.remove();
      var s = document.createElement("span"); s.className = "chip-ico pin-" + f; s.innerHTML = '<svg viewBox="0 0 24 24" width="15" height="15" fill="#fff" aria-hidden="true">' + ICONS[f] + '</svg>';
      c.insertBefore(s, c.firstChild); c.classList.add("chip-img");
    });
    var chips = document.querySelectorAll(".chip");
    var cards = document.querySelectorAll("#cards .card");
    chips.forEach(function (chip) {
      chip.addEventListener("click", function () {
        var f = chip.getAttribute("data-filter");
        chips.forEach(function (c) { c.setAttribute("aria-pressed", c === chip ? "true" : "false"); });
        show(markers.filter(function (m) { return f === "all" || m.cat === f; }));
        cards.forEach(function (card) {
          card.style.display = f === "all" || card.getAttribute("data-cat") === f ? "" : "none";
        });
      });
    });
  }
  if (document.readyState === "complete") init(); else window.addEventListener("load", init);
})();
