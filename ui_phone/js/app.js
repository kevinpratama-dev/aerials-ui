// Aplikasi berbasis data server: isi dialog dirender sebagai menu, daftar kartu, form, atau alert.
// Protokol ke server tidak berubah (phone:dlg / phone:reply), jadi semua handler Pawn lama tetap dipakai.
Phone.app = (function () {
  var $ = Phone.$, el = Phone.el, clean = Phone.clean;
  var MSGBOX = 0, INPUT = 1, PASSWORD = 3, HEADERS = 5;
  var body = '', current = null, dir = 'push', spin = null, restore = null;
  var ICONS = [
    [/polisi|kepolisian/i, 'M12 3l8 3v6c0 5-4 8-8 9-4-1-8-4-8-9V6z'],
    [/medis|ems/i, 'M9 3h6v6h6v6h-6v6H9v-6H3V9h6z'],
    [/bengkel|mekanik/i, 'M14 7a4 4 0 0 0 5 5l-9 9-3-3 9-9M14 7l3-3'],
    [/pedagang|toko|pertokoan|harga/i, 'M4 9h16l-1 11H5zM8 9a4 4 0 0 1 8 0'],
    [/pekerjaan|job/i, 'M3 8h18v12H3zM9 8V5h6v3'],
    [/invoice|iklan|advert/i, 'M6 3h12v18l-3-2-3 2-3-2-3 2zM9 8h6M9 12h6'],
    [/deposit|withdraw|bank|saldo/i, 'M3 9l9-5 9 5zM5 11v7M10 11v7M14 11v7M19 11v7M3 20h18'],
    [/transfer|kirim|send|reply|submit/i, 'M4 12l16-8-6 16-3-6z'],
    [/motor|mobil|vehicle|garasi|race/i, 'M5 17h14v-5l-2-5H7l-2 5zM5 12h14M7 17v2M17 17v2'],
    [/makanan|food/i, 'M7 3v18M5 3v5a2 2 0 0 0 4 0V3M16 21V3c3 2 3 8 0 10'],
    [/musik|boombox|earphone/i, 'M9 18V5l11-2v13M9 18a3 3 0 1 1-6 0 3 3 0 0 1 6 0zM20 16a3 3 0 1 1-6 0 3 3 0 0 1 6 0z'],
    [/call/i, 'M5 3h4l2 5-3 2a12 12 0 0 0 6 6l2-3 5 2v4c0 1-1 2-2 2A17 17 0 0 1 3 5c0-1 1-2 2-2z'],
    [/sms|pesan|message/i, 'M4 5h16v11H11l-5 4v-4H4z'],
    [/lokasi|location|gps|atm|charger|checkpoint|hobi|sampah/i, 'M12 21s7-6 7-12a7 7 0 0 0-14 0c0 6 7 12 7 12zM12 7a2 2 0 1 0 .01 0z'],
    [/edit|ganti/i, 'M4 20h4L19 9l-4-4L4 16z'],
    [/hapus|delete|tinggalkan|blokir/i, 'M5 7h14M9 7V4h6v3M7 7l1 14h8l1-14']
  ];
  var DANGER = /hapus|delete|tinggalkan|disable|blokir/i;

  // kode warna {RRGGBB} jadi span
  function colored(parent, text) {
    var color = null;
    String(text).split(/(\{[0-9a-fA-F]{6}\})/).forEach(function (part, i) {
      if (i % 2) color = '#' + part.slice(1, 7);
      else if (part) { var s = el('span', '', parent, part); if (color) s.style.color = color; }
    });
  }
  function icon(parent, label) {
    var hit = ICONS.filter(function (i) { return i[0].test(label); })[0];
    if (!hit) return Phone.avatar(parent, label);
    var i = el('i', 'tile' + (DANGER.test(label) ? ' danger' : ''), parent);
    i.innerHTML = '<svg viewBox="0 0 24 24"><path d="' + hit[1] + '"/></svg>';
    return i;
  }
  function screen() {
    var old = Phone.all('#stack .scr'), s = el('div', 'scr ' + dir, $('stack'));
    Phone.all('#stack > :not(.scr)').forEach(function (o) { o.parentNode.removeChild(o); });
    if (old.length) setTimeout(function () {
      old.forEach(function (o) { if (o.parentNode) o.parentNode.removeChild(o); });
    }, 300);
    return s;
  }
  function idle() {
    clearTimeout(spin); clearTimeout(restore);
    $('appview').classList.remove('busy');
  }
  function reply(response, listitem) {
    if (!current) return;
    var c = current, input = c.input;
    current = null;
    dir = response ? 'push' : 'pop';
    Phone.closeAlert();
    spin = setTimeout(function () { $('appview').classList.add('busy'); }, 200);
    // jika server menolak diam-diam, layar bisa dipakai lagi
    restore = setTimeout(function () { current = c; idle(); Phone.haptic('error'); Phone.toast('Server belum merespons, coba lagi'); }, 6000);
    if (Phone.live) cef.emit('phone:reply', c.seq, response, listitem, input ? input.value.slice(0, 127) : '');
  }
  function button(parent, label, cls, response, item) {
    if (!label) return;
    el('button', cls, parent, clean(label)).onclick = function () { reply(response, item); };
  }

  function alertBox(title, text, button1, button2) {
    var c = current, buttons = [];
    function act(response) { return function () { if (current === c) reply(response, -1); }; }
    if (button2) buttons.push({ label: clean(button2), run: act(0) });
    buttons.push({ label: clean(button1) || 'OK', kind: DANGER.test(button1) ? 'danger' : 'bold', run: act(1) });
    Phone.alert(title, text, buttons, colored);
  }

  function form(scr, style, title, text, button1) {
    var hint = el('div', 'hint2', scr), plain = clean(title + ' ' + text), field;
    colored(hint, text);
    var long = style === INPUT && /pesan|iklan|tweet|tuliskan|message/i.test(plain);
    var card = el('div', 'field', scr);
    field = el(long ? 'textarea' : 'input', '', card);
    field.maxLength = 127;
    if (!long) field.type = style === PASSWORD ? 'password' : 'text';
    if (/nomor|jumlah|berapa|amount/i.test(plain) && !/nama/i.test(plain)) field.inputMode = 'numeric';
    field.placeholder = long ? 'Tulis pesan' : field.inputMode === 'numeric' ? '0' : 'Ketik di sini';
    if (long) {
      var count = el('small', '', card, '0 / 127');
      field.oninput = function () { count.textContent = field.value.length + ' / 127'; };
    }
    field.onkeydown = function (e) { if (e.key === 'Enter') { e.preventDefault(); reply(1, -1); } };
    current.input = field;
    button(scr, /^pilih$/i.test(clean(button1)) ? 'Kirim' : button1, 'cta', 1, -1);
    setTimeout(function () { field.focus(); }, 280);
  }

  function list(scr, style, title, text, button1) {
    var lines = text.split('\n'), heads = null;
    if (lines[lines.length - 1] === '') lines.pop();
    if (style === HEADERS) heads = (lines.shift() || '').split('\t').map(clean);
    var rows = lines.map(function (l, i) { return { i: i, cells: l.split('\t'), text: clean(l).trim() }; })
      .filter(function (r) { return r.text; });
    var pager = [], items = rows.filter(function (r) {
      var p = /^([<>])\s*(next|previous)/i.exec(r.text);
      if (p) pager.push({ row: r, next: p[1] === '>' });
      return !p;
    });
    var facts = items.length && items.every(function (r) { return r.cells.length === 1 && /\S\s*:\s*\S/.test(r.text); });
    if (items.length >= 8) {
      var search = el('input', 'search', scr);
      search.placeholder = 'Cari';
      search.oninput = function () {
        var q = search.value.toLowerCase();
        Phone.all('#stack .item').forEach(function (n) { n.hidden = n.textContent.toLowerCase().indexOf(q) < 0; });
      };
    }
    var group = el('div', 'group', scr);
    if (!items.length) Phone.state(group, 'empty', 'Belum ada data');
    items.forEach(function (r) {
      if (facts) {
        var cut = r.text.indexOf(':'), f = el('div', 'fact item', group);
        el('small', '', f, r.text.slice(0, cut).replace(/^>+/, ''));
        el('b', '', f, r.text.slice(cut + 1).trim());
        return;
      }
      var label = clean(r.cells[0]).trim(), risky = DANGER.test(label);
      var b = el('button', 'item' + (risky ? ' danger' : ''), group);
      icon(b, label);
      var main = el('div', 'main', b), side = null;
      el('b', '', main, label);
      r.cells.slice(1).forEach(function (cell, n) {
        var v = clean(cell).trim(), head = heads && heads[n + 1] || '';
        if (!v || v === '-') return;
        var state = /^\(?\s*(online|offline)\s*\)?$/i.exec(v);
        if (state) return el('em', 'badge ' + state[1].toLowerCase(), b, state[1]);
        if (!side && (/meter|^\$|^\d[\d.,]*$/i.test(v) || /jarak|ammount|amount|harga/i.test(head))) side = v;
        else el('small', '', main, /blokir/i.test(head) ? 'Diblokir' : v);
      });
      if (side) el('em', 'side', b, side);
      el('u', 'chev', b);
      b.onclick = function () {
        var c = current;
        if (!risky && !/^(pay|bayar|delete|hapus)/i.test(clean(button1))) return reply(1, r.i);
        Phone.alert(label, side ? title + ' ' + side : 'Lanjutkan tindakan ini?', [
          { label: 'Batal' },
          { label: clean(button1) === 'Pay' ? 'Bayar' : 'Lanjutkan', kind: 'danger', run: function () { if (current === c) reply(1, r.i); } }
        ]);
      };
    });
    if (pager.length) {
      var nav = el('div', 'pager', scr);
      pager.sort(function (a) { return a.next ? 1 : -1; }).forEach(function (p) {
        button(nav, p.next ? 'Berikutnya' : 'Sebelumnya', '', 1, p.row.i);
      });
    }
  }

  function show(seq, style, title, button1, button2) {
    var text = body;
    body = '';
    idle();
    Phone.closeAlert();
    style = Number(style);
    title = clean(title).replace(/^.*Roleplay\s*-\s*/i, '').replace(/^Aerials\s*(\/\/|-)\s*/i, '');
    current = { seq: Number(seq), input: null };
    $('backLabel').textContent = button2 && !/^(keluar|close|tutup)$/i.test(clean(button2)) ? clean(button2) : 'Kembali';
    if (style === MSGBOX) {
      if (!$('stack').querySelector('h2')) { $('stack').textContent = ''; el('h2', '', screen(), title); }
      return alertBox(title, text, button1, button2);
    }
    var scr = screen();
    el('h2', '', scr, title);
    if (style === INPUT || style === PASSWORD) form(scr, style, title, text, button1);
    else list(scr, style, title, text, button1);
  }

  function back() { if (current) reply(0, -1); else Phone.emit('phone:home'); }
  $('back').onclick = back;
  $('toHome').onclick = function () { Phone.emit('phone:home'); };
  // geser dari tepi kiri = kembali
  var edge = null;
  $('appview').addEventListener('pointerdown', function (e) {
    var r = this.getBoundingClientRect();
    edge = e.clientX - r.left < r.width * 0.09 ? e.clientX : null;
  });
  $('appview').addEventListener('pointerup', function (e) {
    if (edge !== null && e.clientX - edge > 70) back();
    edge = null;
  });

  function reset() {
    idle();
    Phone.closeAlert();
    body = ''; current = null; dir = 'push';
    $('stack').textContent = '';
    var s = el('div', 'skeleton', $('stack'));
    for (var i = 0; i < 4; i++) el('i', '', s);
    // tidak ada dialog dari server: tampilkan error, bukan skeleton selamanya
    setTimeout(function () {
      if (!s.isConnected) return;
      var stack = $('stack');
      stack.textContent = '';
      Phone.state(stack, 'error', 'Gagal memuat', 'Server belum merespons.', { label: 'Kembali ke Beranda', run: function () { Phone.emit('phone:home'); } });
    }, 12000);
  }
  return {
    part: function (t) { body += t; },
    show: show,
    reset: reset,
    theme: function (color) { $('appview').style.setProperty('--accent', color); }
  };
})();
