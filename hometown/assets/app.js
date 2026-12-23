// Landing page behaviour (T215): source tag forwarding, the stall's playable, real-speed clips, keepsake stories, videos on tap.
(function () {
  var d = document, q = new URLSearchParams(location.search), still = matchMedia('(prefers-reduced-motion: reduce)'), ko = d.documentElement.lang === 'ko';
  function clean(v, f) { v = (v || '').trim().toLowerCase(); return /^[a-z0-9_-]{1,40}$/.test(v) ? v : f; }
  var src = clean(q.get('src') || q.get('utm_source'), 'landing'), camp = clean(q.get('utm_campaign'), 'hs_landing');
  function all(s, r) { return Array.prototype.slice.call((r || d).querySelectorAll(s)); }

  // every store button carries where the visitor came from
  all('[data-store]').forEach(function (a) { var u = new URL(a.href); u.searchParams.set('src', src); u.searchParams.set('utm_campaign', camp); a.href = u; });
  all('[data-lang]').forEach(function (a) {
    var u = new URL(a.href); ['src', 'utm_source', 'utm_medium', 'utm_campaign', 'utm_content'].forEach(function (k) { var v = clean(q.get(k), ''); if (v) u.searchParams.set(k, v); }); a.href = u;
    a.addEventListener('click', function () { try { localStorage.setItem('hs-lang', a.dataset.lang); } catch (e) {} });
  });

  // the stall: any tap loads the playable and fires the first ball, at the piece under the finger or else at the middle of the stack
  var start = d.querySelector('.start'), box = d.querySelector('.table'), wait = d.querySelector('.wait'), frame = null, onScreen = true;
  function hs() { try { return frame && frame.contentWindow.HS; } catch (e) { return null; } }
  function open(at) {
    if (frame) frame.remove();
    wait.hidden = false; box.classList.add('busy'); box.classList.remove('live');
    frame = d.createElement('iframe'); frame.title = ko ? '홈타운 스매시 직접 해 보기' : 'Hometown Smash, playable table'; frame.allow = 'autoplay';
    frame.src = start.dataset.play + '&lang=' + (ko ? 'ko' : 'en') + '&src=' + src + '&c=' + camp;
    box.appendChild(frame);
    var mine = frame, t = setInterval(function () {
      if (frame !== mine) { clearInterval(t); return; }
      var g = hs(); if (!g || g.state === 'load') return;
      if (!box.classList.contains('live')) { box.classList.add('live'); box.classList.remove('busy'); wait.hidden = true; if (at) g.skipIntro(); g.show(onScreen); }
      if (g.state !== 'play') return;
      clearInterval(t);
      if (at) { var r = frame.getBoundingClientRect(); g.tap(at[0] * r.width, at[1] * r.height); } else frame.focus();
    }, 60);
  }
  start.addEventListener('click', function (e) {
    if (e.metaKey || e.ctrlKey) return;
    e.preventDefault(); var r = box.getBoundingClientRect(), x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
    open(e.detail ? [x, y] : [.5, 1]);   // from the keyboard: the middle of the stack
  });
  d.querySelector('.again').addEventListener('click', function (e) { e.preventDefault(); d.getElementById('stall').scrollIntoView({ behavior: still.matches ? 'auto' : 'smooth', block: 'center' }); open(null); });

  // clips: real speed, the emptied table stays for a moment, then the next round; only while on screen
  function load(v) { if (!v.src) { v.src = v.dataset.src; } }
  function run(v) { load(v); var p = v.play(); if (p) p.catch(function () {}); }
  function name(b, on) { b.classList.toggle('off', !on); b.setAttribute('aria-label', on ? b.dataset.a : b.dataset.b); }
  var loops = all('video[data-loop]'), cat = d.querySelector('video[data-once]');
  loops.forEach(function (v) {
    var tools = v.parentNode, pause = tools.querySelector('[data-act=pause]'), sound = tools.querySelector('[data-act=sound]'), t = 0;
    v.held = still.matches; name(pause, !v.held);
    v.addEventListener('ended', function () { clearTimeout(t); t = setTimeout(function () { if (v.seen && !v.held) { v.currentTime = 0; run(v); } }, 700); });
    function toggle() { v.held = !v.held; name(pause, !v.held); if (v.held) v.pause(); else { if (v.ended) v.currentTime = 0; run(v); } }
    pause.addEventListener('click', toggle); v.addEventListener('click', toggle);
    sound.addEventListener('click', function () {
      var on = v.muted; loops.forEach(function (o) { o.muted = true; name(o.parentNode.querySelector('[data-act=sound]'), false); });
      v.muted = !on; name(sound, on); if (on && v.held) toggle();
    });
  });
  function clap() { load(cat); cat.currentTime = 0; run(cat); }
  d.querySelector('.cat').addEventListener('click', clap);
  if ('IntersectionObserver' in window) {
    var io = new IntersectionObserver(function (es) { es.forEach(function (e) {
      var v = e.target, on = e.isIntersecting;
      if (v === box) { onScreen = on; var g = hs(); if (g && box.classList.contains('live')) g.show(on && !d.hidden); return; }
      if (v === cat) { if (on && !v.done && !still.matches) { v.done = true; clap(); } return; }
      v.seen = on; if (!on) v.pause(); else if (!v.held) { if (v.ended) v.currentTime = 0; run(v); }
    }); }, { threshold: .35 });
    loops.concat([cat, box]).forEach(function (v) { io.observe(v); });
  }

  // keepsakes: one story at a time
  var tabs = all('[role=tab]');
  function pick(t, focus) {
    var y = t.getBoundingClientRect().top;
    tabs.forEach(function (x) { var on = x === t; x.setAttribute('aria-selected', on); x.tabIndex = on ? 0 : -1; d.getElementById(x.getAttribute('aria-controls')).hidden = !on; }); if (focus) t.focus({ preventScroll: true });
    // the tapped piece stays where it was, then its story slides fully into view (with reduced motion the page holds still: the story opens right under the row)
    var now = t.getBoundingClientRect().top, p = d.getElementById(t.getAttribute('aria-controls')); if (Math.abs(now - y) > 1) scrollBy({ top: now - y, behavior: 'instant' });
    var over = p.offsetHeight + p.getBoundingClientRect().top + 24 - innerHeight; if (over > 0 && !still.matches) scrollBy({ top: Math.min(over, Math.max(0, t.getBoundingClientRect().top - 12)), behavior: 'smooth' });
  }
  tabs.forEach(function (t, i) {
    t.addEventListener('click', function () { pick(t); });
    t.addEventListener('keydown', function (e) { var k = { ArrowRight: i + 1, ArrowLeft: i - 1, Home: 0, End: tabs.length - 1 }[e.key]; if (k == null) return; e.preventDefault(); pick(tabs[(k + tabs.length) % tabs.length], true); });
  });

  // videos: nothing from YouTube until a tap
  all('[data-yt]').forEach(function (a) { a.addEventListener('click', function (e) {
    if (e.metaKey || e.ctrlKey) return; e.preventDefault(); loops.forEach(function (v) { v.muted = true; name(v.parentNode.querySelector('[data-act=sound]'), false); });
    var f = d.createElement('iframe'); f.className = 'film'; f.src = 'https://www.youtube-nocookie.com/embed/' + a.dataset.yt + '?autoplay=1&playsinline=1&rel=0'; f.title = a.getAttribute('aria-label'); f.allow = 'autoplay; encrypted-media; fullscreen; picture-in-picture'; f.allowFullscreen = true; a.replaceWith(f); f.focus();
  }); });
})();
