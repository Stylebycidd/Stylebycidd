/* Sign-in and first-time setup. */
(function () {
  "use strict";
  var $ = function (id) { return document.getElementById(id); };
  var setup = false;

  $("mode").addEventListener("click", function () {
    setup = !setup;
    document.querySelector(".setup-only").hidden = !setup;
    $("auth-title").textContent = setup ? "Create your admin" : "Admin sign in";
    $("submit").textContent = setup ? "Create account" : "Sign in";
    $("mode").textContent = setup ? "Back to sign in" : "First-time setup";
    $("message").textContent = setup ? "Use a password of at least 12 characters." : "";
  });

  /* Strengthen the password on this phone before sending it. */
  async function deriveKey(username, password) {
    var enc = new TextEncoder();
    var material = await crypto.subtle.importKey("raw", enc.encode(password), "PBKDF2", false, ["deriveBits"]);
    var bits = await crypto.subtle.deriveBits(
      { name: "PBKDF2", hash: "SHA-256", salt: enc.encode("stylebycidd:" + username), iterations: 600000 }, material, 256);
    return Array.from(new Uint8Array(bits), function (b) { return b.toString(16).padStart(2, "0"); }).join("");
  }

  $("auth-form").addEventListener("submit", async function (event) {
    event.preventDefault();
    var username = $("username").value.trim().toLowerCase();
    var password = $("password").value;
    if (!/^[a-z0-9_.-]{3,30}$/.test(username)) { $("message").textContent = "Username: 3 to 30 letters, numbers, dot, dash or underscore."; return; }
    if (setup && password.length < 12) { $("message").textContent = "Password needs at least 12 characters."; return; }
    $("submit").disabled = true;
    $("message").textContent = "Please wait...";
    try {
      var body = { username: username, key: await deriveKey(username, password) };
      if (setup) body.token = $("token").value;
      var res = await fetch(setup ? "/api/setup" : "/api/login", {
        method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body)
      });
      var data = await res.json();
      if (res.ok) { location.href = "/admin"; return; }
      $("message").textContent = data.error;
    } catch (e) {
      $("message").textContent = "Could not reach the server. Try again.";
    }
    $("submit").disabled = false;
  });
})();
