// Anonymous visit counting for playcityhop.com (TelemetryDeck).
// No cookies, nothing stored on the device; every visit gets a new random code.
(function () {
  var APP_ID = "D3E34F29-8CED-49A3-A6E6-EE5E2ACB5AD1"; // City Hop in TelemetryDeck
  // App Store provider token (App Store Connect > App Analytics > campaign link). Leave empty until known.
  var APPSTORE_PT = "129840571";

  var visitor = (window.crypto && crypto.randomUUID) ? crypto.randomUUID() : String(Math.random()).slice(2);
  var params = new URLSearchParams(location.search);
  var ref = (params.get("ref") || params.get("utm_source") || "").toLowerCase().replace(/[^a-z0-9_-]/g, "").slice(0, 40);
  var refHost = "";
  try { refHost = document.referrer ? new URL(document.referrer).hostname : ""; } catch (e) {}
  if (refHost === location.hostname) refHost = "";
  var page = location.pathname.replace(/index\.html$/, "") || "/";

  // Remember the source for this tab only, so later pages (e.g. /play) keep it.
  try {
    if (ref) sessionStorage.setItem("ch.ref", ref);
    else ref = sessionStorage.getItem("ch.ref") || "";
  } catch (e) {}

  function send(type, extra) {
    var payload = { page: page, ref: ref || "none", referrer: refHost || "direct" };
    for (var k in extra) payload[k] = extra[k];
    var body = JSON.stringify([{ appID: APP_ID, clientUser: visitor, sessionID: visitor, type: type, payload: payload }]);
    try {
      fetch("https://nom.telemetrydeck.com/v2/", {
        method: "POST", mode: "cors", keepalive: true,
        headers: { "Content-Type": "application/json" }, body: body
      }).catch(function () {});
    } catch (e) {}
  }

  send("Web.pageView", {});

  // Tag App Store links with the source, and count taps on outgoing links.
  function tagLinks() {
    var links = document.querySelectorAll('a[href*="apps.apple.com"]');
    for (var i = 0; i < links.length; i++) {
      if (!APPSTORE_PT) break;
      var u = new URL(links[i].href);
      u.searchParams.set("pt", APPSTORE_PT);
      u.searchParams.set("ct", ("web-" + (ref || "direct")).slice(0, 40));
      u.searchParams.set("mt", "8");
      links[i].href = u.toString();
    }
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", tagLinks);
  else tagLinks();

  document.addEventListener("click", function (ev) {
    var a = ev.target.closest && ev.target.closest("a[href]");
    if (!a) return;
    var href = a.href;
    if (href.indexOf("apps.apple.com") !== -1) {
      send("Web.appStoreTapped", { app: href.indexOf("6839412104") !== -1 ? "globe" : "cityhop" });
    } else if (href.indexOf("reddit.com") !== -1) {
      send("Web.redditTapped", {});
    } else if (/\/play\/?$/.test(new URL(href).pathname)) {
      send("Web.playTapped", {});
    }
  }, true);
})();
