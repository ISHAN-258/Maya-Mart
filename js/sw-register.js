// Register the service worker and make sure returning customers get the newest
// version straight away: check for an update on every visit, and reload once
// when the new version takes over (old bug: people kept seeing the old site).
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/service-worker.js')
      .then(reg => { reg.update().catch(() => {}); })
      .catch(err => console.warn('SW registration failed:', err));
  });
  let reloaded = false;
  const hadController = !!navigator.serviceWorker.controller;
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (!hadController || reloaded) return;   // first install: nothing old to replace
    reloaded = true;
    location.reload();
  });
}
