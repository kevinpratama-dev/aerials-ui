// X: sambutan, masuk, daftar, beranda, cari, notifikasi, profil, utas, komposer.
// Teks dari server selalu masuk lewat textContent.
Phone.x = (function () {
  var $ = Phone.$, el = Phone.el, MAX = 4, LIMIT = 280;
  var NOTE = 'Akun ini hanya berlaku di dalam game. Jangan pakai kata sandi akun asli kamu.';
  var ICON = {
    x: 'M5 4l14 16M19 4L5 20',
    home: 'M3 11l9-8 9 8v10h-6v-6H9v6H3z',
    search: 'M10.500 4a6.500 6.500 0 1 0 0 13 6.500 6.500 0 0 0 0-13zM15.500 15.500L21 21',
    bell: 'M5 16l1.500-3V9a5.500 5.500 0 0 1 11 0v4l1.500 3zM10 19.500a2 2 0 0 0 4 0',
    reply: 'M12 4a8 7.500 0 0 1 0 15h-1l-5 3v-5A8 7.500 0 0 1 11 4z',
    repost: 'M4 9l3-3 3 3M7 6v10a2 2 0 0 0 2 2h4M20 15l-3 3-3-3M17 18V8a2 2 0 0 0-2-2h-4',
    like: 'M12 20S3.500 15 3.500 9a4.500 4.500 0 0 1 8.500-2 4.500 4.500 0 0 1 8.500 2c0 6-8.500 11-8.500 11z',
    mark: 'M6 3h12v18l-6-4-6 4z',
    back: 'M20 12H5M11 5l-7 7 7 7',
    plus: 'M12 5v14M5 12h14',
    more: 'M5 12h.01M12 12h.01M19 12h.01',
    photo: 'M4 4h16v16H4zM4 17l5-5 4 4 3-3 4 4M15.500 8.500h.01',
    user: 'M12 4a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM4 21c1-8 15-8 16 0',
    out: 'M10 4H4v16h6M15 8l4 4-4 4M19 12H9'
  };

  var open = false, seq = 0, waiting = {}, me = null, tab = 'home', homeTab = 0, attach = 0;
  var postSig = '', postKey = '';
  var draft = [], picked = [], sending = false, parent = 0, viewing = [], at = 0;

  // boot (sesi tersimpan) dan post (antrean) tetap diteruskan saat offline; sisanya langsung digagalkan
  function send(name, req) {
    if (!Phone.net.online() && name !== 'x:boot' && name !== 'x:post') {
      if (name !== 'x:act') setTimeout(function () {
        var h = take(req), text = 'Tidak ada koneksi internet.';
        if (h && h.res) h.res(false, text); else if (h && h.fail) h.fail(text);
      }, 0);
      return;
    }
    if (Phone.live) cef.emit.apply(cef, arguments);
  }
  function clean(s) { return Phone.clean(s); }
  function svg(name, host) {
    var i = el('span', name === 'x' ? 'xMark' : '', host);
    if (name !== 'x') i.style.display = 'inline-flex';
    i.innerHTML = '<svg viewBox="0 0 24 24"><path d="' + ICON[name] + '"/></svg>';
    return i;
  }
  function btn(cls, host, text, run) {
    var b = el('button', cls, host, text);
    b.type = 'button';
    if (run) b.onclick = function (e) { e.stopPropagation(); run(b); };
    return b;
  }
  function iconBtn(cls, host, name, run) {
    var b = btn(cls, host, undefined, run);
    svg(name, b);
    return b;
  }
  function avatar(host, name, small) {
    var a = Phone.avatar(host, name);
    a.classList.add('xAv');
    if (small) a.classList.add('small');
    return a;
  }
  function paint(button, source) {
    Phone.gallery.load(source, 0, function (url) { if (url) button.style.backgroundImage = 'url(' + url + ')'; });
  }
  function number(n) { return n >= 1000 ? (n / 1000).toFixed(1).replace('.0', '') + ' rb' : String(n); }
  function ago(sec, date) {
    if (sec < 60) return Math.max(0, sec) + ' dtk';
    if (sec < 3600) return Math.floor(sec / 60) + ' mnt';
    if (sec < 86400) return Math.floor(sec / 3600) + ' j';
    if (sec < 604800) return Math.floor(sec / 86400) + ' hr';
    return String(date).split(',')[0];
  }

  // ---------- permintaan ke server ----------
  // handler: {res, me, prof, item, end, fail}
  function ask(handler) {
    var id = ++seq;
    waiting[id] = handler;
    handler.items = [];
    handler.timer = setTimeout(function () {
      delete waiting[id];
      if (handler.fail) handler.fail('Tidak ada balasan server. Coba lagi.');
    }, 10000);
    return id;
  }
  function take(id, keep) {
    var h = waiting[Number(id)];
    if (!h) return null;
    if (!keep) { clearTimeout(h.timer); delete waiting[Number(id)]; }
    return h;
  }

  // ---------- rangka ----------
  function show(id) {
    ['xSplash', 'xOut', 'xMain'].forEach(function (v) { $(v).hidden = v !== id; });
  }
  function closeOverlays() {
    viewing = [];
    ['xAuth', 'xDrawer', 'xActions', 'xCompose', 'xPicker', 'xLight'].forEach(function (id) { $(id).hidden = true; });
    $('xPages').textContent = '';
  }
  function actions(title, buttons) {
    var wrap = $('xActions');
    wrap.textContent = '';
    wrap.hidden = false;
    var box = el('div', '', wrap);
    if (title) el('p', '', box, title);
    buttons.concat([{ label: 'Batal' }]).forEach(function (b) {
      btn(b.danger ? 'danger' : '', box, b.label, function () { wrap.hidden = true; if (b.run) b.run(); });
    });
    wrap.onclick = function (e) { if (e.target === wrap) wrap.hidden = true; };
  }

  // ---------- belum login ----------
  function welcome() {
    closeOverlays();
    show('xOut');
    var box = $('xOut');
    box.textContent = '';
    svg('x', box);
    el('h1', '', box, 'Lihat apa yang sedang terjadi di dunia saat ini.');
    btn('xPill white wide', box, 'Buat akun', register);
    el('p', 'xNote', box, NOTE);
    var p = el('p', '', box, 'Sudah punya akun? ');
    btn('xLink', p, 'Masuk', login);
  }

  // lembar formulir: {title, sub, fields:[{label,type,value,locked,key}], next, submit, link:[label,run], cancel}
  function form(o) {
    var sheet = $('xAuth'), inputs = {}, error, go, busyNow = false;
    var wasOpen = !sheet.hidden;
    sheet.textContent = '';
    sheet.style.animation = wasOpen ? 'none' : '';
    sheet.hidden = false;
    var top = el('header', 'xTop', sheet);
    if (o.back) iconBtn('xBack', top, 'back', o.back);
    else btn('xText', top, 'Batal', function () { sheet.hidden = true; });
    svg('x', top);
    el('span', '', top);
    var body = el('div', 'xForm xScroll', sheet);
    el('h2', '', body, o.title);
    if (o.sub) el('p', 'sub', body, o.sub);
    o.fields.forEach(function (f) {
      var label = el('label', 'xField', body), input = el('input', '', label);
      input.type = f.type || 'text';
      input.placeholder = ' ';
      input.value = f.value || '';
      input.maxLength = f.max || 64;
      input.disabled = !!f.locked;
      if (f.optional) input.dataset.optional = 1;
      input.autocomplete = 'off';
      input.spellcheck = false;
      el('span', '', label, f.label);
      inputs[f.key] = input;
      if (f.type === 'password') {
        var eye = btn('', label, 'Lihat', function () {
          input.type = input.type === 'password' ? 'text' : 'password';
          eye.textContent = input.type === 'password' ? 'Lihat' : 'Tutup';
        });
        eye.style.color = '#1d9bf0';
        eye.style.fontSize = '13px';
      }
      input.oninput = function () {
        error.textContent = '';
        label.classList.remove('bad');
        ready();
        if (o.input) o.input(f.key, inputs, api);
      };
      input.onkeydown = function (e) { if (e.key === 'Enter') submit(); };
    });
    error = el('p', 'xError', body);
    error.setAttribute('role', 'alert');
    el('p', 'xNote', body, NOTE);
    var foot = el('footer', 'xFoot', sheet);
    if (o.link) btn('xPill line', foot, o.link[0], function () { o.link[1](values(), api); });
    else el('span', '', foot);
    go = btn('xPill white', foot, o.next, submit);

    function values() {
      var v = {};
      Object.keys(inputs).forEach(function (k) { v[k] = inputs[k].value; });
      return v;
    }
    function ready() {
      go.disabled = busyNow || Object.keys(inputs).some(function (k) { return !inputs[k].disabled && !inputs[k].dataset.optional && !inputs[k].value.trim(); });
    }
    var api = {
      error: function (text) {
        busyNow = false;
        error.textContent = text;
        ready();
      },
      busy: function () { busyNow = true; error.textContent = ''; ready(); },
      // kirim ke server; jawaban gagal tampil di bawah kolom
      request: function (event, args, ok) {
        api.busy();
        var id = ask({
          res: function (success, message) { if (success) { busyNow = false; ready(); if (ok) ok(message); } else api.error(message); },
          me: function () { entered(); },
          fail: api.error
        });
        send.apply(null, [event, id].concat(args));
      }
    };
    function submit() {
      if (!go.disabled) o.submit(values(), api);
    }
    ready();
    setTimeout(function () {
      var first = Object.keys(inputs).map(function (k) { return inputs[k]; }).filter(function (i) { return !i.disabled && !i.value; })[0];
      if (first) first.focus();
    }, 300);
  }
  function handle(s) { return s.trim().replace(/^@/, ''); }

  function login(value) {
    form({
      title: 'Untuk memulai, masukkan nama pengguna X kamu.',
      fields: [{ key: 'u', label: 'Nama pengguna', value: typeof value === 'string' ? value : '', max: 24 }],
      next: 'Berikutnya',
      link: ['Lupa kata sandi?', function (v, f) {
        if (!handle(v.u)) return f.error('Masukkan nama pengguna dulu.');
        forgot(handle(v.u), f);
      }],
      submit: function (v, f) {
        var user = handle(v.u);
        f.request('x:check', [user], function (step) { if (step === 'setpass') newPassword(user); else password(user); });
      }
    });
  }
  function password(user) {
    form({
      title: 'Masukkan kata sandimu',
      back: function () { login(user); },
      fields: [{ key: 'u', label: 'Nama pengguna', value: '@' + user, locked: true, max: 24 },
        { key: 'p', label: 'Kata sandi', type: 'password' }],
      next: 'Masuk',
      link: ['Lupa kata sandi?', function (v, f) { forgot(user, f); }],
      submit: function (v, f) { f.request('x:login', [user, v.p]); }
    });
  }
  function forgot(user, f) {
    f.request('x:forgot', [user], function () { newPassword(user, true); });
  }
  function newPassword(user, reset) {
    var fields = [{ key: 'p', label: 'Kata sandi baru', type: 'password' }, { key: 'q', label: 'Ulangi kata sandi', type: 'password' }];
    if (reset) fields.unshift({ key: 'c', label: 'Kode konfirmasi', max: 6 });
    form({
      title: reset ? 'Periksa ponselmu' : 'Buat kata sandi',
      sub: reset ? 'Kami mengirim kode lewat notifikasi ke nomor ponselmu. Masukkan kode itu dan kata sandi baru.'
        : 'Akun @' + user + ' belum punya kata sandi. Buat sekarang, minimal 8 karakter.',
      back: function () { login(user); },
      fields: fields,
      next: 'Simpan',
      submit: function (v, f) {
        if (v.p.length < 8) return f.error('Kata sandi minimal 8 karakter.');
        if (v.p !== v.q) return f.error('Kata sandi tidak sama.');
        f.request('x:setpass', [user, v.p, reset ? v.c.trim() : '']);
      }
    });
  }
  function register() {
    var data = {};
    function stepName() {
      form({
        title: 'Buat akunmu',
        fields: [{ key: 'n', label: 'Nama', value: data.n, max: 50 },
          { key: 't', label: 'Nomor ponsel', value: $('number').textContent, locked: true }],
        next: 'Berikutnya',
        submit: function (v) { data.n = v.n.trim(); stepPass(); }
      });
    }
    function stepPass() {
      form({
        title: 'Kamu membutuhkan kata sandi',
        sub: 'Pastikan terdiri dari 8 karakter atau lebih.',
        back: stepName,
        fields: [{ key: 'p', label: 'Kata sandi', type: 'password', value: data.p }],
        next: 'Berikutnya',
        submit: function (v, f) {
          if (v.p.length < 8) return f.error('Kata sandi minimal 8 karakter.');
          data.p = v.p;
          stepUser();
        }
      });
    }
    function stepUser() {
      var timer;
      form({
        title: 'Kami harus memanggilmu apa?',
        sub: 'Nama penggunamu (@) bersifat unik: 4-15 huruf, angka, atau garis bawah.',
        back: stepPass,
        fields: [{ key: 'u', label: 'Nama pengguna', max: 15 }],
        next: 'Daftar',
        input: function (key, inputs, f) {
          var box = inputs.u.parentNode, old = box.querySelector('em');
          if (old) box.removeChild(old);
          clearTimeout(timer);
          var user = handle(inputs.u.value);
          if (user.length < 4) return;
          timer = setTimeout(function () {
            var id = ask({ res: function (ok, message) {
              if (!inputs.u.isConnected || handle(inputs.u.value) !== user) return;
              if (ok) el('em', '', box, '\u2713'); else { box.classList.add('bad'); f.error(message); }
            } });
            send('x:namecheck', id, user);
          }, 500);
        },
        submit: function (v, f) { clearTimeout(timer); f.request('x:register', [data.n, handle(v.u), data.p]); }
      });
    }
    stepName();
  }

  // ---------- sudah login ----------
  function entered() {
    closeOverlays();
    tab = 'home';
    homeTab = 0;
    main();
    if (!attach) return;
    var id = attach;
    attach = 0;
    compose(0, '', [id]);
  }

  function main() {
    show('xMain');
    var box = $('xMain');
    box.textContent = '';
    var head = el('header', 'xHead', box), top = el('div', 'xTop', head);
    avatar(btn('xAvatarBtn', top, undefined, drawer), me.name, true);
    var scroll;
    if (tab === 'search') {
      var bar = el('label', 'xSearch', top);
      svg('search', bar);
      var input = el('input', '', bar);
      input.placeholder = 'Cari';
      input.maxLength = 40;
      scroll = el('div', 'xScroll', box);
      var timer;
      input.oninput = function () {
        clearTimeout(timer);
        timer = setTimeout(function () { search(scroll, input.value.trim()); }, 450);
      };
      search(scroll, '');
    } else {
      if (tab === 'home') svg('x', top); else el('b', '', top, 'Notifikasi');
      el('span', '', top);
      if (tab === 'home') {
        tabs(head, ['Untuk Anda', 'Mengikuti'], homeTab, function (i) { homeTab = i; main(); });
      }
      scroll = el('div', 'xScroll', box);
      if (tab === 'home') {
        var fresh = btn('xPill blue xFresh', box, 'Postingan baru', main);
        fresh.id = 'xFresh';
        fresh.hidden = true;
        scroll.id = 'xHomeFeed';
        feed(scroll, homeTab, 0, '', homeTab ? ['Selamat datang di X!', 'Ikuti orang lain agar postingan mereka muncul di sini.']
          : ['Belum ada postingan', 'Jadilah yang pertama memposting.']);
        iconBtn('xFab', box, 'plus', function () { compose(0); });
      } else notifications(scroll);
    }
    var bottom = el('nav', 'xBottom', box);
    [['home', 'home'], ['search', 'search'], ['notif', 'bell']].forEach(function (t) {
      iconBtn(tab === t[0] ? 'on' : '', bottom, t[1], function () { tab = t[0]; main(); }).title = t[0];
    });
  }
  function tabs(host, labels, current, run) {
    var row = el('nav', 'xTabs', host);
    labels.forEach(function (label, i) {
      var b = btn(i === current ? 'on' : '', row, undefined, function () { run(i, row); });
      el('span', '', b, label);
    });
    return row;
  }
  function empty(host, title, text) {
    var e = el('div', 'xEmpty', host);
    el('b', '', e, title);
    if (text) el('span', '', e, text);
  }

  // ---------- daftar postingan ----------
  // o: {focus: id} untuk utas, {profile: id} untuk penanda repost
  function feed(host, kind, arg, q, blank, o) {
    o = o || {};
    var list = el('div', '', host), more = null, last = 0;
    function load() {
      var loading = el('div', 'xEmpty', list, 'Memuat...');
      var id = ask({
        item: function (t) { this.items.push(t); },
        end: function (lastId, hasMore) {
          list.removeChild(loading);
          last = lastId;
          if (!this.items.length && !list.children.length && blank) empty(list, blank[0], blank[1]);
          this.items.forEach(function (t) { tweet(list, t, o); });
          if (!hasMore) return;
          more = btn('xMore', list, 'Tampilkan lebih banyak', function () { list.removeChild(more); load(); });
        },
        fail: function (message) {
          loading.textContent = message;
          loading.onclick = function () { list.removeChild(loading); load(); };
        }
      });
      send('x:feed', id, kind, arg, last, q);
    }
    load();
  }

  function act(kind, id, value) { send('x:act', kind, id, value ? 1 : 0); }

  function tweet(host, t, o) {
    var focus = o.focus === t.id, a = el('article', 'xTweet' + (focus ? ' focus' : ''), host);
    var pic = btn('', a, undefined, function () { profile(t.account); });
    pic.style.alignSelf = 'flex-start';
    avatar(pic, t.name);
    var col = focus ? a : el('div', '', a);
    if (o.profile && o.profile !== t.account) el('p', 'xContext', col, 'Diposting ulang');
    var who = el('div', 'xWho', col);
    el('b', '', who, t.name);
    el('span', '', who, '@' + t.user + (focus ? '' : ' \u00b7 ' + ago(t.age, t.date)));
    if (t.account === me.id) {
      iconBtn('', focus ? a : who, 'more', function () {
        actions('', [{ label: 'Hapus postingan', danger: true, run: function () {
          act(4, t.id, 1);
          if (focus) pop();
          Phone.all('#xapp [data-tweet="' + t.id + '"]').forEach(function (n) { n.parentNode.removeChild(n); });
        } }]);
      });
    }
    a.dataset.tweet = t.id;
    if (t.parent && !focus) el('p', 'xContext', col, 'Membalas');
    if (t.text) el('p', 'xBodyText', col, t.text);
    if (t.photos) {
      var box = el('div', 'xPhotos n' + t.photos, col), sources = [];
      for (var i = 0; i < t.photos; i++) sources.push({ tweet: { slot: t.id, serial: t.id, index: i } });
      sources.forEach(function (source, i) {
        paint(btn('', box, undefined, function () { light(sources, i); }), source);
      });
    }
    if (focus) el('time', '', col, t.date);
    var bar = el('div', 'xActs', col);
    function action(cls, icon, count, on, run) {
      var b = iconBtn(cls + (on ? ' on' : ''), bar, icon, run), n = el('span', '', b, count ? number(count) : '');
      return { button: b, label: n };
    }
    action('reply', 'reply', t.replies, false, function () { compose(t.id, t.user); });
    function toggle(cls, icon, flag, field, kind) {
      var c = action(cls, icon, field ? t[field] : 0, t.flags & flag, function () {
        t.flags ^= flag;
        var on = !!(t.flags & flag);
        if (field) {
          t[field] += on ? 1 : -1;
          c.label.textContent = t[field] ? number(t[field]) : '';
        }
        c.button.classList.toggle('on', on);
        act(kind, t.id, on);
      });
    }
    toggle('repost', 'repost', 2, 'reposts', 1);
    toggle('like', 'like', 1, 'likes', 0);
    toggle('mark', 'mark', 4, '', 2);
    if (!focus) a.onclick = function () { thread(t.id); };
  }

  // ---------- halaman bertumpuk ----------
  function page(title) {
    var p = el('div', 'xView xPage', $('xPages')), top = el('header', 'xTop', p);
    iconBtn('xBack', top, 'back', pop);
    el('b', '', top, title);
    el('span', '', top);
    return { root: p, body: el('div', 'xScroll', p), title: top.querySelector('b') };
  }
  function pop() {
    var pages = $('xPages');
    if (pages.lastChild) pages.removeChild(pages.lastChild);
  }
  function thread(id) {
    var p = page('Postingan');
    p.root.dataset.thread = id;
    feed(p.body, 8, id, '', ['Postingan tidak tersedia', ''], { focus: id });
    btn('xReplyBar', p.root, 'Posting balasanmu', function () { compose(id, ''); });
  }
  function bookmarks() {
    var p = page('Markah');
    feed(p.body, 6, 0, '', ['Simpan untuk nanti', 'Markahi postingan agar mudah ditemukan lagi.']);
  }
  function profile(id) {
    var p = page('');
    var wait = el('div', 'xEmpty', p.body, 'Memuat...');
    var req = ask({
      prof: function (u) { wait.parentNode.removeChild(wait); drawProfile(p, u); },
      fail: function (message) { wait.textContent = message; }
    });
    send('x:profile', req, id);
  }
  function drawProfile(p, u) {
    var mine = u.id === me.id;
    p.title.textContent = u.name;
    el('div', 'xBanner', p.body);
    var box = el('div', 'xProfile', p.body), row = el('div', 'row', box);
    avatar(row, u.name);
    var followers;
    if (mine) btn('xPill line', row, 'Edit profil', function () { edit(u); });
    else {
      var follow = btn('', row, '', function () {
        u.followed = !u.followed;
        u.followers += u.followed ? 1 : -1;
        act(3, u.id, u.followed);
        state();
      });
      var state = function () {
        follow.className = 'xPill ' + (u.followed ? 'line' : 'white');
        follow.textContent = u.followed ? 'Mengikuti' : 'Ikuti';
        if (followers) followers.textContent = number(u.followers);
      };
      state();
    }
    el('h2', '', box, u.name);
    el('div', 'dim', box, '@' + u.user);
    if (u.bio) el('p', '', box, u.bio);
    el('p', 'dim', box, 'Bergabung ' + u.joined.split(',')[0]);
    var counts = el('p', 'dim', box);
    el('b', '', counts, number(u.following));
    el('span', '', counts, 'Mengikuti');
    followers = el('b', '', counts, number(u.followers));
    el('span', '', counts, 'Pengikut');

    var labels = ['Postingan', 'Balasan', 'Media'], host = el('div', '', null);
    if (mine) labels.push('Suka');
    function pick(i, row) {
      Array.prototype.forEach.call(row.children, function (b, n) { b.className = n === i ? 'on' : ''; });
      host.textContent = '';
      feed(host, 2 + i, u.id, '', ['Belum ada apa-apa di sini', ''], i === 0 ? { profile: u.id } : {});
    }
    var row2 = tabs(p.body, labels, 0, pick);
    row2.style.borderBottom = '1px solid #2f3336';
    p.body.appendChild(host);
    pick(0, row2);
  }
  function edit(u) {
    form({
      title: 'Edit profil',
      fields: [{ key: 'n', label: 'Nama', value: u.name, max: 50 }, { key: 'u', label: 'Nama pengguna', value: u.user, max: 23 },
        { key: 'b', label: 'Bio (boleh kosong)', value: u.bio, max: 160, optional: true }],
      next: 'Simpan',
      submit: function (v, f) {
        f.busy();
        var id = ask({
          res: function (ok, message) { f.error(message); },
          me: function () {
            $('xAuth').hidden = true;
            $('xPages').textContent = '';
            main();
            profile(me.id);
          },
          fail: f.error
        });
        send('x:edit', id, v.n.trim(), handle(v.u), v.b.trim());
      }
    });
  }

  function drawer() {
    var wrap = $('xDrawer');
    wrap.textContent = '';
    wrap.hidden = false;
    var side = el('aside', '', wrap);
    avatar(side, me.name);
    el('h3', '', side, me.name);
    el('small', '', side, '@' + me.user);
    function item(cls, icon, label, run) {
      var b = btn('item ' + cls, side, undefined, function () { wrap.hidden = true; run(); });
      svg(icon, b);
      el('span', '', b, label);
    }
    item('', 'user', 'Profil', function () { profile(me.id); });
    item('', 'mark', 'Markah', bookmarks);
    item('out', 'out', 'Keluar', function () {
      actions('Keluar dari @' + me.user + '?', [{ label: 'Keluar', danger: true, run: function () {
        var id = ask({ me: welcome, fail: Phone.toast });
        send('x:logout', id);
      } }]);
    });
    wrap.onclick = function (e) { if (e.target === wrap) wrap.hidden = true; };
  }

  // ---------- cari dan notifikasi ----------
  function search(host, q) {
    host.textContent = '';
    var people = el('div', '', host), posts = el('div', '', host);
    var id = ask({
      user: function (u) { this.items.push(u); },
      end: function () {
        if (this.items.length) el('div', 'xTitle', people, q ? 'Orang' : 'Siapa yang harus diikuti');
        this.items.forEach(function (u) {
          var row = el('div', 'xUser', people);
          avatar(row, u.name);
          var col = el('div', '', row);
          el('b', '', col, u.name);
          el('small', '', col, '@' + u.user);
          if (u.bio) el('span', '', col, u.bio);
          row.onclick = function () { profile(u.id); };
        });
        if (q) {
          el('div', 'xTitle', posts, 'Postingan');
          feed(posts, 7, 0, q, ['Tidak ada hasil', 'Coba kata kunci lain.']);
        }
      },
      fail: function (message) { el('div', 'xEmpty', people, message); }
    });
    send('x:users', id, q);
  }
  function notifications(host) {
    var loading = el('div', 'xEmpty', host, 'Memuat...');
    var WHAT = [['like', ' menyukai postinganmu'], ['repost', ' memposting ulang postinganmu'],
      ['reply', ' membalas postinganmu'], ['user', ' mengikuti kamu']];
    var id = ask({
      notif: function (n) { this.items.push(n); },
      end: function () {
        host.removeChild(loading);
        if (!this.items.length) empty(host, 'Belum ada notifikasi', 'Suka, repost, balasan, dan pengikut baru muncul di sini.');
        this.items.forEach(function (n) {
          var row = el('div', 'xNotif t' + n.type, host);
          svg(WHAT[n.type][0], row).firstChild.setAttribute('class', '');
          row.replaceChild(row.firstChild.firstChild, row.firstChild);
          var col = el('div', '', row);
          avatar(col, n.name, true);
          var line = el('p', '', col);
          el('b', '', line, n.name);
          line.appendChild(document.createTextNode(WHAT[n.type][1]));
          if (n.text) el('p', n.type === 2 ? '' : 'sub', col, n.text);
          row.onclick = function () { if (n.type === 3) profile(n.account); else thread(n.tweet); };
        });
      },
      fail: function (message) { loading.textContent = message; }
    });
    send('x:notifs', id);
  }

  // ---------- komposer ----------
  function message(text) { $('xStatus').textContent = text; }
  function counter() {
    var used = $('xText').value.length;
    $('xLeft').textContent = LIMIT - used;
    $('xRing').style.setProperty('--p', (used / LIMIT * 100) + '%');
    $('xSend').disabled = sending || (!$('xText').value.trim() && !draft.length);
  }
  function compose(replyTo, user, photos) {
    if (!me) return;
    if (replyTo !== parent || photos) { $('xText').value = ''; draft = photos || []; }
    parent = replyTo;
    $('xMeAvatar').textContent = '';
    avatar($('xMeAvatar'), me.name);
    $('xReplyTo').hidden = !replyTo;
    $('xReplyTo').textContent = user ? 'Membalas @' + user : 'Membalas postingan';
    $('xText').placeholder = replyTo ? 'Posting balasanmu' : 'Apa yang sedang terjadi?';
    $('xSend').textContent = replyTo ? 'Balas' : 'Posting';
    message('');
    $('xCompose').hidden = false;
    preview();
    $('xText').focus();
  }
  function preview() {
    var box = $('xPreview');
    box.textContent = '';
    draft.forEach(function (id, i) {
      var b = btn('', box, undefined, function () { light(draft.map(function (d) { return { id: d }; }), i); });
      var x = el('span', '', b, '\u00d7');
      x.onclick = function (e) {
        e.stopPropagation();
        if (sending) return;
        draft.splice(i, 1);
        preview();
      };
      paint(b, { id: id });
    });
    counter();
  }
  function post() {
    var text = $('xText').value.trim(), replyTo = parent;
    if (sending || (!text && !draft.length)) return;
    sending = true;
    counter();
    message('');
    function failed(why) { sending = false; counter(); message(why); }
    // isi yang sama diulang memakai kunci yang sama: server tidak membuat postingan kedua
    var sig = [me.id, replyTo, text, draft.join(',')].join('|');
    if (sig !== postSig) { postSig = sig; postKey = Phone.key(); }
    var id = ask({
      res: function (ok, why) {
        if (!ok) return failed(why);
        postSig = '';
        sending = false;
        draft = [];
        parent = 0;
        $('xText').value = '';
        $('xCompose').hidden = true;
        var top = $('xPages').lastChild;
        if (replyTo && top && Number(top.dataset.thread) === replyTo) { pop(); thread(replyTo); }
        else if (tab === 'home') main();
        Phone.toast(why || (replyTo ? 'Balasanmu terkirim' : 'Postinganmu terkirim'));
      },
      fail: function () { failed('Tidak ada balasan server. Cek beranda sebelum mengulang.'); }
    });
    send('x:post', id, text, draft.join(','), replyTo, postKey);
  }

  // ---------- pemilih foto ----------
  function marks() {
    Phone.all('#xPickGrid button').forEach(function (b) {
      var n = picked.indexOf(Number(b.dataset.id));
      b.className = n < 0 ? '' : 'on';
      b.textContent = '';
      if (n >= 0) el('span', '', b, n + 1);
    });
    $('xPickCount').textContent = picked.length + ' / ' + MAX;
  }
  function pick() {
    if (sending) return;
    picked = draft.slice();
    $('xPicker').hidden = false;
    $('xPickGrid').textContent = '';
    $('xPickCount').textContent = 'Memuat...';
    $('xPickDone').disabled = true;
    Phone.gallery.list(function (ids) {
      var grid = $('xPickGrid');
      grid.textContent = '';
      picked = picked.filter(function (id) { return ids.indexOf(id) >= 0; });
      ids.forEach(function (id) {
        var b = btn('', grid, undefined, function () {
          var n = picked.indexOf(id);
          if (n >= 0) picked.splice(n, 1); else if (picked.length < MAX) picked.push(id);
          marks();
        });
        b.dataset.id = id;
        paint(b, { id: id });
      });
      $('xPickDone').disabled = false;
      marks();
      if (!ids.length) $('xPickCount').textContent = 'Gallery kosong';
    });
  }

  // ---------- penampil foto ----------
  function light(sources, i) {
    viewing = sources;
    at = i;
    $('xLight').hidden = false;
    var img = $('xLightImg'), source = viewing[at];
    img.className = '';
    img.removeAttribute('src');
    $('xLightCount').textContent = (at + 1) + ' / ' + viewing.length;
    $('xLightPrev').disabled = at === 0;
    $('xLightNext').disabled = at === viewing.length - 1;
    $('xLightLoad').textContent = 'Memuat...';
    Phone.gallery.load(source, 1, function (url) {
      if (viewing[at] !== source) return;
      $('xLightLoad').textContent = url ? '' : 'Foto tidak tersedia';
      if (url) img.src = url;
    });
  }
  // foto dihapus dari Gallery: keluarkan dari draf
  function removed(id) {
    if (draft.indexOf(id) < 0) return;
    draft.splice(draft.indexOf(id), 1);
    preview();
  }

  // ---------- buka / tutup ----------
  function boot() {
    closeOverlays();
    show('xSplash');
    var box = $('xSplash');
    box.textContent = '';
    svg('x', box);
    var id = ask({
      me: function () { if (me) entered(); else welcome(); },
      fail: function (why) {
        el('p', 'xNote', box, why);
        btn('xPill line', box, 'Coba lagi', boot);
      }
    });
    send('x:boot', id);
  }
  function toggle(on) {
    if (on === open) return;
    open = on;
    $('xapp').hidden = !on;
    Object.keys(waiting).forEach(function (k) { clearTimeout(waiting[k].timer); });
    waiting = {};
    sending = false;
    closeOverlays();
    // formulir berisi password tidak disimpan
    $('xAuth').textContent = '';
    if (on) boot();
  }

  Phone.on('x:me', function (req, id, user, name) {
    var h = take(req);
    if (!h) return;
    var account = Number(id);
    if (!me || me.id !== account) { draft = []; parent = 0; $('xText').value = ''; }
    me = account ? { id: account, user: user, name: clean(name) } : null;
    if (h.me) h.me();
  });
  // request ditolak jaringan: gagalkan yang menunggu tanpa menunggu timeout
  Phone.on('phone:netfail', function () {
    Object.keys(waiting).forEach(function (id) {
      var h = take(id), text = 'Koneksi terputus. Coba lagi.';
      if (h.res) h.res(false, text); else if (h.fail) h.fail(text);
    });
  });
  Phone.on('x:res', function (req, ok, text) {
    // setelah "ok" login/daftar masih ada x:me; di sini hanya balasan akhir
    var h = take(req);
    if (h && h.res) h.res(!!Number(ok), clean(text));
  });
  Phone.on('x:item', function (req, id, account, user, name, age, date, text, photos, likes, reposts, replies, flags, replyTo) {
    var h = take(req, true);
    if (h && h.item) h.item({ id: Number(id), account: Number(account), user: user, name: clean(name), age: Number(age), date: date,
      text: clean(text), photos: Number(photos), likes: Number(likes), reposts: Number(reposts), replies: Number(replies),
      flags: Number(flags), parent: Number(replyTo) });
  });
  Phone.on('x:end', function (req, last, more) {
    var h = take(req);
    if (h && h.end) h.end(Number(last), !!Number(more));
  });
  Phone.on('x:user', function (req, id, user, name, bio) {
    var h = take(req, true);
    if (h && h.user) h.user({ id: Number(id), user: user, name: clean(name), bio: clean(bio) });
  });
  Phone.on('x:notif', function (req, type, account, user, name, tweetId, text) {
    var h = take(req, true);
    if (h && h.notif) h.notif({ type: Number(type), account: Number(account), user: user, name: clean(name),
      tweet: Number(tweetId), text: clean(text) });
  });
  Phone.on('x:prof', function (req, id, user, name, bio, joined, following, followers, posts, followed) {
    var h = take(req);
    if (h && h.prof) h.prof({ id: Number(id), user: user, name: clean(name), bio: clean(bio), joined: String(joined),
      following: Number(following), followers: Number(followers), posts: Number(posts), followed: !!Number(followed) });
  });
  // sedang membaca di bawah: jangan lompat, tawarkan muat ulang
  Phone.on('x:changed', function () {
    var list = $('xHomeFeed');
    if (!open || !me || tab !== 'home' || !list) return;
    if (list.scrollTop > 40 || $('xPages').children.length) $('xFresh').hidden = false; else main();
  });

  $('xCancel').onclick = function () { $('xCompose').hidden = true; };
  $('xSend').onclick = post;
  svg('photo', $('xAdd'));
  $('xAdd').onclick = pick;
  $('xText').oninput = counter;
  $('xPickCancel').onclick = function () { $('xPicker').hidden = true; };
  $('xPickDone').onclick = function () { draft = picked; $('xPicker').hidden = true; message(''); preview(); };
  $('xLightClose').onclick = function () { viewing = []; $('xLight').hidden = true; };
  $('xLightPrev').onclick = function () { light(viewing, at - 1); };
  $('xLightNext').onclick = function () { light(viewing, at + 1); };
  $('xLightImg').ondblclick = function () { this.classList.toggle('zoom'); };

  return { toggle: toggle, removed: removed, compose: function (id) { attach = id; } };
})();
