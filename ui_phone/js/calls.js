// tab Calls: riwayat dari server, pencarian dan penghapusan
Phone.calls = (function () {
  var el = Phone.el, items = [], incoming = [], loaded = false, query = '', list = null;
  var KIND = ['Keluar', 'Masuk', 'Tak terjawab'], ARROW = ['\u2197', '\u2199', '\u2199'];
  function ui() { return Phone.chat.ui; }
  function contact(n) { return Phone.chat.contacts().filter(function (c) { return c.number === n; })[0]; }
  function nameOf(n) { var c = contact(n); return c ? c.name : n; }
  function when(ts) {
    var d = new Date(ts * 1000), day = ui().dayName(d);
    return day === 'Today' ? ui().hhmm(d) : day;
  }
  function length(s) { return s ? ', ' + Math.floor(s / 60) + ':' + ('0' + s % 60).slice(-2) : ''; }
  function remove(id, label) {
    ui().menu([[label, function () { ui().send('wa:calldel', id); }, 'danger']]);
  }
  function fill() {
    if (!list) return;
    var t = query.trim().toLowerCase();
    list.textContent = '';
    if (!loaded) return el('p', 'wa-empty', list, 'Memuat riwayat\u2026');
    var shown = items.filter(function (c) { return (nameOf(c.number) + ' ' + c.number).toLowerCase().indexOf(t) >= 0; });
    if (!shown.length) return el('p', 'wa-empty', list, t ? 'Tidak ada hasil' : 'Belum ada panggilan. Tekan + untuk menelepon.');
    shown.forEach(function (c) {
      var missed = c.direction === 2;
      var row = ui().row(list, nameOf(c.number), ARROW[c.direction] + ' ' + KIND[c.direction] + length(c.duration),
        function () { ui().send('wa:call', c.number); }, 'call-row' + (missed ? ' missed' : ''));
      Phone.waset.paint(row.querySelector('.avatar'), c.number);
      el('small', 'wa-side', row, when(c.ts));
      ui().icon(row, c.video ? 'video' : 'phone');
      ui().hold(row, function () { remove(c.id, 'Hapus riwayat ' + nameOf(c.number)); });
    });
  }
  function tab(box) {
    var input = ui().searchField(box, 'Cari nama atau nomor');
    input.value = query;
    input.oninput = function () { query = input.value; fill(); };
    var bar = el('div', 'call-bar', box);
    el('span', '', bar, 'Terbaru');
    if (items.length) el('button', '', bar, 'Hapus semua').onclick = function () { remove(0, 'Hapus semua riwayat'); };
    list = el('div', '', box);
    fill();
    if (!loaded) ui().send('wa:calls', 0);
  }
  Phone.on('wa:callitem', function (id, number, direction, video, ts, duration) {
    incoming.push({ id: Number(id), number: String(number), direction: Number(direction), video: !!Number(video),
      ts: Number(ts), duration: Number(duration) });
  });
  Phone.on('wa:callsend', function () { items = incoming; incoming = []; loaded = true; Phone.chat.redraw(); });
  Phone.on('wa:callchanged', function () { incoming = []; ui().send('wa:calls', 0); });
  return { tab: tab, reset: function () { items = []; incoming = []; loaded = false; query = ''; list = null; } };
})();
