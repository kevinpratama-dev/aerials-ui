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
  function lock() { closePanels(); Phone.settings.close(); Phone.home.stop(); $('lock').classList.remove('open'); $('home').hidden = true; }
  function home() {
    if (closePanels()) return;
    if (Phone.settings.isOpen()) return Phone.settings.close();
    if (!$('appview').hidden || !$('camera').hidden || !$('gallery').hidden || !$('xapp').hidden || !$('chat').hidden || !$('vehapp').hidden || !$('bankapp').hidden || !$('dropapp').hidden || !$('uberapp').hidden || !$('marketapp').hidden || !$('musicapp').hidden || !$('googleapp').hidden) return Phone.emit('phone:home');
    if (!locked() && Phone.home.back()) return;
    if (locked()) unlock(); else Phone.home.page(0);
  }
  // usap: dari atas = panel (kiri notifikasi, kanan kontrol), ke atas = home, samping = halaman
  function swipe(dx, dy, x, y) {
    if (Math.abs(dx) > Math.abs(dy)) { if (!start.notif && !locked()) Phone.home.step(dx < 0 ? 1 : -1); }
    else if (dy > 0 && y < 0.15) { closePanels(); $(x < 0.6 ? 'notifCenter' : 'controlCenter').classList.add('open'); }
    else if (dy < 0) home();
  }
  $('screen').addEventListener('pointerdown', function (e) {
    swiped = false;
    start = e.target.tagName === 'INPUT' || e.target.closest('#appview, #camView, #gallery, #xapp, #chat, #waStatus, #settings, #vehapp, #bankapp, #dropapp, #uberapp, #marketapp, #musicapp, #googleapp, .dropWrap, .alertWrap, .actWrap') ? null : { x: e.clientX, y: e.clientY, notif: !!e.target.closest('.notif') };
  });
  // Lock Screen mengikuti jari saat digeser ke atas
  window.addEventListener('pointermove', function (e) {
    if (start && !locked()) return;
    if (start) $('lock').style.translate = '0 ' + Math.min(0, e.clientY - start.y) + 'px';
  });
  window.addEventListener('pointerup', function (e) {
    $('lock').style.translate = '';
    if (Phone.home.dragging()) start = null;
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
    if (/INPUT|TEXTAREA/.test(e.target.tagName)) return;
    if (e.key === 'ArrowRight') Phone.home.step(1);
    if (e.key === 'ArrowLeft') Phone.home.step(-1);
  });
  return { lock: lock, unlock: unlock, closePanels: closePanels };
})();
