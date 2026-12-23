(() => {
  const codes = new URLSearchParams(location.search).getAll('friend');
  const code = (codes[0] || '').trim();
  if (codes.length !== 1 || !/^[0-9a-f]{16}$/i.test(code)) return;

  document.getElementById('friend-code').textContent = code.toLowerCase();
  document.getElementById('friend-notice').hidden = false;
  const openApp = document.getElementById('open-app');
  openApp.href = 'intent://zn3utr4l.github.io/Carburo/' + location.search
    + '#Intent;scheme=https;package=io.github.zn3utr4l.carburo;end';
  openApp.parentElement.hidden = false;
})();
