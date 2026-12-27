// Aplikasi M-Banking. Hanya menampilkan data server; semua validasi dan transaksi di Pawn.
Phone.bank = (function () {
  var $ = Phone.$, el = Phone.el;
  var TYPES = { 1: 'Transfer', 2: 'Setor tunai', 3: 'Tarik tunai', 4: 'Invoice', 5: 'Biaya medis' };
  var TABS = [['home', 'Beranda'], ['send', 'Transfer'], ['history', 'Riwayat'], ['account', 'Akun']];
  var open = false, page = 'home', me = null, body, bar;
  var reqs = {}, seq = 0, filter = 0, search = '', draft = { acc: '', amount: '', note: '' }, quote = null, wait = null, typing = null;

  function send() { if (Phone.live) cef.emit.apply(cef, arguments); }
  function money(n) { return '$' + String(Number(n)).replace(/\B(?=(\d{3})+(?!\d))/g, '.'); }
  function button(parent, text, cls, run) {
    var b = el('button', cls, parent, text);
    b.onclick = run;
    return b;
  }
  function field(parent, label, value, attrs) {
    var box = el('label', 'bkField', parent);
    el('span', '', box, label);
    var input = el('input', '', box);
    input.type = attrs.secret ? 'password' : 'text';
    input.maxLength = attrs.max;
    input.value = value;
    input.autocomplete = 'off';
    if (attrs.digits) {
      input.inputMode = 'numeric';
      input.oninput = function () { input.value = input.value.replace(/\D/g, ''); if (attrs.change) attrs.change(input.value); };
    } else input.oninput = function () { if (attrs.change) attrs.change(input.value); };
    return input;
  }
  function row(parent, label, value) {
    var r = el('div', 'bkRow', parent);
    el('span', '', r, label);
    el('b', '', r, value);
  }
  // tombol aksi dikunci sampai server menjawab
  function request(btn, args) {
    if (wait) return;
    wait = { btn: btn, timer: setTimeout(function () { unlock(); Phone.toast('Server belum merespons. Cek Riwayat sebelum mengulang.'); }, 8000) };
    btn.disabled = true;
    send.apply(null, args);
  }
  function unlock() {
    if (!wait) return;
    clearTimeout(wait.timer);
    wait.btn.disabled = false;
    wait = null;
  }

  function history(box, more, limit, offset, f, q) {
    var id = ++seq;
    reqs[id] = { box: box, more: more, limit: limit, offset: offset, filter: f, q: q, rows: [] };
    send('bank:history', id, f, offset, q);
  }
  function item(parent, t) {
    var b = button(parent, undefined, 'bkItem', function () { send('bank:detail', t.id); });
    el('i', t.in ? 'in' : 'out', b, t.in ? '↓' : '↑');
    var mid = el('div', '', b);
    el('b', '', mid, t.name || TYPES[t.type] || 'Transaksi');
    el('small', '', mid, (t.name ? TYPES[t.type] + ', ' : '') + t.time);
    el('strong', t.in ? 'in' : '', b, (t.in ? '+' : '−') + money(t.amount));
  }

  function card(parent) {
    var c = el('div', 'bkCard', parent);
    el('small', '', c, 'Saldo tersedia');
    el('strong', '', c, money(me.balance));
    var foot = el('div', '', c);
    el('span', '', foot, me.name);
    el('span', '', foot, me.acc > 0 ? String(me.acc) : 'Belum ada rekening');
  }

  var views = {
    home: function () {
      card(body);
      var actions = el('div', 'bkActions', body);
      button(actions, 'Transfer', 'bkMain', function () { go('send'); });
      button(actions, 'Setor tunai', 'bkSoft', function () { go('deposit'); });
      el('h3', '', body, 'Transaksi terbaru');
      var list = el('div', 'bkList', body);
      Phone.loading(list);
      history(list, null, 5, 0, 0, '');
    },
    send: function () {
      el('h2', '', body, 'Transfer');
      if (me.acc < 1) return Phone.state(body, 'empty', 'Belum ada rekening', 'Buat rekening di Bank terlebih dahulu.');
      if (!me.pin) return Phone.state(body, 'empty', 'PIN belum dibuat', 'Transfer dari ponsel memakai PIN 6 angka.', { label: 'Buat PIN', run: function () { go('account'); } });
      el('p', 'bkHint', body, 'Saldo ' + money(me.balance));
      field(body, 'Rekening tujuan', draft.acc, { digits: true, max: 9, change: function (v) { draft.acc = v; } });
      field(body, 'Nominal ($1 – $500.000)', draft.amount, { digits: true, max: 6, change: function (v) { draft.amount = v; } });
      field(body, 'Catatan (opsional)', draft.note, { max: 40, change: function (v) { draft.note = v; } });
      var b = button(body, 'Lanjutkan', 'bkMain', function () {
        if (!draft.acc || !draft.amount) return Phone.toast('Isi rekening tujuan dan nominal');
        request(b, ['bank:quote', draft.acc, draft.amount, draft.note]);
      });
    },
    confirm: function () {
      el('h2', '', body, 'Konfirmasi transfer');
      var r = el('div', 'bkSheet', body);
      el('strong', '', r, money(quote.amount));
      row(r, 'Penerima', quote.name);
      row(r, 'Rekening', quote.acc);
      row(r, 'Dari', me.name + ' (' + me.acc + ')');
      if (quote.note) row(r, 'Catatan', quote.note);
      var pin = field(body, 'PIN transaksi', '', { digits: true, secret: true, max: 6 });
      var b = button(body, 'Kirim ' + money(quote.amount), 'bkMain', function () {
        if (pin.value.length !== 6) return Phone.toast('PIN harus 6 angka');
        request(b, ['bank:confirm', quote.token, pin.value]);
        pin.value = '';
      });
      button(body, 'Batal', 'bkSoft', function () { go('send'); });
    },
    deposit: function () {
      var amount = '';
      el('h2', '', body, 'Setor tunai');
      el('p', 'bkHint', body, 'Uang tunai ' + money(me.cash));
      field(body, 'Nominal', '', { digits: true, max: 9, change: function (v) { amount = v; } });
      var b = button(body, 'Setor', 'bkMain', function () {
        if (!amount) return Phone.toast('Isi nominal');
        Phone.alert('Setor ' + money(amount) + '?', 'Uang tunai dipindahkan ke rekeningmu.', [{ label: 'Batal' }, { label: 'Setor', kind: 'bold', run: function () { request(b, ['bank:deposit', amount]); } }]);
      });
    },
    history: function () {
      el('h2', '', body, 'Riwayat');
      var input = el('input', 'bkSearch', body);
      input.type = 'search';
      input.placeholder = 'Cari nama, rekening, catatan, referensi';
      input.maxLength = 32;
      input.value = search;
      var seg = el('div', 'bkSeg', body), list, more;
      function load() {
        list.textContent = '';
        more.hidden = true;
        Phone.loading(list);
        history(list, more, 20, 0, filter, search);
      }
      ['Semua', 'Masuk', 'Keluar', 'Transfer'].forEach(function (name, i) {
        var b = button(seg, name, i === filter ? 'on' : '', function () {
          filter = i;
          Array.prototype.forEach.call(seg.children, function (x) { x.className = x === b ? 'on' : ''; });
          load();
        });
      });
      list = el('div', 'bkList', body);
      more = button(body, 'Muat lebih banyak', 'bkSoft', function () {
        more.hidden = true;
        history(list, more, 20, list.querySelectorAll('.bkItem').length, filter, search);
      });
      input.oninput = function () {
        clearTimeout(typing);
        typing = setTimeout(function () { search = input.value.trim(); load(); }, 400);
      };
      load();
    },
    account: function () {
      el('h2', '', body, 'Akun');
      var r = el('div', 'bkSheet', body);
      row(r, 'Nama pemilik', me.name);
      row(r, 'Nomor rekening', me.acc > 0 ? me.acc : 'Belum ada');
      row(r, 'Nomor ponsel', me.phone);
      row(r, 'Saldo bank', money(me.balance));
      row(r, 'Uang tunai', money(me.cash));
      el('h3', '', body, me.pin ? 'Ganti PIN' : 'Buat PIN transaksi');
      var old = me.pin ? field(body, 'PIN lama', '', { digits: true, secret: true, max: 6 }) : null;
      var one = field(body, 'PIN baru (6 angka)', '', { digits: true, secret: true, max: 6 });
      var two = field(body, 'Ulangi PIN baru', '', { digits: true, secret: true, max: 6 });
      var b = button(body, 'Simpan PIN', 'bkMain', function () {
        if (one.value.length !== 6) return Phone.toast('PIN harus 6 angka');
        if (one.value !== two.value) return Phone.toast('PIN baru tidak sama');
        request(b, ['bank:pin', old ? old.value : '', one.value]);
      });
    },
    receipt: function (t) {
      var r = el('div', 'bkReceipt', body);
      el('i', '', r, '✓');
      el('b', '', r, t.type === 1 ? (t.in ? 'Dana diterima' : 'Transfer berhasil') : TYPES[t.type]);
      el('strong', '', r, money(t.amount));
      el('small', '', r, t.time);
      var d = el('div', '', r);
      if (t.sname) row(d, 'Pengirim', t.sname + (t.sacc > 0 ? ' (' + t.sacc + ')' : ''));
      if (t.rname) row(d, 'Penerima', t.rname + (t.racc > 0 ? ' (' + t.racc + ')' : ''));
      row(d, 'Jenis', TYPES[t.type]);
      if (t.note) row(d, 'Catatan', t.note);
      if (t.after || !t.in) row(d, 'Saldo setelahnya', money(t.after));
      row(d, 'No. referensi', t.ref);
      button(body, 'Selesai', 'bkMain', function () { go('history'); });
    }
  };

  function go(name, data) {
    page = name;
    reqs = {};
    unlock();
    clearTimeout(typing);
    body.textContent = '';
    body.scrollTop = 0;
    Array.prototype.forEach.call(bar.children, function (b, i) { b.className = TABS[i][0] === name ? 'on' : ''; });
    if (!me) return Phone.loading(body);
    views[name](data);
  }

  function build() {
    var root = $('bankapp');
    var nav = el('nav', 'bkTop', root);
    button(nav, 'Beranda', 'iosBack', function () { Phone.emit('phone:home'); });
    el('b', '', nav, 'M-Banking');
    body = el('div', 'bkBody', root);
    bar = el('nav', 'bkTabs', root);
    TABS.forEach(function (t) { button(bar, t[1], '', function () { go(t[0]); }); });
  }

  function toggle(on) {
    $('bankapp').hidden = !on;
    if (on === open) return;
    open = on;
    if (!on) {
      me = quote = null;
      draft = { acc: '', amount: '', note: '' };
      search = '';
      filter = 0;
      reqs = {};
      unlock();
      body.textContent = '';
      return;
    }
    go('home');
    send('bank:home', 0);
  }

  build();
  Phone.on('bank:home', function (name, acc, balance, phone, pin, cash) {
    var first = !me, old = me;
    me = { name: name, acc: Number(acc), balance: Number(balance), phone: phone, pin: !!Number(pin), cash: Number(cash) };
    if (!open) return;
    // jangan menimpa formulir yang sedang diisi
    if (first || page === 'home' || (page === 'account' && old.pin !== me.pin)) go(page);
  });
  Phone.on('bank:changed', function () { if (open) send('bank:home', 0); });
  Phone.on('bank:row', function (req, id, type, incoming, amount, name, time) {
    var r = reqs[req];
    if (r) r.rows.push({ id: Number(id), type: Number(type), 'in': !!Number(incoming), amount: Number(amount), name: name, time: time });
  });
  Phone.on('bank:rows', function (req, more) {
    var r = reqs[req];
    if (!r) return;
    delete reqs[req];
    if (!r.offset) r.box.textContent = '';
    r.rows.slice(0, r.limit).forEach(function (t) { item(r.box, t); });
    if (!r.offset && !r.rows.length) Phone.state(r.box, 'empty', 'Belum ada transaksi', r.q || r.filter ? 'Tidak ada yang cocok dengan pencarian.' : 'Transaksi bank akan muncul di sini.');
    if (r.more) r.more.hidden = !Number(more);
  });
  Phone.on('bank:tx', function (ref, type, incoming, amount, sname, sacc, rname, racc, note, time, after) {
    if (open) go('receipt', { ref: ref, type: Number(type), 'in': !!Number(incoming), amount: Number(amount), sname: sname, sacc: Number(sacc), rname: rname, racc: Number(racc), note: note, time: time, after: Number(after) });
  });
  Phone.on('bank:quote', function (token, name, acc, amount, note) {
    unlock();
    quote = { token: Number(token), name: name, acc: acc, amount: Number(amount), note: note };
    if (open && me) go('confirm');
  });
  Phone.on('bank:done', function (ok, message, txid) {
    unlock();
    if (!open) return;
    Phone.toast(message);
    if (!Number(ok)) {
      if (page === 'confirm' && message !== 'PIN salah') go('send');
      return;
    }
    send('bank:home', 0);
    if (Number(txid)) {
      draft = { acc: '', amount: '', note: '' };
      go('history');
      send('bank:detail', Number(txid));
    } else go('home');
  });

  return { toggle: toggle };
})();
