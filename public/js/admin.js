/* Dashboard: product management. */
(function () {
  "use strict";
  var $ = function (id) { return document.getElementById(id); };
  var el = window.SBC.el;
  var FIELDS = ["name", "category", "price", "description", "preview_url"];
  var editing = null;

  async function call(method, path, body) {
    var res = await fetch(path, {
      method: method,
      headers: body ? { "Content-Type": "application/json" } : {},
      body: body ? JSON.stringify(body) : undefined
    });
    if (res.status === 401) { location.href = "/admin-login"; throw new Error("Please sign in."); }
    var data = await res.json();
    if (!res.ok) throw new Error(data.error);
    return data;
  }
  var showError = function (e) { window.SBC.toast(e.message, "error"); };

  /* Shrink the photo on this phone so it stays small and free to store. */
  async function shrink(file) {
    var image = await createImageBitmap(file);
    var side = 900, data = "";
    while (side >= 300) {
      var scale = Math.min(1, side / Math.max(image.width, image.height));
      var canvas = document.createElement("canvas");
      canvas.width = Math.round(image.width * scale);
      canvas.height = Math.round(image.height * scale);
      var ctx = canvas.getContext("2d");
      ctx.fillStyle = "#fff";
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
      data = canvas.toDataURL("image/jpeg", 0.8).split(",")[1];
      if (data.length < 200000) return data;
      side -= 150;
    }
    throw new Error("This photo is too large. Try another.");
  }

  function reset() {
    editing = null;
    $("product-form").reset();
    $("form-title").textContent = "Add product";
    $("cancel").hidden = true;
  }

  function edit(p) {
    editing = p.id;
    FIELDS.forEach(function (f) { $(f).value = p[f]; });
    $("available").checked = !!p.available;
    $("featured").checked = !!p.featured;
    $("form-title").textContent = "Edit product";
    $("cancel").hidden = false;
    $("product-form").scrollIntoView();
  }

  async function remove(p) {
    if (!(await window.SBC.confirm("Delete product?", p.name + " will be removed for good.", "Delete"))) return;
    try {
      await call("DELETE", "/api/admin/products/" + p.id, {});
      if (editing === p.id) reset();
      window.SBC.toast("Product deleted");
      await load();
    } catch (e) { showError(e); }
  }

  async function load() {
    var products = (await call("GET", "/api/admin/products")).products;
    $("count-all").textContent = products.length;
    $("count-home").textContent = products.filter(function (p) { return p.featured && p.available; }).length;
    var list = $("products");
    list.textContent = "";
    if (!products.length) list.appendChild(el("div", { class: "well empty" }, "No products yet."));
    products.forEach(function (p) {
      var card = el("article", { class: "card" });
      if (p.image_v) card.appendChild(el("img", { class: "thumb", src: "/api/image/" + p.id + "?v=" + p.image_v, alt: p.name }));
      var row = el("div", { class: "row" });
      var editButton = el("button", { class: "btn", type: "button" }, "Edit");
      var deleteButton = el("button", { class: "btn btn-danger", type: "button" }, "Delete");
      editButton.addEventListener("click", function () { edit(p); });
      deleteButton.addEventListener("click", function () { remove(p); });
      row.append(editButton, deleteButton);
      card.append(el("h3", {}, p.name),
        el("p", { class: "muted" }, [p.category, p.price, p.available ? "Available" : "Unavailable", p.featured ? "On homepage" : ""].filter(Boolean).join(" · ")),
        row);
      list.appendChild(card);
    });
  }

  $("product-form").addEventListener("submit", async function (event) {
    event.preventDefault();
    var body = { available: $("available").checked, featured: $("featured").checked };
    FIELDS.forEach(function (f) { body[f] = $(f).value; });
    $("save").disabled = true;
    try {
      var file = $("photo").files[0];
      var picture = file ? await shrink(file) : "";
      var saved = await call(editing ? "PUT" : "POST", "/api/admin/products" + (editing ? "/" + editing : ""), body);
      var id = editing || saved.id;
      editing = id; /* if the photo fails, saving again will not add a duplicate */
      if (picture || $("remove-photo").checked) await call("PUT", "/api/admin/products/" + id + "/image", { data: picture });
      reset();
      window.SBC.toast("Product saved");
      await load();
    } catch (e) { showError(e); }
    $("save").disabled = false;
  });
  $("cancel").addEventListener("click", reset);
  $("logout").addEventListener("click", async function () {
    try { await call("POST", "/api/logout", {}); location.href = "/admin-login"; } catch (e) { showError(e); }
  });
  document.querySelectorAll("[data-view]").forEach(function (button) {
    button.addEventListener("click", function () {
      ["products-view", "content-view"].forEach(function (v) { $(v).hidden = v !== button.dataset.view; });
    });
  });

  /* ---------- Website content ---------- */
  var DEFAULTS = {
    hero_eyebrow: "we make what you'll love",
    hero_title: "Websites made personal.",
    hero_text: "A birthday surprise, an anniversary story or a home for your business, designed around you.",
    featured_title: "Featured websites",
    services_title: "What we build",
    services: [
      { title: "Celebration websites", text: "Birthdays, anniversaries, proposals and other special days." },
      { title: "Business and portfolio", text: "A clear, professional home for your work or company." },
      { title: "Online stores", text: "Product listings and order flows built around how you sell." },
      { title: "Custom projects", text: "Something different in mind? Tell us what you need." }
    ],
    why_title: "Why choose StyleByCidd",
    why: [
      { title: "Made around you", text: "Your names, photos, words and colours." },
      { title: "Comfortable on phones", text: "Designed for the small screen first." },
      { title: "Talk to a person", text: "We discuss your idea with you before building." },
      { title: "No online checkout", text: "Payment details are shared directly after we talk." }
    ],
    steps: ["Send your idea", "We contact you", "Confirm payment", "We build and deliver"],
    reviews: [],
    cta_title: "Have a moment to celebrate?",
    cta_text: "Tell us about it and we'll shape a website around it.",
    instagram: "", email: "", whatsapp: "", accent: "#9BEBCB"
  };
  var inputs = {};

  function field(box, key, label, value, type) {
    var wrap = el("div", { class: "field" });
    var input = el(type === "area" ? "textarea" : "input", { class: "input", id: "c-" + key });
    if (type === "color") input.type = "color";
    input.value = value || "";
    wrap.append(el("label", { for: "c-" + key }, label), input);
    box.appendChild(wrap);
    inputs[key] = input;
  }
  function group(title, open) {
    var details = el("details", { class: "card group" });
    if (open) details.open = true;
    details.appendChild(el("summary", {}, title));
    $("content-fields").appendChild(details);
    return details;
  }

  function buildContent(c) {
    var g = group("Contact details", true);
    field(g, "instagram", "Instagram link", c.instagram);
    field(g, "email", "Email", c.email);
    field(g, "whatsapp", "WhatsApp number (digits, with country code)", c.whatsapp);
    g = group("Colour");
    field(g, "accent", "Main colour (keep it light so text stays readable)", c.accent, "color");
    g = group("Top section");
    field(g, "hero_eyebrow", "Small line", c.hero_eyebrow);
    field(g, "hero_title", "Big heading", c.hero_title);
    field(g, "hero_text", "Description", c.hero_text, "area");
    field(g, "featured_title", "Products heading", c.featured_title);
    [["services", "Services", "services_title"], ["why", "Why choose us", "why_title"]].forEach(function (s) {
      var box = group(s[1]);
      field(box, s[2], "Heading", c[s[2]]);
      for (var i = 0; i < 4; i++) {
        var item = (c[s[0]] || [])[i] || {};
        field(box, s[0] + i + "title", "Card " + (i + 1) + " title", item.title);
        field(box, s[0] + i + "text", "Card " + (i + 1) + " text", item.text, "area");
      }
    });
    g = group("Ordering steps");
    for (var i = 0; i < 4; i++) field(g, "step" + i, "Step " + (i + 1), (c.steps || [])[i]);
    g = group("Customer reviews");
    g.appendChild(el("p", { class: "muted small" }, "Add only real words from real customers, with their permission. Clear a box to remove a review."));
    for (var r = 0; r < 6; r++) {
      var review = (c.reviews || [])[r] || {};
      field(g, "rname" + r, "Review " + (r + 1) + ": customer name", review.name);
      field(g, "rquote" + r, "Review " + (r + 1) + ": their words", review.quote, "area");
    }
    g = group("Bottom banner");
    field(g, "cta_title", "Heading", c.cta_title);
    field(g, "cta_text", "Text", c.cta_text, "area");
  }

  function collect() {
    var v = function (k) { return inputs[k].value.trim(); };
    var out = {};
    Object.keys(DEFAULTS).forEach(function (k) { if (typeof DEFAULTS[k] === "string") out[k] = v(k); });
    var four = [0, 1, 2, 3];
    out.services = four.map(function (i) { return { title: v("services" + i + "title"), text: v("services" + i + "text") }; });
    out.why = four.map(function (i) { return { title: v("why" + i + "title"), text: v("why" + i + "text") }; });
    out.steps = four.map(function (i) { return v("step" + i); });
    out.reviews = [0, 1, 2, 3, 4, 5].map(function (i) { return { name: v("rname" + i), quote: v("rquote" + i) }; });
    return out;
  }

  $("content-form").addEventListener("submit", async function (event) {
    event.preventDefault();
    $("save-content").disabled = true;
    try {
      await call("PUT", "/api/admin/content", collect());
      window.SBC.toast("Website saved");
    } catch (e) { showError(e); }
    $("save-content").disabled = false;
  });

  /* Load one after the other so the tables are created once, in order. */
  load()
    .then(function () { return call("GET", "/api/admin/content"); })
    .then(function (data) { buildContent(Object.assign({}, DEFAULTS, data.content || {})); })
    .catch(showError);
})();
