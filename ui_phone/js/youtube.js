// Aplikasi YouTube di ponsel: daftar & pencarian lewat YouTube Data API, video diputar di ponsel
Phone.youtube = (function () {
  // ISI DI SINI: API key YouTube Data API v3 (batasi ke domain UI kamu)
  var KEY = '';
  var $ = Phone.$, open = false, seq = 0;
  var app = $('ytapp'), frame = $('ytFrame'), box = $('ytInput'), list = $('ytList');
  var LINK = /(?:youtu\.be\/|youtube\.com\/(?:watch\?(?:\S*&)?v=|shorts\/|live\/|embed\/))([\w-]{11})/i;

  function note(text) { list.textContent = ''; Phone.el('p', '', list, text); }
  function play(id) {
    frame.hidden = false;
    frame.src = 'https://www.youtube.com/embed/' + id + '?autoplay=1&playsinline=1';
  }
  // judul dari API memakai entitas HTML
  function plain(s) { return new DOMParser().parseFromString(s, 'text/html').body.textContent; }
  function load(path) {
    if (!KEY) return note('API key belum diisi. Link video tetap bisa ditempel di kolom atas.');
    var mine = ++seq;
    note('Memuat...');
    fetch('https://www.googleapis.com/youtube/v3/' + path + '&maxResults=20&key=' + KEY)
      .then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); })
      .then(function (data) {
        if (mine !== seq) return;
        list.textContent = '';
        data.items.forEach(function (item) {
          var id = item.id.videoId || item.id, s = item.snippet;
          if (item.status && !item.status.embeddable) return;
          var row = Phone.el('button', 'ytItem', list);
          Phone.el('img', '', row).src = s.thumbnails.medium.url;
          var info = Phone.el('span', '', row);
          Phone.el('b', '', info, plain(s.title));
          Phone.el('small', '', info, plain(s.channelTitle));
          row.onclick = function () { play(id); };
        });
        if (!list.children.length) note('Video tidak ditemukan.');
      })
      .catch(function (e) { if (mine === seq) note('Gagal memuat (' + e.message + '). Cek API key atau kuota.'); });
  }
  $('ytBar').onsubmit = function (e) {
    e.preventDefault();
    var text = box.value.trim(), m = LINK.exec(text);
    box.blur();
    if (m) return play(m[1]);
    if (text) load('search?part=snippet&type=video&videoEmbeddable=true&q=' + encodeURIComponent(text));
  };
  $('ytFull').onclick = function () { Phone.emit('yt:full'); };
  return {
    toggle: function (on) {
      app.hidden = !on;
      if (on === open) return;
      open = on;
      box.value = '';
      frame.hidden = true;
      frame.src = 'about:blank';
      if (on) load('videos?part=snippet,status&chart=mostPopular&regionCode=ID');
    }
  };
})();
