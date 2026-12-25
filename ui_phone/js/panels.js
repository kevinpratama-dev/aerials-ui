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
    return el;
  }
  Phone.notify = function (title, body, time, banner) {
    Phone.all('.notifs').forEach(function (list) { list.insertBefore(card(title, body, time), list.firstChild); });
    if (!Number(banner) || dnd) return;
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
  $('brightness').oninput = function () { $('dim').style.opacity = (100 - this.value) / 100; };
  $('dnd').onclick = function () { dnd = !dnd; this.classList.toggle('on', dnd); };
  $('wallpaper').onclick = function () { wp = (wp + 1) % 3; $('screen').className = 'wp' + wp; };
  $('lockNow').onclick = function () { Phone.nav.lock(); };
})();
