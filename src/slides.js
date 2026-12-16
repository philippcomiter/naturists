// Startseite: Leiste der bekanntesten Strände, läuft langsam weiter und lässt sich blättern
(function () {
  var rail = document.getElementById("rail");
  if (!rail) return;
  var step = function () { var c = rail.querySelector(".rail-card"); return c ? c.getBoundingClientRect().width + 20 : 320; };
  var go = function (dir) {
    var max = rail.scrollWidth - rail.clientWidth - 4;
    if (dir > 0 && rail.scrollLeft >= max) rail.scrollTo({ left: 0, behavior: "smooth" });
    else rail.scrollBy({ left: dir * step(), behavior: "smooth" });
  };
  document.querySelectorAll(".rail-nav button").forEach(function (b) {
    b.addEventListener("click", function () { go(+b.getAttribute("data-dir")); stop(); });
  });
  var timer, stop = function () { clearInterval(timer); };
  if (!window.matchMedia("(prefers-reduced-motion: reduce)").matches) timer = setInterval(function () { go(1); }, 4500);
  ["pointerdown", "wheel", "touchstart"].forEach(function (e) { rail.addEventListener(e, stop, { passive: true }); });
})();
