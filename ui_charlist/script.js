var $ = function (id) { return document.getElementById(id); };
function emit(name, value) { if (window.cef && cef.emit) cef.emit(name, value); }
function add(parent, tag, text) {
  var el = document.createElement(tag);
  el.textContent = text;
  parent.appendChild(el);
  return el;
}
var cards = [0, 1].map(function () {
  var card = add($('slots'), 'div', '');
  card.className = 'card';
  return card;
});
function slot(i, name, level, bank) {
  var card = cards[i];
  card.textContent = '';
  add(card, 'small', 'Slot ' + (i + 1));
  add(card, 'h2', name ? name.replace('_', ' ') : 'Kosong');
  add(card, 'small', name ? 'Level ' + level + ' • Bank $' + bank : 'Belum ada karakter');
  var b = add(card, 'button', name ? 'Mainkan' : '+ Buat Karakter');
  b.className = 'main';
  b.onclick = function () { emit('char:select', i); };
}
$('quit').onclick = function () { emit('char:quit', 0); };
if (window.cef && cef.on) cef.on('char:slot', function (i, name, level, bank) { slot(Number(i), name, level, bank); });
else { slot(0, 'Udin_Ahmad', 3, '5,000'); slot(1, '', 0, 0); }
