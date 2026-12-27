// Aplikasi Google: google.com di dalam layar ponsel
Phone.google = (function () {
  var $ = Phone.$, HOME = 'https://www.google.com/webhp?igu=1', open = false;
  var app = $('googleapp'), frame = $('ggFrame'), box = $('ggUrl');

  // teks -> alamat https; selain alamat dianggap kata pencarian
  function target(text, full) {
    text = text.trim();
    if (!text) return full ? 'https://www.google.com' : HOME;
    if (/^(https?:\/\/)?[\w-]+(\.[\w-]+)+([\/?#]\S*)?$/i.test(text)) return 'https://' + text.replace(/^https?:\/\//i, '');
    return 'https://www.google.com/search?' + (full ? '' : 'igu=1&') + 'q=' + encodeURIComponent(text);
  }
  $('ggBar').onsubmit = function (e) {
    e.preventDefault();
    frame.src = target(box.value);
    box.blur();
  };
  $('ggFull').onclick = function () {
    var url = target(box.value, true);
    if (url.length > 127) return Phone.toast('Alamat terlalu panjang');
    Phone.emit('google:full', url);
  };
  return {
    toggle: function (on) {
      app.hidden = !on;
      if (on === open) return;
      open = on;
      box.value = '';
      frame.src = on ? HOME : 'about:blank';
    }
  };
})();
