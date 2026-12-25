// layar panggilan
Phone.setCall = function (mode, name, time) {
  var box = Phone.$('call'), m = Number(mode);
  box.querySelector('h1').textContent = name;
  Phone.$('avatar').textContent = String(name).charAt(0).toUpperCase();
  box.querySelector('p').textContent = m === 1 ? 'Panggilan Masuk' : m === 2 ? 'Berdering...' : time;
  Phone.all('[data-call]').forEach(function (b) {
    b.hidden = m === 1 ? b.dataset.call === '2' : b.dataset.call !== '2';
  });
  box.querySelector('.hint').hidden = m !== 3;
};
Phone.all('[data-call]').forEach(function (b) {
  b.addEventListener('click', function () { Phone.emit('phone:call', Number(b.dataset.call)); });
});
