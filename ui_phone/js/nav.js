// navigasi lock / home / panel dan gesture
Phone.nav = (function () {
  var $ = Phone.$, start = null, swiped = false;
  function closePanels() {
    var open = Phone.all('.panel.open');
    open.forEach(function (p) { p.classList.remove('open'); });
    return open.length > 0;
  }
  function locked() { return !$('lock').classList.contains('open'); }
  function unlock() { $('lock').classList.add('open'); $('home').hidden = false; }
  function lock() { closePanels(); $('lock').classList.remove('open'); $('home').hidden = true; }
  function home() {
    if (closePanels()) return;
    if (locked()) unlock(); else Phone.home.page(0);
  }
  // usap: dari atas = panel (kiri notifikasi, kanan kontrol), ke atas = home, samping = halaman
  function swipe(dx, dy, x, y) {
    if (Math.abs(dx) > Math.abs(dy)) { if (!locked()) Phone.home.step(dx < 0 ? 1 : -1); }
    else if (dy > 0 && y < 0.15) { closePanels(); $(x < 0.6 ? 'notifCenter' : 'controlCenter').classList.add('open'); }
    else if (dy < 0) home();
  }
  $('screen').addEventListener('pointerdown', function (e) {
    swiped = false;
    start = e.target.type === 'range' ? null : { x: e.clientX, y: e.clientY };
  });
  window.addEventListener('pointerup', function (e) {
    if (!start) return;
    var r = $('screen').getBoundingClientRect(), dx = e.clientX - start.x, dy = e.clientY - start.y;
    if (Math.max(Math.abs(dx), Math.abs(dy)) > 40) {
      swiped = true;
      swipe(dx, dy, (start.x - r.left) / r.width, (start.y - r.top) / r.height);
    }
    start = null;
  });
  // usapan tidak boleh ikut mengklik ikon
  $('screen').addEventListener('click', function (e) { if (swiped) { e.stopPropagation(); swiped = false; } }, true);
  // klik status bar = alternatif usap dari atas
  $('statusbar').addEventListener('click', function (e) {
    var r = this.getBoundingClientRect();
    if (!closePanels()) swipe(0, 1, (e.clientX - r.left) / r.width, 0);
  });
  $('homebar').addEventListener('click', home);
  $('power').addEventListener('click', function () { Phone.emit('phone:close'); });
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape') Phone.emit('phone:close');
    if (e.key === 'ArrowRight') Phone.home.step(1);
    if (e.key === 'ArrowLeft') Phone.home.step(-1);
  });
  return { lock: lock, unlock: unlock, closePanels: closePanels };
})();
