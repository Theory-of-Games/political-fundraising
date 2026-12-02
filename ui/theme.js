// Picks the engine9 theme (ui/e9/themes) for the page: light or dark, following the
// reader's system setting, as data-theme on <html>. Loaded in <head> before the
// styles paint, so the page never flashes the wrong theme. A ?theme=light|dark in
// the address overrides the system setting (handy for checking both).
(function () {
  var root = document.documentElement;
  var forced = (location.search.match(/[?&]theme=(light|dark)\b/) || [])[1];
  var dark = window.matchMedia ? window.matchMedia('(prefers-color-scheme: dark)') : null;
  function apply() { root.setAttribute('data-theme', forced || (dark && dark.matches ? 'dark' : 'light')); }
  apply();
  if (dark && !forced) {
    if (dark.addEventListener) dark.addEventListener('change', apply);
    else if (dark.addListener) dark.addListener(apply);
  }
})();
