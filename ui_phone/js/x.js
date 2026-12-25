// X: feed, komposer dengan foto dari Gallery, dan penampil foto. Semua teks lewat textContent.
Phone.x = (function () {
  var $ = Phone.$, MAX = 4;
  var open = false, req = 0, incoming = [], draft = [], picked = [], sending = false, timer = null;
  var viewing = [], at = 0;
  var posts = [], filter = 0, attach = 0;
  var last = 0, more = false, older = false;

  function send() { if (Phone.live) cef.emit.apply(cef, arguments); }
  function el(tag, parent, text) {
    var e = document.createElement(tag);
    if (text !== undefined) e.textContent = text;
    parent.appendChild(e);
    return e;
  }
  function paint(button, source) {
    Phone.gallery.load(source, 0, function (url) { if (url) button.style.backgroundImage = 'url(' + url + ')'; });
  }
  function clean(s) { return String(s).replace(/\{[0-9a-fA-F]{6}\}/g, ''); }

  function refresh() {
    incoming = [];
    older = false;
    send('x:feed', ++req);
  }
  function loadMore() {
    incoming = [];
    older = true;
    send('x:more', ++req, last);
  }
  function item(r, slot, serial, name, number, date, text, photos) {
    if (Number(r) !== req) return;
    incoming.push({ slot: Number(slot), serial: Number(serial), name: clean(name), number: number,
      date: date, text: clean(text), photos: Number(photos) });
  }
  function end(r, lastId, hasMore) {
    if (Number(r) !== req) return;
    posts = older ? posts.concat(incoming) : incoming;
    incoming = [];
    last = Number(lastId) || 0;
    more = !!Number(hasMore);
    if (!older) $('xFresh').hidden = true;
    render();
  }
  function render() {
    var feed = $('xFeed'), top = feed.scrollTop, mine = $('number').textContent;
    var shown = posts.filter(function (t) { return filter === 1 ? t.photos : filter === 2 ? t.number === mine : true; });
    feed.textContent = '';
    if (!shown.length) el('p', feed, filter === 2 ? 'Kamu belum memposting apa pun.' : 'Belum ada postingan.').className = 'xEmpty';
    shown.forEach(function (t) {
      var a = el('article', feed), col;
      Phone.avatar(a, t.name);
      col = el('div', a);
      col.className = 'xBody';
      el('b', col, '@' + t.name);
      el('small', col, t.number + '  ' + clean(t.date));
      if (t.text) el('p', col, t.text);
      if (!t.photos) return;
      var box = el('div', col), sources = [];
      box.className = 'xPhotos n' + t.photos;
      for (var i = 0; i < t.photos; i++) sources.push({ tweet: { slot: t.slot, serial: t.serial, index: i } });
      sources.forEach(function (source, i) {
        var b = el('button', box);
        b.onclick = function () { light(sources, i); };
        paint(b, source);
      });
    });
    if (more) {
      var b = el('button', feed, 'Muat postingan lama');
      b.className = 'loadMore';
      b.onclick = function () { b.disabled = true; loadMore(); };
    }
    feed.scrollTop = top;
  }

  // ---------- komposer ----------
  function message(text) { $('xStatus').textContent = text; }
  function preview() {
    var box = $('xPreview');
    box.textContent = '';
    draft.forEach(function (id, i) {
      var b = el('button', box), x = el('span', b, '\u00d7');
      b.onclick = function () { light(draft.map(function (d) { return { id: d }; }), i); };
      x.onclick = function (e) {
        e.stopPropagation();
        if (sending) return;
        draft.splice(i, 1);
        preview();
      };
      paint(b, { id: id });
    });
    $('xAdd').textContent = '+ Foto dari Gallery (' + draft.length + '/' + MAX + ')';
  }
  function busy(on) {
    sending = on;
    clearTimeout(timer);
    $('xSend').disabled = $('xAdd').disabled = on;
    if (on) timer = setTimeout(function () { busy(false); message('Tidak ada balasan server. Cek feed sebelum mengulang.'); }, 10000);
  }
  function post() {
    var text = $('xText').value.trim();
    if (sending) return;
    if (!text && !draft.length) return message('Tulis sesuatu atau pilih foto');
    message('Memposting...');
    busy(true);
    send('x:post', text, draft.join(','));
  }
  function posted(ok, error) {
    busy(false);
    if (!Number(ok)) return message(error);
    draft = [];
    $('xText').value = '';
    $('xLeft').textContent = 127;
    message('');
    preview();
    $('xCompose').hidden = true;
    $('xFeed').scrollTop = 0;
    refresh();
  }

  // ---------- pemilih foto ----------
  function marks() {
    Phone.all('#xPickGrid button').forEach(function (b) {
      var n = picked.indexOf(Number(b.dataset.id));
      b.className = n < 0 ? '' : 'on';
      b.textContent = '';
      if (n >= 0) el('span', b, n + 1);
    });
    $('xPickCount').textContent = picked.length + ' / ' + MAX;
  }
  function pick() {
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
        var b = el('button', grid);
        b.dataset.id = id;
        b.onclick = function () {
          var n = picked.indexOf(id);
          if (n >= 0) picked.splice(n, 1); else if (picked.length < MAX) picked.push(id);
          marks();
        };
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
  function closeSheets() {
    viewing = [];
    $('xLight').hidden = $('xPicker').hidden = $('xCompose').hidden = true;
  }
  // foto dihapus dari Gallery: keluarkan dari draf
  function removed(id) {
    if (draft.indexOf(id) < 0) return;
    draft.splice(draft.indexOf(id), 1);
    preview();
  }
  function toggle(on) {
    if (on === open) return;
    open = on;
    $('xapp').hidden = !on;
    closeSheets();
    if (!on) return;
    busy(false);
    message('');
    preview();
    $('xFeed').textContent = '';
    el('p', $('xFeed'), 'Memuat...').className = 'xEmpty';
    refresh();
    if (!attach) return;
    draft = [attach];
    attach = 0;
    $('xCompose').hidden = false;
    preview();
  }

  $('xHome').onclick = function () { Phone.emit('phone:home'); };
  $('xReload').onclick = refresh;
  $('xNew').onclick = function () { $('xCompose').hidden = false; preview(); $('xText').focus(); };
  $('xCancel').onclick = function () { $('xCompose').hidden = true; };
  $('xSend').onclick = post;
  $('xAdd').onclick = pick;
  $('xPickCancel').onclick = function () { $('xPicker').hidden = true; };
  $('xPickDone').onclick = function () { draft = picked; $('xPicker').hidden = true; message(''); preview(); };
  $('xLightClose').onclick = function () { viewing = []; $('xLight').hidden = true; };
  $('xLightPrev').onclick = function () { light(viewing, at - 1); };
  $('xLightNext').onclick = function () { light(viewing, at + 1); };
  $('xLightImg').ondblclick = function () { this.classList.toggle('zoom'); };

  Phone.on('x:item', item);
  Phone.on('x:end', end);
  Phone.on('x:posted', posted);
  // sedang membaca di bawah: jangan lompat, tawarkan muat ulang
  Phone.on('x:changed', function () {
    if (!open) return;
    if ($('xFeed').scrollTop > 40) $('xFresh').hidden = false; else refresh();
  });
  $('xFresh').onclick = function () { $('xFeed').scrollTop = 0; refresh(); };
  Phone.all('#xTabs button').forEach(function (b, i) {
    b.onclick = function () {
      filter = i;
      Phone.all('#xTabs button').forEach(function (o) { o.classList.toggle('on', o === b); });
      $('xFeed').scrollTop = 0;
      render();
    };
  });
  $('xText').oninput = function () { $('xLeft').textContent = 127 - this.value.length; };

  return { toggle: toggle, removed: removed, compose: function (id) { attach = id; } };
})();
