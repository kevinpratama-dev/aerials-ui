var $ = function (id) { return document.getElementById(id); };
var months = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
var date = { y: 2000, m: 1, d: 1 }, locked = null;
function emit(name, value) { if (window.cef && cef.emit) cef.emit(name, value); }
function say(text) { $('msg').textContent = text; }

function draw() {
  var max = new Date(date.y, date.m, 0).getDate();
  date.d = Math.min(date.d, max);
  $('y').textContent = date.y;
  $('m').textContent = months[date.m - 1];
  $('days').textContent = '';
  for (var i = 1; i <= max; i++) {
    var b = document.createElement('button');
    b.type = 'button';
    b.textContent = i;
    if (i === date.d) b.className = 'on';
    b.onclick = function () { date.d = Number(this.textContent); draw(); };
    $('days').appendChild(b);
  }
}
document.querySelectorAll('[data-k]').forEach(function (b) {
  b.onclick = function () {
    var k = b.dataset.k, v = date[k] + Number(b.dataset.d);
    date[k] = k === 'm' ? (v + 11) % 12 + 1 : Math.max(1900, Math.min(new Date().getFullYear(), v));
    draw();
  };
});
[1, 2].forEach(function (g) {
  $('g' + g).onclick = function () {
    $('g1').className = g === 1 ? 'on' : '';
    $('g2').className = g === 2 ? 'on' : '';
    emit('char:gender', g);
  };
});
function cap(s) { s = s.trim().toLowerCase(); return s.charAt(0).toUpperCase() + s.slice(1); }
$('create').onclick = function () {
  var first = locked || cap($('first').value), last = locked || cap($('last').value);
  var origin = $('origin').value.trim(), height = $('height').value, weight = $('weight').value;
  if (!first || !last || !origin || !height || !weight) return say('Lengkapi semua data.');
  if (origin.indexOf('|') >= 0) return say('Negara tidak valid.');
  say('Memproses...');
  emit('char:create', [first, last, origin, date.d, date.m, date.y, parseInt(height, 10), parseInt(weight, 10)].join('|'));
};
$('cancel').onclick = function () { emit('char:cancel', 0); };
if (window.cef && cef.on) {
  cef.on('char:init', function (name) {
    if (!name) return;
    locked = 'X';
    var parts = name.split('_');
    $('first').value = parts[0];
    $('last').value = parts[1] || '';
    $('first').readOnly = $('last').readOnly = true;
    $('cancel').hidden = true;
  });
  cef.on('char:error', say);
}
draw();
