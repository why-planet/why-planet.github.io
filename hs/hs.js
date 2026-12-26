// Store-link logic shared by /hs/ (English preview, browser language decides the text) and /hs/ko/ (Korean preview, Korean text).
// One link for every profile (D122, 2026-12-04): this script checks the phone's OS and opens the right store, passing the source tag
// along (Google Play: referrer UTM -> Play Console + the game's GA4 first_open; App Store: campaign token ct -> App Store Connect).
// Desktop shows the buttons. Split out of hs/index.html on 12-06 so both pages run the same code.
// ---- settings -------------------------------------------------------------------------------------------
var HS = {
  playId: "com.whyplanet.hometownsmash",
  // App Store 공개 확인(대표님 12-05: "이제 애플도 배포 했으니", iTunes 조회 us·kr·jp·ca·au·br에 1.0.3).
  // 비우면 iPhone 방문자에게 "곧 App Store에 나와요"를 보여 주고 스토어로 보내지 않아요.
  iosUrl: "https://apps.apple.com/app/apple-store/id6817217849",
  // App Store Connect 캠페인 링크 생성기의 pt(공급자 토큰, 계정마다 고정. 12-26 콘솔에서 확인). 비어 있으면 ct 없이 보내요(측정 안 됨).
  iosPt: "128714704",
  defaults: { utm_source: "direct", utm_medium: "bio_link", utm_campaign: "hs_bio_2026q4", utm_content: "bio" }
};

// ---- pure helpers (no DOM, so they can be tested on their own) ---------------------------------------------
function hsClean(v, fallback) {
  if (typeof v !== "string") return fallback;
  v = v.trim().toLowerCase();
  if (!/^[a-z0-9_-]{1,40}$/.test(v)) return fallback;
  return v;
}
function hsDecode(s) {
  try { return decodeURIComponent(s.replace(/\+/g, " ")); } catch (e) { return ""; } // a broken link must not stop the page
}
function hsParams(search) {
  var q = {};
  (search || "").replace(/^\?/, "").split("&").forEach(function (kv) {
    if (!kv) return;
    var i = kv.indexOf("=");
    var k = hsDecode(i < 0 ? kv : kv.slice(0, i));
    var v = i < 0 ? "" : hsDecode(kv.slice(i + 1));
    if (k && !Object.prototype.hasOwnProperty.call(q, k)) q[k] = v;
  });
  var d = HS.defaults;
  return {
    utm_source: hsClean(q.utm_source || q.src, d.utm_source),
    utm_medium: hsClean(q.utm_medium, d.utm_medium),
    utm_campaign: hsClean(q.utm_campaign, d.utm_campaign),
    utm_content: hsClean(q.utm_content, d.utm_content)
  };
}
function hsPlatform(ua, platform, maxTouch) {
  ua = ua || "";
  if (/iPhone|iPad|iPod/.test(ua)) return "ios";
  if (platform === "MacIntel" && maxTouch > 1) return "ios"; // iPadOS asks for the desktop site
  if (/Android/i.test(ua)) return "android";
  return "other";
}
function hsPlayUrl(p) {
  var ref = "utm_source=" + p.utm_source + "&utm_medium=" + p.utm_medium +
            "&utm_campaign=" + p.utm_campaign + "&utm_content=" + p.utm_content;
  return "https://play.google.com/store/apps/details?id=" + HS.playId + "&referrer=" + encodeURIComponent(ref);
}
function hsIosUrl(p) {
  if (!HS.iosUrl) return "";
  if (!HS.iosPt) return HS.iosUrl;
  // 애플은 한 이름으로 다섯 계정 이상이 설치해야 숫자를 보여 줘요. 그래서 글마다 나누지 않고 채널 하나에 이름 하나(threads, youtube, x …), 30자까지.
  var ct = p.utm_source.slice(0, 30);
  return HS.iosUrl + (HS.iosUrl.indexOf("?") < 0 ? "?" : "&") + "pt=" + encodeURIComponent(HS.iosPt) + "&ct=" + encodeURIComponent(ct) + "&mt=8";
}
function hsTarget(ua, platform, maxTouch, search) {
  var p = hsParams(search);
  var os = hsPlatform(ua, platform, maxTouch);
  var play = hsPlayUrl(p), ios = hsIosUrl(p);
  var go = os === "android" ? play : (os === "ios" ? ios : "");
  return { os: os, params: p, play: play, ios: ios, go: go };
}

// ---- page -------------------------------------------------------------------------------------------------
if (typeof document !== "undefined") (function () {
  var ko = window.HS_LANG ? window.HS_LANG === "ko" : /^ko/i.test((navigator.languages && navigator.languages[0]) || navigator.language || "");
  var T = ko ? {
    name: "홈타운 스매시", going: "스토어로 이동하고 있어요…", tap: "스토어가 열리지 않으면 아래 버튼을 눌러 주세요.", choose: "스토어를 골라 주세요.",
    soon: "iPhone 버전은 곧 App Store에 나와요. 조금만 기다려 주세요!",
    play: "Google Play에서 받기", ios: "App Store에서 받기"
  } : {
    name: "Hometown Smash", going: "Opening the store…", tap: "Not opening? Tap the button below.", choose: "Choose your store.",
    soon: "The iPhone version is coming to the App Store soon. Thanks for waiting!",
    play: "Get it on Google Play", ios: "Download on the App Store"
  };
  if (ko) document.documentElement.lang = "ko";
  var t = hsTarget(navigator.userAgent, navigator.platform, navigator.maxTouchPoints || 0, location.search);
  var $ = function (id) { return document.getElementById(id); };
  $("name").textContent = T.name;
  $("play").textContent = T.play; $("play").href = t.play;
  $("ios").textContent = T.ios; if (t.ios) { $("ios").href = t.ios; $("ios").hidden = false; }
  if (t.os === "ios" && !t.ios) {          // App Store not live yet
    $("msg").textContent = T.soon; $("play").hidden = true; $("home").hidden = false;
    return;
  }
  if (t.os === "android") $("ios").hidden = true;
  if (t.os === "ios") $("play").hidden = true;
  if (t.go) {
    $("msg").textContent = T.going;
    // Some in-app browsers (Instagram, Threads, X …) don't follow the automatic move. After 2 s point at the button, so the page
    // never looks stuck. Set before the move, so it still runs if the move is ignored.
    setTimeout(function () { $("msg").textContent = T.tap; }, 2000);
    location.replace(t.go);
  }
  else { $("msg").textContent = T.choose; }
})();
