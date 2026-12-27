// sambungan event dari server, dimuat terakhir
(function () {
  var $ = Phone.$, NONE = 0, MAIN = 1, APP = 2, CALL = 3, CAMERA = 4, GALLERY = 5, XAPP = 6, CHAT = 7, VEHICLE = 8, BANK = 9, DROP = 10, UBER = 11, MARKET = 12, MUSIC = 13, YOUTUBE = 14;
  var shown = NONE, pending = null;
  Phone.open = function (id) {
    if (shown === MAIN) return Phone.launch(id);
    pending = id;
    Phone.emit('phone:home');
  };
  function view(v, fresh) {
    v = Number(v);
    shown = v;
    $('phone').hidden = v === NONE;
    $('call').hidden = v !== CALL;
    if (v !== APP) { Phone.home.reset(); Phone.app.reset(); } else $('appview').hidden = false;
    if (Number(fresh)) { Phone.nav.lock(); Phone.home.page(0); }
    if (v === CALL || v === CAMERA || v === GALLERY || v === XAPP || v === CHAT || v === VEHICLE || v === BANK || v === DROP || v === UBER || v === MARKET || v === MUSIC || v === YOUTUBE) Phone.nav.closePanels();
    Phone.closeAlert();
    if (v !== MAIN) Phone.settings.close();
    Phone.chat.toggle(v === CHAT);
    if (v !== CHAT || Number(fresh)) Phone.status.close();
    if (v === NONE) Phone.gallery.trim();
    Phone.camera.toggle(v === CAMERA);
    Phone.gallery.toggle(v === GALLERY);
    Phone.x.toggle(v === XAPP);
    Phone.vehicle.toggle(v === VEHICLE);
    Phone.bank.toggle(v === BANK);
    Phone.airdrop.toggle(v === DROP);
    if (v === NONE || Number(fresh)) Phone.airdrop.reset();
    Phone.uber.toggle(v === UBER);
    Phone.market.toggle(v === MARKET);
    Phone.music.toggle(v === MUSIC);
    Phone.music.interrupt(v === CALL || v === YOUTUBE);
    Phone.youtube.toggle(v === YOUTUBE);
    if (pending !== null && v === MAIN) Phone.launch(pending);
    if (v !== APP) pending = null;
  }
  function fit() { $('phone').style.scale = Math.min(1, (window.innerHeight - 40) / 764, (window.innerWidth - 48) / 364); }
  window.addEventListener('resize', fit);
  fit();
  Phone.on('phone:state', Phone.setState);
  Phone.on('phone:calldata', Phone.setCall);
  Phone.on('phone:notif', Phone.notify);
  Phone.on('phone:clear', Phone.clearNotifs);
  Phone.on('phone:view', view);
  Phone.on('phone:toast', Phone.toast);
  Phone.on('phone:dlgpart', Phone.app.part);
  Phone.on('phone:dlg', Phone.app.show);
  if (Phone.live) return Phone.emit('phone:ready');
  // pratinjau di browser biasa
  Phone.setState(76, 0, '13:50', '25 Desember 2026', '08571234567');
  Phone.notify('Udin', 'Halo, lagi di mana?', '13:48', 0);
  view(1, 1);
})();
