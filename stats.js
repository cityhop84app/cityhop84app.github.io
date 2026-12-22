// Anonymous visit counting for playcityhop.com (TelemetryDeck).
// No cookies. The open tab keeps a random visit code and where the visit came from (sessionStorage),
// so opening several pages counts as one visit. After 30 quiet minutes, or in a new tab, a new visit starts.
(function () {
  var APP_ID = "D3E34F29-8CED-49A3-A6E6-EE5E2ACB5AD1"; // City Hop in TelemetryDeck
  // App Store provider token (App Store Connect > App Analytics > campaign link). Leave empty until known.
  var APPSTORE_PT = "129840571";

  // Previews and local copies don't count.
  if (!/(^|\.)playcityhop\.com$/.test(location.hostname)) return;

  var IDLE = 30 * 60 * 1000;
  var params = new URLSearchParams(location.search);
  var rawRef = (params.get("ref") || params.get("utm_source") || "").toLowerCase();
  var urlRef = rawRef.replace(/[^a-z0-9_-]/g, "").slice(0, 40);
  var refHost = "";
  try { refHost = document.referrer ? new URL(document.referrer).hostname : ""; } catch (e) {}
  var internal = refHost === location.hostname;
  var page = location.pathname.replace(/index\.html$/, "") || "/";
  var site = /^\/globe(\/|$)/.test(page) ? "globe" : "cityhop"; // the two views in TelemetryDeck

  // One name per source, whether it came from a tagged link or from the referring website.
  function sourceName(s) {
    var names = [
      [/(^|\.)google\.|^google$/, "google"], [/(^|\.)bing\./, "bing"], [/(^|\.)duckduckgo\./, "duckduckgo"],
      [/(^|\.)(reddit\.com|redd\.it)$/, "reddit"], [/(^|\.)(youtube\.com|youtu\.be)$/, "youtube"],
      [/(^|\.)instagram\.com$/, "instagram"], [/(^|\.)tiktok\.com$/, "tiktok"],
      [/(^|\.)facebook\.com$/, "facebook"], [/(^|\.)linkedin\.com$/, "linkedin"], [/(^|\.)chatgpt\.com$/, "chatgpt"]
    ];
    for (var i = 0; i < names.length; i++) if (names[i][0].test(s)) return names[i][1];
    return s.replace(/^www\./, "").replace(/[^a-z0-9._-]/g, "").slice(0, 40);
  }
  var arrivedFrom = rawRef ? sourceName(rawRef) : (refHost && !internal ? sourceName(refHost) : "");

  function newCode() {
    return (window.crypto && crypto.randomUUID) ? crypto.randomUUID() : String(Math.random()).slice(2) + Date.now();
  }
  var visit = null;
  try { visit = JSON.parse(sessionStorage.getItem("ch.visit")); } catch (e) {}
  // A tagged link from somewhere else also starts a new visit.
  if (!visit || !visit.code || Date.now() - visit.last > IDLE || (urlRef && urlRef !== visit.ref)) {
    visit = { code: newCode(), ref: urlRef, source: arrivedFrom || "unknown" };
  }
  function touch() {
    visit.last = Date.now();
    try { sessionStorage.setItem("ch.visit", JSON.stringify(visit)); } catch (e) {}
  }
  touch();
  try { sessionStorage.removeItem("ch.ref"); } catch (e) {} // used by the previous version
  var ref = visit.ref;
  window.chVisit = visit.code; // the web game on /play counts under the same code

  // The game's TelemetryDeck library sends the SHA-256 of the code, so this script does too.
  var user = (window.crypto && crypto.subtle && window.TextEncoder)
    ? crypto.subtle.digest("SHA-256", new TextEncoder().encode(visit.code)).then(function (buf) {
        return Array.prototype.map.call(new Uint8Array(buf), function (b) { return ("0" + b.toString(16)).slice(-2); }).join("");
      }).catch(function () { return visit.code; })
    : Promise.resolve(visit.code);

  function send(type, extra) {
    var payload = { page: page, site: site, source: visit.source, ref: ref || "none", referrer: internal ? "internal" : (refHost || "direct") };
    for (var k in extra) payload[k] = extra[k];
    user.then(function (id) {
      var body = JSON.stringify([{ appID: APP_ID, clientUser: id, sessionID: visit.code, type: type, payload: payload }]);
      return fetch("https://nom.telemetrydeck.com/v2/", {
        method: "POST", mode: "cors", keepalive: true,
        headers: { "Content-Type": "application/json" }, body: body
      });
    }).catch(function () {});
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
    touch();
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
