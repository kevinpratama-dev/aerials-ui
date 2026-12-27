// notification center, banner, control center
(function () {
  var $ = Phone.$, dnd = false, wp = 0, timer = null;
  function mark() { $('notifCenter').classList.toggle('has', !!$('notifCenter').querySelector('.notif')); }
  // geser ke samping = buang notifikasi ini
  function swipeAway(node) {
    var x = null, dx = 0, moved = false;
    node.addEventListener('pointerdown', function (e) { x = e.clientX; dx = 0; moved = false; });
    node.addEventListener('pointermove', function (e) {
      if (x === null) return;
      dx = e.clientX - x;
      if (Math.abs(dx) < 8) return;
      if (!moved) node.setPointerCapture(e.pointerId);
      moved = true;
      node.style.translate = dx + 'px 0';
      node.style.opacity = Math.max(.2, 1 - Math.abs(dx) / 260);
    });
    function end() {
      if (x === null) return;
      x = null;
      if (Math.abs(dx) < 90) { node.style.translate = node.style.opacity = ''; return; }
      node.style.translate = (dx < 0 ? -120 : 120) + '% 0';
      node.style.opacity = 0;
      setTimeout(function () {
        var id = node.dataset.n;
        Phone.all('.notif[data-n="' + id + '"]').forEach(function (n) { n.parentNode.removeChild(n); });
        $('banner').classList.remove('show');
        mark();
      }, 220);
    }
    node.addEventListener('pointerup', end);
    node.addEventListener('pointercancel', end);
    node.addEventListener('click', function (e) { if (moved) { e.stopImmediatePropagation(); moved = false; } }, true);
  }
  var seq = 0;
  function card(title, body, time) {
    var el = document.createElement('div'), head = document.createElement('b'),
        t = document.createElement('span'), s = document.createElement('small'), p = document.createElement('div');
    el.className = 'notif';
    t.textContent = title; s.textContent = time;
    p.textContent = String(body).replace(/\{[0-9a-fA-F]{6}\}/g, '');
    head.appendChild(t); head.appendChild(s);
    // nama grup = notifikasi WhatsApp
    var app = title === 'X' ? 3 : title === 'AirDrop' ? 5 : title === 'Baterai' ? 0 : 7, body2 = document.createElement('div');
    Phone.home.icon(el, app);
    body2.appendChild(head); body2.appendChild(p);
    el.appendChild(body2);
    el.onclick = function () {
      $('banner').classList.remove('show');
      if (app) return Phone.open(app);
      Phone.nav.closePanels(); Phone.nav.unlock(); Phone.settings.open('battery');
    };
    swipeAway(el);
    return el;
  }
  Phone.notify = function (title, body, time, banner) {
    var id = ++seq;
    function make() { var c = card(title, body, time); c.dataset.n = id; return c; }
    Phone.all('.notifs').forEach(function (list) { list.insertBefore(make(), list.firstChild); });
    mark();
    if (!Number(banner) || dnd || !Phone.settings.banner()) return;
    $('banner').textContent = '';
    $('banner').appendChild(make());
    $('banner').classList.add('show');
    clearTimeout(timer);
    timer = setTimeout(function () { $('banner').classList.remove('show'); }, 4000);
  };
  Phone.clearNotifs = function () {
    Phone.all('.notifs').forEach(function (list) { list.textContent = ''; });
    $('banner').classList.remove('show');
    mark();
  };
  $('ncClear').onclick = function () { Phone.clearNotifs(); };
  var saved = {};
  try { saved = JSON.parse(localStorage.getItem('phone')) || {}; } catch (e) {}
  function save() {
    try { localStorage.setItem('phone', JSON.stringify({ b: $('brightness').value, d: dnd, w: wp })); } catch (e) {}
  }
  if (saved.b) { $('brightness').value = saved.b; $('dim').style.opacity = (100 - saved.b) / 100; }
  if (saved.d) { dnd = true; $('dnd').classList.add('on'); }
  if (saved.w) { wp = saved.w % 3; $('screen').classList.remove('wp0'); $('screen').classList.add('wp' + wp); }
  $('controlCenter').addEventListener('change', save);
  $('controlCenter').addEventListener('click', function () { setTimeout(save, 0); });
  $('brightness').oninput = function () { $('dim').style.opacity = (100 - this.value) / 100; };
  $('dnd').onclick = function () { dnd = !dnd; this.classList.toggle('on', dnd); };
  Phone.setWallpaper = function (n) {
    $('screen').classList.remove('wp' + wp);
    wp = n;
    $('screen').classList.add('wp' + wp);
    save();
  };
  $('wallpaper').onclick = function () { Phone.setWallpaper((wp + 1) % 3); };
  $('lockNow').onclick = function () { Phone.nav.lock(); };
})();
