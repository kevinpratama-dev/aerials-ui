// ikon aplikasi, halaman, dan dock
Phone.home = (function () {
  var $ = Phone.$, current = 0, busy = null, PER_PAGE = 8, DOCK = [7, 8, 9];
  // urutan = enum APP_* di phone_header.inc: [nama, warna atas, warna bawah, path ikon]
  var APPS = [
    ['Informasi', '#5ac8fa', '#007aff', 'M12 11v6M12 7h.01M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20z'],
    ['Layanan', '#ff6961', '#d70015', 'M9 3h6v6h6v6h-6v6H9v-6H3V9h6z'],
    ['M-Banking', '#34c759', '#0a7d32', 'M3 9l9-5 9 5zM5 11v7M10 11v7M14 11v7M19 11v7M3 20h18'],
    ['X', '#3a3a3c', '#000000', 'M5 4l14 16M19 4L5 20'],
    ['Vehicle', '#a2a2a8', '#48484a', 'M5 17h14v-5l-2-5H7l-2 5zM5 12h14M7 17v2M17 17v2'],
    ['Airdrop', '#7ad7ff', '#0051d5', 'M12 14h.01M8.5 17a5 5 0 1 1 7 0M5.5 20a9 9 0 1 1 13 0'],
    ['Trans', '#ffd60a', '#ff9500', 'M5 16a3 3 0 1 0 .01 0M19 16a3 3 0 1 0 .01 0M5 19l4-8h6l4 8M14 6h3l-2 5'],
    ['WhatsApp', '#5ff777', '#0ab62b', 'M12 3a9 9 0 0 0-8 13l-1 5 5-1a9 9 0 1 0 4-17zM9 9c0 4 2 6 6 6'],
    ['GPS', '#6ee7a0', '#1fa3d6', 'M12 2l7 19-7-4-7 4z'],
    ['Kontak', '#c7c7cc', '#6e6e73', 'M12 4a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM4 21c1-8 15-8 16 0'],
    ['Harga Pasar', '#ffb340', '#c93400', 'M3 20h18M5 17l5-6 4 3 5-8'],
    ['Yellow Page', '#ffe566', '#e6a800', 'M5 3h14v18H5zM9 8h6M9 12h6M9 16h3'],
    ['Spotify', '#30e070', '#0f8a3c', 'M5 8c5-2 10-1 14 1M6 12c4-1 8 0 11 2M7 16c3-1 6 0 8 1'],
    ['Arena', '#ff6482', '#a4133c', 'M12 2v5M12 17v5M2 12h5M17 12h5M12 6a6 6 0 1 0 0 12 6 6 0 0 0 0-12z'],
    ['Race', '#8e8cff', '#3634a3', 'M5 21V4h13l-3 4 3 4H5'],
    ['Kamera', '#8e8e93', '#2c2c2e', 'M4 8h4l2-3h4l2 3h4v11H4zM12 10a3.5 3.5 0 1 0 .01 0z'],
    ['Gallery', '#ff9f0a', '#bf5af2', 'M4 4h16v16H4zM4 17l5-5 4 4 3-3 4 4M15.5 8.5h.01']
  ];
  function icon(el, app) {
    el.style.setProperty('--a', app[1]);
    el.style.setProperty('--b', app[2]);
    el.innerHTML = '<svg viewBox="0 0 24 24"><path d="' + app[3] + '"/></svg>';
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
    Phone.app.reset();
    // Kamera, Gallery, WhatsApp, dan Kontak punya layar sendiri
    if ([7, 9, 15, 16].indexOf(id) < 0) {
      Phone.app.theme(APPS[id][1]);
      $('appview').hidden = false;
    }
    busy = setTimeout(function () { busy = null; Phone.emit('phone:app', id); }, 250);
  }
  function page(n) {
    var count = $('track').children.length;
    current = Math.max(0, Math.min(count - 1, n));
    $('track').style.transform = 'translateX(' + (-100 * current) + '%)';
    Phone.all('#dots i').forEach(function (d, i) { d.className = i === current ? 'on' : ''; });
  }
  var grid = APPS.map(function (a, i) { return i; }).filter(function (i) { return DOCK.indexOf(i) < 0; });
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
  DOCK.forEach(function (id) { button(id, $('dock')); });
  $('pages').addEventListener('wheel', function (e) { page(current + (e.deltaY > 0 ? 1 : -1)); });
  page(0);
  Phone.launch = function (id) { Phone.nav.closePanels(); Phone.nav.unlock(); launch(id); };
  return {
    page: page,
    step: function (d) { page(current + d); },
    reset: function () { clearTimeout(busy); busy = null; $('appview').hidden = true; }
  };
})();
