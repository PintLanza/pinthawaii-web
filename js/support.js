/* PintHawaii support form — posts to the existing /api/contact.php contact-us
   handler. Reuses the app's random device id in localStorage. No tracking. */
(function () {
  var form = document.getElementById("support-form");
  if (!form) return;
  var copy = {};
  try {
    var node = document.getElementById("support-copy");
    if (node && node.textContent) copy = JSON.parse(node.textContent);
  } catch (e) { copy = {}; }
  var statusEl = document.getElementById("support-status");
  var emailBox = document.getElementById("support-email");
  var consentRow = document.getElementById("support-consent-row");
  var consentBox = document.getElementById("support-consent");
  var sendBtn = document.getElementById("support-send");

  function deviceId() {
    var key = "pinthawaii.deviceId";
    var id = null;
    try { id = localStorage.getItem(key); } catch (e) { id = null; }
    if (!id || !/^[A-Za-z0-9_-]{8,80}$/.test(id)) {
      var rnd = "";
      try {
        var a = new Uint8Array(16);
        crypto.getRandomValues(a);
        rnd = Array.from(a, function (b) { return b.toString(16).padStart(2, "0"); }).join("");
      } catch (e) {
        rnd = Math.random().toString(36).slice(2) + Date.now().toString(36);
      }
      id = "pl_" + rnd;
      try { localStorage.setItem(key, id); } catch (e) { /* ignore */ }
    }
    return id;
  }

  function setStatus(msg) {
    if (statusEl) statusEl.textContent = msg || "";
  }

  function syncConsent() {
    var hasEmail = !!(emailBox && emailBox.value.trim());
    if (consentRow) consentRow.hidden = !hasEmail;
    if (!hasEmail && consentBox) consentBox.checked = false;
  }
  if (emailBox) {
    emailBox.addEventListener("input", syncConsent);
    emailBox.addEventListener("change", syncConsent);
  }
  syncConsent();

  form.addEventListener("submit", function (e) {
    e.preventDefault();
    var topic = (form.topic && form.topic.value || "").trim();
    var message = (form.message && form.message.value || "").trim().slice(0, 1000);
    var name = (form.name && form.name.value || "").trim().slice(0, 80);
    var email = (form.email && form.email.value || "").trim().slice(0, 120);
    var honeypot = (form["bot-field"] && form["bot-field"].value || "").trim();
    if (!topic) { setStatus(copy.topicNeeded || ""); return; }
    if (!message) { setStatus(copy.needed || ""); return; }
    if (email && !(consentBox && consentBox.checked)) { setStatus(copy.consentNeeded || ""); return; }
    var payload = {
      form: "contact-us",
      "bot-field": honeypot,
      message: message,
      topic: topic,
      name: name,
      email: email,
      consent: email && consentBox && consentBox.checked ? "yes" : "",
      page: form.getAttribute("data-page") || "/support/",
      language: form.getAttribute("data-lang") || "en",
      device: deviceId()
    };
    if (sendBtn) sendBtn.disabled = true;
    setStatus("");
    fetch("/api/contact.php", {
      method: "POST",
      headers: { "Content-Type": "application/json", "Accept": "application/json" },
      body: JSON.stringify(payload),
      credentials: "same-origin"
    }).then(function (res) {
      if (res.status === 429) throw { status: 429 };
      if (res.status === 422) throw { status: 422 };
      if (!res.ok) throw { status: res.status };
      return res.json().catch(function () { return { ok: true }; });
    }).then(function () {
      form.reset();
      syncConsent();
      setStatus(email ? (copy.thanks || "") : (copy.thanksNoEmail || ""));
      if (sendBtn) sendBtn.disabled = false;
    }).catch(function (err) {
      if (sendBtn) sendBtn.disabled = false;
      if (err && err.status === 429) setStatus(copy.rate || "");
      else if (err && err.status === 422) setStatus(copy.invalid || "");
      else setStatus(copy.error || "");
    });
  });
})();
