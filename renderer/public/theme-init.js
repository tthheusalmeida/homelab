// Aplica tema e cor de destaque antes do primeiro quadro (evita o "piscar" claro/escuro).
// Arquivo separado porque a CSP não permite script inline. Lê a cópia local salva por
// lib/appearance.ts (chave zettel.appearance); sem ela vale o padrão (sistema + ciano).
(function () {
  // Antes da 0.3.0 (HomeLab) as chaves começavam com `homelab.`/`homelab:`; leva para `zettel` uma vez.
  try {
    Object.keys(localStorage).forEach(function (key) {
      var m = /^homelab([.:])(.*)$/.exec(key);

      if (!m) return;
      var next = 'zettel' + m[1] + m[2];

      if (localStorage.getItem(next) === null) localStorage.setItem(next, localStorage.getItem(key));
      localStorage.removeItem(key);
    });
  } catch (error) {
    // sem armazenamento local: segue com o padrão
  }
  try {
    var saved = JSON.parse(localStorage.getItem('zettel.appearance') || 'null') || {};
    var dark =
      saved.theme === 'dark' ||
      (saved.theme !== 'light' && window.matchMedia('(prefers-color-scheme: dark)').matches);
    var root = document.documentElement;

    root.classList.toggle('dark', dark);
    root.style.colorScheme = dark ? 'dark' : 'light';
    root.dataset.accent = saved.accent || 'cyan';
  } catch (error) {
    // segue com o padrão do CSS
  }
})();
