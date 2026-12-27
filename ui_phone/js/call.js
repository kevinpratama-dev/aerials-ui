// layar panggilan suara
(function () {
  var box = Phone.$('call'), timer = null, peer = '';
  function q(s) { return box.querySelector(s); }

  // Halaman tidak difokuskan saat menelepon, jadi klik ditangkap textdraw di server.
  // Kirim posisi tombol dalam koordinat textdraw (640x448), dikali 10.
  function sendRects() {
    if (box.hidden || Phone.$('phone').hidden) return;
    var sx = 6400 / window.innerWidth, sy = 4480 / window.innerHeight, out = [];
    Phone.all('#call [data-call]').forEach(function (b) {
      if (b.hidden || b.disabled) return;
      var a = b.getBoundingClientRect();
      if (!a.width) return;
      // area klik = lingkaran tombol beserta labelnya
      out.push([Number(b.dataset.call), Math.round(a.left * sx), Math.round(a.top * sy),
        Math.round(a.width * sx), Math.round(a.height * sy)].join(','));
    });
    if (out.length) Phone.emit('phone:callrects', out.join(';'));
  }
  function sync() {
    clearTimeout(timer);
    timer = setTimeout(sendRects, 300); // tunggu tampilan dan skala selesai
  }

  Phone.setCall = function (mode, name, time, number, level, voice, caps, muted, speaker) {
    var m = Number(mode);
    caps = Number(caps);
    peer = String(name);
    box.dataset.mode = m;
    q('h1').textContent = name;
    Phone.$('avatar').textContent = String(name).charAt(0).toUpperCase();
    q('.state').textContent = m === 1 ? 'Panggilan masuk' : m === 2 ? 'Berdering\u2026' : time;
    q('.voice').textContent = m !== 3 ? String(number)
      : !Number(voice) ? 'Voice server belum mengonfirmasi sambungan suara.'
      : Number(muted) ? 'Mic kamu dimatikan' : 'Tahan tombol voice untuk bicara';
    q('.signal').textContent = level === undefined ? '' : 'Sinyal seluler ' + Number(level) + '/4';
    if (m !== 3) q('.talk').textContent = '';
    Phone.all('#call [data-call]').forEach(function (b) {
      var a = Number(b.dataset.call);
      if (a < 3) { b.hidden = m === 1 ? a === 2 : a !== 2; return; }
      b.hidden = m !== 3;
      b.disabled = !(caps & (a === 3 ? 1 : 2));
      b.setAttribute('aria-pressed', Number(a === 3 ? muted : speaker) === 1 ? 'true' : 'false');
    });
    q('.hint').textContent = 'Kamu tetap bisa berjalan. ESC menyembunyikan kursor, /callui menampilkannya lagi.';
    sync();
  };

  Phone.on('phone:voice', function (self, other) {
    box.classList.toggle('talking', !!(Number(self) || Number(other)));
    q('.talk').textContent = Number(other) ? peer + ' sedang bicara\u2026' : Number(self) ? 'Kamu sedang bicara\u2026' : '';
  });
  Phone.on('phone:callsync', sync);
  window.addEventListener('resize', sync);
  // cadangan bila halaman sedang difokuskan (klik langsung)
  Phone.all('#call [data-call]').forEach(function (b) {
    b.addEventListener('click', function () { Phone.emit('phone:call', Number(b.dataset.call)); });
  });
})();
