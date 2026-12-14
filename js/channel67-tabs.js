// Preserve the Sportsbook's existing tab and keyboard handlers.
(() => {
  const tabs = document.querySelector('.bk-tabs');
  const prev = document.querySelector('.c67-prev');
  const next = document.querySelector('.c67-next');
  const sync = () => {
    prev.disabled = tabs.scrollLeft < 1;
    next.disabled = tabs.scrollLeft + tabs.clientWidth >= tabs.scrollWidth - 1;
  };
  const scroll = direction => tabs.scrollBy({left: direction * tabs.clientWidth * .7,
    behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth'});
  prev.onclick = () => scroll(-1);
  next.onclick = () => scroll(1);
  tabs.addEventListener('scroll', sync, {passive:true});
  const reveal = () => {
    const active = tabs.querySelector('[aria-selected="true"]');
    if (!active) return;
    const item = active.getBoundingClientRect(), track = tabs.getBoundingClientRect();
    if (item.left < track.left) tabs.scrollLeft += item.left - track.left;
    else if (item.right > track.right) tabs.scrollLeft += item.right - track.right;
    sync();
  };
  new MutationObserver(reveal).observe(tabs,{subtree:true,attributes:true,attributeFilter:['aria-selected']});
  new ResizeObserver(reveal).observe(tabs);
  document.fonts.ready.then(reveal);
})();
