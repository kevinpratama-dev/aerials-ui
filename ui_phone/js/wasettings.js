// WhatsApp Settings, profil, dan privasi. Nilai disimpan server (phone_wa_profile).
Phone.waset = (function () {
  var $ = Phone.$, el = Phone.el, ui = Phone.chat.ui, decode = Phone.chat.decode, encode = Phone.chat.encode;
  // urutan = columns[] di OnCefChatSet
  var FIELD = ['name', 'about', 'photo', 'lastSeen', 'online', 'photoVis', 'aboutVis', 'receipts', 'msg', 'group', 'preview', 'enter', 'wallpaper', 'font', 'autoload'];
  var WHO = ['Everyone', 'My contacts', 'Nobody'], WALL = ['Default', 'Midnight', 'Forest', 'Plum'], SIZE = ['Small', 'Medium', 'Large'];
  var TITLE = { profile: 'Profile', account: 'Account', privacy: 'Privacy', chats: 'Chats', notif: 'Notifications', storage: 'Storage and Data', help: 'Help',
    lastSeen: 'Last seen and online', photoVis: 'Profile photo', aboutVis: 'About', blocked: 'Blocked contacts', wallpaper: 'Chat wallpaper', font: 'Font size' };
  var UP = { lastSeen: 'privacy', photoVis: 'privacy', aboutVis: 'privacy', blocked: 'privacy', wallpaper: 'chats', font: 'chats' };
  var me = null, peers = {}, peersIn = {};

  function about() { return me && me.about ? me.about : 'Hey there! I am using WhatsApp.'; }
  function load() { ui.send('wa:me', 0); }
  function save(key, value) {
    var i = FIELD.indexOf(key);
    if (!me || (i <= 6 && !Phone.net.check())) return false;
    ui.send('wa:set', i, String(key === 'name' || key === 'about' ? encode(value) : value));
    me[key] = value;
    apply();
    Phone.chat.redraw();
    return true;
  }
  function apply() {
    var c = $('chat').classList;
    [0, 1, 2, 3].forEach(function (n) { c.toggle('wall' + n, !!me && me.wallpaper === n); });
    [0, 1, 2].forEach(function (n) { c.toggle('font' + n, !!me && me.font === n); });
  }
  function paintId(node, pid, photo) { if (photo && (!me || me.autoload || pid === me.pid)) Phone.group.avatar(node, 2, pid, photo); }
  function paint(node, number) { var p = peers[number]; if (p && node) paintId(node, p.pid, p.photo); }

  function go(page) { ui.go('set:' + page); }
  function row(box, label, value, run, cls) {
    var b = el(run ? 'button' : 'div', 'wa-row wa-set ' + (cls || ''), box), m = el('div', 'wa-main', b);
    el('b', '', m, label);
    if (value !== '') el('em', '', b, value);
    if (run) b.onclick = run;
    return b;
  }
  function card(box, head, foot) {
    if (head) el('h4', '', box, head);
    var g = el('div', 'wa-group', box);
    if (foot) el('p', 'wa-note', box, foot);
    return g;
  }
  function toggle(g, label, key) {
    var b = row(g, label, '', function () { if (save(key, me[key] ? 0 : 1)) b.classList.toggle('on', !!me[key]); }, me[key] ? 'on' : '');
    el('i', 'sw', b);
  }
  function choices(box, key, labels, head, foot) {
    var g = card(box, head, foot);
    labels.forEach(function (label, i) {
      row(g, label, me[key] === i ? '✓' : '', function () { if (me[key] !== i && save(key, i)) ui.redraw(); });
    });
  }
  function profileHead(box, run) {
    var b = ui.row(box, me.name || $('number').textContent, about(), run);
    paintId(b.querySelector('.avatar'), me.pid, me.photo);
  }

  function root(box) {
    if (!me) return el('p', 'wa-empty', box, 'Loading…');
    profileHead(card(box), function () { go('profile'); });
    var g = card(box);
    ['account', 'privacy', 'chats', 'notif', 'storage', 'help'].forEach(function (p) { row(g, TITLE[p], '›', function () { go(p); }); });
  }
  function textEdit(label, key, max) {
    var m = ui.modal(label), ok = el('button', 'wa-text', m.head, 'Save'), input = el('input', 'wa-field', m.body);
    input.maxLength = max;
    input.value = key === 'about' ? about() : me[key];
    el('p', 'wa-note', m.body, 'Tanpa karakter { } % ~');
    ok.onclick = function () {
      var v = input.value.trim();
      if ((key === 'name' && !v) || encode(v).length > max || /[{}%~]/.test(v)) return Phone.toast('Teks tidak valid');
      if (save(key, v)) { m.wrap.close(); ui.redraw(); }
    };
  }
  function pickPhoto() {
    if (!Phone.net.check()) return;
    var m = ui.modal('Profile photo', true), box = el('div', 'wa-scroll', m.body), grid = el('div', 'wa-grid', box);
    ui.group(box, [['Remove photo', function () { if (save('photo', 0)) { m.wrap.close(); ui.redraw(); } }, 'danger']]);
    var note = el('p', 'wa-empty', box, 'Loading…');
    Phone.gallery.list(function (ids) {
      note.textContent = ids.length ? '' : 'Belum ada foto. Ambil foto lewat Kamera.';
      ids.forEach(function (id) {
        var b = el('button', '', grid);
        b.onclick = function () { if (save('photo', id)) { m.wrap.close(); ui.redraw(); } };
        Phone.gallery.load({ id: id }, 0, function (url) { if (url) b.style.backgroundImage = 'url(' + url + ')'; });
      });
    });
  }
  function blocked() { return Phone.chat.contacts().filter(function (c) { return c.blocked; }); }
  function block(number, on, label) {
    if (!Phone.net.check()) return;
    ui.menu([[(on ? 'Block ' : 'Unblock ') + label, function () { ui.send('wa:block', number, on ? 1 : 0); }, on ? 'danger' : '']]);
  }

  var PAGES = {
    profile: function (box) {
      var top = el('div', 'wa-profile', box);
      paintId(Phone.avatar(top, me.name), me.pid, me.photo);
      el('button', 'wa-text', top, 'Edit photo').onclick = pickPhoto;
      var g = card(box, 'Name');
      row(g, me.name, '›', function () { textEdit('Name', 'name', 25); });
      g = card(box, 'About');
      row(g, about(), '›', function () { textEdit('About', 'about', 139); });
      row(card(box, 'Phone number'), $('number').textContent, '');
    },
    account: function (box) {
      var g = card(box, '', 'Akun WhatsApp mengikuti nomor ponsel karaktermu.');
      row(g, 'Phone number', $('number').textContent);
      row(g, 'Profile', '›', function () { go('profile'); });
      row(g, 'Blocked contacts', String(blocked().length), function () { go('blocked'); });
    },
    privacy: function (box) {
      var g = card(box, 'Who can see my personal info');
      row(g, 'Last seen and online', WHO[me.lastSeen] + ' ›', function () { go('lastSeen'); });
      row(g, 'Profile photo', WHO[me.photoVis] + ' ›', function () { go('photoVis'); });
      row(g, 'About', WHO[me.aboutVis] + ' ›', function () { go('aboutVis'); });
      row(g, 'Status', '›', Phone.status.privacy);
      g = card(box, '', 'Jika dimatikan, centang biru tidak dikirim dan tidak diterima di chat pribadi. Grup tetap memakai laporan dibaca.');
      toggle(g, 'Read receipts', 'receipts');
      row(card(box), 'Blocked contacts', blocked().length + ' ›', function () { go('blocked'); });
    },
    lastSeen: function (box) {
      choices(box, 'lastSeen', WHO, 'Who can see my last seen', 'Jika Nobody, kamu juga tidak bisa melihat last seen orang lain.');
      choices(box, 'online', ['Everyone', 'Same as last seen'], 'Who can see when I’m online');
    },
    photoVis: function (box) { choices(box, 'photoVis', WHO, 'Who can see my profile photo'); },
    aboutVis: function (box) { choices(box, 'aboutVis', WHO, 'Who can see my About'); },
    blocked: function (box) {
      var g = card(box, '', 'Kontak yang diblokir tidak bisa mengirim pesan atau menelepon, dan tidak melihat profil, last seen, online, maupun statusmu.');
      row(g, 'Add new…', '', function () {
        ui.picker('Block contact', function (n) { block(n, true, Phone.chat.nameOf(n)); });
      }, 'accent');
      blocked().forEach(function (c) { row(g, c.name, 'Unblock', function () { block(c.number, false, c.name); }); });
    },
    chats: function (box) {
      var g = card(box, 'Display');
      row(g, 'Chat wallpaper', WALL[me.wallpaper] + ' ›', function () { go('wallpaper'); });
      row(g, 'Font size', SIZE[me.font] + ' ›', function () { go('font'); });
      g = card(box, 'Chat settings', 'Jika aktif, tombol Enter langsung mengirim pesan.');
      toggle(g, 'Enter is send', 'enter');
      row(card(box), 'Clear all chats', '', function () {
        if (!Phone.net.check()) return;
        ui.menu([['Clear all chats', function () { ui.send('wa:clear', 0); }, 'danger']]);
      }, 'danger');
    },
    wallpaper: function (box) { choices(box, 'wallpaper', WALL); },
    font: function (box) { choices(box, 'font', SIZE); },
    notif: function (box) {
      toggle(card(box, 'Message notifications'), 'Show notifications', 'msg');
      toggle(card(box, 'Group notifications'), 'Show notifications', 'group');
      toggle(card(box, '', 'Jika dimatikan, notifikasi hanya menampilkan “Pesan baru”.'), 'Show preview', 'preview');
    },
    storage: function (box) {
      var g = card(box, 'Storage');
      row(g, 'Messages sent', String(me.sent));
      row(g, 'Messages received', String(me.received));
      row(g, 'Active status updates', String(me.statuses));
      row(g, 'Contacts', String(Phone.chat.contacts().length));
      g = card(box, 'Network', 'WhatsApp memakai Data Seluler 5G. Pesan yang gagal tersimpan di antrean (/antrean).');
      row(g, 'Connection', Phone.net.label());
      var data = row(g, 'Mobile data', '', function () { Phone.net.toggle('data'); }, Phone.net.state.data ? 'on' : '');
      el('i', 'sw', data);
      toggle(card(box, 'Media auto-download'), 'Contact profile photos', 'autoload');
    },
    help: function (box) {
      var g = card(box, 'Seven Roleplay');
      [['Pesan belum terkirim?', 'Aktifkan Data Seluler dan matikan Mode Pesawat. Cek /antrean.'],
        ['Arti centang', '🕓 antre, ✓ terkirim, ✓✓ diterima, ✓✓ biru dibaca.'],
        ['Kenapa last seen tidak muncul?', 'Privasi salah satu pihak, blokir, atau jaringanmu offline.']].forEach(function (f) {
        row(g, f[0], '›', function () { Phone.alert(f[0], f[1], [{ label: 'OK', kind: 'bold' }]); });
      });
    }
  };

  Phone.on('wa:me', function (pid, name, text, photo, lastSeen, online, photoVis, aboutVis, receipts, msg, group, preview, enter, wallpaper, font, autoload, sent, received, statuses) {
    me = { pid: Number(pid), name: decode(name), about: decode(text), photo: Number(photo), lastSeen: Number(lastSeen), online: Number(online),
      photoVis: Number(photoVis), aboutVis: Number(aboutVis), receipts: Number(receipts), msg: Number(msg), group: Number(group),
      preview: Number(preview), enter: Number(enter), wallpaper: Number(wallpaper), font: Number(font), autoload: Number(autoload),
      sent: Number(sent), received: Number(received), statuses: Number(statuses) };
    apply();
    Phone.chat.redraw();
  });
  Phone.on('wa:peer', function (number, pid, name, photo, text, seen, online) {
    peersIn[number] = { pid: Number(pid), name: decode(name), photo: Number(photo), about: decode(text), seen: Number(seen), online: !!Number(online) };
  });
  Phone.on('wa:peerend', function () {
    Object.keys(peersIn).forEach(function (n) { peers[n] = peersIn[n]; });
    peersIn = {};
    Phone.chat.redraw();
  });

  return {
    load: load, root: root, paint: paint,
    peer: function (n) { return peers[n]; },
    enterSends: function () { return !me || !!me.enter; },
    parent: function (page) { return UP[page] ? 'set:' + UP[page] : 'root'; },
    draw: function (page, s) {
      ui.nav(s, TITLE[page]);
      var box = el('div', 'wa-scroll', s);
      if (me) PAGES[page](box); else el('p', 'wa-empty', box, 'Loading…');
    },
    reset: function () { me = null; peers = {}; peersIn = {}; apply(); }
  };
})();
