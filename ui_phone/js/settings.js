// aplikasi Settings. Preferensi disimpan di localStorage (per komputer pemain)
Phone.settings = (function () {
  var $ = Phone.$, el = Phone.el, root = $('settings'), view = $('setView'), path = [], query = '', audio;
  var DEF = { bold: 0, still: 0, solid: 0, noPreview: 0, noNumber: 0, percent: 0, noBanner: 0, click: 0, light: 0 }, pref = {};
  try { pref = JSON.parse(localStorage.getItem('phoneSettings')) || {}; } catch (e) {}
  function apply() {
    Object.keys(DEF).forEach(function (k) { $('screen').classList.toggle(k, !!pref[k]); });
    try { localStorage.setItem('phoneSettings', JSON.stringify(pref)); } catch (e) {}
  }
  var G = {
    bell: ['#ff3b30', 'M7 17v-6a5 5 0 0 1 10 0v6zM5 17h14M10 20h4'],
    sound: ['#ff2d55', 'M5 10h3l4-4v12l-4-4H5zM15 9a4 4 0 0 1 0 6M17 7a7 7 0 0 1 0 10'],
    sun: ['#0a84ff', 'M12 8a4 4 0 1 0 .01 0M12 3v2M12 19v2M3 12h2M19 12h2M6 6l1 1M17 17l1 1M18 6l-1 1M7 17l-1 1'],
    wall: ['#32ade6', 'M5 5h14v14H5zM5 16l4-4 4 4 2-2 4 4'],
    hand: ['#0a84ff', 'M8 13V7M11 12V5M14 12V6M17 13V9M8 13l-3-2c0 5 3 9 7 9s5-3 5-7'],
    gear: ['#8e8e93', 'M12 8a4 4 0 1 0 .01 0M12 4v3M12 17v3M4 12h3M17 12h3M6 6l2 2M16 16l2 2M18 6l-2 2M8 16l-2 2'],
    wifi: ['#0a84ff', 'M4 10a12 12 0 0 1 16 0M7 13.500a7 7 0 0 1 10 0M12 17h.01'],
    bt: ['#0a84ff', 'M8 8l8 8-4 4V4l4 4-8 8'],
    cell: ['#30d158', 'M6 18v-3M10 18v-6M14 18V9M18 18V6'],
    batt: ['#30d158', 'M4 8h14v8H4zM20 11v2M6 10h7v4H6z']
  };
  var TITLE = { account: 'Profil Ponsel', wifi: 'Wi-Fi', bt: 'Bluetooth', cell: 'Data Seluler', notif: 'Notifikasi', sound: 'Suara', display: 'Tampilan & Kecerahan', wall: 'Wallpaper', privacy: 'Privasi & Keamanan', general: 'Umum', battery: 'Baterai', about: 'Mengenai' };
  function number() { return $('number').textContent || '-'; }
  // baris: ['nav', id, ikon] | ['sw', label, baca, ubah] | ['info', label, nilai] | ['act', label, fungsi, warna]
  function toggle(label, key, invert) {
    return ['sw', label, function () { return !!pref[key] !== !!invert; }, function () { pref[key] = pref[key] ? 0 : 1; apply(); }];
  }
  function theme(label, light) {
    return ['pick', label, function () { return !!pref.light === !!light; }, function () { pref.light = light; apply(); draw(); }];
  }
  var dnd = ['sw', 'Jangan Ganggu', function () { return $('dnd').classList.contains('on'); }, function () { $('dnd').click(); }];
  function netSwitch(label, key) {
    return ['sw', label, function () { return !!Phone.net.state[key]; }, function () { Phone.net.toggle(key); }];
  }
  var PAGES = {
    root: function () { return [
      { rows: [['nav', 'account']] },
      { rows: [netSwitch('Mode Pesawat', 'airplane'), ['nav', 'wifi', 'wifi'], ['nav', 'bt', 'bt'], ['nav', 'cell', 'cell']] },
      { rows: [['nav', 'notif', 'bell'], ['nav', 'sound', 'sound']] },
      { rows: [['nav', 'general', 'gear'], ['nav', 'display', 'sun'], ['nav', 'wall', 'wall'], ['nav', 'battery', 'batt'], ['nav', 'privacy', 'hand']] }
    ]; },
    wifi: function () { return [{ rows: [netSwitch('Wi-Fi', 'wifi')], foot: Phone.net.state.wifi ? 'Belum terhubung. Jaringan Wi-Fi belum tersedia.' : 'Wi-Fi belum tersedia untuk koneksi internet.' }]; },
    bt: function () { return [{ rows: [netSwitch('Bluetooth', 'bt')], foot: 'Perangkat Bluetooth belum tersedia.' }]; },
    cell: function () { return [{ rows: [netSwitch('Data Seluler', 'data'), ['info', 'Jaringan', Phone.net.label()], ['info', 'Sinyal', Phone.net.state.level + ' dari 4']], foot: 'Dipakai aplikasi online. Simulasi jaringan di dalam game.' }]; },
    account: function () { return [
      { rows: [['info', 'Nomor Ponsel', number()], ['act', 'Lihat Pemilik & Sinyal', function () { close(); Phone.home.server(0); }]], foot: 'Data pemilik diambil langsung dari server.' }
    ]; },
    notif: function () { return [
      { rows: [toggle('Tampilkan Banner', 'noBanner', 1), dnd], foot: 'Jangan Ganggu juga menyembunyikan banner. Notifikasi tetap masuk ke Pusat Notifikasi.' },
      { rows: [['act', 'Hapus Semua Notifikasi', function () { Phone.clearNotifs(); Phone.toast('Notifikasi dihapus'); }, '#ff453a']] }
    ]; },
    sound: function () { return [{ rows: [toggle('Suara Ketukan', 'click')], foot: 'Bunyi klik saat menyentuh tombol ponsel.' }]; },
    display: function () { return [
      { head: 'Tampilan', rows: [theme('Terang', 1), theme('Gelap', 0)] },
      { head: 'Kecerahan', rows: [['range']] },
      { head: 'Teks & Gerakan', rows: [toggle('Teks Tebal', 'bold'), toggle('Kurangi Gerakan', 'still'), toggle('Kurangi Transparansi', 'solid')] }
    ]; },
    wall: function () { return [{ walls: 1 }]; },
    privacy: function () { return [
      { head: 'Layar Terkunci', rows: [toggle('Tampilkan Isi Notifikasi', 'noPreview', 1)] },
      { head: 'Layar Utama', rows: [toggle('Tampilkan Nomor di Widget', 'noNumber', 1)] }
    ]; },
    general: function () { return [
      { rows: [['nav', 'about'], ['act', 'AirDrop', function () { close(); Phone.launch(5); }]] },
      { rows: [['act', 'Atur Ulang Semua Pengaturan', reset, '#ff453a']] }
    ]; },
    battery: function () { return [
      { rows: [['info', 'Tingkat Baterai', $('batteryText').textContent + '%'], ['info', 'Status', $('battery').className === 'charging' ? 'Mengisi daya' : 'Tidak mengisi daya']] },
      { rows: [toggle('Persentase Baterai', 'percent')] }
    ]; },
    about: function () { return [
      { rows: [['info', 'Model', 'Smartphone Seven Roleplay'], ['info', 'Nomor Ponsel', number()], ['info', 'Baterai', $('batteryText').textContent + '%']] }
    ]; }
  };
  function reset() {
    Phone.alert('Atur Ulang Pengaturan?', 'Tampilan, notifikasi, dan wallpaper kembali ke awal.', [{ label: 'Batal' }, { label: 'Atur Ulang', kind: 'danger', run: function () {
      pref = {}; apply(); setBrightness(100); Phone.setWallpaper(0);
      if ($('dnd').classList.contains('on')) $('dnd').click();
      draw();
    } }]);
  }
  function setBrightness(v) {
    var b = $('brightness'); b.value = v; b.oninput();
    b.dispatchEvent(new Event('change', { bubbles: true }));
  }
  function row(box, r) {
    if (r[0] === 'range') {
      var wrap = el('div', 'item set', box), input = el('input', '', wrap);
      input.type = 'range'; input.min = 35; input.max = 100; input.value = $('brightness').value;
      input.oninput = function () { setBrightness(input.value); };
      return;
    }
    var b = el(r[0] === 'info' ? 'div' : 'button', 'item set', box);
    if (r[2] && r[0] === 'nav') {
      var i = el('i', 'sic', b);
      i.style.background = G[r[2]][0];
      i.innerHTML = '<svg viewBox="0 0 24 24"><path d="' + G[r[2]][1] + '"/></svg>';
    }
    if (r[1] === 'account') Phone.avatar(b, 'S').style.cssText += ';width:58px;height:58px;font-size:26px';
    var main = el('span', 'main', b, r[0] === 'nav' ? TITLE[r[1]] : r[1]);
    if (r[1] === 'account') el('small', '', main, number());
    if (r[0] === 'nav') { el('i', 'chev', b); b.onclick = function () { go(r[1]); }; }
    if (r[0] === 'info') el('em', '', b, r[2]);
    if (r[0] === 'act') { main.style.color = r[3] || '#0a84ff'; b.onclick = r[2]; }
    if (r[0] === 'pick') {
      if (r[2]()) el('i', 'pick', b, '\u2713');
      b.onclick = function () { Phone.haptic(); r[3](); };
    }
    if (r[0] === 'sw') {
      el('i', 'sw', b); b.classList.toggle('on', r[2]());
      b.onclick = function () { Phone.haptic(); r[3](); b.classList.toggle('on', r[2]()); };
    }
  }
  function body(box, id) {
    box.textContent = '';
    if (query) {
      var found = el('div', 'group', box);
      Object.keys(TITLE).forEach(function (p) {
        var labels = [TITLE[p]];
        PAGES[p]().forEach(function (g) { (g.rows || []).forEach(function (r) { if (r[1] && r[0] !== 'nav') labels.push(r[1]); }); });
        labels.filter(function (l) { return l.toLowerCase().indexOf(query) >= 0; }).forEach(function (l) {
          var b = el('button', 'item set', found), m = el('span', 'main', b, l);
          el('small', '', m, TITLE[p]); el('i', 'chev', b);
          b.onclick = function () { query = ''; go(p); };
        });
      });
      if (!found.firstChild) { box.textContent = ''; Phone.state(box, 'empty', 'Tidak ada hasil', 'Coba kata lain.'); }
      return;
    }
    PAGES[id]().forEach(function (g) {
      if (g.walls) {
        var w = el('div', 'walls', box);
        [0, 1, 2].forEach(function (n) {
          var b = el('button', 'wp' + n + ($('screen').classList.contains('wp' + n) ? ' on' : ''), w);
          b.style.background = ['linear-gradient(#10123a,#5b4bd6,#ff8a5b)', 'linear-gradient(#06203a,#0d6a86,#6fe3c4)', 'linear-gradient(#4a4d57,#000)'][n];
          b.title = 'Wallpaper ' + (n + 1);
          b.onclick = function () { Phone.setWallpaper(n); draw(); };
        });
        return;
      }
      if (g.head) el('h4', '', box, g.head);
      var group = el('div', 'group', box);
      g.rows.forEach(function (r) { row(group, r); });
      if (g.foot) el('p', 'foot', box, g.foot);
    });
  }
  function draw(anim) {
    var id = path[path.length - 1] || 'root', prev = path[path.length - 2] || 'root';
    view.textContent = ''; view.className = ''; view.scrollTop = 0;
    var head = el('header', id === 'root' ? '' : 'sub', view), box;
    if (id !== 'root') // judul panjang: tombol kembali dipendekkan agar tidak bertumpuk
      el('button', 'iosBack', head, TITLE[id].length > 12 ? '' : TITLE[prev] || 'Pengaturan').onclick = back;
    el('span', '', head, TITLE[id] || 'Pengaturan');
    if (id === 'root') {
      el('h1', '', view, 'Pengaturan');
      var search = el('input', '', view);
      search.type = 'search'; search.placeholder = 'Cari'; search.value = query;
      search.oninput = function () { query = search.value.trim().toLowerCase(); body(box, 'root'); };
    }
    box = el('div', '', view);
    body(box, id);
    view.onscroll = function () { head.classList.toggle('scrolled', view.scrollTop > (id === 'root' ? 36 : 4)); };
    if (anim) { void view.offsetWidth; view.className = anim; }
  }
  function go(id) { path.push(id); draw('push'); }
  function back() { path.pop(); draw('pop'); }
  function close() { root.hidden = true; }
  // geser dari tepi kiri = kembali
  var from = null;
  view.addEventListener('pointerdown', function (e) {
    var r = view.getBoundingClientRect();
    from = e.clientX - r.left < r.width * 0.1 ? e.clientX : null;
  });
  view.addEventListener('pointerup', function (e) { if (from !== null && e.clientX - from > 60 && path.length) back(); from = null; });
  $('screen').addEventListener('click', function (e) {
    if (!pref.click || !e.target.closest('button')) return;
    try {
      audio = audio || new AudioContext();
      var o = audio.createOscillator(), g = audio.createGain();
      o.frequency.value = 1300; g.gain.value = 0.04; o.connect(g); g.connect(audio.destination);
      o.start(); o.stop(audio.currentTime + 0.025);
    } catch (err) {}
  });
  apply();
  return {
    open: function (page) { path = page ? [page] : []; query = ''; root.hidden = false; draw(); },
    close: close,
    isOpen: function () { return !root.hidden; },
    refresh: function () { if (!root.hidden && !query && path[path.length - 1] !== 'display') { var y = view.scrollTop; draw(); view.scrollTop = y; } },
    banner: function () { return !pref.noBanner; }
  };
})();
