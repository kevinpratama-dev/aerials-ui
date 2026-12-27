// Aplikasi Musik. Daftar lagu dan izin putar dari server (app_music_cef.inc); audio diputar elemen <audio> ponsel.
// Satu elemen audio dan satu set listener untuk seumur halaman, jadi tidak menumpuk di memori.
Phone.music = (function () {
  var $ = Phone.$, el = Phone.el;
  var tracks = {}, order = [], lists = [], recent = [], incoming = null, loaded = false, earphone = true, boombox = false, boomboxTrack = 0;
  var open = false, built = false, tab = 'home', stack = [], query = '', ui = {}, watchdog = null;

  var audio = new Audio();
  var P = { ctx: [], seq: [], pos: -1, queue: [], id: 0, label: '', shuffle: false, repeat: 0, token: 0, busy: false, error: '',
    fails: 0, auto: false, counted: 0, byCall: false, byNet: false, seeking: false };
  var askTimer = null, waitTimer = null, stallTimer = null, offTimer = null, netTimer = null, reported = false;

  var IC = {
    play: '<path d="M8 5v14l11-7z"/>', pause: '<path d="M7 5h4v14H7zM13 5h4v14h-4z"/>',
    next: '<path d="M5 5l10 7-10 7zM16 5h3v14h-3z"/>', prev: '<path d="M19 5L9 12l10 7zM5 5h3v14H5z"/>',
    shuffle: '<path class="s" d="M3 7h3c5 0 6 10 11 10h4M3 17h3c2 0 3-1 4-3M14 9c1-1 2-2 3-2h4M18 4l3 3-3 3M18 14l3 3-3 3"/>',
    repeat: '<path class="s" d="M4 12V9a2 2 0 0 1 2-2h13M16 4l3 3-3 3M20 12v3a2 2 0 0 1-2 2H5M8 20l-3-3 3-3"/>',
    heart: '<path class="s" d="M12 20s-8-5-8-11a4.500 4.500 0 0 1 8-2.800A4.500 4.500 0 0 1 20 9c0 6-8 11-8 11z"/>',
    more: '<path d="M4 10.500h3v3H4zM10.500 10.500h3v3h-3zM17 10.500h3v3h-3z"/>', down: '<path class="s" d="M5 9l7 7 7-7"/>',
    queue: '<path class="s" d="M4 7h16M4 12h16M4 17h10"/>', speaker: '<path d="M4 9v6h4l5 4V5L8 9z"/><path class="s" d="M16 9a4 4 0 0 1 0 6"/>',
    home: '<path d="M4 11l8-7 8 7v9h-5v-6H9v6H4z"/>', search: '<path class="s" d="M10.500 4a6.500 6.500 0 1 0 0 13 6.500 6.500 0 0 0 0-13zM15.500 15.500L21 21"/>',
    library: '<path class="s" d="M5 4v16M10 4v16M14 5l5 15"/>'
  };

  function send() { if (Phone.live) cef.emit.apply(cef, arguments); }
  function icon(name) { return '<svg viewBox="0 0 24 24" aria-hidden="true">' + IC[name] + '</svg>'; }
  function button(parent, cls, text, run, label) {
    var b = el('button', cls, parent, text);
    if (label) { b.setAttribute('aria-label', label); b.title = label; }
    if (run) b.onclick = function (e) { e.stopPropagation(); run(e); };
    return b;
  }
  function ibutton(parent, cls, name, label, run) {
    var b = button(parent, cls, undefined, run, label);
    b.innerHTML = icon(name);
    return b;
  }
  function clock(s) {
    if (!isFinite(s) || s <= 0) return '--:--';
    s = Math.floor(s);
    return Math.floor(s / 60) + ':' + (s % 60 < 10 ? '0' : '') + s % 60;
  }
  function all() { return order.map(function (id) { return tracks[id]; }); }
  function exists(id) { return !!tracks[id]; }
  function group(key) {
    var map = {}, out = [];
    all().forEach(function (t) {
      var name = t[key];
      if (!name) return;
      var k = name.toLowerCase();
      if (!map[k]) { map[k] = { name: name, ids: [], artist: t.artist }; out.push(map[k]); }
      map[k].ids.push(t.id);
    });
    return out.sort(function (a, b) { return a.name.localeCompare(b.name); });
  }
  function idsOf(key, name) { return all().filter(function (t) { return t[key].toLowerCase() === String(name).toLowerCase(); }).map(function (t) { return t.id; }); }
  function liked() { return all().filter(function (t) { return t.liked; }).map(function (t) { return t.id; }); }

  // cover asli bila ada; selain itu gradasi buatan sendiri dengan inisial
  function cover(parent, name, url, cls) {
    var h = 0, s = String(name || '?');
    for (var i = 0; i < s.length; i++) h = (h * 37 + s.charCodeAt(i)) % 360;
    var box = el('i', 'muCover ' + (cls || ''), parent, s.charAt(0).toUpperCase());
    box.style.background = 'linear-gradient(135deg,hsl(' + h + ',60%,52%),hsl(' + (h + 50) % 360 + ',55%,24%))';
    if (url) {
      var img = el('img', '', box);
      img.alt = '';
      img.loading = 'lazy';
      img.onerror = function () { img.remove(); };
      img.src = url;
    }
    return box;
  }
  function coverOf(ids) { var t = ids.map(function (i) { return tracks[i]; }).filter(function (t) { return t && t.cover; })[0]; return t ? t.cover : ''; }

  /* ================= pemutar ================= */

  function report(on) {
    clearTimeout(offTimer);
    offTimer = null;
    if (on) { if (!reported) { reported = true; send('mus:state', 1); } return; }
    // jeda pendek supaya pergantian lagu tidak terbaca "berhenti"
    if (reported) offTimer = setTimeout(function () { reported = false; send('mus:state', 0); }, 1500);
  }
  function release() {
    clearTimeout(askTimer); clearTimeout(waitTimer); clearTimeout(stallTimer);
    if (audio.getAttribute('src')) { audio.pause(); audio.removeAttribute('src'); audio.load(); }
  }
  function fail(message) {
    release();
    P.busy = false;
    P.error = message;
    report(false);
    Phone.toast(message);
    refresh();
    // saat pergantian otomatis, lewati lagu rusak (dibatasi agar tidak berputar terus)
    if (P.auto && ++P.fails < 3) askTimer = setTimeout(function () { next(true); }, 1500);
  }
  function load(id, auto) {
    if (!exists(id)) return;
    release();
    P.id = id; P.error = ''; P.busy = true; P.auto = !!auto; P.byNet = P.byCall = false;
    var token = ++P.token;
    animate();
    refresh();
    // tekan Next berkali-kali hanya meminta lagu terakhir
    askTimer = setTimeout(function () {
      send('mus:play', id, token);
      waitTimer = setTimeout(function () { fail('Server tidak merespons'); }, 8000);
    }, 320);
    if (!netTimer) netTimer = setInterval(watchNet, 1000);
  }
  function start() {
    var run = audio.play();
    if (run && run.catch) run.catch(function (e) {
      if (e.name === 'NotAllowedError') { P.busy = false; Phone.toast('Tekan tombol putar untuk memulai'); refresh(); }
    });
  }
  function arrange(first) {
    var seq = P.ctx.map(function (_, i) { return i; });
    if (P.shuffle) {
      seq.splice(first, 1);
      for (var i = seq.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)), v = seq[i]; seq[i] = seq[j]; seq[j] = v; }
      seq.unshift(first);
      P.pos = 0;
    } else P.pos = first;
    P.seq = seq;
  }
  function playFrom(ids, index, label) {
    if (!earphone) return Phone.toast('Kamu membutuhkan Earphone');
    if (!ids.length) return;
    P.ctx = ids.slice();
    P.label = label;
    P.fails = 0;
    arrange(index);
    load(ids[index]);
  }
  function next(auto) {
    while (P.queue.length) {
      var q = P.queue.shift();
      if (exists(q)) return load(q, auto);
    }
    for (var i = P.pos + 1; i < P.seq.length; i++) if (exists(P.ctx[P.seq[i]])) { P.pos = i; return load(P.ctx[P.seq[i]], auto); }
    if (P.repeat === 1 && P.seq.length) {
      arrange(P.shuffle ? Math.floor(Math.random() * P.ctx.length) : 0);
      if (exists(P.ctx[P.seq[P.pos]])) return load(P.ctx[P.seq[P.pos]], auto);
    }
    // akhir antrean
    if (auto) { release(); report(false); refresh(); } else Phone.toast('Ini lagu terakhir');
  }
  function prev() {
    if (audio.getAttribute('src') && audio.currentTime > 3) { audio.currentTime = 0; return; }
    for (var i = P.pos - 1; i >= 0; i--) if (exists(P.ctx[P.seq[i]])) { P.pos = i; return load(P.ctx[P.seq[i]]); }
    if (audio.getAttribute('src')) audio.currentTime = 0;
  }
  function toggle() {
    if (!P.id || P.busy && !audio.getAttribute('src')) return;
    if (!earphone) return Phone.toast('Kamu membutuhkan Earphone');
    if (P.error || !audio.getAttribute('src')) return load(P.id);
    P.byNet = P.byCall = false;
    if (audio.paused) start(); else audio.pause();
  }
  function stop(message) {
    release();
    clearInterval(netTimer); netTimer = null;
    P.id = 0; P.busy = false; P.error = ''; P.queue = []; P.ctx = []; P.seq = []; P.token++;
    clearTimeout(offTimer);
    if (reported) send('mus:state', 0);
    reported = false;
    if (message) Phone.toast(message);
    if (ui.now) ui.now.classList.remove('open');
    refresh();
  }
  function watchNet() {
    if (!Phone.net) return;
    if (!Phone.net.online() && !audio.paused) { audio.pause(); P.byNet = true; Phone.toast('Koneksi terputus, musik dijeda'); }
    else if (Phone.net.online() && P.byNet) { P.byNet = false; start(); }
  }
  function interrupt(call) {
    if (call && P.id && !audio.paused) { P.byCall = true; audio.pause(); }
    else if (!call && P.byCall) { P.byCall = false; start(); }
  }

  audio.addEventListener('playing', function () {
    clearTimeout(stallTimer);
    P.busy = false; P.error = ''; P.fails = 0;
    report(true);
    if (P.counted !== P.token) {
      P.counted = P.token;
      var d = isFinite(audio.duration) ? Math.round(audio.duration) : 0, t = tracks[P.id];
      if (t) { t.plays++; if (d) t.duration = d; recent = [P.id].concat(recent.filter(function (i) { return i !== P.id; })).slice(0, 10); }
      send('mus:started', P.id, d);
    }
    refresh();
  });
  audio.addEventListener('pause', function () { report(false); refresh(); });
  audio.addEventListener('waiting', function () {
    if (!audio.getAttribute('src')) return;
    P.busy = true;
    clearTimeout(stallTimer);
    stallTimer = setTimeout(function () { fail('Koneksi ke lagu terputus'); }, 15000);
    refresh();
  });
  audio.addEventListener('error', function () {
    if (audio.getAttribute('src')) fail('Gagal memuat lagu. Link rusak, kedaluwarsa, atau format tidak didukung.');
  });
  audio.addEventListener('ended', function () {
    if (P.repeat === 2) { audio.currentTime = 0; return start(); }
    next(true);
  });
  audio.addEventListener('timeupdate', progress);
  audio.addEventListener('durationchange', progress);
  try { var v = parseFloat(localStorage.getItem('muVolume')); if (v >= 0 && v <= 1) audio.volume = v; } catch (e) { }

  /* ================= data server ================= */

  function reload() {
    send('mus:open', 0);
    clearTimeout(watchdog);
    watchdog = setTimeout(function () {
      if (loaded || !open) return;
      ui.body.textContent = '';
      var box = el('div', 'muEmpty', ui.body);
      el('b', '', box, 'Pustaka gagal dimuat');
      el('span', '', box, 'Server belum merespons.');
      button(box, 'muPill', 'Coba lagi', reload);
    }, 9000);
  }
  Phone.on('mus:begin', function (hasEar, hasBox) {
    incoming = { tracks: {}, order: [], lists: [], recent: [] };
    earphone = !!Number(hasEar);
    boombox = !!Number(hasBox);
  });
  Phone.on('mus:track', function (id, title, artist, album, url, duration, plays, flags) {
    if (!incoming) return;
    id = Number(id); flags = Number(flags);
    incoming.tracks[id] = { id: id, title: String(title), artist: String(artist), album: album === '-' ? '' : String(album), cover: url === '-' ? '' : String(url),
      duration: Number(duration), plays: Number(plays), shared: !!(flags & 1), own: !!(flags & 2), liked: !!(flags & 4) };
    incoming.order.push(id);
  });
  Phone.on('mus:list', function (id, name, track) {
    if (!incoming) return;
    id = Number(id);
    var list = incoming.lists.filter(function (l) { return l.id === id; })[0];
    if (!list) { list = { id: id, name: String(name), ids: [] }; incoming.lists.push(list); }
    if (Number(track)) list.ids.push(Number(track));
  });
  Phone.on('mus:recent', function (id) { if (incoming) incoming.recent.push(Number(id)); });
  Phone.on('mus:end', function () {
    if (!incoming) return;
    clearTimeout(watchdog);
    tracks = incoming.tracks; order = incoming.order; lists = incoming.lists; recent = incoming.recent;
    incoming = null;
    loaded = true;
    // lagu yang sedang diputar sudah dihapus / ditarik
    if (P.id && !tracks[P.id]) stop('Lagu yang diputar sudah tidak tersedia');
    render();
    refresh();
  });
  Phone.on('mus:src', function (token, id, url) {
    if (Number(token) !== P.token || Number(id) !== P.id) return;
    clearTimeout(waitTimer);
    audio.src = String(url);
    stallTimer = setTimeout(function () { fail('Lagu terlalu lama dimuat'); }, 15000);
    start();
  });
  Phone.on('mus:deny', function (token, message) {
    if (Number(token) !== P.token) return;
    P.auto = false;
    fail(String(message));
  });
  Phone.on('mus:stop', function (message) { stop(String(message)); });
  Phone.on('mus:changed', function () { setTimeout(function () { if (open) reload(); }, 500); });
  Phone.on('mus:boombox', function (id) {
    boomboxTrack = Number(id);
    if (boomboxTrack) { audio.pause(); Phone.toast('Diputar di boombox'); } else Phone.toast('Boombox dimatikan');
    render();
  });

  /* ================= tampilan ================= */

  function build() {
    var root = $('musicapp');
    root.textContent = '';
    ui.head = el('div', 'muTop', root);
    ui.body = el('div', 'muBody', root);
    ui.mini = el('div', 'muMini', root);
    ui.mini.hidden = true;
    ui.mini.onclick = openNow;
    ui.miniInfo = el('div', 'muMiniInfo', ui.mini);
    ui.miniPlay = ibutton(ui.mini, '', 'play', 'Putar', toggle);
    ibutton(ui.mini, '', 'next', 'Berikutnya', function () { next(); });
    ui.miniBar = el('u', '', ui.mini);
    ui.tabs = el('nav', 'muTabs', root);
    [['home', 'Untukmu'], ['search', 'Cari'], ['library', 'Koleksi']].forEach(function (t) {
      var b = ibutton(ui.tabs, '', t[0], t[1], function () { tab = t[0]; stack = []; render(); });
      el('span', '', b, t[1]);
      b.setAttribute('data-tab', t[0]);
    });
    buildNow(root);
    ui.shade = el('div', 'muShade', root);
    ui.shade.hidden = true;
    ui.shade.onclick = function (e) { if (e.target === ui.shade) closeSheet(); };
    built = true;
  }
  function go(view, arg) { closeSheet(); ui.now.classList.remove('open'); stack.push({ view: view, arg: arg }); render(); ui.body.scrollTop = 0; }

  function row(parent, id, ids, label, index) {
    var t = tracks[id];
    if (!t) return;
    var r = el('div', 'muRow', parent);
    r.setAttribute('data-id', id);
    var main = button(r, 'muMain', undefined, function () { playFrom(ids, index, label); });
    main.disabled = !earphone;
    cover(main, t.album || t.title, t.cover);
    var mid = el('div', '', main);
    el('b', '', mid, t.title);
    el('small', '', mid, t.artist + (t.duration ? ' · ' + clock(t.duration) : ''));
    ibutton(r, 'muMore', 'more', 'Opsi lagu', function () { trackMenu(id); });
    if (id === P.id) r.classList.add('on');
  }
  function rows(parent, ids, label, empty) {
    if (!ids.length) { el('p', 'muHint', parent, empty || 'Belum ada lagu.'); return; }
    ids.forEach(function (id, i) { row(parent, id, ids, label, i); });
  }
  function shelf(title, items, round) {
    if (!items.length) return;
    el('h3', '', ui.body, title);
    var box = el('div', 'muShelf', ui.body);
    items.slice(0, 12).forEach(function (it) {
      var b = button(box, 'muTile' + (round ? ' round' : ''), undefined, it.run);
      cover(b, it.name, it.cover);
      el('b', '', b, it.name);
      if (it.sub) el('small', '', b, it.sub);
    });
  }
  function artistItems(list) { return list.map(function (a) { return { name: a.name, cover: coverOf(a.ids), run: function () { go('artist', a.name); } }; }); }
  function albumItems(list) { return list.map(function (a) { return { name: a.name, sub: a.artist, cover: coverOf(a.ids), run: function () { go('album', a.name); } }; }); }
  function trackItems(ids, label) {
    return ids.filter(exists).map(function (id, i, list) {
      var t = tracks[id];
      return { name: t.title, sub: t.artist, cover: t.cover, run: function () { playFrom(list, i, label); } };
    });
  }
  // rekomendasi dari data pemain: artis yang disukai / baru diputar didahulukan, lalu yang paling sering diputar
  function recommended() {
    var taste = {};
    liked().concat(recent).forEach(function (id) { if (tracks[id]) taste[tracks[id].artist.toLowerCase()] = 1; });
    return all().filter(function (t) { return recent.indexOf(t.id) < 0; }).sort(function (a, b) {
      return (taste[b.artist.toLowerCase()] || 0) - (taste[a.artist.toLowerCase()] || 0) || b.plays - a.plays || b.id - a.id;
    }).slice(0, 8).map(function (t) { return t.id; });
  }

  var pages = {
    home: function () {
      var h = new Date().getHours();
      el('h2', '', ui.body, h < 11 ? 'Selamat pagi' : h < 15 ? 'Selamat siang' : h < 19 ? 'Selamat sore' : 'Selamat malam');
      if (!order.length) {
        var box = el('div', 'muEmpty', ui.body);
        el('b', '', box, 'Belum ada lagu');
        el('span', '', box, 'Tambahkan link audio HTTPS milikmu untuk mulai mendengarkan.');
        button(box, 'muPill', 'Tambah lagu', addForm);
        return;
      }
      var quick = recent.filter(exists).slice(0, 6);
      if (quick.length) {
        var grid = el('div', 'muGrid', ui.body);
        quick.forEach(function (id, i) {
          var t = tracks[id], b = button(grid, '', undefined, function () { playFrom(quick, i, 'Baru diputar'); });
          b.disabled = !earphone;
          cover(b, t.album || t.title, t.cover);
          el('b', '', b, t.title);
        });
      }
      shelf('Rekomendasi untukmu', trackItems(recommended(), 'Rekomendasi'));
      shelf('Baru ditambahkan', trackItems(order.slice(0, 12), 'Baru ditambahkan'));
      shelf('Album', albumItems(group('album')));
      shelf('Artis', artistItems(group('artist')), true);
    },
    search: function () {
      el('h2', '', ui.body, 'Cari');
      var input = el('input', 'muSearch', ui.body);
      input.type = 'search'; input.placeholder = 'Lagu, album, artis, atau playlist'; input.maxLength = 40; input.value = query; input.autocomplete = 'off';
      var out = el('div', '', ui.body);
      function results() {
        out.textContent = '';
        var q = query.trim().toLowerCase();
        var has = function (s) { return s.toLowerCase().indexOf(q) >= 0; };
        if (!q) {
          el('h3', '', out, 'Telusuri artis');
          var grid = el('div', 'muBrowse', out);
          group('artist').slice(0, 20).forEach(function (a) {
            var b = button(grid, '', a.name, function () { go('artist', a.name); });
            var h = 0;
            for (var i = 0; i < a.name.length; i++) h = (h * 37 + a.name.charCodeAt(i)) % 360;
            b.style.background = 'hsl(' + h + ',48%,38%)';
          });
          return;
        }
        var songs = all().filter(function (t) { return has(t.title) || has(t.artist) || has(t.album); }).map(function (t) { return t.id; });
        var artists = group('artist').filter(function (a) { return has(a.name); });
        var albums = group('album').filter(function (a) { return has(a.name); });
        var found = lists.filter(function (l) { return has(l.name); });
        if (!songs.length && !artists.length && !albums.length && !found.length) return el('p', 'muHint', out, 'Tidak ditemukan.');
        artists.slice(0, 4).forEach(function (a) { entry(out, a.name, 'Artis', coverOf(a.ids), function () { go('artist', a.name); }, true); });
        albums.slice(0, 4).forEach(function (a) { entry(out, a.name, 'Album · ' + a.artist, coverOf(a.ids), function () { go('album', a.name); }); });
        found.forEach(function (l) { entry(out, l.name, 'Playlist', coverOf(l.ids), function () { go('playlist', l.id); }); });
        rows(out, songs.slice(0, 40), 'Pencarian', ' ');
      }
      input.oninput = function () { query = input.value; results(); };
      results();
    },
    library: function () {
      el('h2', '', ui.body, 'Koleksi');
      var actions = el('div', 'muActions', ui.body);
      button(actions, 'muPill', '+ Tambah lagu', addForm);
      button(actions, 'muPill soft', '+ Playlist', listForm);
      entry(ui.body, 'Lagu Disukai', liked().length + ' lagu', '', function () { go('liked'); });
      entry(ui.body, 'Lagu Saya', all().filter(function (t) { return t.own; }).length + ' lagu', '', function () { go('mine'); });
      lists.forEach(function (l) { entry(ui.body, l.name, 'Playlist · ' + l.ids.filter(exists).length + ' lagu', coverOf(l.ids), function () { go('playlist', l.id); }); });
      shelf('Album', albumItems(group('album')));
      shelf('Artis', artistItems(group('artist')), true);
    },
    artist: function (name) {
      var ids = idsOf('artist', name).sort(function (a, b) { return tracks[b].plays - tracks[a].plays; });
      hero(name, 'Artis · ' + ids.length + ' lagu', coverOf(ids), ids, true);
      el('h3', '', ui.body, 'Populer');
      rows(ui.body, ids, name);
      shelf('Album', albumItems(group('album').filter(function (a) { return a.artist.toLowerCase() === name.toLowerCase(); })));
    },
    album: function (name) {
      var ids = idsOf('album', name).slice().reverse(), first = tracks[ids[0]];
      hero(name, first ? 'Album · ' + first.artist : 'Album', coverOf(ids), ids);
      rows(ui.body, ids, name);
    },
    liked: function () { var ids = liked(); hero('Lagu Disukai', ids.length + ' lagu', '', ids); rows(ui.body, ids, 'Lagu Disukai', 'Tekan ikon hati pada lagu untuk menyimpannya.'); },
    mine: function () {
      var ids = all().filter(function (t) { return t.own; }).map(function (t) { return t.id; });
      hero('Lagu Saya', ids.length + ' lagu', '', ids);
      rows(ui.body, ids, 'Lagu Saya');
    },
    playlist: function (id) {
      var l = lists.filter(function (x) { return x.id === id; })[0];
      if (!l) { stack.pop(); return render(); }
      var ids = l.ids.filter(exists);
      hero(l.name, 'Playlist · ' + ids.length + ' lagu', coverOf(ids), ids);
      rows(ui.body, ids, l.name, 'Tambahkan lagu lewat menu ··· pada sebuah lagu.');
      button(ui.body, 'muPill soft danger', 'Hapus playlist', function () {
        Phone.alert('Hapus playlist?', l.name, [{ label: 'Batal' }, { label: 'Hapus', kind: 'danger', run: function () { stack.pop(); send('mus:listdel', l.id); } }]);
      });
    },
    song: function (id) {
      var t = tracks[id];
      if (!t) { stack.pop(); return render(); }
      hero(t.title, t.artist, t.cover, [id]);
      var sheet = el('div', 'muInfo', ui.body);
      [['Artis', t.artist, function () { go('artist', t.artist); }], ['Album', t.album || '—', t.album ? function () { go('album', t.album); } : null],
        ['Durasi', t.duration ? clock(t.duration) : 'Diketahui setelah diputar'], ['Diputar', t.plays + ' kali'],
        ['Visibilitas', t.shared ? 'Publik' : 'Pribadi'], ['ID lagu', '#' + t.id]].forEach(function (i) {
        var r = i[2] ? button(sheet, '', undefined, i[2]) : el('div', '', sheet);
        el('span', '', r, i[0]);
        el('b', '', r, i[1]);
      });
    }
  };
  function entry(parent, name, sub, url, run, round) {
    var b = button(parent, 'muEntry' + (round ? ' round' : ''), undefined, run);
    cover(b, name, url);
    var mid = el('div', '', b);
    el('b', '', mid, name);
    el('small', '', mid, sub);
  }
  function hero(title, sub, url, ids, round) {
    var box = el('div', 'muHero' + (round ? ' round' : ''), ui.body);
    cover(box, title, url);
    el('h2', '', box, title);
    el('small', '', box, sub);
    var act = el('div', 'muActions', box);
    var play = button(act, 'muPill', 'Putar', function () { playFrom(ids, 0, title); });
    var mix = button(act, 'muPill soft', 'Acak', function () {
      P.shuffle = true;
      playFrom(ids, Math.floor(Math.random() * ids.length), title);
    });
    play.disabled = mix.disabled = !earphone || !ids.length;
  }

  function render() {
    if (!built || !loaded) return;
    var top = stack[stack.length - 1], keep = ui.body.scrollTop;
    ui.head.textContent = '';
    button(ui.head, 'iosBack', top ? 'Kembali' : 'Beranda', function () { if (top) { stack.pop(); render(); } else send('phone:home', 0); });
    ui.body.textContent = '';
    if (!earphone) el('p', 'muBanner', ui.body, 'Butuh Earphone untuk mendengarkan. Beli lalu buka lagi aplikasi ini.');
    if (!audio.canPlayType('audio/mpeg')) el('p', 'muBanner', ui.body, 'Ponsel ini tidak bisa memutar MP3. Gunakan file OGG.');
    if (boomboxTrack && tracks[boomboxTrack]) {
      var b = el('div', 'muBanner', ui.body, 'Boombox: ' + tracks[boomboxTrack].title);
      button(b, '', 'Matikan', function () { send('mus:boombox', 0); });
    }
    if (top) pages[top.view](top.arg); else pages[tab]();
    ui.body.scrollTop = keep;
    Phone.all('#musicapp .muTabs button').forEach(function (b) { b.classList.toggle('on', b.getAttribute('data-tab') === tab); });
  }

  /* ---------------- now playing ---------------- */

  function range(parent, cls, label, max, value) {
    var r = el('input', cls, parent);
    r.type = 'range'; r.min = 0; r.max = max; r.value = value; r.step = 'any';
    r.setAttribute('aria-label', label);
    return r;
  }
  function buildNow(root) {
    ui.now = el('div', 'muNow', root);
    var top = el('div', 'muNowTop', ui.now);
    ibutton(top, '', 'down', 'Tutup', function () { ui.now.classList.remove('open'); });
    ui.from = el('small', '', top);
    ibutton(top, '', 'queue', 'Antrean', queueSheet);
    ui.art = el('div', 'muArt', ui.now);
    var line = el('div', 'muTitleRow', ui.now), names = el('div', '', line);
    ui.title = el('b', '', names);
    ui.artist = button(names, '', '', function () { var t = tracks[P.id]; if (t) go('artist', t.artist); });
    ui.like = ibutton(line, 'muHeart', 'heart', 'Suka', function () { like(P.id); });
    ibutton(line, '', 'more', 'Opsi lagu', function () { trackMenu(P.id); });
    ui.seek = range(ui.now, 'muSeek', 'Posisi lagu', 1, 0);
    ui.seek.oninput = function () { P.seeking = true; ui.at.textContent = clock(ui.seek.value * audio.duration); fill(ui.seek, ui.seek.value); };
    ui.seek.onchange = function () { P.seeking = false; if (isFinite(audio.duration)) audio.currentTime = ui.seek.value * audio.duration; };
    var times = el('div', 'muTimes', ui.now);
    ui.at = el('span', '', times);
    ui.end = el('span', '', times);
    var ctl = el('div', 'muControls', ui.now);
    ui.shuffle = ibutton(ctl, 'muSide', 'shuffle', 'Acak', function () {
      P.shuffle = !P.shuffle;
      if (P.pos >= 0) arrange(P.seq[P.pos]);
      refresh();
    });
    ibutton(ctl, '', 'prev', 'Sebelumnya', prev);
    ui.play = ibutton(ctl, 'muPlay', 'play', 'Putar', toggle);
    ibutton(ctl, '', 'next', 'Berikutnya', function () { next(); });
    ui.repeat = ibutton(ctl, 'muSide', 'repeat', 'Ulangi', function () { P.repeat = (P.repeat + 1) % 3; refresh(); });
    var vol = el('div', 'muVolume', ui.now);
    vol.innerHTML = icon('speaker');
    var slider = range(vol, '', 'Volume', 1, audio.volume);
    fill(slider, audio.volume);
    slider.oninput = function () {
      audio.volume = slider.value;
      fill(slider, slider.value);
      try { localStorage.setItem('muVolume', slider.value); } catch (e) { }
    };
    ui.state = el('p', 'muState', ui.now);
  }
  function fill(input, part) { input.style.setProperty('--p', part * 100 + '%'); }
  function openNow() { ui.now.classList.add('open'); refresh(); }
  function visible() { return built && open && !$('phone').hidden; }
  function animate() {
    if (!visible() || $('screen').classList.contains('still')) return;
    [ui.art, ui.miniInfo].forEach(function (e) {
      if (e.animate) e.animate([{ opacity: 0, transform: 'translateX(24px) scale(.96)' }, { opacity: 1, transform: 'none' }], { duration: 280, easing: 'cubic-bezier(.32,.72,0,1)' });
    });
  }
  function progress() {
    if (!visible()) return;
    var d = audio.duration, ok = audio.getAttribute('src') && isFinite(d) && d > 0, part = ok ? audio.currentTime / d : 0;
    ui.miniBar.style.transform = 'scaleX(' + part + ')';
    ui.seek.disabled = !ok;
    ui.end.textContent = ok ? clock(d) : '--:--';
    if (P.seeking) return;
    ui.seek.value = part;
    fill(ui.seek, part);
    ui.at.textContent = ok ? (audio.currentTime < 1 ? '0:00' : clock(audio.currentTime)) : '--:--';
  }
  // tombol selalu mengikuti status elemen audio yang sebenarnya
  function refresh() {
    if (!built) return;
    var t = tracks[P.id];
    ui.mini.hidden = !t;
    Phone.all('#musicapp .muRow').forEach(function (r) { r.classList.toggle('on', Number(r.getAttribute('data-id')) === P.id); });
    if (!t) return;
    var playing = !audio.paused && !P.busy && !P.error;
    var state = P.error ? P.error : P.busy ? 'Memuat…' : playing ? '' : 'Dijeda';
    var key = P.id + '|' + t.cover;
    if (ui.shown !== key) {
      ui.shown = key;
      ui.art.textContent = '';
      cover(ui.art, t.album || t.title, t.cover);
      ui.miniInfo.textContent = '';
      cover(ui.miniInfo, t.album || t.title, t.cover);
      var mid = el('div', '', ui.miniInfo);
      el('b', '', mid, t.title);
      ui.miniSub = el('small', '', mid);
    }
    ui.miniSub.textContent = P.error ? 'Gagal, ketuk putar untuk coba lagi' : P.busy ? 'Memuat…' : t.artist;
    ui.title.textContent = t.title;
    ui.artist.textContent = t.artist;
    ui.from.textContent = P.label ? 'Diputar dari ' + P.label : 'Sedang diputar';
    ui.state.textContent = state;
    [ui.play, ui.miniPlay].forEach(function (b) {
      var name = playing || P.busy ? 'pause' : 'play';
      b.innerHTML = icon(name);
      b.setAttribute('aria-label', name === 'pause' ? 'Jeda' : 'Putar');
      b.disabled = !earphone || P.busy && !audio.getAttribute('src');
      b.classList.toggle('busy', P.busy);
    });
    ui.like.classList.toggle('on', t.liked);
    ui.shuffle.classList.toggle('on', P.shuffle);
    ui.repeat.classList.toggle('on', !!P.repeat);
    ui.repeat.classList.toggle('one', P.repeat === 2);
    progress();
  }

  /* ---------------- lembar aksi ---------------- */

  function sheet(title) {
    ui.shade.textContent = '';
    ui.shade.hidden = false;
    var box = el('div', 'muSheet', ui.shade);
    el('h3', '', box, title);
    return box;
  }
  function closeSheet() { if (ui.shade) ui.shade.hidden = true; }
  function option(box, text, run, cls) { button(box, 'muOption ' + (cls || ''), text, function () { closeSheet(); run(); }); }
  function like(id) {
    var t = tracks[id];
    if (!t) return;
    t.liked = !t.liked;
    send('mus:like', id, t.liked ? 1 : 0);
    render();
    refresh();
  }
  function trackMenu(id) {
    var t = tracks[id], top = stack[stack.length - 1];
    if (!t) return;
    var box = sheet(t.title);
    if (earphone) option(box, 'Tambah ke antrean', function () {
      if (!P.id) return playFrom([id], 0, 'Antrean');
      P.queue.push(id);
      Phone.toast('Masuk antrean');
    });
    option(box, t.liked ? 'Hapus dari Lagu Disukai' : 'Simpan ke Lagu Disukai', function () { like(id); });
    option(box, 'Tambah ke playlist', function () {
      var pick = sheet('Pilih playlist');
      lists.forEach(function (l) { option(pick, l.name, function () { send('mus:listitem', l.id, id, 1); Phone.toast('Ditambahkan ke ' + l.name); }); });
      option(pick, '+ Playlist baru', listForm);
    });
    if (top && top.view === 'playlist') option(box, 'Keluarkan dari playlist ini', function () { send('mus:listitem', top.arg, id, 0); });
    option(box, 'Detail lagu', function () { go('song', id); });
    option(box, 'Lihat artis', function () { go('artist', t.artist); });
    if (t.album) option(box, 'Lihat album', function () { go('album', t.album); });
    if (boombox) option(box, 'Putar di boombox', function () { send('mus:boombox', id); });
    if (t.own && !t.shared) option(box, 'Hapus lagu', function () {
      Phone.alert('Hapus lagu?', t.title, [{ label: 'Batal' }, { label: 'Hapus', kind: 'danger', run: function () { send('mus:remove', id); } }]);
    }, 'danger');
  }
  function queueSheet() {
    var box = sheet('Antrean');
    function line(id, note, run) {
      var t = tracks[id];
      if (!t) return;
      var b = button(box, 'muOption', t.title + ' · ' + t.artist, run);
      if (note) el('small', '', b, note);
    }
    if (tracks[P.id]) { el('h4', '', box, 'Sedang diputar'); line(P.id); }
    if (P.queue.length) {
      el('h4', '', box, 'Antreanmu');
      P.queue.forEach(function (id, i) { line(id, 'ketuk untuk menghapus', function () { P.queue.splice(i, 1); queueSheet(); }); });
    }
    var later = P.seq.slice(P.pos + 1, P.pos + 21);
    if (later.length) {
      el('h4', '', box, 'Berikutnya dari ' + P.label);
      later.forEach(function (index, i) { line(P.ctx[index], '', function () { closeSheet(); P.pos += i + 1; load(P.ctx[index]); }); });
    } else if (!P.queue.length) el('p', 'muHint', box, 'Tidak ada lagu berikutnya.');
  }
  function form(title, fields, submit) {
    var box = sheet(title), inputs = fields.map(function (f) {
      var i = el('input', 'muSearch', box);
      i.placeholder = f[0]; i.maxLength = f[1]; i.autocomplete = 'off'; i.spellcheck = false;
      return i;
    });
    button(box, 'muPill', 'Simpan', function () {
      // server hanya menerima huruf/angka ASCII
      var values = inputs.map(function (i) { return i.value.replace(/[^\x20-\x7e]/g, '').trim(); });
      if (submit(values)) closeSheet();
    });
    return box;
  }
  function addForm() {
    var box = form('Tambah lagu', [['Judul', 64], ['Artis', 48], ['Album (opsional)', 48], ['Link audio https:// (mp3 / ogg)', 199], ['Link cover https:// (opsional)', 199]], function (v) {
      if (!v[0] || !v[1] || v[3].indexOf('https://') !== 0) { Phone.toast('Isi judul, artis, dan link https://'); return false; }
      send('mus:add', v[0], v[1], v[2] || '-', v[3], v[4] || '-');
      return true;
    });
    el('p', 'muHint', box, 'Gunakan hanya audio yang boleh kamu pakai. Link halaman YouTube atau Spotify tidak bisa diputar.');
  }
  function listForm() {
    form('Playlist baru', [['Nama playlist', 32]], function (v) {
      if (!v[0]) return false;
      send('mus:listnew', v[0]);
      return true;
    });
  }

  function show(on) {
    var root = $('musicapp');
    root.hidden = !on;
    if (on === open) return;
    open = on;
    clearTimeout(watchdog);
    if (!on) return closeSheet();
    if (!built) {
      build();
      Phone.loading(ui.body);
      button(ui.head, 'iosBack', 'Beranda', function () { send('phone:home', 0); });
    }
    reload();
    render();
    refresh();
  }

  return { toggle: show, interrupt: interrupt };
})();
