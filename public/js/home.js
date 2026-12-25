/* =====================================================
   HOMEPAGE – EDIT THIS BLOCK
   Sample products, shown only until you add real ones in the admin panel.
===================================================== */
var SAMPLE_PRODUCTS = [
  { name: "Birthday website", text: "Photos, wishes and a reveal made for one person.", price: "Price to be set", art: "moon" },
  { name: "Anniversary website", text: "Your story told as a timeline of memories.", price: "Price to be set", art: "hills" },
  { name: "Portfolio website", text: "A clean showcase for your work and contacts.", price: "Price to be set", art: "tiles" }
];
/* ================ END OF EDIT BLOCK ================ */

(function () {
  "use strict";
  var C = window.SBC_CONFIG, el = window.SBC.el;

  var ART = {
    moon: '<circle cx="150" cy="38" r="20" fill="#9BEBCB"/><circle cx="159" cy="31" r="18" fill="#EEEDE7"/><path d="M0 130 75 55l35 36 30-24 60 55v28H0z" fill="#D8D8D1"/><path d="M75 55 55 75l14-4 10 9 12-8z" fill="#fff"/>',
    hills: '<circle cx="55" cy="42" r="18" fill="#fff"/><path d="M0 105q50-55 100-10t100-25v80H0z" fill="#D8D8D1"/><path d="M0 130q60-40 115-5t85-10v35H0z" fill="#9BEBCB"/>',
    tiles: '<rect x="34" y="28" width="60" height="94" rx="14" fill="#fff"/><rect x="106" y="28" width="60" height="42" rx="14" fill="#9BEBCB"/><rect x="106" y="80" width="60" height="42" rx="14" fill="#D8D8D1"/>'
  };
  function art(name) {
    return '<svg viewBox="0 0 200 150" preserveAspectRatio="xMidYMid slice" aria-hidden="true">' + (ART[name] || ART.tiles) + "</svg>";
  }

  document.querySelectorAll("[data-art]").forEach(function (box) { box.innerHTML = art(box.getAttribute("data-art")); });

  var list = document.getElementById("product-list");
  function showProducts(products, sample) {
    list.textContent = "";
    products.forEach(function (p) {
      var card = el("article", { class: "card product" });
      var media = el("div", { class: "well product-media" });
      if (p.image_v) media.appendChild(el("img", { src: "/api/image/" + p.id + "?v=" + p.image_v, alt: p.name, loading: "lazy" }));
      else media.innerHTML = art(p.art);
      card.append(media, el("span", { class: "badge" }, sample ? "Sample" : p.category || "Featured"), el("h3", {}, p.name),
        el("p", { class: "muted" }, p.text || p.description), el("p", { class: "price" }, p.price || "Ask for price"));
      var row = el("div", { class: "row" });
      if (p.preview_url) row.appendChild(el("a", { class: "btn", href: p.preview_url, target: "_blank", rel: "noopener" }, "Open demo"));
      row.appendChild(el("a", { class: "btn", href: "#contact" }, "Ask about this"));
      card.appendChild(row);
      list.appendChild(card);
    });
  }
  showProducts(SAMPLE_PRODUCTS, true);

  /* Real products from your admin panel replace the samples. */
  if (location.protocol.indexOf("http") === 0) {
    fetch("/api/products").then(function (r) { return r.json(); }).then(function (data) {
      if (!data.products || !data.products.length) return;
      showProducts(data.products.map(function (p) { p.art = "tiles"; return p; }), false);
      var note = document.querySelector("#featured > p.muted");
      if (note) note.remove();
    }).catch(function () { /* keep the samples */ });
  }

  var box = document.getElementById("contact-buttons");
  [
    ["Message on Instagram", C.instagram],
    ["Chat on WhatsApp", C.whatsapp && "https://wa.me/" + C.whatsapp],
    ["Send an email", C.email && "mailto:" + C.email]
  ].forEach(function (c) {
    if (c[1]) box.appendChild(el("a", { class: "btn", href: c[1], rel: "noopener" }, c[0]));
  });
  if (!box.children.length) box.appendChild(el("p", { class: "small" }, "Contact details are coming soon."));

  /* Text, colour and contacts saved in the admin panel. */
  function put(selector, value) {
    var node = document.querySelector(selector);
    if (node && value) node.textContent = value;
  }
  function apply(c) {
    put(".eyebrow", c.hero_eyebrow); put(".hero h1", c.hero_title); put(".lead", c.hero_text);
    put("#featured h2", c.featured_title); put("#services h2", c.services_title); put("#why h2", c.why_title);
    put(".cta h2", c.cta_title); put(".cta p", c.cta_text);
    [["#services li", c.services], ["#why li.card-flat", c.why]].forEach(function (pair) {
      document.querySelectorAll(pair[0]).forEach(function (card, i) {
        var item = (pair[1] || [])[i];
        if (!item) return;
        if (item.title) card.querySelector("h3").textContent = item.title;
        if (item.text) card.querySelector("p").textContent = item.text;
      });
    });
    document.querySelectorAll(".process li").forEach(function (li, i) { if (c.steps && c.steps[i]) li.textContent = c.steps[i]; });

    if (c.reviews && c.reviews.length) {
      var grid = document.querySelector("#reviews .grid");
      grid.textContent = "";
      c.reviews.forEach(function (r) {
        var figure = el("figure", { class: "card review" });
        figure.append(el("p", {}, r.quote), el("figcaption", { class: "muted" }, r.name));
        grid.appendChild(figure);
      });
      var note = document.querySelector("#reviews > p");
      if (note) note.remove();
    }

    if (c.accent && c.accent.toLowerCase() !== "#9bebcb") {
      document.documentElement.style.setProperty("--mint", c.accent);
      document.querySelectorAll(".cta").forEach(function (n) { n.style.borderColor = c.accent; });
    }

    var contacts = [
      ["Instagram", "Message on Instagram", c.instagram],
      ["WhatsApp", "Chat on WhatsApp", c.whatsapp && "https://wa.me/" + c.whatsapp],
      ["Email", "Send an email", c.email && "mailto:" + c.email]
    ].filter(function (x) { return x[2]; });
    if (!contacts.length) return;
    var footer = document.querySelector('#site-footer ul[aria-label="Contact"]');
    box.textContent = ""; footer.textContent = "";
    contacts.forEach(function (x) {
      box.appendChild(el("a", { class: "btn", href: x[2], rel: "noopener" }, x[1]));
      var li = el("li");
      li.appendChild(el("a", { href: x[2], rel: "noopener" }, x[0]));
      footer.appendChild(li);
    });
  }
  if (location.protocol.indexOf("http") === 0) {
    fetch("/api/site").then(function (r) { return r.json(); })
      .then(function (data) { if (data.content) apply(data.content); })
      .catch(function () { /* keep the built-in text */ });
  }

  /* Close the phone menu after tapping a link to a section. */
  var nav = document.getElementById("site-nav");
  if (nav) nav.addEventListener("click", function (e) {
    if (e.target.closest("a") && nav.classList.contains("open")) document.querySelector(".menu-toggle").click();
  });
})();
