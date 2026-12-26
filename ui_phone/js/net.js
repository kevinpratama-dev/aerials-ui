// status konektivitas. Sumber kebenaran = server (phone:netstate)
Phone.net = (function () {
  var $ = Phone.$, KEYS = ['airplane', 'data', 'wifi', 'bt'], s = { airplane: 0, data: 1, wifi: 0, bt: 0, level: 4 };
  function online() { return !s.airplane && !!s.data && s.level > 0; }
  function label() { return s.airplane ? 'Offline (Mode Pesawat)' : !s.level ? 'Tidak ada layanan' : s.data ? '5G' : 'Data Seluler mati'; }
  function draw() {
    Phone.all('[data-net]').forEach(function (b) { b.classList.toggle('on', !!s[b.getAttribute('data-net')]); });
    $('airIcon').toggleAttribute('hidden', !s.airplane);
    $('netType').textContent = online() ? '5G' : '';
    Phone.all('#bars i').forEach(function (bar, i) { bar.classList.toggle('on', i < s.level); });
    $('netInfo').textContent = label() + (online() ? ' \u00b7 sinyal ' + s.level + '/4' : '');
    $('screen').classList.toggle('airplane', !!s.airplane);
    $('screen').classList.toggle('offline', !online());
    if (Phone.settings) Phone.settings.refresh();
  }
  function update(a, d, w, b, level) {
    var was = online();
    if (level !== undefined) s.level = Number(level);
    s.airplane = Number(a); s.data = Number(d); s.wifi = Number(w); s.bt = Number(b);
    draw();
    if (was === online()) return;
    if (!online() && Phone.chat) Phone.chat.offline();
    // muat ulang aplikasi online yang sedang terbuka
    if (online()) ['x', 'chat'].forEach(function (n) {
      var view = $(n === 'x' ? 'xapp' : 'chat');
      if (!view.hidden) { Phone[n].toggle(false); Phone[n].toggle(true); }
    });
  }
  function toggle(key) {
    if (key === 'data' && s.airplane) return Phone.toast('Matikan Mode Pesawat terlebih dahulu');
    if (Phone.live) return cef.emit('phone:net', KEYS.indexOf(key), s[key] ? 0 : 1);
    s[key] = s[key] ? 0 : 1; // pratinjau browser saja
    draw();
  }
  Phone.all('[data-net]').forEach(function (b) { b.onclick = function () { toggle(b.getAttribute('data-net')); }; });
  Phone.on('phone:netstate', update);
  // latensi tampilan untuk balasan aplikasi online, urutan tetap terjaga
  var due = 0, raw = Phone.on;
  Phone.on = function (name, fn) {
    if (!/^(x|wa):/.test(name)) return raw(name, fn);
    raw(name, function () {
      var args = arguments, now = Date.now();
      due = Math.max(due, now + [1500, 900, 400, 150, 40][s.level]);
      setTimeout(function () { fn.apply(null, args); }, due - now);
    });
  };
  draw();
  return {
    state: s, online: online, label: label, toggle: toggle,
    airplane: function () { return !!s.airplane; },
    check: function () {
      if (online()) return true;
      Phone.alert(s.airplane || !s.level ? 'Anda Sedang Offline' : 'Tidak Ada Koneksi Internet',
        s.airplane ? 'Matikan Mode Pesawat untuk terhubung.' : 'Aktifkan Data Seluler untuk melanjutkan.', [{ label: 'OK', kind: 'bold' }]);
      return false;
    }
  };
})();
Phone.$('ccSettings').onclick = function () { Phone.nav.closePanels(); Phone.nav.unlock(); Phone.settings.open(); };
Phone.$('ccCamera').onclick = function () { Phone.launch(15); };
