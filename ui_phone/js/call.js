// layar panggilan suara
Phone.setCall = function (mode, name, time, number, level, voice, caps, muted, speaker) {
  var box = Phone.$('call'), m = Number(mode), q = function (s) { return box.querySelector(s); };
  caps = Number(caps);
  q('h1').textContent = name;
  Phone.$('avatar').textContent = String(name).charAt(0).toUpperCase();
  q('.state').textContent = m === 1 ? 'Panggilan masuk' : m === 2 ? 'Berdering\u2026' : time;
  q('.voice').textContent = m !== 3 ? '' : Number(voice) ? 'Tersambung. Tahan tombol voice untuk bicara.'
    : 'Panggilan tersambung, tetapi suara belum terkonfirmasi oleh voice server.';
  q('.signal').textContent = level === undefined ? '' : 'Sinyal seluler ' + Number(level) + '/4';
  Phone.all('#call [data-call]').forEach(function (b) {
    var a = Number(b.dataset.call);
    if (a < 3) { b.hidden = m === 1 ? a === 2 : a !== 2; return; }
    var on = Number(a === 3 ? muted : speaker) === 1;
    b.disabled = m !== 3 || !(caps & (a === 3 ? 1 : 2));
    b.setAttribute('aria-pressed', on ? 'true' : 'false');
  });
  q('.hint').textContent = m !== 3 ? '' : (caps === 3 ? '' : 'Mute/Speaker belum didukung voice server. ')
    + 'ESC melepas kursor, /callui memunculkannya lagi.';
};
Phone.all('#call [data-call]').forEach(function (b) {
  b.addEventListener('click', function () { Phone.emit('phone:call', Number(b.dataset.call)); });
});
