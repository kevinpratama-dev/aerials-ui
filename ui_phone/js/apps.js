// dialog, X, kamera, galeri
Phone.ui = (function () {
  var $ = Phone.$, root = $('ui'), body, draft = 0, draftLabel = '', me = '';
  function send() { if (Phone.live) cef.emit.apply(cef, arguments); }
  function el(tag, cls, text, parent, click) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text) e.textContent = text;
    if (click) e.onclick = click;
    if (parent) parent.appendChild(e);
    return e;
  }
  function clean(s) { return String(s).replace(/\{[0-9a-f]{6}\}/gi, ''); }
  function close() { root.hidden = true; $('cam').hidden = true; }
  function page(title, back) {
    root.textContent = '';
    root.hidden = false;
    var h = el('header', '', '', root);
    el('button', '', '\u2039', h, back || function () { close(); send('phone:home', 0); });
    el('span', '', title, h);
    el('span', '', '', h);
    body = el('main', '', '', root);
  }
  // gaya dialog: 0 pesan, 1 input, 2 list, 3 password, 4 tablist, 5 tablist + header
  Phone.on('ui:dialog', function (style, caption, text, ok, cancel) {
    style = Number(style);
    function reply(r, i, t) { close(); send('phone:dialog', r, i, t || ''); }
    page(clean(caption).split(' - ').pop(), function () { reply(0, -1); });
    text = clean(text);
    var input;
    if (style === 2 || style >= 4) {
      var lines = text.split('\n');
      if (style === 5) el('small', 'row', lines.shift().split('\t').join(' / '), body);
      if (lines[lines.length - 1] === '') lines.pop();
      lines.forEach(function (line, i) {
        var cols = line.split('\t'), b = el('button', 'row', cols[0], body, function () { reply(1, i, cols[0]); });
        if (cols.length > 1) el('small', '', cols.slice(1).join(', '), b);
      });
    } else {
      el('div', 'row', text, body);
      if (style !== 0) { input = el('input', '', '', body); input.type = style === 3 ? 'password' : 'text'; input.focus(); }
      el('button', 'pill', ok, body, function () { reply(1, -1, input && input.value); });
    }
    if (cancel) el('button', '', cancel, body, function () { reply(0, -1); });
  });
  function compose() {
    page('', function () { draft = 0; send('phone:x', -1, ''); });
    var t = el('textarea', '', '', body);
    t.maxLength = 127; t.rows = 5; t.placeholder = 'Apa yang sedang terjadi?';
    if (draft) el('div', 'shot', draftLabel, body);
    el('button', 'pill', 'Posting', body, function () { send('phone:x', draft, t.value); draft = 0; });
  }
  Phone.on('ui:x', function (name) {
    me = name;
    page('\uD835\uDD4F');
    el('div', 'row', 'Untuk Anda', body);
    el('button', 'fab', '+', root, compose);
  });
  Phone.on('ui:post', function (name, text, photo) {
    var p = el('div', 'post'), c;
    el('div', 'av', name.charAt(0).toUpperCase(), p);
    c = el('div', '', '', p);
    el('b', '', name, c);
    el('small', '', '@' + name, c);
    el('div', '', text, c);
    if (photo) el('div', 'shot', photo, c);
    body.insertBefore(p, body.children[1] || null);
  });
  Phone.on('ui:gallery', function () { page('Galeri'); });
  Phone.on('ui:photo', function (id, selfie, place, time) {
    var card = el('div', 'row', '', body), label = (Number(selfie) ? 'Selfie' : 'Foto') + ' di ' + place;
    el('div', 'shot', label, card);
    el('small', '', time, card);
    el('button', '', 'Lihat', card, function () { send('phone:gal', 1, Number(id)); });
    el('button', '', 'Kirim ke X', card, function () { draft = Number(id); draftLabel = label; compose(); });
    el('button', '', 'Hapus', card, function () { send('phone:gal', 0, Number(id)); });
  });
  Phone.on('ui:camera', function (mode) {
    mode = Number(mode);
    var cam = $('cam');
    cam.textContent = '';
    cam.hidden = !mode;
    $('phone').hidden = !!mode;
    if (mode === 1) {
      [['\u25C0', 2], ['', 0], ['\u25B6', 3], ['Balik', 1], ['Selesai', 4]].forEach(function (a) {
        el('button', a[1] ? '' : 'shutter', a[0], cam, function () { send('phone:cam', a[1]); });
      });
    } else if (mode === 2) el('button', '', 'Tutup foto', cam, function () { send('phone:cam', 4); });
  });
  return { close: close };
})();
