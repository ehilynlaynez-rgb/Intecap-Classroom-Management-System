document.addEventListener('DOMContentLoaded', async () => {
  const user = JSON.parse(localStorage.getItem('user') || '{}');
  const role = user.role || user.rol || '';
  const name = user.name || user.nombre || 'Usuario';

  if (!user || !role) {
    location.href = '/';
    return;
  }

  const who = document.getElementById('who');
  if (who) who.textContent = `${name} · ${role}`;

  const adminLink = document.getElementById('adminLink');
  if (adminLink && role === 'admin') adminLink.classList.remove('hidden');

  const logout = document.getElementById('logout');
  if (logout) logout.onclick = () => { localStorage.clear(); location.href = '/'; };

  async function loadAulas() {
    const res = await fetch('/api/aulas');
    const aulas = await res.json();

    const container =
      document.getElementById('aulasContainer') ||
      document.getElementById('croquisAulas') ||
      document.querySelector('.aulas-container') ||
      document.querySelector('.croquis-container');

    if (!container) return;

    container.innerHTML = aulas.map(a => `
      <div class="aula-card cursor-pointer border border-slate-700 rounded-xl p-4 hover:bg-slate-800/50 transition" data-id="${a.id}">
        <div class="flex items-center gap-2">
          <span class="inline-block w-3 h-3 rounded-full" style="background:${a.color || '#22c55e'}"></span>
          <h3 class="font-semibold">${a.nombre}</h3>
        </div>
        <p class="text-sm text-slate-400">${a.modulo}</p>
        <p class="${a.estado === 'Libre' ? 'text-emerald-400' : 'text-rose-400'} mt-1">${a.estado}</p>
      </div>
    `).map(a=>`
      <div class="aula-card rounded-xl p-4 border border-slate-800 bg-slate-900/50 hover:bg-slate-900 cursor-pointer" data-id="${a.id}">
        <div class="text-lg font-bold">${a.nombre}</div>
        <div class="text-xs text-slate-400">${a.modulo}</div>
        <p id="estado-${a.id}" class="${a.estado === 'Libre' ? 'text-emerald-400' : 'text-rose-400'} mt-1">${a.estado}</p>
      </div>
    `).join('');
    updateAulasReservationLabels(aulas);

    container.querySelectorAll('.aula-card').forEach(el => {
      el.addEventListener('click', () => {
        location.href = '/room.html?id=' + el.dataset.id;
      });
    });
  }

  const bell = document.getElementById('notifBell');
  const panel = document.getElementById('notifPanel');
  const dot = document.getElementById('notifDot');
  const list = document.getElementById('notifList');
  const closeBtn = document.getElementById('notifClose');

  function togglePanel(forceClose) {
    if (!panel) return;
    if (forceClose) panel.classList.add('hidden');
    else panel.classList.toggle('hidden');
  }

  if (bell) bell.addEventListener('click', () => togglePanel());
  if (closeBtn) closeBtn.addEventListener('click', () => togglePanel(true));

  async function loadNotifs() {
    const r = await fetch('/api/notificaciones?role=' + encodeURIComponent(role));
    const data = await r.json();

    if (Array.isArray(data) && data.length > 0) dot?.classList.remove('hidden');

    if (list) {
      list.innerHTML = data.map(n => {
        let p = {};
        try { p = JSON.parse(n.payload || '{}'); } catch {}

        const when = new Date(n.created_at || Date.now()).toLocaleString();

        let text = '';
        if (n.type === 'reserva') {
          text = `Reserva registrada`;
        } else if (n.type === 'danio') {
          text = `Reporte de daño enviado`;
        } else {
          text = n.type;
        }

        return `
          <div class="rounded-xl border border-slate-700 bg-slate-800/50 p-2">
            <div>${text}</div>
            <div class="text-xs text-slate-400">${when}</div>
          </div>
        `;
      }).join('');
    }
  }

  loadAulas();
  loadFeed();
  loadNotifs();
  setInterval(loadAulas, 10000);
  loadTechReportsIfNeeded();
  setInterval(loadTechReportsIfNeeded, 15000);
  setInterval(loadNotifs, 10000);
});


async function loadFeed(){
  const feed = document.getElementById('feed');
  if(!feed) return;
  try{
    const r = await fetch('/api/actividad');
    const data = await r.json();
    feed.innerHTML = (data||[]).map(x=>{
      const start = x.start ? new Date(x.start).toLocaleString() : '';
      const end = x.end ? new Date(x.end).toLocaleString() : '';
      const who = x.usuario || 'Usuario';
      const aula = x.aula || ('Aula '+x.room_id);
      return `<div class="rounded-xl border border-slate-700 bg-slate-800/50 p-3">
        <div><span class="text-cyan-300 font-semibold">${who}</span> reservó <span class="font-semibold">${aula}</span></div>
        <div class="text-xs text-slate-400">de ${start} a ${end}</div>
      </div>`;
    }).join('');
  }catch(e){
    feed.innerHTML = '<div class="text-slate-400">Sin actividad reciente</div>';
  }
}

// Upgrade aulas status with active reservation info
async function updateAulasReservationLabels(aulas){
  const container = document.getElementById('aulasGrid');
  if(!container) return;
  for(const a of aulas){
    try{
      const r = await fetch('/api/aulas/'+a.id+'/reserva_activa');
      const data = await r.json();
      const p = document.getElementById('estado-'+a.id);
      if(data && data.activa && p){
        const hasta = data.fin ? new Date(data.fin).toLocaleTimeString() : '';
        const por = data.por || 'Usuario';
        p.className = 'mt-1 text-cyan-300';
        p.textContent = `Reservada por ${por} hasta ${hasta}`;
      }
    }catch{}
  }
}


async function loadTechReportsIfNeeded(){
  const user = JSON.parse(localStorage.getItem('user') || '{}');
  const role = user.role || user.rol || '';
  if(role !== 'tecnico') return;
  const sec = document.getElementById('techReports');
  if(sec) sec.classList.remove('hidden');
  await loadTechReports();
}

async function loadTechReports(){
  try{
    const r = await fetch('/api/danios');
    const data = await r.json();
    const tbody = document.getElementById('techRows');
    if(!tbody) return;
    tbody.innerHTML = (data||[]).map(x=>{
      const fecha = x.created_at ? new Date(x.created_at).toLocaleString() : '';
      const estado = x.status || 'pendiente';
      const icon = estado.toLowerCase().includes('repar') ? '🟦' : '🟥';
      const color = estado.toLowerCase().includes('repar') ? 'text-sky-400' : 'text-rose-400';
      const recurso = `${x.type||'Recurso'} · ${(x.code||'').split('\n')[0]}`;
      return `<tr class="border-t border-slate-800">
        <td class="py-2 pr-2">${x.aula||'-'}</td>
        <td class="py-2 pr-2">${recurso}</td>
        <td class="py-2 pr-2">${x.description||''}</td>
        <td class="py-2 pr-2">${fecha}</td>
        <td class="py-2 pr-2 ${color}">${icon} ${estado}</td>
      </tr>`;
    }).join('');
  }catch(e){}
}
