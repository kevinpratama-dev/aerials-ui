// sambungan event dari server, dimuat terakhir
(function () {
  var $ = Phone.$, NONE = 0, APP = 2, CALL = 3;
  function view(v, fresh) {
    v = Number(v);
    $('phone').hidden = v === NONE;
    if (v !== APP) Phone.ui.close();
    $('call').hidden = v !== CALL;
    if (v !== APP) Phone.home.reset(); else $('appview').hidden = false;
    if (Number(fresh)) { Phone.nav.lock(); Phone.home.page(0); }
    if (v === CALL) Phone.nav.closePanels();
  }
  function fit() { $('phone').style.scale = Math.min(1, (window.innerHeight - 40) / 740); }
  window.addEventListener('resize', fit);
  fit();
  Phone.on('phone:state', Phone.setState);
  Phone.on('phone:calldata', Phone.setCall);
  Phone.on('phone:notif', Phone.notify);
  Phone.on('phone:clear', Phone.clearNotifs);
  Phone.on('phone:view', view);
  if (Phone.live) return Phone.emit('phone:ready');
  // pratinjau di browser biasa
  Phone.setState(76, 0, '13:50', '25 Desember 2026', '08571234567');
  Phone.notify('Udin', 'Halo, lagi di mana?', '13:48', 0);
  view(1, 1);
})();
