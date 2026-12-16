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

    var markers = pts.map(function (p) {
      var icon = L.divIcon({ className: "", html: '<div class="pin pin-' + p.t + '"></div>', iconSize: [30, 30], iconAnchor: [15, 30], popupAnchor: [0, -28] });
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
