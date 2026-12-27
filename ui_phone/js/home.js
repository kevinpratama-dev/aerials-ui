// ikon aplikasi, halaman, dan dock
Phone.home = (function () {
  var $ = Phone.$, current = 0, busy = null, PER_PAGE = 16, MAX_PAGE = 5, DOCK_MAX = 4, FOLDER_MAX = 9, NAME_MAX = 12, DOCK = [7, 9, 8, 15], FOLDER = [12, 13, 14];
  var S, drag = null, press = null, edit = false, open = 0, uid = 0, swallow = false, loaded = !Phone.live;
  // urutan = enum APP_* di phone_header.inc: [nama, warna atas, warna bawah, path ikon]
  var APPS = [
    ['Settings', '#a5a7ad', '#56585e', '<path d="M30 9v9M30 42v9M9 30h9M42 30h9M15 15l7 7M38 38l7 7M45 15l-7 7M22 38l-7 7" fill="none" stroke="#fff" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/><circle cx="30" cy="30" r="12" fill="none" stroke="#fff" stroke-width="5"/>', '#8e8e93'],
    ['Layanan', '#fff', '#fff', '<path fill="#ff3b30" d="M23 11h14v12h12v14H37v12H23V37H11V23h12z"/>', '#ff453a'],
    ['M-Banking', '#3ddc70', '#12903c', '<path d="M10 23L30 11l20 12zM13 27h6v17h-6zM27 27h6v17h-6zM41 27h6v17h-6zM10 47h40v4H10z"/>', '#30d158'],
    ['X', '#222', '#000', '<path d="M18 16l24 28M42 16L18 44" fill="none" stroke="#fff" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>', '#1d9bf0'],
    ['Vehicle', '#6b7280', '#2b2f36', '<path d="M13 29l5-12h24l5 12v15H13z"/><circle cx="20" cy="44" r="5" fill="#fff"/><circle cx="40" cy="44" r="5" fill="#fff"/>', '#0a84ff'],
    ['Airdrop', '#fff', '#e9eef5', '<g fill="none" stroke="#007aff" stroke-width="3.500"><circle cx="30" cy="30" r="8"/><circle cx="30" cy="30" r="17"/></g><circle cx="30" cy="30" r="3" fill="#007aff"/>', '#0a84ff'],
    ['Uber', '#1c1c1e', '#000', '<path d="M19 40V27a7 7 0 0 1 7-7h11" fill="none" stroke="#fff" stroke-width="4" stroke-linecap="round"/><circle cx="19" cy="42" r="6" fill="#fff"/><rect x="36" y="14" width="12" height="12" rx="2" fill="#fff"/>', '#000'],
    ['WhatsApp', '#5ff777', '#0ab62b', '<path d="M30 11c-12 0-21 8-21 17 0 6 3 10 8 13l-2 9 11-6h4c12 0 21-7 21-16s-9-17-21-17z"/>', '#30d158'],
    ['GPS', '#bfe8a8', '#7fc6f2', '<path d="M0 40L60 14v12L0 52z" fill="#fff"/><path fill="#007aff" d="M30 10l13 34-13-7-13 7z"/>', '#0a84ff'],
    ['Kontak', '#d9d9de', '#98989f', '<circle cx="30" cy="23" r="11" fill="#fff"/><path d="M10 52c2-23 38-23 40 0z"/>', '#0a84ff'],
    ['Harga Pasar', '#1c1c1e', '#000', '<path d="M8 43l13-14 9 8 22-22" fill="none" stroke="#30d158" stroke-width="4"/>', '#30d158'],
    ['Yellow Page', '#ffe566', '#f0b400', '<path d="M15 10h30v40H15z"/><path d="M9 19h8M9 30h8M9 41h8" fill="none" stroke="#fff" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>', '#ff9f0a'],
    ['Musik', '#fb5b74', '#fa233b', '<path d="M23 16l24-5v30a7 6 0 1 1-4-5V21l-16 3v22a7 6 0 1 1-4-5z"/>', '#ff375f'],
    ['Arena', '#ff6482', '#a4133c', '<circle cx="30" cy="30" r="15" fill="none" stroke="#fff" stroke-width="4"/><path d="M30 9v13M30 38v13M9 30h13M38 30h13" fill="none" stroke="#fff" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>', '#ff375f'],
    ['Race', '#8e8cff', '#3634a3', '<path d="M16 50V11" fill="none" stroke="#fff" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/><path d="M18 12h28l-6 10 6 10H18z"/>', '#5e5ce6'],
    ['Kamera', '#e5e5ea', '#8e8e93', '<path fill="#1c1c1e" d="M9 18h11l4-6h12l4 6h11v29H9z"/><circle cx="30" cy="32" r="10" fill="#d1d1d6"/><circle cx="30" cy="32" r="6" fill="#1c1c1e"/>', '#ffd60a'],
    ['Gallery', '#7cc8ff', '#e8f6ff', '<circle cx="43" cy="17" r="7" fill="#ffcc00"/><path fill="#34c759" d="M0 50l20-23 14 16 9-8 17 17v8H0z"/>', '#0a84ff'],
    ['YouTube', '#48484a', '#1c1c1e', '<rect x="10" y="15" width="40" height="30" rx="4" fill="none" stroke="#fff" stroke-width="4"/><path fill="#fff" d="M25 22l13 8-13 8z"/>', '#ff453a']
  ];
  function icon(el, app) {
    el.style.setProperty('--a', app[1]);
    el.style.setProperty('--b', app[2]);
    el.innerHTML = '<svg viewBox="0 0 60 60">' + app[3] + '</svg>';
  }
  function launch(id) {
    if (busy) return;
    closeFolder(true);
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
    // Vehicle, Kamera, Gallery, WhatsApp, dan Kontak punya layar sendiri
    if ([2, 4, 5, 6, 7, 9, 10, 12, 15, 16, 17].indexOf(id) < 0) {
      Phone.app.theme(APPS[id][4]);
      $('appview').hidden = false;
    }
    busy = setTimeout(function () { busy = null; Phone.emit('phone:app', id); }, 250);
  }
  // susunan: { hidden: [id], dock: [item], pages: [[16 slot]] }, item = id aplikasi atau folder { k, n, a: [id] }
  function key(it) { return typeof it === 'number' ? 'a' + it : 'f' + it.k; }
  function empty() { var p = []; while (p.length < PER_PAGE) p.push(null); return p; }
  function folder(name, apps) { return { k: ++uid, n: name, a: apps }; }
  function copy(it) { return it && typeof it === 'object' ? { k: it.k, n: it.n, a: it.a.slice() } : it; }
  function clone(st) { return { hidden: st.hidden.slice(), dock: st.dock.map(copy), pages: st.pages.map(function (p) { return p.map(copy); }) }; }
  function items(st) { return st.pages.reduce(function (all, p) { return all.concat(p); }, st.dock.slice()).filter(function (it) { return it !== null; }); }
  function find(st, k) { return items(st).filter(function (it) { return key(it) === k; })[0]; }
  function place(st, it, from) {
    for (var n = 0; n <= st.pages.length; n++) {
      var p = (from + n) % (st.pages.length + 1);
      if (p === st.pages.length) continue;
      var i = st.pages[p].indexOf(null);
      if (i >= 0) { st.pages[p][i] = it; return p; }
    }
    st.pages.push(empty());
    st.pages[st.pages.length - 1][0] = it;
    return st.pages.length - 1;
  }
  // lepas item dari susunan, kembalikan posisi asalnya
  function take(st, k) {
    var found = null;
    st.dock.forEach(function (it, i) { if (!found && key(it) === k) found = { zone: 'dock', index: i }; });
    if (found) { st.dock.splice(found.index, 1); return found; }
    st.pages.forEach(function (p, n) { p.forEach(function (it, i) { if (it !== null && key(it) === k) { p[i] = null; found = { zone: n, index: i }; } }); });
    if (found) return found;
    items(st).forEach(function (f) {
      var i = typeof f === 'object' ? f.a.indexOf(Number(k.slice(1))) : -1;
      if (i < 0) return;
      f.a.splice(i, 1);
      found = { zone: 'folder', folder: f.k, index: i };
      if (!f.a.length) take(st, key(f));
    });
    return found;
  }
  function compact(st) {
    st.pages = st.pages.filter(function (p) { return p.some(function (it) { return it !== null; }); });
    if (!st.pages.length) st.pages.push(empty());
  }

  // format simpan: 1|tersembunyi|dock|halaman1|... ; slot dipisah koma, folder = nama:1.2.3
  function pack() {
    function slot(it) { return it === null ? '' : typeof it === 'number' ? it : it.n + ':' + it.a.join('.'); }
    return ['1', S.hidden.join('.'), S.dock.map(slot).join(',')].concat(S.pages.map(function (p) { return p.map(slot).join(',').replace(/,+$/, ''); })).join('|');
  }
  function cleanName(n) { return String(n).replace(/[^A-Za-z0-9 &-]/g, '').slice(0, NAME_MAX); }
  function unpack(text) {
    var part = String(text).split('|'), used = {}, st = { hidden: [], dock: [], pages: [] };
    function app(v) {
      var id = Number(v);
      if (v === '' || !APPS[id] || used[id]) return null;
      used[id] = 1;
      return id;
    }
    function item(v) {
      var c = v.indexOf(':');
      if (c < 0) return app(v);
      var apps = v.slice(c + 1).split('.').map(app).filter(function (id) { return id !== null; }).slice(0, FOLDER_MAX);
      return apps.length ? folder(cleanName(v.slice(0, c)), apps) : null;
    }
    if (part[0] !== '1') return null;
    st.hidden = String(part[1] || '').split('.').map(app).filter(function (id) { return id !== null; });
    st.dock = String(part[2] || '').split(',').map(item).filter(function (it) { return it !== null; }).slice(0, DOCK_MAX);
    part.slice(3, 3 + MAX_PAGE).forEach(function (line) {
      var p = empty();
      line.split(',').slice(0, PER_PAGE).forEach(function (v, i) { p[i] = item(v); });
      st.pages.push(p);
    });
    // aplikasi yang belum tercatat tetap muncul
    APPS.forEach(function (a, id) { if (!used[id]) place(st, id, 0); });
    compact(st);
    return st;
  }
  function defaults() {
    var st = { hidden: [], dock: DOCK.slice(), pages: [] };
    APPS.forEach(function (a, id) { if (DOCK.indexOf(id) < 0 && FOLDER.indexOf(id) < 0) place(st, id, 0); });
    place(st, folder('Hiburan', FOLDER.slice()), 0);
    return st;
  }
  function save() { Phone.emit('phone:layout', pack()); }
  function commit(st) { compact(st); S = st; save(); }

  function still() { return $('screen').classList.contains('still'); }
  function zoomed() { var s = $('screen'); return s.getBoundingClientRect().width / s.offsetWidth || 1; }
  function animate(el, frames, ms) {
    if (still() || !el.animate) return null;
    return el.animate(frames, { duration: ms || 260, easing: 'cubic-bezier(.32,.72,0,1)' });
  }
  // gambar ulang lalu geser tiap ikon dari posisi lamanya
  function flip(draw, extra) {
    var old = {}, k = zoomed();
    Phone.all('#home .app[data-k]').forEach(function (e) { old[e.getAttribute('data-k')] = e.getBoundingClientRect(); });
    if (extra) old[extra.k] = extra.rect;
    draw();
    Phone.all('#home .app[data-k]').forEach(function (e) {
      var o = old[e.getAttribute('data-k')];
      if (!o) return;
      var r = e.getBoundingClientRect(), dx = (o.left + o.width / 2 - r.left - r.width / 2) / k, dy = (o.top - r.top) / k;
      if (Math.abs(dx) > 1 || Math.abs(dy) > 1) animate(e, [{ translate: dx + 'px ' + dy + 'px' }, { translate: '0px 0px' }]);
    });
  }

  function button(it, parent) {
    var b = Phone.el('button', 'app', parent), i = Phone.el('div', 'icon', b), app = typeof it === 'number', name = app ? APPS[it][0] : it.n;
    b.setAttribute('data-k', key(it));
    if (app) icon(i, APPS[it]);
    else {
      b.classList.add('folder');
      it.a.forEach(function (id) { icon(Phone.el('div', 'icon', i), APPS[id]); });
    }
    Phone.el('span', '', b, name);
    if (drag && drag.k === key(it)) b.classList.add('ghosted');
    if (drag && drag.merge === key(it)) b.classList.add('merge');
    if (edit && app) Phone.el('i', 'del', b, '\u2212').onclick = function (e) { e.stopPropagation(); remove(it); };
    b.onclick = function () {
      if (!app) openFolder(it.k);
      else if (!edit) launch(it);
    };
    return b;
  }
  function render() {
    var st = drag ? drag.view : S, track = $('track'), dock = $('dock'), dots = $('dots');
    var count = st.pages.length, last = st.pages[count - 1];
    if (edit && count < MAX_PAGE && last.some(function (it) { return it !== null; })) count++;
    track.textContent = ''; dock.textContent = ''; dots.textContent = '';
    for (var n = 0; n < count; n++) {
      var p = Phone.el('div', 'page', track);
      (st.pages[n] || empty()).forEach(function (it) {
        var slot = Phone.el('div', 'slot', p);
        if (it !== null) button(it, slot);
      });
      Phone.el('i', '', dots).onclick = page.bind(null, n);
    }
    st.dock.forEach(function (it) { button(it, dock); });
    dots.style.visibility = count < 2 ? 'hidden' : '';
    page(current);
    fillFolder();
  }

  function fillFolder() {
    var box = $('folder'), st = drag ? drag.view : S;
    if (!box || !open) return;
    var f = find(st, 'f' + open), grid = box.lastChild;
    grid.textContent = '';
    if (f) f.a.forEach(function (id) { button(id, grid); });
  }
  function overlay() {
    var f = Phone.el('div', '', $('home'));
    f.id = 'folder';
    f.onclick = function (e) { if (e.target === f) closeFolder(); };
    return f;
  }
  // titik ikon folder di layar, asal animasi buka / tutup
  function origin(k, box) {
    var e = document.querySelector('#home .app[data-k="f' + k + '"] .icon');
    if (!e) return 'scale(.2)';
    var a = e.getBoundingClientRect(), b = box.getBoundingClientRect(), z = zoomed();
    return 'translate(' + (a.left + a.width / 2 - b.left - b.width / 2) / z + 'px,' + (a.top + a.height / 2 - b.top - b.height / 2) / z + 'px) scale(.2)';
  }
  function openFolder(k) {
    closeFolder(true);
    var data = find(S, 'f' + k);
    if (!data) return;
    var f = overlay(), name = Phone.el('input', 'folderName', f);
    Phone.el('div', '', f);
    open = k;
    name.value = data.n; name.maxLength = NAME_MAX; name.placeholder = 'Folder'; name.spellcheck = false;
    name.oninput = function () { var v = cleanName(name.value); if (v !== name.value) name.value = v; };
    name.onkeydown = function (e) { if (e.key === 'Enter') name.blur(); };
    name.onchange = rename;
    fillFolder();
    animate(f, [{ transform: origin(k, f), opacity: 0 }, { transform: 'none', opacity: 1 }], 320);
  }
  function rename() {
    var box = $('folder'), data = open && find(S, 'f' + open);
    if (!data) return;
    var v = cleanName(box.firstChild.value).trim() || 'Folder';
    if (v === data.n) return;
    data.n = v;
    save();
    var label = document.querySelector('#home .app[data-k="f' + open + '"] span');
    if (label) label.textContent = v;
  }
  function closeFolder(instant) {
    var f = $('folder');
    if (!f) return;
    rename();
    var k = open;
    open = 0;
    f.removeAttribute('id');
    var a = !instant && animate(f, [{ transform: 'none', opacity: 1 }, { transform: origin(k, f), opacity: 0 }], 240);
    if (!a) return f.remove();
    f.className = 'folderOut';
    a.onfinish = function () { f.remove(); };
  }

  function remove(id) {
    Phone.alert('Hapus "' + APPS[id][0] + '"?', 'Ikon dihapus dari Layar Utama. Aplikasi dan datanya tetap ada, dan bisa ditambahkan lagi lewat tombol +.', [{ label: 'Batal' }, { label: 'Hapus', kind: 'danger', run: function () {
      var st = clone(S);
      if (!take(st, 'a' + id)) return;
      st.hidden.push(id);
      commit(st);
      flip(render);
      if (open && !find(S, 'f' + open)) closeFolder(true);
    } }]);
  }
  function library() {
    closeFolder(true);
    var f = overlay(), title = Phone.el('h3', '', f, 'Tambah Aplikasi'), grid = Phone.el('div', 'library', f);
    if (!S.hidden.length) title.textContent = 'Semua aplikasi sudah terpasang';
    S.hidden.forEach(function (id) {
      var b = Phone.el('button', 'app', grid);
      icon(Phone.el('div', 'icon', b), APPS[id]);
      Phone.el('span', '', b, APPS[id][0]);
      b.onclick = function () {
        var st = clone(S);
        st.hidden.splice(st.hidden.indexOf(id), 1);
        var p = place(st, id, Math.min(current, st.pages.length - 1));
        commit(st);
        closeFolder(true);
        current = p;
        render();
      };
    });
  }

  function setEdit(on) {
    if (edit === on) return;
    edit = on;
    $('home').classList.toggle('editing', on);
    $('editBar').hidden = !on;
    render();
  }

  function inside(e, r) { return e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom; }
  function onIcon(e, el) {
    var r = el.querySelector('.icon').getBoundingClientRect();
    return Math.hypot(e.clientX - r.left - r.width / 2, e.clientY - r.top - r.height / 2) < 22 * zoomed();
  }
  function canMerge(k) {
    var t = find(drag.view, k);
    return typeof drag.item === 'number' && t !== undefined && k !== drag.k && (typeof t === 'number' || t.a.length < FOLDER_MAX);
  }
  // tujuan drop di bawah kursor
  function target(e) {
    if (open) {
      var grid = $('folder').lastChild, r = grid.getBoundingClientRect(), z = zoomed();
      var col = Math.max(0, Math.min(2, Math.floor((e.clientX - r.left) / (r.width / 3))));
      var row = Math.max(0, Math.floor((e.clientY - r.top - 24 * z) / (99 * z)));
      return { zone: 'folder', index: row * 3 + col };
    }
    var dock = $('dock'), d = dock.getBoundingClientRect(), i, el;
    if (inside(e, d)) {
      var full = drag.base.dock.length >= DOCK_MAX;
      var n = full ? DOCK_MAX : drag.base.dock.length + 1;
      i = Math.max(0, Math.min(n - 1, Math.floor((e.clientX - d.left) / (d.width / n))));
      el = Array.prototype.filter.call(dock.children, function (c) { return onIcon(e, c); })[0];
      return { zone: 'dock', index: i, merge: el && canMerge(el.getAttribute('data-k')) ? el.getAttribute('data-k') : null };
    }
    var area = $('pages').getBoundingClientRect();
    // tepi kiri / kanan tetap dihitung agar bisa dilepas setelah pindah halaman
    if (e.clientY < area.top || e.clientY > area.bottom) return null;
    var slots = $('track').children[current].children, best = Infinity;
    Array.prototype.forEach.call(slots, function (slot, n) {
      var s = slot.getBoundingClientRect(), far = Math.hypot(e.clientX - s.left - s.width / 2, e.clientY - s.top - s.height / 2);
      if (far < best) { best = far; i = n; }
    });
    el = slots[i].firstChild;
    return { zone: current, index: i, merge: el && onIcon(e, el) && canMerge(el.getAttribute('data-k')) ? el.getAttribute('data-k') : null };
  }
  // susunan jika item dijatuhkan di t; ikon lain bergeser, halaman / dock penuh = tukar tempat
  function moved(t) {
    var st = clone(drag.base), it = copy(drag.item), from = drag.from, out = null;
    if (t.zone === 'folder') {
      var f = find(st, 'f' + open);
      if (!f) return clone(S);
      f.a.splice(Math.min(t.index, f.a.length), 0, it);
      return st;
    }
    if (t.zone === 'dock') {
      if (st.dock.length < DOCK_MAX) st.dock.splice(t.index, 0, it);
      else { out = st.dock[t.index]; st.dock[t.index] = it; }
    } else {
      while (st.pages.length <= t.zone) st.pages.push(empty());
      var p = st.pages[t.zone], i = t.index, free = -1, n;
      for (n = i; n < PER_PAGE && free < 0; n++) if (p[n] === null) free = n;
      for (n = i - 1; n >= 0 && free < 0; n--) if (p[n] === null) free = n;
      if (free < 0) out = p[i];
      else if (free > i) for (n = free; n > i; n--) p[n] = p[n - 1];
      else for (n = free; n < i; n++) p[n] = p[n + 1];
      p[i] = it;
    }
    if (out !== null) {
      if (from.zone === 'dock') st.dock.splice(from.index, 0, out);
      else if (from.zone !== 'folder' && st.pages[from.zone][from.index] === null) st.pages[from.zone][from.index] = out;
      else place(st, out, current);
    }
    return st;
  }
  function merged(k) {
    var st = clone(drag.view), made;
    take(st, drag.k);
    var t = find(st, k);
    if (typeof t === 'object') { t.a.push(drag.item); made = t; }
    else {
      made = folder('Folder', [t, drag.item]);
      st.dock = st.dock.map(function (it) { return it === t ? made : it; });
      st.pages = st.pages.map(function (p) { return p.map(function (it) { return it === t ? made : it; }); });
    }
    return { st: st, folder: made.k, fresh: typeof t === 'number' };
  }

  function lift(e) {
    var el = press.el, k = el.getAttribute('data-k'), r = el.getBoundingClientRect(), z = zoomed();
    clearTimeout(press.timer);
    press = null;
    swallow = true;
    setEdit(true);
    var base = clone(S), from = take(base, k);
    if (!from) return;
    var item = k.charAt(0) === 'a' ? Number(k.slice(1)) : copy(find(S, k));
    var ghost = document.querySelector('#home .app[data-k="' + k + '"]').cloneNode(true);
    ghost.classList.add('dragging');
    ghost.classList.remove('ghosted');
    ghost.style.width = r.width / z + 'px';
    $('screen').appendChild(ghost);
    drag = { k: k, item: item, base: base, from: from, view: clone(S), ghost: ghost, dx: 29, dy: 29, wait: null, hover: '', merge: null, edge: 0 };
    follow(e);
    render();
  }
  function follow(e) {
    var r = $('screen').getBoundingClientRect(), z = zoomed();
    drag.ghost.style.left = (e.clientX - r.left) / z - drag.ghost.offsetWidth / 2 + 'px';
    drag.ghost.style.top = (e.clientY - r.top) / z - drag.dy + 'px';
  }
  function stopWait() { clearTimeout(drag.wait); drag.wait = null; drag.hover = ''; }
  function hover(e) {
    follow(e);
    drag.last = e;
    // keluar dari panel folder = lanjut di Layar Utama
    if (open && !inside(e, $('folder').lastChild.getBoundingClientRect())) {
      stopWait();
      closeFolder();
      drag.view = clone(drag.base);
      return flip(render);
    }
    var r = $('screen').getBoundingClientRect(), z = zoomed();
    var side = open ? 0 : e.clientX < r.left + 26 * z ? -1 : e.clientX > r.right - 26 * z ? 1 : 0;
    if (side) {
      stopWait();
      if (!drag.edge) drag.edge = setTimeout(function () { drag.edge = 0; page(current + side); hover(drag.last); }, 650);
      return;
    }
    clearTimeout(drag.edge); drag.edge = 0;
    var t = target(e), id = t ? t.zone + ':' + t.index + ':' + t.merge : '';
    if (id === drag.hover) return;
    stopWait();
    drag.hover = id;
    if (drag.merge && (!t || t.merge !== drag.merge)) { drag.merge = null; Phone.all('#home .app.merge').forEach(function (b) { b.classList.remove('merge'); }); }
    if (!t) return;
    drag.wait = setTimeout(function () {
      if (t.merge) {
        drag.merge = t.merge;
        var el = document.querySelector('#home .app[data-k="' + t.merge + '"]');
        if (el) el.classList.add('merge');
        return;
      }
      drag.view = moved(t);
      flip(render);
    }, t.merge ? 120 : 220);
  }
  function drop(e) {
    var t = e ? target(e) : null, ghost = { k: drag.k, rect: drag.ghost.getBoundingClientRect() }, made = null, st;
    stopWait();
    clearTimeout(drag.edge);
    if (t && t.merge) { made = merged(t.merge); st = made.st; }
    else st = t ? moved(t) : drag.view;
    // susunan tanpa item (belum punya tujuan) = batal
    if (!find(st, drag.k) && !made && !items(st).some(function (f) { return typeof f === 'object' && f.a.indexOf(drag.item) >= 0; })) st = S;
    drag.ghost.remove();
    drag = null;
    commit(st);
    flip(render, ghost);
    if (!made) return;
    var el = document.querySelector('#home .app[data-k="f' + made.folder + '"] .icon');
    if (el) animate(el, [{ scale: '1.35' }, { scale: '1' }], 300);
    if (made.fresh) openFolder(made.folder);
  }
  function cancel() {
    if (press) { clearTimeout(press.timer); press = null; }
    if (!drag) return;
    stopWait();
    clearTimeout(drag.edge);
    drag.ghost.remove();
    drag = null;
    render();
  }

  $('screen').addEventListener('pointerdown', function (e) {
    swallow = false;
    if (drag || e.button || !loaded || !e.target.closest('#home') || e.target.closest('#editBar, .del, input, #folder .library')) return;
    var el = e.target.closest('.app[data-k]');
    if (!el && (edit || !e.target.closest('#pages'))) return;
    press = { clientX: e.clientX, clientY: e.clientY, el: el };
    press.timer = setTimeout(function () {
      if (press.el) return lift(press);
      press = null;
      swallow = true;
      setEdit(true);
    }, edit ? 250 : 500);
  }, true);
  window.addEventListener('pointermove', function (e) {
    if (drag) return hover(e);
    if (!press || Math.hypot(e.clientX - press.clientX, e.clientY - press.clientY) < 8) return;
    if (edit && press.el) { lift(e); if (drag) hover(e); return; }
    clearTimeout(press.timer);
    press = null;
  });
  function release(e) {
    if (press) { clearTimeout(press.timer); press = null; }
    if (drag) drop(e.type === 'pointerup' ? e : null);
  }
  window.addEventListener('pointerup', release);
  window.addEventListener('pointercancel', release);
  $('screen').addEventListener('click', function (e) { if (swallow) { e.stopPropagation(); swallow = false; } }, true);
  $('screen').addEventListener('dragstart', function (e) { e.preventDefault(); });

  function page(n) {
    var count = $('track').children.length;
    current = Math.max(0, Math.min(count - 1, n));
    $('track').style.transform = 'translateX(' + (-100 * current) + '%)';
    Phone.all('#dots i').forEach(function (d, i) { d.className = i === current ? 'on' : ''; });
  }
  var bar = Phone.el('div', '', $('home'));
  bar.id = 'editBar'; bar.hidden = true;
  Phone.el('button', '', bar, '+').onclick = library;
  Phone.el('button', '', bar, 'Selesai').onclick = function () { closeFolder(); setEdit(false); };
  S = defaults();
  render();
  Phone.on('phone:layout', function (text) {
    cancel();
    closeFolder(true);
    S = unpack(text) || defaults();
    loaded = true;
    render();
  });
  $('lockCam').onclick = function () { Phone.launch(15); };
  $('pages').addEventListener('wheel', function (e) { page(current + (e.deltaY > 0 ? 1 : -1)); });
  page(0);
  function stop() { cancel(); closeFolder(true); setEdit(false); }
  Phone.launch = function (id) { Phone.nav.closePanels(); Phone.nav.unlock(); launch(id); };
  return {
    page: page,
    server: server,
    icon: function (parent, id) { icon(Phone.el('div', 'icon', parent), APPS[id]); },
    step: function (d) { page(current + d); },
    dragging: function () { return !!drag; },
    back: function () {
      if ($('folder')) { closeFolder(); return true; }
      if (!edit) return false;
      setEdit(false);
      return true;
    },
    stop: stop,
    reset: function () { stop(); clearTimeout(busy); busy = null; $('appview').hidden = true; }
  };
})();
