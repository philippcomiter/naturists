// Karte und Kategorie-Filter. Erwartet window.MAP_POINTS: [{n, t, c, la, ln, u}]
(function () {
  function init() {
    var el = document.getElementById("map");
    var pts = window.MAP_POINTS || [];
    if (!el || !window.L || !pts.length) return;

    var map = L.map(el, { scrollWheelZoom: false });
    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
      maxZoom: 18,
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
    }).addTo(map);

    var markers = pts.map(function (p) {
      var icon = L.divIcon({ className: "", html: '<div class="pin pin-' + p.t + '"></div>', iconSize: [30, 30], iconAnchor: [15, 30], popupAnchor: [0, -28] });
      var m = L.marker([p.la, p.ln], { icon: icon });
      m.bindPopup('<a href="' + p.u + '">' + p.n + "</a><br><small>" + p.c + "</small>");
      m.cat = p.t;
      m.addTo(map);
      return m;
    });

    function fit(list) {
      if (!list.length) return;
      if (list.length === 1) { map.setView(list[0].getLatLng(), 11); return; }
      map.fitBounds(L.featureGroup(list).getBounds().pad(0.15));
    }
    fit(markers);

    var chips = document.querySelectorAll(".chip");
    var cards = document.querySelectorAll("#cards .card");
    chips.forEach(function (chip) {
      chip.addEventListener("click", function () {
        var f = chip.getAttribute("data-filter");
        chips.forEach(function (c) { c.setAttribute("aria-pressed", c === chip ? "true" : "false"); });
        var visible = [];
        markers.forEach(function (m) {
          var show = f === "all" || m.cat === f;
          if (show) { m.addTo(map); visible.push(m); } else { map.removeLayer(m); }
        });
        cards.forEach(function (card) {
          card.style.display = f === "all" || card.getAttribute("data-cat") === f ? "" : "none";
        });
        fit(visible);
      });
    });
  }
  if (document.readyState === "complete") init(); else window.addEventListener("load", init);
})();
