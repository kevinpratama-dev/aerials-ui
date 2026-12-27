// Aplikasi Vehicle: daftar kartu, pencarian, dan bottom sheet pengelolaan.
// Semua tindakan hanya permintaan; kepemilikan, jarak, uang, dan status divalidasi server.
Phone.vehicle = (function () {
  var $ = Phone.$, el = Phone.el;
  // gambar per model ID, sumber yang dipakai daftar Vehicle IDs pada dokumentasi open.mp
  var PHOTOS = 'https://assets.open.mp/assets/images/vehiclePictures/Vehicle_';
  var ACT = { TRACK: 1, VALET: 2, LOCK: 3, SHOW: 4, SHARE: 5, REVOKE: 6, SELL: 7 };
  var CAR = '<svg viewBox="0 0 60 40"><path d="M6 24l7-12h30l9 12h3v9H5v-9z"/><circle cx="17" cy="33" r="5"/><circle cx="43" cy="33" r="5"/></svg>';
  var open = false, list = [], incoming = [], loading = false, timer = null;
  var selected = 0, detail = null, keys = null, keyBuffer = [];

  function send() { if (Phone.live) cef.emit.apply(cef, arguments); }
  function act(id, action, target, value) { send('veh:do', id, action, target || 0, value || 0); }
  function current() { return list.filter(function (v) { return v.id === selected; })[0]; }

  function photo(parent, v) {
    var box = el('div', 'vehPic', parent);
    box.innerHTML = CAR;
    if (v.model < 400 || v.model > 611) return box;
    var img = document.createElement('img');
    img.alt = v.name;
    img.draggable = false;
    img.onload = function () { box.classList.add('loaded'); };
    img.onerror = function () { box.removeChild(img); };
    img.src = PHOTOS + v.model + '.jpg';
    box.appendChild(img);
    return box;
  }
  function pill(parent, text, cls) { return el('em', 'vehPill ' + (cls || ''), parent, text); }
  function pills(parent, v) {
    var row = el('div', 'vehPills', parent);
    pill(row, Phone.clean(v.status), v.vid ? 'on' : 'off');
    pill(row, v.locked ? 'Terkunci' : 'Terbuka', v.locked ? 'locked' : '');
    if (v.rental) pill(row, v.rent ? 'Rental · ' + v.rent : 'Rental', 'rent');
  }
  function sub(v) { return (v.vid ? 'VID ' + v.vid : 'Belum spawn') + ' · DB ' + v.id + ' · ' + v.plate; }

  // ---------- daftar ----------
  function message(kind, title, text, action) {
    var box = $('vehList');
    box.textContent = '';
    Phone.state(box, kind, title, text, action);
  }
  function render() {
    if (loading) return;
    var q = $('vehSearch').value.trim().toLowerCase().replace(/^#/, '');
    var rows = list.filter(function (v) {
      if (!q) return true;
      return v.name.toLowerCase().indexOf(q) >= 0 || v.plate.toLowerCase().indexOf(q) >= 0
        || String(v.id) === q || (v.vid > 0 && String(v.vid) === q);
    });
    $('vehCount').textContent = list.length + ' kendaraan';
    if (!list.length) return message('empty', 'Belum ada kendaraan', 'Kendaraan milikmu akan muncul di sini.');
    if (!rows.length) return message('empty', 'Tidak ada hasil', 'Coba nama, plat, atau Vehicle ID lain.');
    var box = $('vehList');
    box.textContent = '';
    rows.forEach(function (v) {
      var card = el('button', 'vehCard', box);
      photo(card, v);
      var info = el('div', 'vehInfo', card);
      el('b', '', info, v.name);
      el('small', '', info, sub(v));
      pills(info, v);
      card.onclick = function () { show(v.id); };
    });
  }
  function refresh() {
    loading = true;
    incoming = [];
    $('vehList').textContent = '';
    Phone.loading($('vehList'));
    clearTimeout(timer);
    timer = setTimeout(function () { loading = false; message('error', 'Gagal memuat', 'Server belum merespons.', { label: 'Muat Ulang', run: refresh }); }, 8000);
    if (Phone.live) send('veh:list', 0);
    else { loading = false; message('empty', 'Tidak tersedia', 'Vehicle hanya aktif di dalam game.'); }
  }

  // ---------- bottom sheet ----------
  function close() {
    selected = 0; detail = null; keys = null;
    $('vehSheet').hidden = $('vehShade').hidden = true;
    Phone.closeAlert();
  }
  function show(id) {
    selected = id; detail = null; keys = null;
    $('vehSheet').hidden = $('vehShade').hidden = false;
    $('vehSheet').scrollTop = 0;
    draw();
    send('veh:open', id);
  }
  function button(parent, label, cls, run, disabled) {
    var b = el('button', cls, parent, label);
    b.disabled = !!disabled;
    b.onclick = run;
    return b;
  }
  function fact(parent, label, value) {
    var f = el('div', 'vehFact', parent);
    el('span', '', f, label);
    el('b', '', f, value);
  }
  // modal berisi input angka
  function ask(title, note, fields, confirm, run) {
    var inputs = [];
    Phone.alert(title, '', [{ label: 'Batal' }, {
      label: confirm, kind: 'bold', run: function () {
        var values = inputs.map(function (i) { return /^\d{1,9}$/.test(i.value.trim()) ? Number(i.value.trim()) : -1; });
        if (values.some(function (n) { return n < 0; })) return Phone.toast('Isi dengan angka yang valid');
        run(values);
      }
    }], function (body) {
      el('p', '', body, note);
      fields.forEach(function (label) {
        var input = el('input', 'vehInput', body);
        input.placeholder = label;
        input.inputMode = 'numeric';
        input.maxLength = 9;
        inputs.push(input);
      });
      setTimeout(function () { if (inputs[0]) inputs[0].focus(); }, 100);
    });
  }
  function confirmAction(title, text, label, kind, run) {
    Phone.alert(title, text, [{ label: 'Batal' }, { label: label, kind: kind, run: run }]);
  }
  function draw() {
    var sheet = $('vehSheet'), v = current(), top = sheet.scrollTop;
    if (!v) return close();
    sheet.textContent = '';
    var head = el('div', 'vehGrab', sheet);
    el('i', '', head);
    Phone.dragDismiss(sheet, head, close);
    button(head, '×', 'vehClose', close);
    photo(sheet, v);
    el('h3', '', sheet, v.name);
    el('small', 'vehSub', sheet, sub(v));
    pills(sheet, v);

    var quick = el('div', 'vehQuick', sheet);
    button(quick, 'Lacak', '', function () { act(v.id, ACT.TRACK); }, !v.vid);
    button(quick, v.locked ? 'Buka Kunci' : 'Kunci', '', function () { act(v.id, ACT.LOCK); }, !v.vid);
    button(quick, detail ? 'Vallet $' + detail.price : 'Vallet', '', function () {
      confirmAction('Vallet ' + v.name, 'Kendaraan diantar ke depanmu dengan biaya $' + detail.price + '.', 'Pesan', 'bold',
        function () { act(v.id, ACT.VALET); });
    }, !detail);

    el('h4', '', sheet, 'Detail Kendaraan');
    var group = el('div', 'vehGroup', sheet);
    fact(group, 'Model ID', String(v.model));
    fact(group, 'Nomor Plat', v.plate);
    if (!detail) fact(group, 'Kondisi', 'Memuat...');
    else {
      fact(group, 'Engine Upgrade', detail.engine ? 'Terpasang' : 'Tidak ada');
      fact(group, 'Body Upgrade', detail.body ? 'Terpasang' : 'Tidak ada');
      if (detail.near) {
        fact(group, 'Bahan Bakar', detail.fuel + ' / 100');
        fact(group, 'Kondisi Body', String(detail.health));
      } else fact(group, 'Kondisi', 'Dekati kendaraan');
    }
    var menu = el('div', 'vehGroup', sheet);
    button(menu, 'Tunjukkan Info ke Pemain', 'vehRow', function () {
      ask('Tunjukkan Info', 'Pemain dan kendaraan harus di dekatmu.', ['Player ID'], 'Kirim',
        function (n) { act(v.id, ACT.SHOW, n[0]); });
    }, !(detail && detail.near));

    if (v.rental) { el('p', 'vehNote', sheet, 'Kendaraan rental tidak bisa dijual atau dibagikan kuncinya.'); sheet.scrollTop = top; return; }

    button(menu, 'Jual ke Pemain', 'vehRow', function () {
      ask('Jual ' + v.name, 'Pembeli harus di dekatmu dan menerima dengan /apv buyveh.', ['Player ID', 'Harga ($)'], 'Tawarkan',
        function (n) { act(v.id, ACT.SELL, n[0], n[1]); });
    }, !v.vid);

    el('h4', '', sheet, 'Kunci Kendaraan');
    var holders = el('div', 'vehGroup', sheet);
    if (!keys) el('p', 'vehNote', holders, 'Memuat...');
    else if (!keys.length) el('p', 'vehNote', holders, 'Belum ada pemain lain yang memegang kunci.');
    else keys.forEach(function (k) {
      var row = el('div', 'vehKey', holders), main = el('div', '', row);
      el('b', '', main, k.name);
      el('small', k.online ? 'online' : '', main, k.online ? 'Online' : 'Offline');
      button(row, 'Cabut', 'vehDanger', function () {
        confirmAction('Cabut kunci?', k.name + ' tidak bisa lagi memakai ' + v.name + '.', 'Cabut', 'danger',
          function () { act(v.id, ACT.REVOKE, 0, k.id); });
      });
    });
    button(holders, 'Bagikan Kunci', 'vehRow', function () {
      ask('Bagikan Kunci', 'Masukkan Player ID penerima kunci.', ['Player ID'], 'Bagikan',
        function (n) { act(v.id, ACT.SHARE, n[0]); });
    }, !v.vid);
    sheet.scrollTop = top;
  }

  function toggle(on) {
    if (on === open) return;
    open = on;
    $('vehapp').hidden = !on;
    close();
    clearTimeout(timer);
    if (!on) return;
    list = [];
    $('vehSearch').value = '';
    $('vehCount').textContent = '';
    refresh();
  }

  $('vehHome').onclick = function () { Phone.emit('phone:home'); };
  $('vehReload').onclick = function () { close(); refresh(); };
  $('vehShade').onclick = close;
  $('vehSearch').oninput = render;

  Phone.on('veh:begin', function () { incoming = []; });
  Phone.on('veh:item', function (id, vid, model, name, plate, status, rent, rental, locked) {
    incoming.push({ id: Number(id), vid: Number(vid), model: Number(model), name: String(name), plate: String(plate),
      status: String(status), rent: String(rent), rental: !!Number(rental), locked: !!Number(locked) });
  });
  Phone.on('veh:end', function () {
    clearTimeout(timer);
    loading = false;
    list = incoming;
    incoming = [];
    render();
    if (selected) draw();
  });
  Phone.on('veh:detail', function (id, near, health, fuel, engine, body, price) {
    if (Number(id) !== selected) return;
    detail = { near: !!Number(near), health: Number(health), fuel: Number(fuel), engine: !!Number(engine), body: !!Number(body), price: String(price) };
    draw();
  });
  Phone.on('veh:keybegin', function () { keyBuffer = []; });
  Phone.on('veh:key', function (id, charid, name, online) {
    keyBuffer.push({ id: Number(charid), name: String(name), online: !!Number(online) });
  });
  Phone.on('veh:keyend', function (id) {
    if (Number(id) !== selected) return;
    keys = keyBuffer;
    draw();
  });
  Phone.on('veh:msg', function (ok, text) { if (open) Phone.toast(Phone.clean(text)); });

  return { toggle: toggle };
})();
