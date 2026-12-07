// Set the theme before the page paints so there is no light/dark flash.
// Kept as a separate file (not inline) so the strict Content-Security-Policy (script-src 'self') allows it.
;(function () {
  try {
    var t = localStorage.getItem('finnote-theme') || 'system'
    var dark = t === 'dark' || (t === 'system' && matchMedia('(prefers-color-scheme: dark)').matches)
    document.documentElement.classList.toggle('dark', dark)
  } catch {
    // localStorage can be blocked (private mode); fall back to the light theme
  }
})()
