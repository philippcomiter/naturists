// Externe Inhalte (Google Maps, YouTube) erst nach Klick laden – Datenschutz
document.addEventListener("click", function (e) {
  var btn = e.target.closest(".consent button");
  if (!btn) return;
  var box = btn.closest(".consent");
  var f = document.createElement("iframe");
  f.src = box.getAttribute("data-embed");
  f.title = box.getAttribute("data-title") || "";
  f.loading = "lazy";
  f.allowFullscreen = true;
  f.referrerPolicy = "no-referrer-when-downgrade";
  box.innerHTML = "";
  box.classList.add("loaded");
  box.appendChild(f);
});
