var $ = function (id) { return document.getElementById(id); };

/* Siluet kota: dua lapis gedung dengan jendela menyala */
(function () {
  var seed = 7, out = '';
  function rnd() { seed = (seed * 16807) % 2147483647; return seed / 2147483647; }
  function layer(color, min, max, lights) {
    for (var x = 0; x < 1440;) {
      var w = 40 + rnd() * 60, h = min + rnd() * (max - min), y = 400 - h;
      out += '<rect x="' + x + '" y="' + y + '" width="' + w + '" height="' + h + '" fill="' + color + '"/>';
      if (lights) for (var wy = y + 14; wy < 385; wy += 18)
        for (var wx = x + 9; wx < x + w - 10; wx += 14)
          if (rnd() < .13) out += '<rect x="' + wx + '" y="' + wy + '" width="4" height="6" fill="#f5b50a" opacity="' + (.35 + rnd() * .5) + '"/>';
      x += w + 2;
    }
  }
  layer('#1c1d22', 120, 290, false);
  layer('#0e0f12', 50, 210, true);
  $('city').innerHTML = out;
})();

var needPin = false;

function say(text) { $('msg').textContent = text; }

function submit() {
  var pin = needPin ? $('pin').value.trim() : '';
  var p = $('pass').value;
  if (needPin && !/^\d+$/.test(pin)) return say('Isi kode verifikasi dengan angka.');
  if (p.length < 7 || p.length > 32) return say('Panjang kata sandi harus 7-32 karakter.');
  if (!/^[A-Za-z0-9_.@#\[\]()]+$/.test(p)) return say('Hanya boleh A-Z, a-z, 0-9, _ . @ # [ ] ( )');
  if (p !== $('pass2').value) return say('Ulangan kata sandi tidak sama.');
  say('');
  if (window.cef && cef.emit) cef.emit('auth:register', pin, p);
  else say('Mode pratinjau: data register terkirim.');
}
if (window.cef && cef.on) {
  cef.on('reg:user', function (name, pinRequired) {
    needPin = !!Number(pinRequired);
    $('user').value = name;
    $('pinbox').hidden = !needPin;
    $(needPin ? 'pin' : 'pass').focus();
  });
  cef.on('reg:error', say);
} else {
  needPin = true;
  $('pinbox').hidden = false;
}
$('go').onclick = submit;
$('show').onclick = function () {
  var type = $('pass').type === 'password' ? 'text' : 'password';
  $('pass').type = $('pass2').type = type;
  this.textContent = type === 'text' ? 'Sembunyikan kata sandi' : 'Lihat kata sandi';
};
document.onkeydown = function (e) { if (e.keyCode === 13 && e.target.tagName !== 'BUTTON') submit(); };
