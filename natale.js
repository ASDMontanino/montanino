/* Attiva lo speciale natalizio secondo la data italiana; il parametro anteprima consente di vederlo prima del 1 dicembre. */
(() => {
  try {
    const parts = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Europe/Rome', year: 'numeric', month: '2-digit', day: '2-digit'
    }).formatToParts(new Date());
    const date = Object.fromEntries(parts.filter(part => part.type !== 'literal').map(part => [part.type, Number(part.value)]));
    const today = date.year * 10000 + date.month * 100 + date.day;
    const seasonal = today >= 20261201 && today <= 20270106;
    const preview = new URLSearchParams(location.search).get('natale') === 'anteprima';
    if (seasonal || preview) {
      document.documentElement.classList.add('montanino-christmas');
      document.querySelector('meta[name="theme-color"]')?.setAttribute('content', '#101710');
    }
  } catch (_) { /* La grafica ordinaria resta disponibile se il fuso non è leggibile. */ }
})();