/* Shared interface code: header, footer, menu, tabs, chips, toasts, dialogs. */
(function () {
  "use strict";
  var C = window.SBC_CONFIG;

  function el(tag, attrs, text) {
    var node = document.createElement(tag);
    Object.keys(attrs || {}).forEach(function (k) { node.setAttribute(k, attrs[k]); });
    if (text) node.textContent = text;
    return node;
  }

  function brand() {
    var a = el("a", { class: "brand", href: "index.html" });
    a.appendChild(el("img", { src: "images/logo.png", alt: C.brandName + " logo", width: "54", height: "48" }));
    a.appendChild(el("span", {}, C.brandName));
    return a;
  }

  function links() {
    var page = location.pathname.split("/").pop().replace(".html", "") || "index";
    var list = el("ul");
    C.nav.filter(function (n) { return n.ready; }).forEach(function (n) {
      var li = el("li");
      var a = el("a", { href: n.href }, n.label);
      if (n.href.replace(".html", "") === page) a.setAttribute("aria-current", "page");
      li.appendChild(a);
      list.appendChild(li);
    });
    return list;
  }

  function buildHeader() {
    var host = document.getElementById("site-header");
    if (!host) return;
    var bar = el("div", { class: "container header-bar" });
    var toggle = el("button", { class: "icon-btn menu-toggle", type: "button", "aria-expanded": "false", "aria-controls": "site-nav", "aria-label": "Open menu" });
    toggle.innerHTML = '<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16M4 12h16M4 17h16"/></svg>';
    var nav = el("nav", { id: "site-nav", class: "site-nav", "aria-label": "Main" });
    nav.appendChild(links());

    function setOpen(open) {
      nav.classList.toggle("open", open);
      toggle.setAttribute("aria-expanded", String(open));
      toggle.setAttribute("aria-label", open ? "Close menu" : "Open menu");
    }
    toggle.addEventListener("click", function () { setOpen(!nav.classList.contains("open")); });
    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape" && nav.classList.contains("open")) { setOpen(false); toggle.focus(); }
    });

    bar.append(brand(), toggle, nav);
    host.appendChild(bar);
  }

  function buildFooter() {
    var host = document.getElementById("site-footer");
    if (!host) return;
    var box = el("div", { class: "container footer-grid" });
    var about = el("div");
    about.append(brand(), el("p", { class: "muted" }, "Personalised websites and custom web development."));
    var nav = el("nav", { "aria-label": "Footer" });
    nav.appendChild(links());
    var contact = el("ul", { "aria-label": "Contact" });
    [
      ["Instagram", C.instagram],
      ["Email", C.email && "mailto:" + C.email],
      ["WhatsApp", C.whatsapp && "https://wa.me/" + C.whatsapp]
    ].forEach(function (c) {
      if (!c[1]) return;
      var li = el("li");
      li.appendChild(el("a", { href: c[1], rel: "noopener" }, c[0]));
      contact.appendChild(li);
    });
    box.append(about, nav, contact);
    host.append(box, el("p", { class: "container muted small" }, "© " + new Date().getFullYear() + " " + C.brandName));
  }

  function toast(message, type) {
    var stack = document.querySelector(".toast-stack");
    if (!stack) {
      stack = el("div", { class: "toast-stack", role: "status", "aria-live": "polite" });
      document.body.appendChild(stack);
    }
    var t = el("div", { class: "alert alert-" + (type || "success") }, message);
    stack.appendChild(t);
    setTimeout(function () { t.remove(); }, 3500);
  }

  /* Returns a promise: true if the person confirms. */
  function confirmBox(title, message, okLabel) {
    return new Promise(function (resolve) {
      var d = el("dialog", { class: "dialog", "aria-label": title });
      var row = el("div", { class: "row end" });
      var no = el("button", { class: "btn", type: "button" }, "Cancel");
      var yes = el("button", { class: "btn btn-danger", type: "button" }, okLabel || "Confirm");
      row.append(no, yes);
      d.append(el("h3", {}, title), el("p", {}, message), row);
      document.body.appendChild(d);
      var answer = false;
      no.addEventListener("click", function () { d.close(); });
      yes.addEventListener("click", function () { answer = true; d.close(); });
      d.addEventListener("close", function () { d.remove(); resolve(answer); });
      d.showModal();
    });
  }

  function wireControls() {
    document.querySelectorAll("[data-tabs]").forEach(function (group) {
      group.addEventListener("click", function (e) {
        var btn = e.target.closest("button");
        if (!btn) return;
        group.querySelectorAll("button").forEach(function (b) { b.setAttribute("aria-pressed", String(b === btn)); });
      });
    });
    document.querySelectorAll(".chip:not(:disabled)").forEach(function (chip) {
      chip.addEventListener("click", function () {
        chip.setAttribute("aria-pressed", String(chip.getAttribute("aria-pressed") !== "true"));
      });
    });
  }

  buildHeader();
  buildFooter();
  wireControls();
  window.SBC = { el: el, toast: toast, confirm: confirmBox };
})();
