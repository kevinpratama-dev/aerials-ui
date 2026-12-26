// WhatsApp Status. Hanya tampilan: data, izin, dan kedaluwarsa ditentukan app_status_cef.inc.
Phone.status = (function () {
  var $ = Phone.$, el = Phone.el, root = $('waStatus');
  var BG = ['#075e54', '#7b3fa0', '#c2185b', '#d84315', '#1565c0', '#37474f', '#6d4c41', '#2e7d32'];
  var FONT = [['Sans', '-apple-system,"Segoe UI",Arial,sans-serif'], ['Serif', 'Georgia,"Times New Roman",serif'],
    ['Script', '"Segoe Script","Comic Sans MS",cursive'], ['Mono', '"Courier New",Consolas,monospace'], ['Strong', 'Impact,"Arial Black",sans-serif']];
  var MODE = ['My contacts', 'My contacts except…', 'Only share with…'];
  var owner = '', items = {}, queued = {}, seenLocal = {}, unsent = {}, mode = 0, members = { 1: {}, 2: {} }, fresh = null, req = 0;
  var view = null, draft = null, viewers = null, screenName = '', sendTimer = null;

  function send() { if (Phone.live) cef.emit.apply(cef, arguments); }
  function two(n) { return (n < 10 ? '0' : '') + n; }
  function when(time) {
    var age = (Date.now() - time) / 1000, d = new Date(time);
    if (age < 60) return 'Just now';
    if (age < 3600) return Math.floor(age / 60) + (age < 120 ? ' minute ago' : ' minutes ago');
    return (d.toDateString() === new Date().toDateString() ? 'Today, ' : 'Yesterday, ') + two(d.getHours()) + ':' + two(d.getMinutes());
  }
  function seen(s) { return s.seen || !!seenLocal[s.id]; }
  function alive(s) { return s.expires > Date.now(); }
  function all() { return Object.keys(items).map(function (k) { return items[k]; }).filter(alive); }
  function mine() { return all().filter(function (s) { return s.mine; }).sort(function (a, b) { return a.id - b.id; }); }
  function pendingList() { return Object.keys(queued).map(function (k) { return queued[k]; }).sort(function (a, b) { return a.id - b.id; }); }
  // satu grup per kontak, status terlama lebih dulu
  function groups() {
    var by = {};
    all().forEach(function (s) {
      if (s.mine) return;
      var g = by[s.number] || (by[s.number] = { name: s.name, list: [], latest: 0 });
      g.list.push(s);
      g.latest = Math.max(g.latest, s.time);
    });
    return Object.keys(by).map(function (k) {
      var g = by[k];
      g.list.sort(function (a, b) { return a.id - b.id; });
      g.viewed = g.list.every(seen);
      return g;
    }).sort(function (a, b) { return b.latest - a.latest; });
  }
  function unseen() { return groups().some(function (g) { return !g.viewed; }); }

  // ---------- data ----------
  function reset() {
    items = {}; queued = {}; seenLocal = {}; unsent = {}; mode = 0; members = { 1: {}, 2: {} }; fresh = null;
  }
  function load() {
    var number = $('number').textContent;
    if (number !== owner) { owner = number; reset(); }
    fresh = { items: {}, queued: {}, members: { 1: {}, 2: {} } };
    send('st:feed', ++req);
  }
  function redraw() { if (Phone.chat) Phone.chat.redraw(); if (screenName === 'mine') myList(); }

  Phone.on('wa:st', function (id, isMine, number, name, text, photo, bg, font, age, left, wasSeen, views) {
    if (!fresh) return;
    fresh.items[id] = { id: Number(id), mine: !!Number(isMine), number: String(number), name: Phone.clean(name), text: Phone.chat.decode(text),
      photo: !!Number(photo), bg: Number(bg), font: Number(font), time: Date.now() - Number(age) * 1000,
      expires: Date.now() + Number(left) * 1000, seen: !!Number(wasSeen), views: Number(views) };
  });
  Phone.on('wa:stq', function (id, text, photo, bg, font, failed) {
    if (fresh) fresh.queued[id] = { id: Number(id), text: Phone.chat.decode(text), photo: !!Number(photo), bg: Number(bg), font: Number(font), failed: !!Number(failed) };
  });
  Phone.on('wa:stmember', function (list, contact) { if (fresh) fresh.members[Number(list)][Number(contact)] = true; });
  Phone.on('wa:stend', function (r, m, online) {
    if (!fresh || Number(r) !== req) return;
    // saat offline server hanya mengirim status sendiri: status kontak dari cache dipertahankan
    if (!Number(online)) Object.keys(items).forEach(function (k) { if (!items[k].mine) fresh.items[k] = items[k]; });
    items = fresh.items; queued = fresh.queued; members = fresh.members; mode = Number(m);
    fresh = null;
    if (Number(online)) Object.keys(unsent).forEach(function (id) { if (items[id]) send('st:view', Number(id)); delete unsent[id]; });
    redraw();
  });

  // ---------- kerangka layar ----------
  function screen(name, cls) {
    stopTimer();
    screenName = name;
    root.textContent = '';
    root.className = cls || '';
    root.style.background = '';
    root.hidden = false;
    return root;
  }
  function close() {
    stopTimer();
    view = null; draft = null; viewers = null; screenName = '';
    clearTimeout(sendTimer);
    root.hidden = true;
    root.textContent = '';
  }
  function closeAndRefresh() { close(); redraw(); }
  function header(parent, title, onBack, label) {
    var h = el('header', 'st-head', parent);
    el('button', 'st-back', h, label || '‹').onclick = onBack;
    el('b', 'st-title', h, title);
    return h;
  }
  function sheet(title, onClose) {
    var w = el('div', 'st-dim', root), s = el('div', 'st-sheet', w);
    w.shut = function () { if (w.parentNode) w.parentNode.removeChild(w); if (onClose) onClose(); };
    w.onclick = function (e) { if (e.target === w) w.shut(); };
    if (title) el('h4', '', s, title);
    w.body = s;
    return w;
  }
  function choose(entries, onClose) {
    var w = sheet('', onClose);
    entries.forEach(function (i) { el('button', 'st-item ' + (i[2] || ''), w.body, i[0]).onclick = function () { w.shut(); i[1](); }; });
    el('button', 'st-item st-cancel', w.body, 'Cancel').onclick = w.shut;
  }

  // ---------- tab Updates ----------
  function ring(parent, name, list) {
    var box = el('span', 'st-ring', parent), n = list.length, c = 2 * Math.PI * 26, gap = n > 1 ? Math.min(4, c / n / 3) : 0, svg = '';
    list.forEach(function (s, i) {
      svg += '<circle cx="28" cy="28" r="26" class="' + (s.mine || seen(s) ? 'old' : 'new') + '" stroke-dasharray="' +
        (c / n - gap) + ' ' + (c - c / n + gap) + '" stroke-dashoffset="' + (-c / n * i) + '"/>';
    });
    box.innerHTML = '<svg viewBox="0 0 56 56">' + svg + '</svg>';
    Phone.avatar(box, name);
    return box;
  }
  function row(parent, avatar, list, title, sub, run) {
    var b = el('button', 'st-row', parent);
    ring(b, avatar, list);
    var t = el('span', 'st-text', b);
    el('b', '', t, title);
    el('small', '', t, sub);
    b.onclick = run;
    return b;
  }
  function tab(box) {
    el('h4', '', box, 'Status');
    var own = mine(), wait = pendingList(), line = el('div', 'st-mine', box);
    var sub = wait.length ? (wait.some(function (q) { return q.failed; }) ? '⚠ Failed to send' : '🕓 Waiting for network…')
      : own.length ? when(own[own.length - 1].time) : 'Add to my status';
    var b = row(line, 'My status', own, 'My status', sub, function () {
      if (own.length) open([{ name: 'My status', list: own }], 0, 0);
      else if (wait.length) myList();
      else create();
    });
    if (!own.length) el('em', 'st-plus', b.querySelector('.st-ring'), '+');
    if (own.length || wait.length) el('button', 'st-more', line, '⋯').onclick = myList;
    var actions = el('div', 'st-actions', box);
    el('button', '', actions, '📷 Photo').onclick = photo;
    el('button', '', actions, '✎ Text').onclick = text;

    var list = groups();
    [['Recent updates', false], ['Viewed updates', true]].forEach(function (part) {
      var sect = list.filter(function (g) { return g.viewed === part[1]; });
      if (!sect.length) return;
      el('h4', '', box, part[0]);
      sect.forEach(function (g) {
        row(box, g.name, g.list, g.name, when(g.latest), function () {
          var first = 0;
          while (first < g.list.length - 1 && seen(g.list[first])) first++;
          if (g.viewed) first = 0;
          open(sect, sect.indexOf(g), first);
        });
      });
    });
    if (!list.length) el('p', 'st-empty', box, Phone.net.online() ? 'No recent updates' : 'Tidak ada koneksi. Status kontak dimuat saat online.');
    el('p', 'st-note', box, 'Status updates disappear after 24 hours.');
  }

  // daftar status sendiri, termasuk yang masih antre
  function myList() {
    var s = screen('mine', 'st-page');
    header(s, 'My status', closeAndRefresh);
    var box = el('div', 'st-scroll', s), own = mine();
    own.slice().reverse().forEach(function (item) {
      var line = el('div', 'st-mine', box);
      row(line, 'My status', [item], item.views + (item.views === 1 ? ' view' : ' views'), when(item.time), function () {
        open([{ name: 'My status', list: own }], 0, own.indexOf(item));
      });
      el('button', 'st-more', line, '🗑').onclick = function () { confirmDelete(item, myList); };
    });
    pendingList().forEach(function (q) {
      var line = el('div', 'st-mine', box);
      row(line, 'My status', [], q.photo ? '📷 ' + (q.text || 'Photo') : q.text, q.failed ? '⚠ Failed. Tap for options' : '🕓 Waiting for network…', function () {
        var entries = [['Cancel upload', function () { send('st:queue', q.id, 0); delete queued[q.id]; myList(); }, 'danger']];
        if (q.failed) entries.unshift(['Retry', function () { send('st:queue', q.id, 1); q.failed = false; myList(); }]);
        choose(entries);
      });
    });
    if (!own.length && !pendingList().length) el('p', 'st-empty', box, 'No status updates');
    el('p', 'st-note', box, 'Your status updates disappear after 24 hours.');
    el('button', 'st-primary', s, 'Add status').onclick = create;
  }

  // ---------- konten status (viewer dan preview) ----------
  function content(stage, s) {
    stage.textContent = '';
    if (!s.photo) {
      stage.style.background = BG[s.bg] || BG[0];
      var p = el('p', 'st-words' + (s.text.length > 120 ? ' long' : ''), stage, s.text);
      p.style.fontFamily = (FONT[s.font] || FONT[0])[1];
      return null;
    }
    stage.style.background = '#000';
    var img = el('img', 'st-photo', stage);
    img.alt = 'Status';
    img.draggable = false;
    if (s.text) el('p', 'st-caption', stage, s.text);
    return img;
  }

  // ---------- viewer fullscreen ----------
  function stopTimer() { if (view) clearInterval(view.timer); }
  function paused() { return Object.keys(view.hold).some(function (k) { return view.hold[k]; }); }
  function pause(reason, on) {
    if (!view) return;
    view.hold[reason] = on;
    if (view.button) view.button.textContent = view.hold.user ? '▶' : '❚❚';
  }
  function open(list, g, i) {
    view = { groups: list, g: g, i: i, hold: {}, token: 0 };
    show();
  }
  function current() { return view.groups[view.g].list[view.i]; }
  function step(d) {
    var list = view.groups[view.g].list;
    view.i += d;
    if (view.i >= list.length) {
      if (view.g + 1 >= view.groups.length) return closeAndRefresh();
      view.g++; view.i = 0;
    } else if (view.i < 0) {
      if (view.g > 0) { view.g--; view.i = view.groups[view.g].list.length - 1; } else view.i = 0;
    }
    show();
  }
  function markSeen(s) {
    if (s.mine || seen(s)) return;
    seenLocal[s.id] = true;
    if (Phone.net.online()) send('st:view', s.id); else unsent[s.id] = true;
  }
  function show() {
    var s = current(), list = view.groups[view.g].list, token = ++view.token;
    if (!alive(s)) return step(1);
    var page = screen('view', 'st-viewer');
    view.hold = {};
    var bars = el('div', 'st-bars', page), fill;
    list.forEach(function (x, i) {
      var f = el('i', '', el('span', '', bars));
      f.style.width = i < view.i ? '100%' : '0';
      if (i === view.i) fill = f;
    });
    var head = header(page, '', closeAndRefresh), title = head.querySelector('.st-title');
    Phone.avatar(title, s.mine ? 'My status' : s.name);
    var who = el('span', '', title);
    el('b', '', who, s.mine ? 'My status' : s.name);
    el('small', '', who, when(s.time));
    view.button = el('button', 'st-pause', head, '❚❚');
    view.button.title = 'Pause / lanjut';
    view.button.onclick = function () { pause('user', !view.hold.user); };
    if (s.mine) el('button', 'st-pause', head, '🗑').onclick = function () {
      pause('sheet', true);
      confirmDelete(s, function () {
        list.splice(list.indexOf(s), 1);
        if (!list.length) return closeAndRefresh();
        view.i = Math.min(view.i, list.length - 1);
        show();
      }, function () { pause('sheet', false); });
    };
    var stage = el('div', 'st-stage', page), img = content(stage, s), failed = false;
    if (s.mine) el('button', 'st-views', page, '👁 ' + s.views).onclick = function () { openViewers(s); };

    var duration = s.photo ? 6000 : Math.min(10000, 4000 + s.text.length * 45);
    if (img) {
      pause('load', true);
      var note = el('span', 'st-loading', stage, 'Loading…');
      fetchPhoto(s.id, function (url) {
        if (!view || view.token !== token) return;
        if (!url) { failed = true; note.textContent = 'Gagal memuat. Ketuk untuk coba lagi'; return; }
        img.onload = function () { if (view && view.token === token) { stage.removeChild(note); pause('load', false); markSeen(s); } };
        img.src = url;
      });
    } else markSeen(s);

    var down = null;
    stage.onpointerdown = function (e) {
      down = { x: e.clientX, y: e.clientY, t: Date.now() };
      stage.setPointerCapture(e.pointerId);
      pause('touch', true);
    };
    stage.onpointercancel = function () { down = null; pause('touch', false); };
    stage.onpointerup = function (e) {
      if (!down) return;
      var dx = e.clientX - down.x, dy = e.clientY - down.y, quick = Date.now() - down.t < 300, r = stage.getBoundingClientRect();
      down = null;
      pause('touch', false);
      if (dy > 70) return closeAndRefresh();
      if (dy < -50 && s.mine) return openViewers(s);
      if (Math.abs(dx) > 50) return nextGroup(dx < 0 ? 1 : -1);
      if (!quick) return;
      if (failed) return show();
      step(e.clientX - r.left < r.width / 3 ? -1 : 1);
    };

    var elapsed = 0, last = Date.now();
    view.timer = setInterval(function () {
      var now = Date.now();
      if (!paused()) elapsed += now - last;
      last = now;
      fill.style.width = Math.min(100, 100 * elapsed / duration) + '%';
      if (elapsed >= duration) step(1);
    }, 50);
  }
  function nextGroup(d) {
    var g = view.g + d;
    if (g < 0) return;
    if (g >= view.groups.length) return closeAndRefresh();
    view.g = g; view.i = 0;
    show();
  }
  function fetchPhoto(id, done) {
    Phone.gallery.load({ remote: { key: 'st' + id, send: function (r, kind, offset) { send('st:get', r, id, kind, offset); } } }, 1, done);
  }

  function openViewers(s) {
    pause('sheet', true);
    var w = sheet('Viewed by', function () { viewers = null; pause('sheet', false); });
    var box = el('div', 'st-scroll', w.body);
    el('p', 'st-empty', box, 'Loading…');
    viewers = { id: s.id, list: [], box: box, item: s };
    send('st:viewers', s.id);
  }
  Phone.on('wa:stviewer', function (id, name, age) {
    if (viewers && viewers.id === Number(id)) viewers.list.push({ name: Phone.clean(name), time: Date.now() - Number(age) * 1000 });
  });
  Phone.on('wa:stviewend', function (id) {
    if (!viewers || viewers.id !== Number(id)) return;
    var box = viewers.box;
    box.textContent = '';
    viewers.item.views = viewers.list.length;
    if (!viewers.list.length) el('p', 'st-empty', box, 'No views yet');
    viewers.list.forEach(function (v) {
      var r = el('div', 'st-row', box);
      Phone.avatar(r, v.name);
      var t = el('span', 'st-text', r);
      el('b', '', t, v.name);
      el('small', '', t, when(v.time));
    });
    viewers.list = [];
  });

  function confirmDelete(s, done, cancel) {
    Phone.alert('Delete status update?', 'Status juga hilang untuk semua penerima.', [
      { label: 'Cancel', run: cancel },
      { label: 'Delete', kind: 'danger', run: function () {
        if (!Phone.net.check()) { if (cancel) cancel(); return; }
        send('st:del', s.id);
        delete items[s.id];
        done();
      } }]);
  }

  // ---------- composer ----------
  function create() {
    if (root.hidden) screen('menu', 'st-clear');
    choose([['📷 Photo from Gallery', photo], ['✎ Text status', text]], function () { if (screenName === 'menu') close(); });
  }
  function text() { draft = { photo: 0, text: '', bg: Math.floor(Math.random() * BG.length), font: 0 }; editText(); }
  function photo() { draft = { photo: 0, text: '', bg: 0, font: 0 }; pick(); }

  function emojiPanel(parent, input, sync) {
    var box = el('div', 'st-emoji', parent);
    box.hidden = true;
    Phone.chat.emoji.forEach(function (e) {
      el('button', '', box, e[0]).onclick = function () {
        var at = input.selectionStart, value = input.value.slice(0, at) + e[0] + input.value.slice(input.selectionEnd);
        if (value.length > input.maxLength) return;
        input.value = value;
        input.selectionStart = input.selectionEnd = at + e[0].length;
        sync();
      };
    });
    return box;
  }
  // emoji di luar daftar tidak bisa disimpan server
  function wire(t) { return Phone.chat.encode(t.trim()).replace(/[\uD800-\uDFFF]/g, ''); }
  function preview() {
    if (!draft.photo && !wire(draft.text)) return Phone.toast('Tulis sesuatu dulu');
    if (wire(draft.text).length > 280) return Phone.toast('Teks terlalu panjang');
    draft.key = Phone.key();
    draft.sending = false;
    showPreview();
  }
  function editText() {
    var s = screen('text', 'st-edit');
    var head = header(s, '', close, '✕'), words = el('div', 'st-stage', s), input = el('textarea', 'st-input', words);
    input.maxLength = 280;
    input.placeholder = 'Type a status';
    input.value = draft.text;
    function sync() {
      draft.text = input.value;
      words.style.background = BG[draft.bg];
      s.style.background = BG[draft.bg];
      input.style.fontFamily = FONT[draft.font][1];
      input.classList.toggle('long', input.value.length > 120);
      input.style.height = 'auto';
      input.style.height = Math.min(360, input.scrollHeight) + 'px';
      font.textContent = FONT[draft.font][0];
    }
    el('button', 'st-tool', head, '☺').onclick = function () { colors.hidden = true; emoji.hidden = !emoji.hidden; };
    var font = el('button', 'st-tool', head);
    font.title = 'Ganti font';
    font.onclick = function () { draft.font = (draft.font + 1) % FONT.length; sync(); };
    el('button', 'st-tool', head, '🎨').onclick = function () { emoji.hidden = true; colors.hidden = !colors.hidden; };
    var colors = el('div', 'st-colors', s);
    colors.hidden = true;
    BG.forEach(function (c, i) {
      var b = el('button', '', colors);
      b.style.background = c;
      b.onclick = function () { draft.bg = i; sync(); };
    });
    var emoji = emojiPanel(s, input, sync), foot = el('footer', 'st-foot', s);
    el('button', 'st-chip', foot, audience()).onclick = function () { privacy(editText); };
    el('button', 'st-primary', foot, 'Preview').onclick = preview;
    input.oninput = sync;
    sync();
    input.focus();
  }
  function pick() {
    var s = screen('pick', 'st-page');
    header(s, 'Gallery', close, '✕');
    var box = el('div', 'st-scroll', s), note = el('p', 'st-empty', box, 'Loading…'), grid = el('div', 'st-grid', box), mineDraft = draft;
    el('button', 'st-primary', s, 'Open Camera').onclick = function () { close(); Phone.open(15); };
    if (!Phone.live) { note.textContent = 'Gallery hanya aktif di dalam game.'; return; }
    Phone.gallery.list(function (ids) {
      if (draft !== mineDraft || screenName !== 'pick') return;
      note.textContent = ids.length ? '' : 'Belum ada foto. Ambil foto lewat Kamera.';
      ids.forEach(function (id) {
        var b = el('button', '', grid);
        b.onclick = function () { draft.photo = id; editPhoto(); };
        Phone.gallery.load({ id: id }, 0, function (url) { if (url) b.style.backgroundImage = 'url(' + url + ')'; });
      });
    });
  }
  function draftImage(img) {
    var mineDraft = draft;
    Phone.gallery.load({ id: draft.photo }, 1, function (url) {
      if (draft !== mineDraft) return;
      if (url) img.src = url; else Phone.toast('Gagal memuat foto');
    });
  }
  function editPhoto() {
    var s = screen('photo', 'st-edit');
    var head = header(s, '', pick), stage = el('div', 'st-stage', s), img = el('img', 'st-photo', stage);
    draftImage(img);
    el('button', 'st-tool', head, '☺').onclick = function () { emoji.hidden = !emoji.hidden; };
    var input = el('input', 'st-field');
    input.maxLength = 200;
    input.placeholder = 'Add a caption…';
    input.value = draft.text;
    input.oninput = function () { draft.text = input.value; };
    var emoji = emojiPanel(s, input, input.oninput);
    s.appendChild(input);
    var foot = el('footer', 'st-foot', s);
    el('button', 'st-chip', foot, audience()).onclick = function () { privacy(editPhoto); };
    el('button', 'st-primary', foot, 'Preview').onclick = preview;
  }
  function showPreview() {
    var s = screen('preview', 'st-viewer');
    header(s, 'Preview', draft.photo ? editPhoto : editText, '‹ Edit');
    var stage = el('div', 'st-stage', s);
    var img = content(stage, { photo: !!draft.photo, text: Phone.chat.decode(wire(draft.text)), bg: draft.bg, font: draft.font });
    if (img) draftImage(img);
    var foot = el('footer', 'st-foot', s);
    el('button', 'st-chip', foot, audience()).onclick = function () { privacy(showPreview); };
    var ok = el('button', 'st-primary', foot, draft.sending ? 'Sending…' : 'Send ➤');
    ok.disabled = !!draft.sending;
    ok.onclick = function () {
      if (!Phone.live) return Phone.toast('Status hanya bisa dikirim di dalam game');
      draft.sending = true;
      ok.disabled = true;
      ok.textContent = 'Sending…';
      send('st:post', wire(draft.text), draft.bg, draft.font, draft.photo, draft.key);
      clearTimeout(sendTimer);
      // kunci yang sama dipakai lagi, jadi kirim ulang tidak membuat status ganda
      sendTimer = setTimeout(function () {
        if (!draft) return;
        draft.sending = false;
        if (screenName === 'preview') showPreview();
        Phone.toast('Belum ada balasan, coba kirim lagi');
      }, 8000);
    };
  }
  Phone.on('wa:stsent', function (ok, message) {
    if (!draft || !draft.sending) return;
    clearTimeout(sendTimer);
    if (message) Phone.toast(message);
    if (Number(ok)) { close(); load(); return; }
    draft.sending = false;
    if (screenName === 'preview') showPreview();
  });

  // ---------- privasi ----------
  function contacts() { return Phone.chat.contacts().slice().sort(function (a, b) { return a.name.localeCompare(b.name); }); }
  function count(list) { return contacts().filter(function (c) { return members[list][c.id]; }).length; }
  function audience() { return 'Status (' + (mode === 1 ? count(1) + ' excluded' : mode === 2 ? count(2) + ' selected' : 'My contacts') + ') ›'; }
  function privacy(back) {
    var leave = typeof back === 'function' ? back : closeAndRefresh;
    var s = screen('privacy', 'st-page');
    header(s, 'Status privacy', leave);
    var box = el('div', 'st-scroll', s);
    el('h4', '', box, 'Who can see my status updates');
    MODE.forEach(function (label, i) {
      var b = el('button', 'st-option' + (mode === i ? ' on' : ''), box);
      el('span', '', b, label);
      if (i) el('small', '', b, count(i) + (i === 1 ? ' excluded' : ' selected'));
      b.onclick = function () {
        if (i) return selectContacts(i, leave);
        if (save(0, [])) privacy(leave);
      };
    });
    el('p', 'st-note', box, 'Hanya kontak yang juga menyimpan nomormu yang bisa melihat. Perubahan tidak memengaruhi status yang sudah terkirim.');
  }
  function save(next, ids) {
    var csv = ids.join(',');
    if (csv.length > 1000) { Phone.toast('Terlalu banyak kontak dipilih'); return false; }
    if (!Phone.net.check()) return false;
    send('st:privacy', next, csv);
    mode = next;
    if (next) { members[next] = {}; ids.forEach(function (id) { members[next][id] = true; }); }
    return true;
  }
  function selectContacts(list, back) {
    var s = screen('select', 'st-page'), picked = {}, all = contacts();
    all.forEach(function (c) { if (members[list][c.id]) picked[c.id] = true; });
    var head = header(s, list === 1 ? 'Hide status from' : 'Share status with', function () { privacy(back); });
    el('button', 'st-tool', head, 'Done').onclick = function () {
      var ids = all.filter(function (c) { return picked[c.id]; }).map(function (c) { return c.id; });
      if (list === 2 && !ids.length) return Phone.toast('Pilih minimal satu kontak');
      if (save(list, ids)) privacy(back);
    };
    var box = el('div', 'st-scroll', s);
    if (!all.length) el('p', 'st-empty', box, 'No contacts');
    all.forEach(function (c) {
      var b = el('button', 'st-row' + (picked[c.id] ? ' on' : ''), box);
      Phone.avatar(b, c.name);
      var t = el('span', 'st-text', b);
      el('b', '', t, c.name);
      el('small', '', t, c.number);
      b.onclick = function () { picked[c.id] = !picked[c.id]; b.classList.toggle('on', picked[c.id]); };
    });
  }

  document.addEventListener('keydown', function (e) {
    if (screenName !== 'view' || /INPUT|TEXTAREA/.test(e.target.tagName)) return;
    if (e.key === 'ArrowLeft') step(-1);
    else if (e.key === 'ArrowRight') step(1);
    else if (e.key === ' ') { e.preventDefault(); pause('user', !view.hold.user); }
  });
  // status yang lewat 24 jam hilang dari daftar tanpa menunggu server
  var shown = 0;
  setInterval(function () {
    var n = all().length;
    if (n < shown) redraw();
    shown = n;
  }, 30000);

  return { tab: tab, load: load, close: close, create: create, photo: photo, privacy: privacy, unseen: unseen };
})();
