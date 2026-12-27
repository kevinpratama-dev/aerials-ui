// komponen UI bersama: haptic, action sheet, context menu, tekan lama, tarik sheet, state, tema status bar
(function () {
  var $ = Phone.$, el = Phone.el, closing = null;

  function scale() { var s = $('screen'); return s.getBoundingClientRect().width / s.offsetWidth || 1; }

  Phone.haptic = function (kind) {
    var p = $('phone');
    if ($('screen').classList.contains('still')) return;
    p.classList.remove('hap-tick', 'hap-error');
    void p.offsetWidth;
    p.classList.add(kind === 'error' ? 'hap-error' : 'hap-tick');
  };

  Phone.closeActions = function () { if (closing) closing(); };

  // items: [{label, danger, run}]; point = {x, y} menjadikannya context menu
  function overlay(title, items, onClose, point) {
    Phone.closeActions();
    var wrap = el('div', 'actWrap' + (point ? ' context' : ''), $('screen'));
    var sheet = el('div', 'actSheet', wrap), group = el('div', 'actGroup', sheet);
    function close() {
      if (closing !== close) return;
      closing = null;
      wrap.parentNode.removeChild(wrap);
      if (onClose) onClose();
    }
    closing = close;
    if (title) el('div', 'actTitle', group, title);
    items.forEach(function (i) {
      el('button', i.danger ? 'danger' : '', group, i.label).onclick = function () { close(); if (i.run) i.run(); };
    });
    if (!point) el('button', 'actCancel', sheet, 'Batal').onclick = close;
    else {
      var r = $('screen').getBoundingClientRect(), k = scale();
      var x = (point.x - r.left) / k, y = (point.y - r.top) / k;
      sheet.style.left = Math.max(12, Math.min(x - 40, $('screen').offsetWidth - 232)) + 'px';
      sheet.style.top = Math.max(56, Math.min(y, $('screen').offsetHeight - sheet.offsetHeight - 30)) + 'px';
    }
    wrap.onclick = function (e) { if (e.target === wrap) close(); };
  }
  Phone.actions = function (title, items, onClose) { overlay(title, items, onClose); };
  Phone.menu = function (point, items) { overlay('', items, null, point); };

  // tekan lama atau klik kanan; klik biasa tetap berjalan
  Phone.hold = function (node, run) {
    var timer, fired, from, click = node.onclick;
    node.onclick = function (e) { if (fired) fired = false; else if (click) click.call(node, e); };
    function stop() { clearTimeout(timer); }
    function fire(p) { fired = true; Phone.haptic(); run(p); }
    node.oncontextmenu = function (e) { e.preventDefault(); stop(); if (!fired) fire({ x: e.clientX, y: e.clientY }); };
    node.onpointerdown = function (e) {
      fired = false;
      from = { x: e.clientX, y: e.clientY };
      timer = setTimeout(function () { fire(from); }, 450);
    };
    node.onpointermove = function (e) { if (from && Math.abs(e.clientX - from.x) + Math.abs(e.clientY - from.y) > 10) stop(); };
    node.onpointerup = node.onpointerleave = node.onpointercancel = stop;
  };

  // tarik pegangan ke bawah untuk menutup sheet
  Phone.dragDismiss = function (sheet, handle, close) {
    var y = null, dy = 0;
    handle.classList.add('grab');
    handle.addEventListener('pointerdown', function (e) {
      if (e.target.closest('button, input')) return;
      y = e.clientY; dy = 0;
      handle.setPointerCapture(e.pointerId);
      sheet.style.transition = 'none';
    });
    handle.addEventListener('pointermove', function (e) {
      if (y === null) return;
      dy = Math.max(0, (e.clientY - y) / scale());
      sheet.style.translate = '0 ' + dy + 'px';
    });
    function end() {
      if (y === null) return;
      y = null;
      sheet.style.transition = 'translate .3s cubic-bezier(.32,.72,0,1)';
      sheet.style.translate = '';
      if (dy > 90) close();
    }
    handle.addEventListener('pointerup', end);
    handle.addEventListener('pointercancel', end);
  };

  // kind: 'empty' | 'error'. action: {label, run}
  Phone.state = function (parent, kind, title, text, action) {
    var box = el('div', 'uiState ' + kind, parent);
    if (title) el('b', '', box, title);
    if (text) el('span', '', box, text);
    if (action) el('button', 'uiButton', box, action.label).onclick = action.run;
    return box;
  };
  // spinner yang berubah jadi error bila tidak ada balasan
  Phone.loading = function (parent, action) {
    var box = el('div', 'uiState', parent);
    el('i', 'uiSpin', box);
    setTimeout(function () {
      if (!box.isConnected || !box.querySelector('.uiSpin')) return;
      box.textContent = '';
      box.classList.add('error');
      el('b', '', box, 'Gagal memuat');
      el('span', '', box, action ? 'Server belum merespons.' : 'Server belum merespons. Tutup lalu buka lagi aplikasi ini.');
      if (action) el('button', 'uiButton', box, action.label).onclick = action.run;
    }, 12000);
    return box;
  };

  // warna status bar mengikuti konten di bawahnya (mode terang)
  var APPS = ['appview', 'chat', 'settings', 'vehapp', 'gallery', 'xapp', 'uberapp', 'marketapp', 'musicapp', 'googleapp'];
  function statusBar() {
    var lit = APPS.some(function (id) { return !$(id).hidden; });
    var st = $('waStatus');
    if (!st.hidden) lit = !/st-(viewer|edit|clear)/.test(st.className);
    if (!$('call').hidden || !$('camera').hidden || document.querySelector('.panel.open') || !$('lock').classList.contains('open')) lit = false;
    $('screen').classList.toggle('litbar', lit);
  }
  var watch = new MutationObserver(statusBar);
  APPS.concat(['waStatus', 'call', 'camera', 'lock', 'notifCenter', 'controlCenter']).forEach(function (id) {
    watch.observe($(id), { attributes: true, attributeFilter: ['hidden', 'class'] });
  });
  statusBar();

  // Escape menutup lapisan teratas dulu
  window.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && closing) { e.stopPropagation(); closing(); }
  }, true);
})();
