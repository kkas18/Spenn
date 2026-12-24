// Plain old JavaScript, for browsers that cannot read the rest: say so instead
// of standing there with an empty stage.
(function () {
  function sorry() {
    var s = document.querySelector('#boot .say'),
      l = document.querySelector('#boot .lamps');
    if (window.ready || !s) return;
    if (l) l.style.display = 'none';
    s.innerHTML =
      'Nettleseren er for gammel til dette spillet. Oppdater den (på Android: «Android System WebView» i Play Butikk) og prøv igjen.<br><br>This browser is too old for the game. Please update it (on Android: “Android System WebView” in the Play Store) and try again.';
  }
  window.addEventListener('error', function (e) {
    if (/SyntaxError|Unexpected token/i.test(String(e.message))) sorry();
  });
  if (!('noModule' in document.createElement('script')) || !window.WebGL2RenderingContext)
    document.addEventListener('DOMContentLoaded', sorry);
})();
