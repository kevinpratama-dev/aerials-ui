// AirDrop. Halaman hanya menampilkan dan meminta; persetujuan serta isi kiriman diputuskan server.
Phone.airdrop = (function () {
  var $ = Phone.$, el = Phone.el;
  var PENDING = 1, SENDING = 2, DONE = 3, FAILED = 4;
  var KINDS = [[1, 'Kartu Saya'], [2, 'Kontak'], [3, 'Foto'], [4, 'Lokasi']];
  var MODES = ['Penerimaan Mati', 'Hanya Kontak', 'Semua Orang'];
  // ikon statis buatan sendiri; teks dari server tidak pernah lewat innerHTML
  var ICONS = {
    air: '<path d="M7.1 17.4a7.5 7.5 0 1 1 9.800 0M4.100 20.3a11.600 11.600 0 1 1 15.800 0"/><circle cx="12" cy="11.500" r="2.600" class="fill"/><path class="fill" d="M12 15.500l4.200 6.500H7.800z"/>',
    1: '<rect x="3" y="5" width="18" height="14" rx="3"/><circle cx="8.500" cy="10.500" r="2"/><path d="M5.500 16c.5-3 5.500-3 6 0M14 10h4M14 14h4"/>',
    2: '<circle cx="12" cy="8" r="4"/><path d="M4 21c1-8 15-8 16 0"/>',
    3: '<rect x="3" y="4" width="18" height="16" rx="3"/><circle cx="9" cy="9.500" r="1.800"/><path d="M4 18l5.500-5 4 3.500 3-2.500 4 4"/>',
    4: '<path d="M12 22s7-6.500 7-12a7 7 0 0 0-14 0c0 5.500 7 12 7 12z"/><circle cx="12" cy="10" r="2.500"/>',
    ok: '<path pathLength="1" d="M5 12.500l4.500 4.500L19 7.500"/>',
    no: '<path pathLength="1" d="M7 7l10 10M17 7L7 17"/>',
    go: '<path d="M9 5l7 7-7 7"/>'
  };
  var open = false, me = { mode: 2, ok: true, name: '', number: '' }, kind = 1, photo = 0, contact = null, contacts = [];
  var nodes = {}, peers = [], incoming = [], scan = 0, timer = null, out = null, outTimer = null, inbox = null, inTimer = null;
  var visText, preview, chips, radar, list, hint, status, wrap;

  function send() { if (Phone.live) cef.emit.apply(cef, arguments); }
  function icon(parent, name, cls) {
    var i = el('i', 'adIco ' + (cls || ''), parent);
    i.innerHTML = '<svg viewBox="0 0 24 24">' + ICONS[name] + '</svg>';
    return i;
  }
  function button(parent, text, cls, run) {
    var b = el('button', cls, parent, text);
    b.onclick = run;
    return b;
  }
  function thumb(parent, source) {
    var box = el('div', 'adThumb', parent);
    Phone.gallery.load(source, 0, function (url) { if (url) box.style.backgroundImage = 'url(' + url + ')'; });
  }
  function lines(parent, title, sub) {
    var d = el('div', 'adText', parent);
    el('b', '', d, title);
    if (sub) el('small', '', d, sub);
  }
  function map(parent) { icon(el('div', 'adMap', parent), 4); }
  function chosen() { return kind === 2 ? !!contact : kind === 3 ? !!photo : true; }

  // ---------- visibilitas ----------
  function drawMode() { visText.textContent = MODES[me.mode]; radar.classList.toggle('off', me.mode === 0); }
  function pickMode() {
    var s = sheet('AirDrop'), box = el('div', 'adGroup', s);
    MODES.forEach(function (m, i) {
      var b = button(box, undefined, 'adOption', function () { send('drop:mode', i); closeSheet(); });
      el('span', '', b, m);
      if (i === me.mode) icon(b, 'ok', 'tint');
    });
    el('p', 'adFoot', s, 'Menentukan siapa yang bisa menemukanmu. Setiap kiriman tetap harus kamu setujui.');
  }

  // ---------- konten ----------
  function drawPreview() {
    preview.textContent = '';
    if (kind === 1) { Phone.avatar(preview, me.name); lines(preview, me.name, me.number || 'Belum punya nomor'); }
    if (kind === 2) {
      if (contact) { Phone.avatar(preview, contact.name); lines(preview, contact.name, contact.number); }
      else { icon(preview, 2, 'adEmpty'); lines(preview, contacts.length ? 'Pilih kontak' : 'Daftar kontak kosong'); }
      if (contacts.length) button(preview, contact ? 'Ganti' : 'Pilih', 'adPill', pickContact);
    }
    if (kind === 3) {
      if (photo) { thumb(preview, { id: photo }); lines(preview, '1 Foto', 'Dari Gallery'); }
      else { icon(preview, 3, 'adEmpty'); lines(preview, 'Pilih foto'); }
      button(preview, photo ? 'Ganti' : 'Pilih', 'adPill', pickPhoto);
    }
    if (kind === 4) { map(preview); lines(preview, 'Lokasi Saat Ini', 'Diambil saat kamu mengirim'); }
  }
  function setKind(k) {
    kind = k;
    Array.prototype.forEach.call(chips.children, function (b, i) { b.className = KINDS[i][0] === kind ? 'on' : ''; });
    drawPreview();
  }

  // ---------- lembar bawah ----------
  function closeSheet() { var s = $('adShade'); if (s && s.parentNode) s.parentNode.removeChild(s); }
  function sheet(title) {
    closeSheet();
    var shade = el('div', 'adShade', $('dropapp'));
    shade.id = 'adShade';
    shade.onclick = function (e) { if (e.target === shade) closeSheet(); };
    var s = el('div', 'adSheet', shade);
    el('h3', '', s, title);
    return s;
  }
  function pickContact() {
    var s = sheet('Pilih Kontak'), box = el('div', 'adScroll adGroup', s);
    contacts.forEach(function (c) {
      var b = button(box, undefined, 'adOption', function () { contact = c; closeSheet(); drawPreview(); });
      Phone.avatar(b, c.name);
      lines(b, c.name, c.number);
    });
    button(s, 'Batal', 'adSoft', closeSheet);
  }
  function pickPhoto() {
    Phone.gallery.list(function (ids) {
      if (!open) return;
      var s = sheet(ids.length ? 'Pilih Foto' : 'Gallery Kosong'), grid = el('div', 'adGrid', s);
      ids.forEach(function (id) {
        var b = button(grid, undefined, '', function () { photo = id; closeSheet(); drawPreview(); });
        Phone.gallery.load({ id: id }, 0, function (url) { if (url) b.style.backgroundImage = 'url(' + url + ')'; });
      });
      button(s, 'Batal', 'adSoft', closeSheet);
    });
  }
  function confirmSend(peer) {
    if (out && out.state < DONE) return;
    if (!chosen()) return Phone.toast('Pilih isi kiriman dulu');
    var s = sheet('Kirim ke ' + peer.name), box = el('div', 'adPreview', s);
    Array.prototype.forEach.call(preview.childNodes, function (n) { if (n.tagName !== 'BUTTON') box.appendChild(n.cloneNode(true)); });
    button(s, 'Kirim', 'adMain', function () {
      closeSheet();
      send('drop:send', peer.id, peer.sess, kind, kind === 2 ? contact.slot : kind === 3 ? photo : 0);
    });
    button(s, 'Batal', 'adSoft', closeSheet);
  }

  // ---------- perangkat sekitar ----------
  function addPeer(key, p) {
    var n = { peer: p };
    n.el = button(list, undefined, 'adPeer', function () { confirmSend(n.peer); });
    n.ring = el('div', 'adRing', n.el);
    n.avatar = Phone.avatar(n.ring, p.name);
    el('span', 'adBadge', n.ring);
    n.name = el('b', '', n.el, p.name);
    n.sub = el('small', '', n.el);
    return (nodes[key] = n);
  }
  // diperbarui di tempat supaya animasi tidak terulang tiap pemindaian
  function drawPeers() {
    var seen = {};
    peers.forEach(function (p) {
      var key = p.id + ':' + p.sess, n = nodes[key] || addPeer(key, p);
      seen[key] = true;
      n.peer = p;
      n.name.textContent = p.name;
      var busy = out && out.target === p.id, state = busy ? out.state : 0;
      n.ring.style.setProperty('--p', state === SENDING ? out.progress : 0);
      n.sub.textContent = ['', 'Menunggu…', 'Mengirim ' + (busy ? out.progress : 0) + '%', 'Terkirim', 'Gagal'][state];
      if (n.state !== state) {
        n.state = state;
        n.el.className = 'adPeer' + ['', ' wait', ' send', ' done', ' fail'][state];
        var badge = n.ring.lastChild;
        badge.textContent = '';
        if (state >= DONE) icon(badge, state === DONE ? 'ok' : 'no');
      }
    });
    Object.keys(nodes).forEach(function (key) {
      if (seen[key]) return;
      list.removeChild(nodes[key].el);
      delete nodes[key];
    });
    hint.textContent = !me.ok ? 'AirDrop tidak tersedia. Periksa Mode Pesawat dan baterai.'
      : peers.length ? 'Ketuk perangkat untuk mengirim' : 'Mencari orang di sekitar…';
    radar.classList.toggle('still', !me.ok);
    radar.classList.toggle('has', peers.length > 0);
  }

  // ---------- status pengiriman ----------
  function clearOut() { clearTimeout(outTimer); out = null; drawStatus(); drawPeers(); }
  function drawStatus() {
    status.textContent = '';
    status.hidden = !out;
    if (!out) return;
    status.className = 'adStatus s' + out.state;
    var to = out.name || 'penerima';
    var text = out.state === PENDING ? 'Menunggu ' + to : out.state === SENDING ? 'Mengirim ke ' + to + ' · ' + out.progress + '%'
      : out.state === DONE ? 'Terkirim ke ' + to : out.message;
    el('span', '', status, text);
    if (out.state < DONE) button(status, 'Batalkan', 'adPill', function () { send('drop:cancel', 0); });
    else button(status, 'Tutup', 'adPill', clearOut);
    if (out.state === SENDING) el('i', 'adLine', status).style.width = out.progress + '%';
  }

  function rescan() {
    incoming = [];
    send('drop:scan', ++scan);
  }
  function build() {
    var root = $('dropapp');
    var nav = el('nav', 'adTop', root);
    button(nav, 'Beranda', 'iosBack', function () { Phone.emit('phone:home'); });
    el('h2', '', root, 'AirDrop');
    var vis = button(root, undefined, 'adVis', pickMode);
    icon(vis, 'air');
    el('span', '', vis, 'Penerimaan');
    visText = el('em', '', vis);
    icon(vis, 'go', 'chev');
    radar = el('div', 'adRadar', root);
    el('i', 'adWave', radar); el('i', 'adWave', radar); el('i', 'adWave', radar);
    icon(radar, 'air', 'adCore');
    list = el('div', 'adPeers', radar);
    hint = el('p', 'adHint', root);
    status = el('div', 'adStatus', root);
    status.hidden = true;
    preview = el('div', 'adPreview', root);
    chips = el('div', 'adKinds', root);
    KINDS.forEach(function (k) {
      var b = button(chips, undefined, k[0] === kind ? 'on' : '', function () { setKind(k[0]); });
      icon(b, k[0]);
      el('span', '', b, k[1]);
    });
  }
  function toggle(on) {
    $('dropapp').hidden = !on;
    if (on === open) return;
    open = on;
    clearInterval(timer);
    closeSheet();
    if (!on) return;
    // status lama dibuang; server mengirim ulang yang masih berjalan (drop:open)
    clearTimeout(outTimer);
    out = null;
    contacts = []; contact = null; peers = [];
    drawMode(); drawPreview(); drawPeers(); drawStatus();
    send('drop:open', 0);
    rescan();
    timer = setInterval(rescan, 2000);
  }
  // dari Gallery: pilih foto lalu buka aplikasi
  function share(id) { photo = id; setKind(3); Phone.open(5); }

  // ---------- kartu penerimaan: tampil di layar mana pun selama ponsel terbuka ----------
  function closeIncoming() {
    clearTimeout(inTimer);
    if (wrap && wrap.parentNode) wrap.parentNode.removeChild(wrap);
    wrap = inbox = null;
  }
  function buildIncoming(t) {
    var v = { serial: t.serial };
    wrap = el('div', 'dropWrap', $('screen'));
    v.card = el('div', 'dropCard', wrap);
    v.head = el('div', 'dropHead', v.card);
    Phone.avatar(v.head, t.name);
    el('span', 'adBadge', v.head);
    el('b', '', v.card, 'AirDrop');
    el('span', '', v.card, t.name + (t.number ? ' (' + t.number + ')' : '') + ' ingin berbagi '
      + (t.kind === 3 ? 'sebuah foto' : t.kind === 4 ? 'lokasi' : t.kind === 1 ? 'kartu kontaknya' : 'sebuah kontak'));
    var content = el('div', 'dropContent', v.card);
    if (t.kind === 3) thumb(content, { remote: { key: 'drop' + t.serial, send: function (r, k, offset) { send('drop:get', r, t.serial, offset); } } });
    else {
      if (t.kind === 4) map(content);
      el('strong', '', content, t.title);
    }
    v.bar = el('div', 'adBar', v.card);
    el('i', '', v.bar);
    v.note = el('small', '', v.card);
    v.nav = el('nav', '', v.card);
    return v;
  }
  function drawIncoming(t) {
    if (!inbox || inbox.serial !== t.serial) { closeIncoming(); inbox = buildIncoming(t); }
    var v = inbox;
    v.bar.hidden = t.state === PENDING || t.state === FAILED;
    v.bar.firstChild.style.width = t.progress + '%';
    v.note.textContent = t.state === SENDING ? 'Menerima ' + t.progress + '%' : t.state === FAILED ? t.message
      : t.state === DONE ? (t.kind === 3 ? 'Tersimpan di Gallery' : t.kind === 4 ? 'Rute ditandai di peta' : 'Tersimpan di Kontak') : '';
    if (v.state === t.state) return;
    v.state = t.state;
    v.card.className = 'dropCard s' + t.state;
    var badge = v.head.lastChild;
    badge.textContent = '';
    if (t.state >= DONE) icon(badge, t.state === DONE ? 'ok' : 'no');
    v.nav.textContent = '';
    if (t.state === PENDING) {
      button(v.nav, 'Tolak', '', function () { send('drop:answer', t.serial, 0); closeIncoming(); });
      button(v.nav, 'Terima', 'bold', function () { send('drop:answer', t.serial, 1); });
    } else if (t.state === SENDING) button(v.nav, 'Batalkan', '', function () { send('drop:answer', t.serial, 0); });
    else {
      button(v.nav, 'Tutup', 'bold', closeIncoming);
      inTimer = setTimeout(closeIncoming, 4000);
    }
  }

  build();
  Phone.on('drop:me', function (mode, ok, name, number) {
    me = { mode: Number(mode), ok: !!Number(ok), name: name, number: number };
    drawMode(); drawPreview(); drawPeers();
  });
  Phone.on('drop:contact', function (slot, name, number) {
    contacts.push({ slot: Number(slot), name: name, number: number });
    if (kind === 2) drawPreview();
  });
  Phone.on('drop:peer', function (id, peer, sess, label) {
    if (Number(id) === scan) incoming.push({ id: Number(peer), sess: Number(sess), name: label });
  });
  Phone.on('drop:peers', function (id, ok) {
    if (!open || Number(id) !== scan) return;
    me.ok = !!Number(ok);
    peers = incoming;
    drawPeers();
  });
  Phone.on('drop:out', function (state, progress, name, target, message) {
    var was = out && out.state;
    clearTimeout(outTimer);
    out = { state: Number(state), progress: Number(progress), name: name, target: Number(target), message: message };
    if (out.state >= DONE) {
      if (!open) { if (was && was < DONE) Phone.toast('AirDrop: ' + message); }
      else outTimer = setTimeout(clearOut, 5000);
    }
    if (!open) return;
    drawStatus(); drawPeers();
  });
  Phone.on('drop:in', function (serial, state, progress, name, number, k, title, message) {
    var t = { serial: Number(serial), state: Number(state), progress: Number(progress), name: name, number: number, kind: Number(k), title: title, message: message };
    // hasil akhir kiriman yang sudah ditutup pemain tidak dimunculkan lagi
    if (t.state >= DONE && (!inbox || inbox.serial !== t.serial)) return;
    drawIncoming(t);
  });

  return { toggle: toggle, share: share, reset: closeIncoming };
})();
