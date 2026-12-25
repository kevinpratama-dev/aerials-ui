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

function submit() {
  var p = $('pass').value;
  if (!p) return $('msg').textContent = 'Isi kata sandi dulu.';
  $('msg').textContent = '';
  if (window.cef && cef.emit) cef.emit('auth:login', p);
  else $('msg').textContent = 'Mode pratinjau: data login terkirim.';
}
if (window.cef && cef.on) cef.on('auth:user', function (name) {
  $('user').value = name;
  $('pass').focus();
});
$('go').onclick = submit;
$('eye').onclick = function () {
  var hidden = $('pass').type === 'password';
  $('pass').type = hidden ? 'text' : 'password';
  this.textContent = hidden ? 'Sembunyikan' : 'Lihat';
};
document.onkeydown = function (e) { if (e.keyCode === 13 && e.target.tagName !== 'BUTTON') submit(); };
