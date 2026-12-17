(() => {
  'use strict';
  const archive = document.getElementById('more-papers');

  // Keep paper links shared before the redesign usable inside the shorter list.
  function revealPaper() {
    const paper = document.getElementById(location.hash.slice(1));
    if (!paper || !archive.contains(paper)) return;
    archive.open = true;
    paper.scrollIntoView({ block: 'start', behavior: 'instant' });
  }
  revealPaper();
  window.addEventListener('hashchange', revealPaper);

  const links = Array.from(document.querySelectorAll('.mast nav a'));
  const sections = links.map(a => document.getElementById(a.hash.slice(1)));
  let current;
  function highlight() {
    const boundary = Math.min(210, innerHeight * 0.29);
    let active = 0;
    sections.forEach((section, index) => {
      if (section.getBoundingClientRect().top <= boundary) active = index;
    });
    if (active === current) return;
    if (current !== undefined) links[current].removeAttribute('aria-current');
    links[active].setAttribute('aria-current', 'location');
    current = active;
  }
  highlight();
  window.addEventListener('scroll', highlight, { passive: true });
  window.addEventListener('resize', highlight);

  const copy = document.querySelector('.copy');
  const email = document.getElementById('address');
  const status = document.querySelector('.feedback');
  let timer;
  copy.addEventListener('click', async () => {
    clearTimeout(timer);
    const address = email.textContent.trim();
    try {
      await navigator.clipboard.writeText(address);
      copy.classList.add('copied');
      status.textContent = 'Copied';
    } catch {
      const range = document.createRange();
      range.selectNodeContents(email);
      const selection = window.getSelection();
      selection.removeAllRanges();
      selection.addRange(range);
      status.textContent = 'Select Copy to copy this address';
    }
    timer = setTimeout(() => {
      status.textContent = '';
      copy.classList.remove('copied');
    }, 2200);
  });

  // Never count local previews or requests from staging hosts.
  if (location.hostname === 'tokaka22.github.io') {
    const map = document.querySelector('.visitor-map img');
    map.addEventListener('load', () => {
      map.hidden = false;
      map.previousElementSibling.hidden = true;
    });
    const visit = Date.now();
    document.querySelectorAll('[data-counter-src]').forEach(img => {
      img.src = img.dataset.counterSrc + '&visit=' + visit;
    });
  }
})();

(() => {
  const afterPlot = document.querySelector('.mobile-advisors');
  const groups = Array.from(document.querySelectorAll('.education .supervisors'), names => ({
    names, education: names.parentNode
  }));
  const mobile = matchMedia('(max-width: 640px)');
  function placeAdvisors() {
    for (const {names, education} of groups) {
      (mobile.matches ? afterPlot : education).appendChild(names);
    }
  }
  placeAdvisors();
  mobile.addEventListener('change', placeAdvisors);
})();
