Phone.camera = (function () {
  var $ = Phone.$, RATIOS = { photo: 3 / 4, square: 1, wide: 16 / 9 }, DELAYS = [0, 3, 10];
  var open = false, selfie = false, mode = 'photo', zoom = 1, delay = 0, busy = false;
  var count = null, watch = null, drag = null, sent = 0, url = null, session = 0, shot = null;
  var view = $('camCanvas'), ctx = view.getContext('2d'), raw = document.createElement('canvas');

  function status(text) { $('camStatus').textContent = text; $('camStatus').hidden = !text; }
  function supported() { return !!(window.cef && cef.screen && cef.screen.start); }
  function fit(maxW, maxH) {
    var r = window.innerWidth / window.innerHeight, w = maxW, h = Math.round(maxW / r);
    if (h > maxH) { h = maxH; w = Math.round(maxH * r); }
    return { w: w - w % 2, h: h - h % 2 };
  }
  function render(frame, target) {
    raw.width = frame.width; raw.height = frame.height;
    raw.getContext('2d').putImageData(new ImageData(new Uint8ClampedArray(frame.data), frame.width, frame.height), 0, 0);
    var r = RATIOS[mode], w = frame.width, h = frame.height;
    if (w / h > r) w = h * r; else h = w / r;
    w = Math.round(w / zoom); h = Math.round(h / zoom);
    if (target.width !== w || target.height !== h) { target.width = w; target.height = h; }
    target.getContext('2d').drawImage(raw, (frame.width - w) / 2, (frame.height - h) / 2, w, h, 0, 0, w, h);
  }
  function expect(ms, fail) { clearTimeout(watch); watch = setTimeout(fail, ms); }
  function preview() {
    var size = fit(854, 480), id = ++session;
    expect(3000, function () { status('Tidak ada gambar dari game. Coba matikan anti-aliasing.'); });
    cef.screen.start(function (frame) {
      if (!open || id !== session) return;
      clearTimeout(watch);
      status('');
      render(frame, view);
    }, size.w, size.h, 15);
  }
  function capture() {
    var size = fit(1280, 720), id = ++session;
    expect(3000, function () { busy = false; status('Gagal mengambil foto'); preview(); });
    cef.screen.start(function (frame) {
      if (!open || id !== session || frame.width !== size.w || frame.height !== size.h) return;
      clearTimeout(watch);
      session++;
      cef.screen.stop();
      var shot = document.createElement('canvas');
      render(frame, shot);
      flash();
      // server menolak di atas 600 KB: turunkan kualitas bila perlu
      (function encode(quality) {
        shot.toBlob(function (blob) {
          if (!open) return;
          if (blob && blob.size > 600000 && quality > 0.5) return encode(quality - 0.15);
          busy = false;
          if (blob) keep(blob); else status('Gagal membuat JPEG');
          preview();
        }, 'image/jpeg', quality);
      })(0.92);
    }, size.w, size.h, 5);
  }
  function flash() {
    var f = $('camFlash');
    f.classList.remove('go');
    void f.offsetWidth;
    f.classList.add('go');
    try {
      var audio = flash.audio || (flash.audio = new AudioContext()), length = audio.sampleRate * 0.07;
      var buffer = audio.createBuffer(1, length, audio.sampleRate), data = buffer.getChannelData(0), source = audio.createBufferSource();
      for (var i = 0; i < length; i++) data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / length, 4) * 0.5;
      source.buffer = buffer;
      source.connect(audio.destination);
      source.start();
    } catch (e) {}
  }
  function forget() {
    if (url) URL.revokeObjectURL(url);
    url = null;
    $('camThumb').style.backgroundImage = '';
    $('camShot').removeAttribute('src');
    $('camReview').hidden = true;
  }
  function keep(blob) {
    forget();
    url = URL.createObjectURL(blob);
    $('camThumb').style.backgroundImage = 'url(' + url + ')';
    $('camShot').src = url;
    var label = 'JPEG ' + Math.round(blob.size / 1024) + ' KB - ', mine = url;
    shot = Phone.gallery.upload(blob, function (text) {
      if (url === mine) $('camInfo').textContent = label + text;
    });
  }
  function stopCount() {
    clearInterval(count);
    count = null;
    $('camCount').textContent = '';
  }
  function shutter() {
    if (!open || busy || !supported()) return;
    if (count) return stopCount();
    var left = DELAYS[delay];
    function fire() { stopCount(); busy = true; capture(); }
    if (!left) return fire();
    $('camCount').textContent = left;
    count = setInterval(function () {
      if (--left > 0) $('camCount').textContent = left; else fire();
    }, 1000);
  }
  function select(sel, el) {
    Phone.all(sel).forEach(function (b) { b.classList.toggle('on', b === el); });
  }
  function reset() {
    selfie = false; mode = 'photo'; zoom = 1; delay = 0; busy = false; drag = null;
    stopCount();
    clearTimeout(watch);
    forget();
    select('[data-zoom]', document.querySelector('[data-zoom="1"]'));
    select('[data-mode]', document.querySelector('[data-mode="photo"]'));
    $('camTimer').textContent = 'Timer Off';
    $('camTimer').classList.remove('on');
    ctx.clearRect(0, 0, view.width, view.height);
  }
  function toggle(show) {
    if (show === open) return;
    open = show;
    session++;
    if (supported()) cef.screen.stop();
    reset();
    $('camera').hidden = !show;
    if (!show) return;
    status('Membuka kamera...');
    if (supported()) preview();
    else status('Kamera butuh plugin omp-cef 1.4.0 atau lebih baru');
  }

  Phone.all('[data-zoom]').forEach(function (b) {
    b.onclick = function () { zoom = Number(b.dataset.zoom); select('[data-zoom]', b); };
  });
  Phone.all('[data-mode]').forEach(function (b) {
    b.onclick = function () { if (busy) return; mode = b.dataset.mode; select('[data-mode]', b); };
  });
  $('camTimer').onclick = function () {
    stopCount();
    delay = (delay + 1) % DELAYS.length;
    this.textContent = 'Timer ' + (DELAYS[delay] ? DELAYS[delay] + 's' : 'Off');
    this.classList.toggle('on', delay > 0);
  };
  $('camFlip').onclick = function () {
    if (busy) return;
    selfie = !selfie;
    this.classList.toggle('turn', selfie);
    Phone.emit('phone:camside', selfie ? 1 : 0);
  };
  $('camShutter').onclick = shutter;
  $('camClose').onclick = function () { Phone.emit('phone:home'); };
  $('camThumb').onclick = function () { if (url) $('camReview').hidden = false; };
  $('camDone').onclick = function () { $('camReview').hidden = true; };
  $('camDelete').onclick = function () {
    if (shot) shot.remove();
    shot = null;
    forget();
  };

  $('camView').addEventListener('pointerdown', function (e) {
    drag = { x: e.clientX, y: e.clientY };
    this.setPointerCapture(e.pointerId);
  });
  function orbit(e) {
    var yaw = Math.round((drag.x - e.clientX) * 0.6), pitch = Math.round((e.clientY - drag.y) * 0.4);
    if (!yaw && !pitch) return;
    sent = Date.now();
    drag = { x: e.clientX, y: e.clientY };
    if (Phone.live) cef.emit('phone:camorbit', yaw, pitch);
  }
  $('camView').addEventListener('pointermove', function (e) { if (drag && Date.now() - sent >= 120) orbit(e); });
  ['pointerup', 'pointercancel'].forEach(function (n) {
    $('camView').addEventListener(n, function (e) {
      if (drag && n === 'pointerup') orbit(e);
      drag = null;
    });
  });

  return { toggle: toggle };
})();
