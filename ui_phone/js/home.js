// ikon aplikasi, halaman, dan dock
Phone.home = (function () {
  var $ = Phone.$, current = 0, busy = null, PER_PAGE = 16, DOCK = [7, 9, 8, 15], FOLDER = [12, 13, 14];
  // urutan = enum APP_* di phone_header.inc: [nama, warna atas, warna bawah, path ikon]
  var APPS = [
    ['Settings', '#a5a7ad', '#56585e', '<path d="M30 9v9M30 42v9M9 30h9M42 30h9M15 15l7 7M38 38l7 7M45 15l-7 7M22 38l-7 7" fill="none" stroke="#fff" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/><circle cx="30" cy="30" r="12" fill="none" stroke="#fff" stroke-width="5"/>', '#8e8e93'],
    ['Layanan', '#fff', '#fff', '<path fill="#ff3b30" d="M23 11h14v12h12v14H37v12H23V37H11V23h12z"/>', '#ff453a'],
    ['M-Banking', '#3ddc70', '#12903c', '<path d="M10 23L30 11l20 12zM13 27h6v17h-6zM27 27h6v17h-6zM41 27h6v17h-6zM10 47h40v4H10z"/>', '#30d158'],
    ['X', '#222', '#000', '<path d="M18 16l24 28M42 16L18 44" fill="none" stroke="#fff" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>', '#1d9bf0'],
    ['Vehicle', '#6b7280', '#2b2f36', '<path d="M13 29l5-12h24l5 12v15H13z"/><circle cx="20" cy="44" r="5" fill="#fff"/><circle cx="40" cy="44" r="5" fill="#fff"/>', '#0a84ff'],
    ['Airdrop', '#fff', '#e9eef5', '<g fill="none" stroke="#007aff" stroke-width="3.500"><circle cx="30" cy="30" r="8"/><circle cx="30" cy="30" r="17"/></g><circle cx="30" cy="30" r="3" fill="#007aff"/>', '#0a84ff'],
    ['Trans', '#ffd60a', '#ff9500', '<path d="M16 42l9-16h12l7 16M34 16h7l-4 10" fill="none" stroke="#fff" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/><circle cx="16" cy="42" r="6" fill="#fff"/><circle cx="44" cy="42" r="6" fill="#fff"/>', '#ff9f0a'],
    ['WhatsApp', '#5ff777', '#0ab62b', '<path d="M30 11c-12 0-21 8-21 17 0 6 3 10 8 13l-2 9 11-6h4c12 0 21-7 21-16s-9-17-21-17z"/>', '#30d158'],
    ['GPS', '#bfe8a8', '#7fc6f2', '<path d="M0 40L60 14v12L0 52z" fill="#fff"/><path fill="#007aff" d="M30 10l13 34-13-7-13 7z"/>', '#0a84ff'],
    ['Kontak', '#d9d9de', '#98989f', '<circle cx="30" cy="23" r="11" fill="#fff"/><path d="M10 52c2-23 38-23 40 0z"/>', '#0a84ff'],
    ['Harga Pasar', '#1c1c1e', '#000', '<path d="M8 43l13-14 9 8 22-22" fill="none" stroke="#30d158" stroke-width="4"/>', '#30d158'],
    ['Yellow Page', '#ffe566', '#f0b400', '<path d="M15 10h30v40H15z"/><path d="M9 19h8M9 30h8M9 41h8" fill="none" stroke="#fff" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>', '#ff9f0a'],
    ['Spotify', '#fb5b74', '#fa233b', '<path d="M23 16l24-5v30a7 6 0 1 1-4-5V21l-16 3v22a7 6 0 1 1-4-5z"/>', '#ff375f'],
    ['Arena', '#ff6482', '#a4133c', '<circle cx="30" cy="30" r="15" fill="none" stroke="#fff" stroke-width="4"/><path d="M30 9v13M30 38v13M9 30h13M38 30h13" fill="none" stroke="#fff" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>', '#ff375f'],
    ['Race', '#8e8cff', '#3634a3', '<path d="M16 50V11" fill="none" stroke="#fff" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/><path d="M18 12h28l-6 10 6 10H18z"/>', '#5e5ce6'],
    ['Kamera', '#e5e5ea', '#8e8e93', '<path fill="#1c1c1e" d="M9 18h11l4-6h12l4 6h11v29H9z"/><circle cx="30" cy="32" r="10" fill="#d1d1d6"/><circle cx="30" cy="32" r="6" fill="#1c1c1e"/>', '#ffd60a'],
    ['Gallery', '#7cc8ff', '#e8f6ff', '<circle cx="43" cy="17" r="7" fill="#ffcc00"/><path fill="#34c759" d="M0 50l20-23 14 16 9-8 17 17v8H0z"/>', '#0a84ff']
  ];
  function icon(el, app) {
    el.style.setProperty('--a', app[1]);
    el.style.setProperty('--b', app[2]);
    el.innerHTML = '<svg viewBox="0 0 60 60">' + app[3] + '</svg>';
  }
  function button(id, parent) {
    var b = document.createElement('button'), i = document.createElement('div'), s = document.createElement('span');
    b.className = 'app';
    i.className = 'icon';
    icon(i, APPS[id]);
    s.textContent = APPS[id][0];
    b.appendChild(i); b.appendChild(s);
    b.onclick = function () { launch(id); };
    parent.appendChild(b);
  }
  function launch(id) {
    if (busy) return;
    closeFolder();
    // Settings: baru ikon, isinya belum dibuat
    if (id === 0) return Phone.settings.open();
    Phone.settings.close();
    server(id);
  }
  function server(id) {
    // dialog aplikasi online: Layanan cukup seluler, sisanya butuh data
    if (id === 1 && Phone.net.airplane()) return Phone.net.check();
    if ([0, 3, 5, 7, 9, 15, 16, 1].indexOf(id) < 0 && !Phone.net.check()) return;
    Phone.app.reset();
    // Kamera, Gallery, WhatsApp, dan Kontak punya layar sendiri
    if ([7, 9, 15, 16].indexOf(id) < 0) {
      Phone.app.theme(APPS[id][4]);
      $('appview').hidden = false;
    }
    busy = setTimeout(function () { busy = null; Phone.emit('phone:app', id); }, 250);
  }
  function closeFolder() { var f = $('folder'); if (f) f.remove(); }
  function folder(parent) {
    var b = document.createElement('button'), i = document.createElement('div'), s = document.createElement('span');
    b.className = 'app folder'; i.className = 'icon'; s.textContent = 'Hiburan';
    FOLDER.forEach(function (id) { var m = document.createElement('div'); m.className = 'icon'; icon(m, APPS[id]); i.appendChild(m); });
    b.appendChild(i); b.appendChild(s); parent.appendChild(b);
    b.onclick = function () {
      var f = document.createElement('div'), h = document.createElement('h3'), g = document.createElement('div');
      f.id = 'folder'; h.textContent = 'Hiburan';
      FOLDER.forEach(function (id) { button(id, g); });
      f.appendChild(h); f.appendChild(g);
      f.onclick = function (e) { if (e.target === f) closeFolder(); };
      $('home').appendChild(f);
    };
  }
  function page(n) {
    var count = $('track').children.length;
    current = Math.max(0, Math.min(count - 1, n));
    $('track').style.transform = 'translateX(' + (-100 * current) + '%)';
    Phone.all('#dots i').forEach(function (d, i) { d.className = i === current ? 'on' : ''; });
  }
  var grid = APPS.map(function (a, i) { return i; }).filter(function (i) { return DOCK.indexOf(i) < 0 && FOLDER.indexOf(i) < 0; });
  grid.forEach(function (id, n) {
    if (n % PER_PAGE === 0) {
      var p = document.createElement('div'), dot = document.createElement('i'), index = n / PER_PAGE;
      p.className = 'page';
      $('track').appendChild(p);
      dot.onclick = function () { page(index); };
      $('dots').appendChild(dot);
    }
    button(id, $('track').lastChild);
  });
  folder($('track').lastChild);
  if ($('track').children.length < 2) $('dots').style.visibility = 'hidden';
  DOCK.forEach(function (id) { button(id, $('dock')); });
  $('lockCam').onclick = function () { Phone.launch(15); };
  $('pages').addEventListener('wheel', function (e) { page(current + (e.deltaY > 0 ? 1 : -1)); });
  page(0);
  Phone.launch = function (id) { Phone.nav.closePanels(); Phone.nav.unlock(); launch(id); };
  return {
    page: page,
    server: server,
    step: function (d) { page(current + d); },
    reset: function () { closeFolder(); clearTimeout(busy); busy = null; $('appview').hidden = true; }
  };
})();
