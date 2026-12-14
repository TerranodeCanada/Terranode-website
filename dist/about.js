// A portrait can fill a short screen. Keep its newly opened answer in view.
for (const summary of document.querySelectorAll('.about main summary')) {
  summary.addEventListener('click', () => {
    const panel = summary.closest('details');
    if (panel.open) return;
    requestAnimationFrame(() => {
      if (!panel.open) return;
      const answer = panel.querySelector('.biography') || panel;
      const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
      answer.scrollIntoView({block: 'nearest', behavior: reduce ? 'instant' : 'smooth'});
    });
  });
}
