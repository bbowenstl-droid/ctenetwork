/* League home: the twelve teams as a compact directory. */
(() => {
  'use strict';
  const host = document.getElementById('lgTeamGrid'), T = window.CTE_Teams, LD = window.CTE_LEAGUE_DATA;
  if (!host || !T || !LD) return;
  const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  host.innerHTML = Object.values(LD.owners).filter(o => o.status === 'active').sort((a, b) => a.name.localeCompare(b.name))
    .map(o => `<a href="team.html?owner=${encodeURIComponent(o.id)}">${T.avatar(o.id)}<span>${esc(o.name)}</span></a>`).join('');
})();
