// Runs before first paint (an external file, so the CSP needs no inline script):
// the saved choice, else the system setting.
(function () {
  var saved = null;
  try {
    saved = localStorage.getItem('theme');
  } catch {
    // storage blocked: follow the system setting
  }
  var dark = saved ? saved === 'dark' : matchMedia('(prefers-color-scheme: dark)').matches;
  document.documentElement.dataset.theme = dark ? 'dark' : 'light';
  // the landing's first image (its 3D scene as a still), fetched before the app's code runs
  if (location.pathname === '/') {
    var link = document.createElement('link');
    link.rel = 'preload';
    link.as = 'image';
    link.href = dark ? '/images/study-dark.webp' : '/images/study-light.webp';
    document.head.appendChild(link);
  }
})();
