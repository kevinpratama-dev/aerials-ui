// Gallery: unggah hasil Camera, grid, viewer, info, hapus. Data dikirim bertahap (base64) lewat event CEF.
Phone.gallery = (function () {
  var $ = Phone.$, CHUNK = 2000, WINDOW = 8;
  var open = false, photos = [], incoming = [], listReq = 0, current = -1, max = 60;
  var shared = [{}, {}], thumbs = {}, fulls = {}, order = [], queue = [], pending = null, req = 0;
  var uploads = [], active = null, uploadId = Date.now() % 100000000;
  var scale = 1, px = 0, py = 0, drag = null, lastTap = 0;
  var picker = null, pickReq = 1000000;

  function send() { if (Phone.live) cef.emit.apply(cef, arguments); }

  // ---------- unggah ----------
  function canvasJpeg(img, quality) {
    var c = document.createElement('canvas'), side = Math.min(img.width, img.height);
    c.width = c.height = 240;
    c.getContext('2d').drawImage(img, (img.width - side) / 2, (img.height - side) / 2, side, side, 0, 0, 240, 240);
    return c.toDataURL('image/jpeg', quality).split(',')[1];
  }
  function prepare(blob, done) {
    var reader = new FileReader(), img = new Image();
    reader.onload = function () {
      var full = reader.result.split(',')[1];
      img.onload = function () {
        var thumb = canvasJpeg(img, 0.7);
        if (thumb.length > 24000) thumb = canvasJpeg(img, 0.4);
        done(full, thumb);
      };
      img.onerror = function () { done(null); };
      img.src = reader.result;
    };
    reader.onerror = function () { done(null); };
    reader.readAsDataURL(blob);
  }
  function watchUpload() {
    clearTimeout(active.timer);
    active.timer = setTimeout(function () {
      send('gal:abort', active.id);
      finish('gagal disimpan (waktu habis)');
    }, 15000);
  }
  function finish(text) {
    var job = active;
    clearTimeout(job.timer);
    active = null;
    job.over = true;
    job.report(text);
    startNext();
  }
  function startNext() {
    if (active || !uploads.length) return;
    var job = active = uploads.shift();
    job.report('mengunggah...');
    watchUpload();
    prepare(job.blob, function (full, thumb) {
      if (active !== job) return;
      if (!full) return finish('gagal diproses');
      job.chunks = [];
      [full, thumb].forEach(function (s) {
        for (var i = 0; i < s.length; i += CHUNK) job.chunks.push(s.substr(i, CHUNK));
      });
      job.sent = 0;
      send('gal:begin', job.id, full.length, thumb.length);
    });
  }
  function upload(blob, report) {
    var job = { id: ++uploadId, blob: blob, report: report, photo: 0 };
    job.remove = function () {
      var i = uploads.indexOf(job);
      if (i >= 0) return uploads.splice(i, 1);
      if (job.photo) return send('gal:del', job.photo);
      if (active !== job) return;
      // semua potongan sudah terkirim: tunggu id foto lalu hapus
      if (job.chunks && job.sent >= job.chunks.length) job.cancelled = true;
      else { send('gal:abort', job.id); finish('dibatalkan'); }
    };
    if (!Phone.live) report('tidak tersimpan (pratinjau)');
    else if (uploads.length >= 5) report('antrean penuh, tidak disimpan');
    else { uploads.push(job); report('menunggu...'); startNext(); }
    return job;
  }
  function ack(id, next) {
    var job = active;
    id = Number(id); next = Number(next);
    if (!job || job.id !== id || !job.chunks) return;
    watchUpload();
    while (job.sent < job.chunks.length && job.sent < next + WINDOW) {
      send('gal:chunk', job.id, job.sent, job.chunks[job.sent]);
      job.sent++;
    }
    job.report('mengunggah ' + Math.round(100 * next / job.chunks.length) + '%');
  }
  function done(id, photo, error) {
    var job = active;
    if (!job || job.id !== Number(id)) return;
    job.photo = Number(photo);
    if (job.photo && job.cancelled) send('gal:del', job.photo);
    finish(job.photo ? 'tersimpan di Gallery' : 'gagal: ' + error);
    if (job.photo && open) refresh();
  }

  // ---------- unduh ----------
  function fetchFile(id, kind, callback, urgent) {
    var job = { id: id, kind: kind, callback: callback };
    if (urgent) queue.unshift(job); else queue.push(job);
    pump();
  }
  function pump() {
    if (pending || !queue.length) return;
    pending = queue.shift();
    pending.parts = [];
    pending.got = 0;
    request();
  }
  function request() {
    pending.req = ++req;
    pending.mark = pending.parts.length;
    clearTimeout(pending.timer);
    pending.timer = setTimeout(function () { settle(null); }, 10000);
    var x = pending.tweet;
    if (x) send('x:get', pending.req, x.slot, x.serial, x.index, pending.kind, pending.got);
    else if (pending.remote) pending.remote.send(pending.req, pending.kind, pending.got);
    else send('gal:get', pending.req, pending.id, pending.kind, pending.got);
  }
  function settle(blob) {
    var job = pending;
    clearTimeout(job.timer);
    pending = null;
    job.callback(blob);
    pump();
  }
  function data(r, total, chunk, last) {
    if (!pending || Number(r) !== pending.req) return;
    total = Number(total);
    if (!total) return settle(null);
    var bin = atob(chunk), bytes = new Uint8Array(bin.length);
    for (var i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    pending.parts.push(bytes);
    pending.got += bytes.length;
    if (!Number(last)) return;
    if (pending.got >= total) settle(new Blob(pending.parts, { type: 'image/jpeg' })); else request();
  }
  function busy(r) {
    var job = pending;
    if (!job || Number(r) !== job.req) return;
    clearTimeout(job.timer);
    job.timer = setTimeout(function () { if (pending === job) request(); }, 600);
  }

  // ---------- grid ----------
  function status(kind, title, text) {
    var box = $('galEmpty');
    box.textContent = '';
    box.hidden = !kind;
    if (kind === 'loading') Phone.loading(box, { label: 'Coba Lagi', run: function () { status('loading'); refresh(); } });
    else if (kind) Phone.state(box, kind, title, text);
  }
  function refresh() {
    incoming = [];
    send('gal:list', ++listReq);
  }
  function item(r, id, created, size, w, h) {
    if (picker && Number(r) === picker.req) return picker.ids.push(Number(id));
    if (Number(r) !== listReq) return;
    incoming.push({ id: Number(id), date: new Date(Number(created) * 1000), size: Number(size), w: Number(w), h: Number(h) });
  }
  function listEnd(r, limit) {
    if (picker && Number(r) === picker.req) {
      var p = picker;
      picker = null;
      return p.done(p.ids);
    }
    if (Number(r) !== listReq) return;
    var selected = current >= 0 && photos[current] ? photos[current].id : 0;
    photos = incoming;
    max = Number(limit);
    draw();
    if (selected) show(photos.map(function (p) { return p.id; }).indexOf(selected));
  }
  function draw() {
    var grid = $('galGrid');
    grid.textContent = '';
    queue = queue.filter(function (j) { return j.kind === 1 || j.tweet || j.remote; });
    $('galCount').textContent = photos.length + ' / ' + max + ' foto';
    if (photos.length) status(); else status('empty', 'Belum ada foto', 'Ambil foto lewat Kamera.');
    var day = '';
    photos.forEach(function (p, i) {
      var d = p.date.toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' });
      if (d !== day) Phone.el('h4', '', grid, day = d);
      var b = document.createElement('button');
      b.onclick = function () { show(i); };
      Phone.hold(b, function (at) {
        Phone.menu(at, [
          { label: 'Lihat', run: function () { show(i); } },
          { label: 'Info', run: function () { show(i); $('galInfo').hidden = false; } },
          { label: 'AirDrop', run: function () { Phone.airdrop.share(p.id); } },
          { label: 'Posting ke X', run: function () { share(p.id); } },
          { label: 'Hapus', danger: true, run: function () { confirmDelete(p.id); } }
        ]);
      });
      grid.appendChild(b);
      function paint() { b.style.backgroundImage = 'url(' + thumbs[p.id] + ')'; }
      if (thumbs[p.id]) return paint();
      fetchFile(p.id, 0, function (blob) {
        if (!blob) return;
        thumbs[p.id] = thumbs[p.id] || URL.createObjectURL(blob);
        paint();
      });
    });
  }

  // ---------- viewer ----------
  function zoom(value) {
    scale = Math.max(1, Math.min(5, value));
    if (scale === 1) px = py = 0;
    var stage = $('galStage'), mx = stage.clientWidth * (scale - 1) / 2, my = stage.clientHeight * (scale - 1) / 2;
    px = Math.max(-mx, Math.min(mx, px));
    py = Math.max(-my, Math.min(my, py));
    $('galImg').style.transform = 'translate(' + px + 'px,' + py + 'px) scale(' + scale + ')';
    $('galScale').textContent = Math.round(scale * 10) / 10 + '\u00d7';
  }
  function info(p) {
    var list = $('galInfo');
    list.textContent = '';
    [['ID Foto', '#' + p.id], ['Diambil', p.date.toLocaleString('id-ID')], ['Dimensi', p.w + ' \u00d7 ' + p.h],
      ['Ukuran', Math.round(p.size / 1024) + ' KB'], ['Format', 'JPEG']].forEach(function (row) {
      ['dt', 'dd'].forEach(function (tag, i) {
        var el = document.createElement(tag);
        el.textContent = row[i];
        list.appendChild(el);
      });
    });
  }
  function close() {
    current = -1;
    $('galViewer').hidden = true;
    $('galImg').removeAttribute('src');
  }
  function show(i) {
    var p = photos[i];
    if (!p) return close();
    var same = current >= 0 && $('galImg').dataset.id === String(p.id);
    current = i;
    $('galViewer').hidden = false;
    $('galInfo').hidden = true;
    $('galPrev').disabled = i === 0;
    $('galNext').disabled = i === photos.length - 1;
    $('galDate').textContent = p.date.toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' });
    $('galTime').textContent = p.date.toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' });
    info(p);
    if (same && $('galImg').getAttribute('src')) return;
    zoom(1);
    $('galImg').dataset.id = p.id;
    if (fulls[p.id]) { $('galImg').src = fulls[p.id]; $('galLoad').textContent = ''; return; }
    if (thumbs[p.id]) $('galImg').src = thumbs[p.id]; else $('galImg').removeAttribute('src');
    $('galLoad').textContent = 'Memuat...';
    queue = queue.filter(function (j) { return j.kind === 0 || j.tweet || j.remote; });
    if (pending && pending.kind === 1 && pending.id === p.id) return;
    fetchFile(p.id, 1, function (blob) {
      var selected = photos[current] && photos[current].id === p.id;
      if (!blob) { if (selected) $('galLoad').textContent = 'Gagal memuat foto'; return; }
      fulls[p.id] = URL.createObjectURL(blob);
      order.push(p.id);
      if (order.length > 6) forgetFull(order.shift());
      if (selected) { $('galImg').src = fulls[p.id]; $('galLoad').textContent = ''; }
    }, true);
  }
  function forgetFull(id) {
    if (fulls[id]) URL.revokeObjectURL(fulls[id]);
    delete fulls[id];
  }
  function step(d) { if (photos[current + d]) show(current + d); }
  function deleted(id, ok) {
    id = Number(id);
    if (Number(ok)) Phone.x.removed(id);
    if (!Number(ok)) { if (open) { $('galLoad').textContent = ''; refresh(); } return; }
    if (thumbs[id]) URL.revokeObjectURL(thumbs[id]);
    delete thumbs[id];
    forgetFull(id);
    order = order.filter(function (x) { return x !== id; });
    var at = photos.map(function (p) { return p.id; }).indexOf(id);
    if (at < 0) return;
    var selected = current >= 0 && photos[current] ? photos[current].id : 0;
    photos.splice(at, 1);
    draw();
    if (!selected) return;
    var keep = photos.map(function (p) { return p.id; }).indexOf(selected);
    current = -1;
    if (keep >= 0) show(keep); else if (photos.length) show(Math.min(at, photos.length - 1)); else close();
  }
  function toggle(on) {
    if (on === open) return;
    open = on;
    $('gallery').hidden = !on;
    close();
    queue = queue.filter(function (j) { return j.tweet || j.remote; });
    if (!on) return;
    photos = [];
    $('galGrid').textContent = '';
    $('galCount').textContent = '';
    status('loading');
    if (Phone.live) refresh(); else status('empty', 'Tidak tersedia', 'Gallery hanya aktif di dalam game.');
  }

  $('galHome').onclick = function () { Phone.emit('phone:home'); };
  $('galBack').onclick = close;
  $('galPrev').onclick = function () { step(-1); };
  $('galNext').onclick = function () { step(1); };
  $('galIn').onclick = function () { zoom(scale + 0.5); };
  $('galOut').onclick = function () { zoom(scale - 0.5); };
  $('galInfoBtn').onclick = function () { $('galInfo').hidden = !$('galInfo').hidden; };
  function confirmDelete(id) {
    Phone.actions('Foto ini akan dihapus permanen.', [{ label: 'Hapus Foto', danger: true, run: function () {
      if (photos[current] && photos[current].id === id) $('galLoad').textContent = 'Menghapus...';
      send('gal:del', id);
    } }]);
  }
  function share(id) { Phone.x.compose(id); Phone.open(3); }
  $('galDel').onclick = function () { $('galInfo').hidden = true; if (photos[current]) confirmDelete(photos[current].id); };
  var stage = $('galStage');
  stage.addEventListener('wheel', function (e) { zoom(scale + (e.deltaY < 0 ? 0.4 : -0.4)); });
  stage.addEventListener('pointerdown', function (e) {
    drag = { x: e.clientX, y: e.clientY, px: px, py: py };
    stage.setPointerCapture(e.pointerId);
  });
  stage.addEventListener('pointermove', function (e) {
    if (!drag || scale === 1) return;
    var k = Number($('phone').style.scale) || 1;
    px = drag.px + (e.clientX - drag.x) / k;
    py = drag.py + (e.clientY - drag.y) / k;
    zoom(scale);
  });
  stage.addEventListener('pointerup', function (e) {
    if (!drag) return;
    var dx = e.clientX - drag.x, dy = e.clientY - drag.y;
    drag = null;
    if (scale === 1 && Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy)) return step(dx < 0 ? 1 : -1);
    if (Math.abs(dx) + Math.abs(dy) > 6) return;
    if (Date.now() - lastTap < 350) { zoom(scale > 1 ? 1 : 2.5); lastTap = 0; }
    else lastTap = Date.now();
  });
  stage.addEventListener('pointercancel', function () { drag = null; });
  document.addEventListener('keydown', function (e) {
    if (!open || current < 0) return;
    if (e.key === 'ArrowLeft') step(-1);
    if (e.key === 'ArrowRight') step(1);
  });

  Phone.on('gal:ack', ack);
  Phone.on('gal:done', done);
  Phone.on('gal:item', item);
  Phone.on('gal:listend', listEnd);
  Phone.on('gal:data', data);
  Phone.on('gal:busy', busy);
  Phone.on('gal:deleted', deleted);

  // ---------- dipakai aplikasi X ----------
  function list(callback) {
    picker = { req: ++pickReq, ids: [], done: callback };
    send('gal:list', picker.req);
  }
  // foto milik sendiri (id), foto pada postingan (tweet = {slot, serial, index}),
  // atau foto bersama lain yang diperiksa server (remote = {key, send(req, kind, offset)})
  function load(source, kind, callback) {
    var other = source.tweet || source.remote;
    var key = source.tweet ? source.tweet.serial + ':' + source.tweet.index : source.remote ? source.remote.key : source.id;
    var cache = other ? shared[kind] : (kind ? fulls : thumbs);
    if (cache[key]) return callback(cache[key]);
    var job = { id: source.id || 0, kind: kind, tweet: source.tweet, remote: source.remote, callback: function (blob) {
      if (blob) {
        cache[key] = cache[key] || URL.createObjectURL(blob);
        if (!other && kind && order.indexOf(key) < 0) order.push(key);
        if (!other && order.length > 6) forgetFull(order.shift());
        if (other) keepShared(kind, key);
      }
      callback(blob ? cache[key] : null);
    } };
    if (kind) queue.unshift(job); else queue.push(job);
    pump();
  }

  var recent = [[], []];
  function keepShared(kind, key) {
    var keys = recent[kind];
    if (keys.indexOf(key) < 0) keys.push(key);
    // gambar yang sudah tampil tetap terlihat; hanya cache-nya yang dilepas
    if (keys.length <= (kind ? 6 : 60)) return;
    var old = keys.shift(), url = shared[kind][old];
    delete shared[kind][old];
    setTimeout(function () { URL.revokeObjectURL(url); }, 30000);
  }
  // ponsel ditutup: lepaskan foto penuh, thumbnail dipertahankan
  function trim() {
    order.forEach(forgetFull);
    order = [];
    Object.keys(shared[1]).forEach(function (k) { URL.revokeObjectURL(shared[1][k]); delete shared[1][k]; });
    recent[1] = [];
  }
  $('galShare').onclick = function () {
    if (photos[current]) share(photos[current].id);
  };

  return { toggle: toggle, upload: upload, list: list, load: load, trim: trim };
})();
