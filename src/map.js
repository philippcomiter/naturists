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
      m.cat = p.t;
      return m;
    });

    function show(list) {
      group.clearLayers();
      if (group.addLayers) group.addLayers(list); else list.forEach(function (m) { group.addLayer(m); });
      if (!list.length) return;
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
