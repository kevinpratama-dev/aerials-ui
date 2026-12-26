// Pesan & Kontak: daftar, ruang chat, detail kontak, form. Data dan aksi dari app_chat_cef.inc.
Phone.chat = (function () {
  var $ = Phone.$, el = Phone.el;
  var open = false, tab = 0, contacts = null, incoming = [], messages = [], history = [], oldest = 0, more = false, page = 'list', cur = 0, query = '', wait = null;
  function send() { if (Phone.live) cef.emit.apply(cef, arguments); }
  function find() { return (contacts || []).filter(function (c) { return c.id === cur; })[0]; }
  function act(id, action, value) { send('wa:act', id, action, value || ''); }

  function bar(left, onLeft, title, right, onRight) {
    var h = el('header', 'navbar', $('chat'));
    el('button', '', h, left).onclick = onLeft;
    el('b', '', h, title || '');
    var r = el('button', '', h, right || '');
    if (onRight) r.onclick = onRight;
    return h;
  }
  function home() { Phone.emit('phone:home'); }
  function go(next) { page = next; draw(); }

  function rows(box) {
    box.textContent = '';
    if (!contacts) return el('p', 'empty', box, 'Memuat...');
    var q = query.toLowerCase(), letter = '';
    var shown = contacts.filter(function (c) { return (c.name + ' ' + c.number).toLowerCase().indexOf(q) >= 0; });
    if (!shown.length) return el('p', 'empty', box, q ? 'Tidak ada hasil.' : 'Belum ada kontak. Tekan + untuk menambahkan.');
    shown.sort(function (a, b) { return a.name.localeCompare(b.name); }).forEach(function (c) {
      var l = c.name.charAt(0).toUpperCase();
      if (tab && l !== letter) el('h4', '', box, letter = l);
      var b = el('button', 'item', box);
      Phone.avatar(b, c.name);
      var main = el('div', 'main', b);
      el('b', '', main, c.name);
      el('small', '', main, c.blocked ? 'Diblokir' : c.number);
      if (!tab) el('em', 'badge ' + (c.online ? 'online' : 'offline'), b, c.online ? 'Online' : 'Offline');
      b.onclick = function () {
        cur = c.id;
        if (tab) go('detail'); else thread();
      };
    });
  }
  function drawList() {
    bar('Beranda', home, '', '+', function () { form('Kontak baru', null); });
    el('h2', '', $('chat'), tab ? 'Kontak' : 'Pesan');
    var s = el('input', 'search', $('chat'));
    s.placeholder = 'Cari';
    s.value = query;
    if (tab) el('p', 'mine', $('chat'), 'Nomor saya: ' + $('number').textContent);
    var box = el('div', 'scroll', $('chat'));
    s.oninput = function () { query = s.value; rows(box); };
    rows(box);
    var tabs = el('nav', 'tabs', $('chat'));
    ['Pesan', 'Kontak'].forEach(function (name, i) {
      el('button', i === tab ? 'on' : '', tabs, name).onclick = function () { tab = i; draw(); };
    });
  }
  function thread() {
    messages = [];
    history = [];
    oldest = 0;
    more = false;
    page = 'thread';
    draw(true);
    send('wa:thread', cur);
  }
  // keep = pertahankan posisi baca (setelah memuat pesan lama)
  function bubbles(loading, keep) {
    var box = $('bubbles');
    if (!box) return;
    var fromBottom = box.scrollHeight - box.scrollTop;
    box.textContent = '';
    if (loading) return el('p', 'empty', box, 'Memuat...');
    if (!history.length) el('p', 'empty', box, 'Belum ada pesan.');
    if (more) {
      var older = el('button', 'loadMore', box, 'Muat pesan sebelumnya');
      older.onclick = function () { older.disabled = true; send('wa:older', cur, oldest); };
    }
    history.forEach(function (m) {
      var b = el('div', 'bubble' + (m.mine ? ' out' : ''), box);
      el('span', '', b, m.text);
      el('small', '', b, m.time);
    });
    box.scrollTop = keep ? box.scrollHeight - fromBottom : box.scrollHeight;
  }
  function drawThread(c, loading) {
    var h = bar('Kembali', function () { go('list'); }, c.name, 'Info', function () { go('detail'); });
    el('small', '', h.children[1], c.online ? 'Online' : 'Offline');
    el('div', 'scroll', $('chat')).id = 'bubbles';
    var f = el('div', 'composer', $('chat')), input = el('input', '', f), b = el('button', 'sendBtn', f, '\u2191');
    input.maxLength = 127;
    input.placeholder = c.online ? 'Pesan' : 'Pesan (diterima saat online)';
    b.disabled = true;
    input.oninput = function () { b.disabled = !input.value.trim(); };
    function push() {
      var text = input.value.trim();
      if (!text) return;
      var box = $('bubbles'), pending = el('div', 'bubble out pending', box);
      el('span', '', pending, text);
      var state = el('small', '', pending, 'Mengirim...');
      box.scrollTop = box.scrollHeight;
      input.value = '';
      b.disabled = true;
      act(cur, 7, text);
      clearTimeout(wait);
      wait = setTimeout(function () { state.textContent = 'Belum terkirim'; }, 6000);
    }
    b.onclick = push;
    input.onkeydown = function (e) { if (e.key === 'Enter') push(); };
    bubbles(loading);
    setTimeout(function () { input.focus(); }, 250);
  }
  function drawDetail(c) {
    bar('Kembali', function () { go('list'); }, '');
    var box = el('div', 'scroll', $('chat')), top = el('div', 'profile', box);
    Phone.avatar(top, c.name);
    el('h3', '', top, c.name);
    el('small', '', top, c.number);
    var quick = el('div', 'quick', box);
    [['Pesan', thread], ['Telepon', function () { act(c.id, 0); }], ['SMS', function () { form('SMS ke ' + c.name, c, 6); }],
    ['Lokasi', function () {
      Phone.alert('Bagikan lokasi', 'Kirim lokasi kamu ke ' + c.name + '?', [{ label: 'Batal' },
      { label: 'Kirim', kind: 'bold', run: function () { act(c.id, 1); } }]);
    }]].forEach(function (q) { el('button', '', quick, q[0]).onclick = q[1]; });
    var g = el('div', 'group', box);
    el('button', 'item', g, 'Edit nama').onclick = function () { form('Edit nama', c, 4); };
    el('button', 'item', g, 'Edit nomor').onclick = function () { form('Edit nomor', c, 5); };
    el('button', 'item', g, c.blocked ? 'Buka blokir nomor' : 'Blokir nomor').onclick = function () { act(c.id, 2); };
    el('button', 'item danger', g, 'Hapus kontak').onclick = function () {
      Phone.alert('Hapus kontak', c.name + ' akan dihapus dari daftar kontak.', [{ label: 'Batal' },
      { label: 'Hapus', kind: 'danger', run: function () { act(c.id, 3); cur = 0; go('list'); } }]);
    };
  }
  // sheet form. action: kosong = kontak baru, 4 nama, 5 nomor, 6 SMS
  function form(title, c, action) {
    var sheet = el('div', 'sheet', $('chat')), h = el('header', 'navbar', sheet);
    el('button', '', h, 'Batal').onclick = function () { sheet.parentNode.removeChild(sheet); };
    el('b', '', h, title);
    var ok = el('button', 'strong', h, action === 6 ? 'Kirim' : 'Simpan');
    function field(placeholder, value, max, numeric, tag) {
      var i = el(tag || 'input', '', el('div', 'field', sheet));
      i.placeholder = placeholder; i.value = value; i.maxLength = max;
      if (numeric) i.inputMode = 'numeric';
      return i;
    }
    var name = !action || action === 4 ? field('Nama', c ? c.name : '', 29) : null;
    var number = !action || action === 5 ? field('Nomor ponsel', c ? c.number : '', 15, true) : null;
    var text = action === 6 ? field('Tulis SMS', '', 100, false, 'textarea') : null;
    ok.onclick = function () {
      if (name && !/^[^{}%]{1,29}$/.test(name.value.trim())) return Phone.toast('Nama 1-29 karakter, tanpa { } %');
      if (number && !/^\d{5,15}$/.test(number.value)) return Phone.toast('Nomor harus 5-15 angka');
      if (text && !text.value.trim()) return Phone.toast('Pesan masih kosong');
      if (!action) send('wa:add', name.value.trim(), number.value);
      else act(c.id, action, (name || number || text).value.trim());
      sheet.parentNode.removeChild(sheet);
    };
    setTimeout(function () { (name || number || text).focus(); }, 250);
  }
  function draw(loading) {
    var c = find();
    if (page !== 'list' && !c) page = 'list';
    $('chat').textContent = '';
    if (page === 'thread') drawThread(c, loading);
    else if (page === 'detail') drawDetail(c);
    else drawList();
  }
  function toggle(on) {
    if (on === open) return;
    open = on;
    $('chat').hidden = !on;
    clearTimeout(wait);
    $('chat').textContent = '';
    if (!on) return;
    contacts = null; page = 'list'; query = ''; cur = 0;
    draw();
    if (Phone.live) send('wa:list'); else { contacts = []; draw(); }
  }

  Phone.on('wa:tab', function (t) { tab = Number(t); if (open && page === 'list') draw(); });
  Phone.on('wa:contact', function (id, name, number, online, blocked) {
    incoming.push({ id: Number(id), name: Phone.clean(name), number: number, online: !!Number(online), blocked: !!Number(blocked) });
  });
  Phone.on('wa:listend', function () {
    contacts = incoming;
    incoming = [];
    // jangan menggambar ulang di atas form atau pesan yang sedang diketik
    if (open && page !== 'thread' && !$('chat').querySelector('.sheet')) draw();
  });
  Phone.on('wa:msg', function (id, mine, text, time, msgId) {
    if (Number(id) === cur) messages.push({ id: Number(msgId), mine: !!Number(mine), text: Phone.clean(text), time: time });
  });
  Phone.on('wa:threadend', function (id, first, hasMore) {
    if (Number(id) !== cur || page !== 'thread') { messages = []; return; }
    // pesan lama yang sudah dimuat dipertahankan saat halaman terbaru disegarkan
    var kept = messages.length ? history.filter(function (m) { return m.id < messages[0].id; }) : [];
    if (!kept.length) { oldest = Number(first) || 0; more = !!Number(hasMore); }
    history = kept.concat(messages);
    messages = [];
    bubbles();
  });
  Phone.on('wa:olderend', function (id, first, hasMore) {
    if (Number(id) !== cur || page !== 'thread') { messages = []; return; }
    history = messages.concat(history);
    oldest = Number(first) || oldest;
    more = !!Number(hasMore);
    messages = [];
    bubbles(false, true);
  });
  Phone.on('wa:changed', function () {
    if (!open) return;
    clearTimeout(wait);
    send('wa:list');
    if (page === 'thread') { messages = []; send('wa:thread', cur); }
  });
  return { toggle: toggle };
})();
