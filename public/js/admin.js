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
      await call(editing ? "PUT" : "POST", "/api/admin/products" + (editing ? "/" + editing : ""), body);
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
  load().catch(showError);
})();
