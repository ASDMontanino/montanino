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

      const applySeasonalImages = () => {
        const version = '20261201-staff-swap1';
        const holidayImage = (source) => {
          const cleanSource = String(source || '').split(/[?#]/, 1)[0];
          const fileName = cleanSource.split('/').pop() || '';
          let match = fileName.match(/^(rosa-0[1-8])\.(?:png|webp)$/i);
          if (match) return 'assets/img/natale-2026/' + match[1].toLowerCase() + '-natale.webp?v=' + version;
          match = fileName.match(/^(staff-0[1-8])\.webp$/i);
          if (match) return 'assets/img/natale-2026/' + match[1].toLowerCase() + '-natale.webp?v=' + version;
          if (fileName.toLowerCase() === 'identita-hero.webp') return 'assets/img/natale-2026/rosa-04-natale.webp?v=' + version;
          if (fileName.toLowerCase() === 'stemma.webp') return 'assets/img/natale-2026/stemma-natale.webp?v=' + version;
          return null;
        };
        const refreshImages = () => {
          document.querySelectorAll('img[src]').forEach(image => {
            const seasonalSource = holidayImage(image.getAttribute('src'));
            if (seasonalSource && image.getAttribute('src') !== seasonalSource) {
              image.removeAttribute('srcset');
              image.setAttribute('src', seasonalSource);
            }
          });
          document.querySelectorAll('.holiday-hat').forEach(hat => hat.remove());
        };
        refreshImages();
        document.querySelectorAll('link[rel="icon"]').forEach(icon => {
          icon.href = 'assets/img/natale-2026/stemma-natale.webp?v=' + version;
        });
        if (typeof MutationObserver === 'function') {
          const imageObserver = new MutationObserver(refreshImages);
          imageObserver.observe(document.documentElement, {
            subtree: true,
            childList: true,
            attributes: true,
            attributeFilter: ['src']
          });
        }
      };

      const applySeasonalCopy = () => {
      applySeasonalImages();
      const title = document.querySelector('#hero-title');
      if (title) {
        const firstLine = document.createElement('span');
        firstLine.textContent = 'IL NATALE';
        const secondLine = document.createElement('span');
        secondLine.textContent = 'È MONTANINO';
        const period = document.createElement('span');
        period.className = 'hero-period';
        period.textContent = '.';
        secondLine.append(period);
        title.replaceChildren(firstLine, document.createElement('br'), secondLine);
      }
      const pretitle = document.querySelector('.hero-pretitle');
      if (pretitle) pretitle.textContent = 'FESTE INSIEME, UNA SOLA FAMIGLIA.';
      const description = document.querySelector('.hero-description');
      if (description) description.textContent = 'Il calore della nostra maglia, la magia delle feste. Dal campo alla nostra gente, il Natale è biancoverde.';
      const seasonLink = document.querySelector('.hero-actions .btn-lime');
      if (seasonLink) seasonLink.childNodes[0].textContent = 'VIVI IL NATALE ';
      const teamLink = document.querySelector('.hero-actions .text-link');
      if (teamLink) teamLink.childNodes[0].textContent = 'SCOPRI LA SQUADRA ';
      const corner = document.querySelector('.art-corner-label');
      if (corner) corner.textContent = 'BUONE FESTE · FORZA MONTANINO';

      const marquee = document.querySelector('.marquee');
      if (marquee) {
        marquee.setAttribute('aria-label', 'Natale biancoverde: una squadra, una famiglia. Buone feste dal Montanino.');
        const phrases = ['NATALE BIANCOVERDE', 'UNA SQUADRA, UNA FAMIGLIA', 'BUONE FESTE DAL MONTANINO', 'LA MAGIA DI STARE INSIEME'];
        marquee.querySelectorAll('.marquee-set').forEach(set => {
          set.replaceChildren(...phrases.flatMap((phrase, index) => {
            const word = document.createElement('span');
            word.textContent = phrase;
            const separator = document.createElement('i');
            separator.setAttribute('aria-hidden', 'true');
            separator.textContent = '✦';
            return [word, separator];
          }));
        });
      }
      };
      if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', applySeasonalCopy, { once: true });
      } else {
        applySeasonalCopy();
      }
    }
  } catch (_) { /* La grafica ordinaria resta disponibile se il fuso non è leggibile. */ }
})();