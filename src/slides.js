// Startseite: Fotos der Top-FKK-Strände im Wechsel, Kacheln als Filter
(function () {
  var box = document.querySelector(".slideshow");
  if (box) {
    var slides = box.querySelectorAll(".slide"), dots = box.querySelectorAll(".slide-dots button"), i = 0, timer;
    var show = function (n) {
      slides[i].classList.remove("active"); if (dots[i]) dots[i].classList.remove("active");
      i = (n + slides.length) % slides.length;
      slides[i].classList.add("active"); if (dots[i]) dots[i].classList.add("active");
      var img = slides[(i + 1) % slides.length].querySelector("img"); if (img) img.loading = "eager";
    };
    var start = function () { clearInterval(timer); if (slides.length > 1) timer = setInterval(function () { show(i + 1); }, 5000); };
    dots.forEach(function (d, n) { d.addEventListener("click", function () { show(n); start(); }); });
    if (!window.matchMedia("(prefers-reduced-motion: reduce)").matches) start();
  }
  document.querySelectorAll(".tile[data-filter]").forEach(function (t) {
    t.addEventListener("click", function () {
      var chip = document.querySelector('.chip[data-filter="' + t.getAttribute("data-filter") + '"]');
      if (chip) { chip.click(); document.getElementById("map").scrollIntoView({ behavior: "smooth", block: "center" }); }
    });
  });
})();
