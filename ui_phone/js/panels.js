// notification center, banner, control center
(function () {
  var $ = Phone.$, dnd = false, wp = 0, timer = null;
  function card(title, body, time) {
    var el = document.createElement('div'), head = document.createElement('b'),
        t = document.createElement('span'), s = document.createElement('small'), p = document.createElement('div');
    el.className = 'notif';
    t.textContent = title; s.textContent = time;
    p.textContent = String(body).replace(/\{[0-9a-fA-F]{6}\}/g, '');
    head.appendChild(t); head.appendChild(s);
    el.appendChild(head); el.appendChild(p);
    // ketuk notifikasi pesan = buka aplikasi Pesan
    if (title !== 'Baterai') el.onclick = function () { $('banner').classList.remove('show'); Phone.open(7); };
    return el;
  }
  Phone.notify = function (title, body, time, banner) {
    Phone.all('.notifs').forEach(function (list) { list.insertBefore(card(title, body, time), list.firstChild); });
    if (!Number(banner) || dnd || !Phone.settings.banner()) return;
    $('banner').textContent = '';
    $('banner').appendChild(card(title, body, time));
    $('banner').classList.add('show');
    clearTimeout(timer);
    timer = setTimeout(function () { $('banner').classList.remove('show'); }, 4000);
  };
  Phone.clearNotifs = function () {
    Phone.all('.notifs').forEach(function (list) { list.textContent = ''; });
    $('banner').classList.remove('show');
  };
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
