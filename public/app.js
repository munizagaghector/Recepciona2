/* App de Recepción de Vehículos - Taller
   Todo el frontend está aquí: login, lista, formulario, detalle, usuarios. */

// ================== Configuración editable ==================
const TALLER_NOMBRE = 'Taller Automotriz';

const INVENTARIO = [
  'Llaves del vehículo', 'Radio / Pantalla', 'Gata', 'Llave de rueda', 'Rueda de repuesto',
  'Triángulos', 'Extintor', 'Botiquín', 'Chaleco reflectante', 'Padrón',
  'Permiso de circulación', 'SOAP', 'Revisión técnica', 'Tapas de rueda', 'Antena',
  'Espejos laterales', 'Plumillas', 'Pisos de goma', 'Encendedor', 'Tag / TAG',
];

const TIPOS_DANO = [
  { k: 'R', nombre: 'Rayón' },
  { k: 'A', nombre: 'Abolladura' },
  { k: 'Q', nombre: 'Quebrado / Trizado' },
  { k: 'F', nombre: 'Falta pieza' },
];

let ESTADOS = ['Recibido', 'En diagnóstico', 'Esperando aprobación', 'En reparación', 'Listo para entrega', 'Entregado'];

// ================== Utilidades ==================
const $ = (sel, el = document) => el.querySelector(sel);
const $$ = (sel, el = document) => [...el.querySelectorAll(sel)];
const app = $('#app');
let ME = null;

function esc(s) {
  return String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

async function api(url, opts = {}) {
  const res = await fetch(url, {
    method: opts.method || 'GET',
    headers: opts.body ? { 'Content-Type': 'application/json' } : {},
    body: opts.body ? JSON.stringify(opts.body) : undefined,
    credentials: 'same-origin',
  });
  if (res.status === 401 && !url.endsWith('/login')) { ME = null; renderLogin(); throw new Error('Sesión expirada'); }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || 'Error de conexión');
  return data;
}

let toastTimer;
function toast(msg, err = false) {
  const t = $('#toast');
  t.textContent = msg; t.className = 'toast' + (err ? ' err' : ''); t.hidden = false;
  clearTimeout(toastTimer); toastTimer = setTimeout(() => (t.hidden = true), 3000);
}

const badge = (s) => `<span class="badge s-${esc(s).replace(/ /g, '-')}">${esc(s)}</span>`;
const fmtDate = (s) => { if (!s) return ''; const d = new Date(s.replace(' ', 'T')); return isNaN(d) ? s : d.toLocaleDateString('es-CL', { day: '2-digit', month: '2-digit', year: 'numeric' }); };
const fmtDateTime = (s) => { if (!s) return ''; const d = new Date(s.replace(' ', 'T')); return isNaN(d) ? s : d.toLocaleString('es-CL', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' }); };
const fmtNum = (n) => (n === null || n === undefined || n === '' ? '' : Number(n).toLocaleString('es-CL'));
const fuelLabel = (v) => { v = Number(v); if (v <= 5) return 'Reserva'; if (v >= 95) return 'Lleno'; return v + '%'; };

// Formatea RUT chileno: 12345678-9 -> 12.345.678-9
function formatRut(v) {
  const c = String(v).replace(/[^0-9kK]/g, '').toUpperCase();
  if (c.length < 2) return c;
  const body = c.slice(0, -1), dv = c.slice(-1);
  return body.replace(/\B(?=(\d{3})+(?!\d))/g, '.') + '-' + dv;
}

// Reduce el tamaño de una foto antes de subirla (ahorra datos y espacio)
function resizeImage(file, max = 1600) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      const scale = Math.min(1, max / Math.max(img.width, img.height));
      const c = document.createElement('canvas');
      c.width = Math.round(img.width * scale); c.height = Math.round(img.height * scale);
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(img.src);
      resolve(c.toDataURL('image/jpeg', 0.8));
    };
    img.onerror = reject;
    img.src = URL.createObjectURL(file);
  });
}

function showPhoto(src) {
  const v = document.createElement('div');
  v.className = 'viewer'; v.innerHTML = `<img src="${esc(src)}" alt="">`;
  v.onclick = () => v.remove();
  document.body.appendChild(v);
}

// ================== Estructura ==================
function layout(title, content, { back = false, fab = false } = {}) {
  app.innerHTML = `
    <header class="topbar">
      ${back ? `<button class="icon-btn" onclick="history.length > 1 ? history.back() : (location.hash = '#/')" aria-label="Volver">←</button>` : ''}
      <h1>${esc(title)}</h1>
      <button class="icon-btn" id="menuBtn" aria-label="Menú">☰</button>
    </header>
    <main>${content}</main>
    ${fab ? `<a class="btn accent fab" href="#/nueva">＋ Nueva recepción</a>` : ''}`;
  $('#menuBtn').onclick = openMenu;
  window.scrollTo(0, 0);
}

function openMenu() {
  const wrap = document.createElement('div');
  wrap.innerHTML = `
    <div class="menu-bg"></div>
    <nav class="menu">
      <div class="who"><b>${esc(ME.name)}</b><div class="muted small">@${esc(ME.username)} · ${ME.role === 'admin' ? 'Administrador' : 'Usuario'}</div></div>
      <a href="#/">🚗 Vehículos</a>
      <a href="#/nueva">＋ Nueva recepción</a>
      ${ME.role === 'admin' ? '<a href="#/usuarios">👥 Usuarios</a>' : ''}
      <a href="#/cuenta">🔑 Cambiar contraseña</a>
      <button id="logoutBtn">🚪 Cerrar sesión</button>
    </nav>`;
  document.body.appendChild(wrap);
  const close = () => wrap.remove();
  $('.menu-bg', wrap).onclick = close;
  $$('a', wrap).forEach((a) => (a.onclick = close));
  $('#logoutBtn', wrap).onclick = async () => { close(); await api('/api/logout', { method: 'POST' }).catch(() => {}); ME = null; renderLogin(); };
}

// ================== Login ==================
function renderLogin() {
  app.innerHTML = `
    <div class="login-wrap">
      <form class="card login-card" id="loginForm">
        <div class="logo"><img src="icon.svg" alt=""></div>
        <h1>${esc(TALLER_NOMBRE)}</h1>
        <p class="muted">Recepción de vehículos</p>
        <label for="u">Usuario</label>
        <input type="text" id="u" autocomplete="username" autocapitalize="none" required>
        <label for="p">Contraseña</label>
        <input type="password" id="p" autocomplete="current-password" required>
        <div class="error" id="err"></div>
        <button class="btn accent block" style="margin-top:16px">Entrar</button>
      </form>
    </div>`;
  $('#loginForm').onsubmit = async (e) => {
    e.preventDefault();
    try {
      const r = await api('/api/login', { method: 'POST', body: { username: $('#u').value, password: $('#p').value } });
      ME = r.user;
      route();
    } catch (err) { $('#err').textContent = err.message; }
  };
}

// ================== Cambiar contraseña ==================
function renderCuenta(forzado = false) {
  layout('Cambiar contraseña', `
    ${forzado ? '<div class="card" style="background:#fef3c7">Por seguridad, debes crear una contraseña nueva antes de continuar.</div>' : ''}
    <form class="card" id="pf">
      <label>Contraseña actual</label><input type="password" id="cur" required autocomplete="current-password">
      <label>Nueva contraseña (mínimo 6 caracteres)</label><input type="password" id="n1" required minlength="6" autocomplete="new-password">
      <label>Repetir nueva contraseña</label><input type="password" id="n2" required minlength="6" autocomplete="new-password">
      <div class="error" id="err"></div>
      <button class="btn accent block" style="margin-top:16px">Guardar</button>
    </form>`, { back: !forzado });
  $('#pf').onsubmit = async (e) => {
    e.preventDefault();
    if ($('#n1').value !== $('#n2').value) return ($('#err').textContent = 'Las contraseñas no coinciden');
    try {
      await api('/api/me/password', { method: 'POST', body: { current: $('#cur').value, next: $('#n1').value } });
      ME.must_change_password = false;
      toast('Contraseña actualizada');
      location.hash = '#/'; route();
    } catch (err) { $('#err').textContent = err.message; }
  };
}

// ================== Lista / Inicio ==================
let listState = { q: '', status: 'activos' };

async function renderList() {
  layout(TALLER_NOMBRE, `
    <div class="stats" id="stats"></div>
    <div class="search"><span>🔍</span><input type="search" id="q" placeholder="Buscar patente, cliente, RUT, teléfono, N°…" value="${esc(listState.q)}"></div>
    <div class="chips" id="chips"></div>
    <div id="list"><div class="empty">Cargando…</div></div>`, { fab: true });

  const stats = await api('/api/stats').catch(() => null);
  if (stats) {
    ESTADOS = stats.statuses;
    const n = (s) => stats.byStatus.find((x) => x.status === s)?.n || 0;
    const activos = stats.byStatus.filter((x) => x.status !== 'Entregado').reduce((a, b) => a + b.n, 0);
    $('#stats').innerHTML = `
      <div class="stat"><b>${stats.today}</b><span>Ingresos hoy</span></div>
      <div class="stat"><b>${activos}</b><span>En taller</span></div>
      <div class="stat"><b>${n('Listo para entrega')}</b><span>Listos</span></div>`;
    const chips = [['activos', 'En taller'], ['', 'Todos'], ...ESTADOS.map((s) => [s, s])];
    $('#chips').innerHTML = chips.map(([v, l]) => `<button class="chip ${listState.status === v ? 'on' : ''}" data-v="${esc(v)}">${esc(l)}</button>`).join('');
    $$('#chips .chip').forEach((c) => (c.onclick = () => { listState.status = c.dataset.v; $$('#chips .chip').forEach((x) => x.classList.toggle('on', x === c)); loadList(); }));
  }

  let t;
  $('#q').oninput = (e) => { listState.q = e.target.value; clearTimeout(t); t = setTimeout(loadList, 250); };
  loadList();
}

async function loadList() {
  const el = $('#list'); if (!el) return;
  const params = new URLSearchParams({ q: listState.q, status: listState.status });
  const rows = await api('/api/receptions?' + params).catch((e) => { toast(e.message, true); return []; });
  if (!$('#list')) return;
  if (!rows.length) {
    el.innerHTML = `<div class="empty">${listState.q ? 'No se encontraron resultados.' : 'No hay vehículos en esta lista.<br>Toca <b>＋ Nueva recepción</b> para empezar.'}</div>`;
    return;
  }
  el.innerHTML = rows.map((r) => `
    <a class="list-item" href="#/r/${r.id}">
      <div class="thumb" ${r.thumb ? `style="background-image:url('/fotos/${esc(r.thumb)}')"` : ''}>${r.thumb ? '' : '🚗'}</div>
      <div class="info">
        <div class="top"><span class="plate">${esc(r.plate)}</span>${badge(r.status)}</div>
        <div style="font-weight:600;margin-top:4px">${esc([r.brand, r.model, r.year].filter(Boolean).join(' ')) || '—'}</div>
        <div class="sub">#${r.id} · ${esc(r.client_name)} · ${fmtDate(r.created_at)}</div>
      </div>
    </a>`).join('');
}

// ================== Dibujo del auto (vista superior) ==================
const CAR_SVG = `
<svg viewBox="0 0 200 380" xmlns="http://www.w3.org/2000/svg" aria-label="Diagrama del vehículo">
  <text x="100" y="14" text-anchor="middle" font-size="12" fill="#6b7280">FRENTE</text>
  <rect x="14" y="62" width="20" height="48" rx="6" fill="#374151"/><rect x="166" y="62" width="20" height="48" rx="6" fill="#374151"/>
  <rect x="14" y="262" width="20" height="48" rx="6" fill="#374151"/><rect x="166" y="262" width="20" height="48" rx="6" fill="#374151"/>
  <path d="M60 22 Q100 14 140 22 Q172 30 174 70 L176 300 Q174 352 140 360 Q100 366 60 360 Q26 352 24 300 L26 70 Q28 30 60 22Z" fill="#f9fafb" stroke="#111827" stroke-width="3"/>
  <path d="M52 112 Q100 96 148 112 L140 150 Q100 142 60 150Z" fill="#bfdbfe" stroke="#111827" stroke-width="2"/>
  <rect x="58" y="154" width="84" height="104" rx="10" fill="#f3f4f6" stroke="#111827" stroke-width="2"/>
  <path d="M60 262 Q100 270 140 262 L146 298 Q100 310 54 298Z" fill="#bfdbfe" stroke="#111827" stroke-width="2"/>
  <path d="M36 156 L50 154 L50 256 L36 258Z" fill="#bfdbfe" stroke="#111827" stroke-width="1.5"/>
  <path d="M164 156 L150 154 L150 256 L164 258Z" fill="#bfdbfe" stroke="#111827" stroke-width="1.5"/>
  <line x1="26" y1="205" x2="50" y2="205" stroke="#111827" stroke-width="1.5"/><line x1="150" y1="205" x2="174" y2="205" stroke="#111827" stroke-width="1.5"/>
  <path d="M24 130 L8 124 L8 142 L24 142Z" fill="#9ca3af" stroke="#111827"/><path d="M176 130 L192 124 L192 142 L176 142Z" fill="#9ca3af" stroke="#111827"/>
  <ellipse cx="56" cy="34" rx="14" ry="6" fill="#fde68a" stroke="#111827"/><ellipse cx="144" cy="34" rx="14" ry="6" fill="#fde68a" stroke="#111827"/>
  <rect x="44" y="346" width="24" height="8" rx="3" fill="#fca5a5" stroke="#111827"/><rect x="132" y="346" width="24" height="8" rx="3" fill="#fca5a5" stroke="#111827"/>
  <text x="100" y="376" text-anchor="middle" font-size="12" fill="#6b7280">ATRÁS</text>
  <text x="4" y="200" font-size="10" fill="#6b7280" transform="rotate(-90 8 200)">IZQ</text>
  <text x="192" y="200" font-size="10" fill="#6b7280" transform="rotate(90 192 200)">DER</text>
</svg>`;

function damageMarkers(damages) {
  return damages.map((d, i) => `<div class="marker t-${esc(d.t)}" style="left:${d.x}%;top:${d.y}%" data-i="${i}" title="${esc(TIPOS_DANO.find((t) => t.k === d.t)?.nombre || '')}">${esc(d.t)}</div>`).join('');
}

const damageLegend = () => TIPOS_DANO.map((t) => `<span class="dot t-${t.k}">${t.k}</span> ${t.nombre}`).join(' &nbsp; ');

// ================== Formulario de recepción ==================
async function renderForm(id) {
  let r = { fuel: 50, inventory: {}, damages: [] };
  if (id) {
    try { r = await api('/api/receptions/' + id); } catch (e) { toast(e.message, true); return; }
  }
  const editing = !!id;
  let damages = [...(r.damages || [])];
  let damageType = 'R';
  const newPhotos = []; // data URLs pendientes de subir (solo en nueva recepción)

  const v = (k) => esc(r[k] ?? '');
  layout(editing ? `Editar #${id}` : 'Nueva recepción', `
    <form id="rf" autocomplete="off">
      <div class="card">
        <h2>Vehículo</h2>
        <label>Patente *</label>
        <input type="text" name="plate" class="plate-input" required maxlength="10" value="${v('plate')}" placeholder="ABCD12">
        <div class="small muted" id="plateHint"></div>
        <div class="row">
          <div><label>Marca</label><input type="text" name="brand" value="${v('brand')}"></div>
          <div><label>Modelo</label><input type="text" name="model" value="${v('model')}"></div>
        </div>
        <div class="row">
          <div><label>Año</label><input type="number" name="year" inputmode="numeric" value="${v('year')}"></div>
          <div><label>Color</label><input type="text" name="color" value="${v('color')}"></div>
        </div>
        <label>N° de chasis / VIN</label><input type="text" name="vin" value="${v('vin')}">
        <label>Kilometraje</label><input type="text" name="mileage" inputmode="numeric" value="${r.mileage != null ? fmtNum(r.mileage) : ''}">
        <label>Nivel de combustible</label>
        <div class="fuel"><input type="range" name="fuel" min="0" max="100" step="5" value="${r.fuel ?? 50}"><output id="fuelOut">${fuelLabel(r.fuel ?? 50)}</output></div>
        <div class="fuel-scale"><span>E</span><span>¼</span><span>½</span><span>¾</span><span>F</span></div>
      </div>

      <div class="card">
        <h2>Cliente</h2>
        <label>Nombre *</label><input type="text" name="client_name" required value="${v('client_name')}">
        <div class="row">
          <div><label>RUT</label><input type="text" name="client_rut" value="${v('client_rut')}" placeholder="12.345.678-9"></div>
          <div><label>Teléfono</label><input type="tel" name="client_phone" value="${v('client_phone')}" placeholder="+56 9 …"></div>
        </div>
        <label>Email</label><input type="email" name="client_email" value="${v('client_email')}">
      </div>

      <div class="card">
        <h2>Motivo de ingreso</h2>
        <label>Trabajo solicitado / falla que indica el cliente</label>
        <textarea name="reason">${v('reason')}</textarea>
        <label>Observaciones</label>
        <textarea name="observations">${v('observations')}</textarea>
        <div class="row">
          <div><label>Entrega estimada</label><input type="date" name="estimated_delivery" value="${v('estimated_delivery')}"></div>
          <div><label>Presupuesto ($)</label><input type="text" name="budget" inputmode="numeric" value="${r.budget != null ? fmtNum(r.budget) : ''}"></div>
        </div>
      </div>

      <div class="card">
        <h2>Inventario (lo que trae el vehículo)</h2>
        <div class="checks">
          ${INVENTARIO.map((it) => `<label class="check"><input type="checkbox" data-inv="${esc(it)}" ${r.inventory?.[it] ? 'checked' : ''}>${esc(it)}</label>`).join('')}
        </div>
      </div>

      <div class="card">
        <h2>Daños visibles</h2>
        <p class="small muted" style="margin-top:0">Elige el tipo y toca el dibujo donde está el daño. Toca una marca para borrarla.</p>
        <div class="damage-tools" id="dtools">
          ${TIPOS_DANO.map((t) => `<button type="button" class="chip ${t.k === damageType ? 'on' : ''}" data-k="${t.k}"><span class="dot t-${t.k}">${t.k}</span>${t.nombre}</button>`).join('')}
        </div>
        <div class="car-wrap" id="car">${CAR_SVG}<div id="markers"></div></div>
      </div>

      <div class="card">
        <h2>Fotos</h2>
        ${editing ? '<p class="small muted" style="margin-top:0">Las fotos se agregan o eliminan desde la ficha del vehículo.</p>' : `
        <div class="photos" id="newPhotos"></div>
        <input type="file" id="photoInput" accept="image/*" capture="environment" multiple hidden>`}
      </div>

      <div class="card">
        <h2>Firma del cliente</h2>
        ${r.signature ? `<p class="small muted" style="margin-top:0">Firma actual:</p><img class="sig-img" src="${esc(r.signature)}" alt="Firma"><p class="small muted">Si el cliente firma abajo, se reemplaza.</p>` : '<p class="small muted" style="margin-top:0">El cliente acepta el estado del vehículo descrito.</p>'}
        <canvas class="sig-pad" id="sig"></canvas>
        <button type="button" class="btn light small" id="sigClear" style="margin-top:8px">Borrar firma</button>
      </div>

      <div class="error" id="err"></div>
      <button class="btn accent block" id="saveBtn" style="font-size:18px;padding:16px">${editing ? 'Guardar cambios' : 'Guardar recepción'}</button>
    </form>`, { back: true });

  const form = $('#rf');

  // Combustible
  form.fuel.oninput = () => ($('#fuelOut').textContent = fuelLabel(form.fuel.value));

  // Formatos
  form.client_rut.onblur = () => (form.client_rut.value = formatRut(form.client_rut.value));
  form.mileage.oninput = () => { const n = form.mileage.value.replace(/\D/g, ''); form.mileage.value = n ? fmtNum(n) : ''; };
  form.budget.oninput = () => { const n = form.budget.value.replace(/\D/g, ''); form.budget.value = n ? fmtNum(n) : ''; };
  form.plate.oninput = () => (form.plate.value = form.plate.value.toUpperCase().replace(/[^A-Z0-9]/g, ''));

  // Autocompletar si la patente ya vino antes
  if (!editing) {
    form.plate.onblur = async () => {
      const p = form.plate.value; if (p.length < 4) return;
      const prev = await api('/api/vehicle/' + encodeURIComponent(p)).catch(() => null);
      if (!prev) { $('#plateHint').textContent = ''; return; }
      let filled = 0;
      for (const [k, val] of Object.entries(prev)) {
        if (k === 'mileage') continue;
        if (form[k] && !form[k].value && val) { form[k].value = val; filled++; }
      }
      $('#plateHint').innerHTML = `✅ Este vehículo ya vino antes${filled ? ' — se completaron sus datos' : ''}.${prev.mileage ? ` Último km: ${fmtNum(prev.mileage)}` : ''}`;
    };
  }

  // Daños
  const drawMarkers = () => {
    $('#markers').innerHTML = damageMarkers(damages);
    $$('#markers .marker').forEach((m) => (m.onclick = (e) => { e.stopPropagation(); damages.splice(Number(m.dataset.i), 1); drawMarkers(); }));
  };
  drawMarkers();
  $$('#dtools .chip').forEach((c) => (c.onclick = () => { damageType = c.dataset.k; $$('#dtools .chip').forEach((x) => x.classList.toggle('on', x === c)); }));
  $('#car svg').onclick = (e) => {
    const b = $('#car').getBoundingClientRect();
    damages.push({ t: damageType, x: +(((e.clientX - b.left) / b.width) * 100).toFixed(1), y: +(((e.clientY - b.top) / b.height) * 100).toFixed(1) });
    drawMarkers();
  };

  // Fotos (nueva recepción)
  if (!editing) {
    const drawNew = () => {
      $('#newPhotos').innerHTML = newPhotos.map((p, i) => `<div class="ph" style="background-image:url('${p}')"><button type="button" data-i="${i}">✕</button></div>`).join('')
        + `<label class="photo-add" for="photoInput"><span>📷</span>Agregar foto</label>`;
      $$('#newPhotos .ph button').forEach((b) => (b.onclick = () => { newPhotos.splice(Number(b.dataset.i), 1); drawNew(); }));
    };
    drawNew();
    $('#photoInput').onchange = async (e) => {
      for (const f of e.target.files) newPhotos.push(await resizeImage(f));
      e.target.value = ''; drawNew();
    };
  }

  // Firma
  const sig = setupSignature($('#sig'));
  $('#sigClear').onclick = sig.clear;

  // Guardar
  form.onsubmit = async (e) => {
    e.preventDefault();
    const btn = $('#saveBtn'); btn.disabled = true; btn.textContent = 'Guardando…';
    const body = {};
    for (const el of form.elements) if (el.name) body[el.name] = el.value;
    body.inventory = {};
    $$('[data-inv]', form).forEach((c) => { if (c.checked) body.inventory[c.dataset.inv] = true; });
    body.damages = damages;
    if (!sig.isEmpty()) body.signature = sig.toDataURL();
    try {
      let rid = id;
      if (editing) await api('/api/receptions/' + id, { method: 'PUT', body });
      else rid = (await api('/api/receptions', { method: 'POST', body })).id;
      for (let i = 0; i < newPhotos.length; i++) {
        btn.textContent = `Subiendo fotos ${i + 1}/${newPhotos.length}…`;
        await api(`/api/receptions/${rid}/photos`, { method: 'POST', body: { data: newPhotos[i] } });
      }
      toast(editing ? 'Cambios guardados' : 'Recepción guardada');
      location.replace('#/r/' + rid);
    } catch (err) {
      $('#err').textContent = err.message; btn.disabled = false; btn.textContent = 'Reintentar';
    }
  };
}

function setupSignature(canvas) {
  const ctx = canvas.getContext('2d');
  let drawing = false, empty = true, last = null;
  const resize = () => {
    const r = canvas.getBoundingClientRect(), ratio = window.devicePixelRatio || 1;
    canvas.width = r.width * ratio; canvas.height = r.height * ratio;
    ctx.scale(ratio, ratio); ctx.lineWidth = 2.5; ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.strokeStyle = '#111827';
    empty = true;
  };
  resize();
  const pos = (e) => { const r = canvas.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };
  canvas.onpointerdown = (e) => { drawing = true; last = pos(e); canvas.setPointerCapture(e.pointerId); };
  canvas.onpointermove = (e) => {
    if (!drawing) return;
    const p = pos(e);
    ctx.beginPath(); ctx.moveTo(last.x, last.y); ctx.lineTo(p.x, p.y); ctx.stroke();
    last = p; empty = false;
  };
  canvas.onpointerup = canvas.onpointercancel = () => (drawing = false);
  return {
    clear: () => { ctx.clearRect(0, 0, canvas.width, canvas.height); empty = true; },
    isEmpty: () => empty,
    toDataURL: () => canvas.toDataURL('image/png'),
  };
}

// ================== Ficha / Detalle ==================
async function renderDetail(id) {
  let r;
  try { r = await api('/api/receptions/' + id); } catch (e) { toast(e.message, true); location.hash = '#/'; return; }
  const inv = Object.keys(r.inventory || {}).filter((k) => r.inventory[k]);
  const missing = INVENTARIO.filter((k) => !r.inventory?.[k]);
  const phoneDigits = (r.client_phone || '').replace(/\D/g, '');
  const wa = phoneDigits ? `https://wa.me/${phoneDigits.length === 9 ? '56' + phoneDigits : phoneDigits}?text=${encodeURIComponent(`Hola ${r.client_name}, le escribimos de ${TALLER_NOMBRE} por su vehículo patente ${r.plate}. Estado: ${r.status}.`)}` : '';

  layout(`Orden #${r.id}`, `
    <div class="print-only" style="margin-bottom:10px">
      <h2 style="margin:0">${esc(TALLER_NOMBRE)} — Orden de recepción N° ${r.id}</h2>
      <div>Fecha de ingreso: ${fmtDateTime(r.created_at)}</div>
    </div>

    <div class="card">
      <div class="detail-head">
        <div>
          <span class="plate">${esc(r.plate)}</span>
          <div style="font-weight:700;font-size:18px;margin-top:6px">${esc([r.brand, r.model, r.year].filter(Boolean).join(' ')) || '—'}</div>
          <div class="muted small">Ingreso: ${fmtDateTime(r.created_at)} · por ${esc(r.created_by_name || '—')}</div>
        </div>
        ${badge(r.status)}
      </div>
      <div class="no-print" style="margin-top:14px">
        <label>Cambiar estado</label>
        <div class="btn-row">
          <select id="st">${ESTADOS.map((s) => `<option ${s === r.status ? 'selected' : ''}>${esc(s)}</option>`).join('')}</select>
        </div>
        <input type="text" id="stNote" placeholder="Nota opcional (ej: se cambió pastillas)" style="margin-top:8px">
        <button class="btn block" id="stBtn" style="margin-top:8px">Actualizar estado</button>
      </div>
    </div>

    <div class="btn-row no-print" style="margin-bottom:14px">
      <a class="btn light small" href="#/editar/${r.id}">✏️ Editar</a>
      <button class="btn light small" onclick="window.print()">🖨️ Imprimir / PDF</button>
      ${phoneDigits ? `<a class="btn light small" href="tel:${esc(r.client_phone)}">📞 Llamar</a><a class="btn light small" href="${esc(wa)}" target="_blank" rel="noopener">💬 WhatsApp</a>` : ''}
    </div>

    <div class="card">
      <h2>Cliente</h2>
      <dl class="kv">
        <dt>Nombre</dt><dd>${esc(r.client_name)}</dd>
        <dt>RUT</dt><dd>${esc(r.client_rut || '—')}</dd>
        <dt>Teléfono</dt><dd>${esc(r.client_phone || '—')}</dd>
        <dt>Email</dt><dd>${esc(r.client_email || '—')}</dd>
      </dl>
    </div>

    <div class="card">
      <h2>Vehículo</h2>
      <dl class="kv">
        <dt>Color</dt><dd>${esc(r.color || '—')}</dd>
        <dt>VIN / Chasis</dt><dd>${esc(r.vin || '—')}</dd>
        <dt>Kilometraje</dt><dd>${r.mileage != null ? fmtNum(r.mileage) + ' km' : '—'}</dd>
        <dt>Combustible</dt><dd>${fuelLabel(r.fuel)}</dd>
        <dt>Entrega estimada</dt><dd>${r.estimated_delivery ? fmtDate(r.estimated_delivery) : '—'}</dd>
        <dt>Presupuesto</dt><dd>${r.budget != null ? '$' + fmtNum(r.budget) : '—'}</dd>
      </dl>
    </div>

    <div class="card">
      <h2>Motivo de ingreso</h2>
      <div class="pre">${esc(r.reason || '—')}</div>
      ${r.observations ? `<h2 style="margin-top:14px">Observaciones</h2><div class="pre">${esc(r.observations)}</div>` : ''}
    </div>

    <div class="card">
      <h2>Inventario</h2>
      ${inv.length ? `<ul class="inv-list">${inv.map((i) => `<li>✅ ${esc(i)}</li>`).join('')}</ul>` : '<div class="muted">Sin ítems marcados</div>'}
      ${missing.length && inv.length ? `<details style="margin-top:10px" class="small"><summary class="muted">No trae (${missing.length})</summary><ul class="inv-list">${missing.map((i) => `<li>${esc(i)}</li>`).join('')}</ul></details>` : ''}
    </div>

    <div class="card">
      <h2>Daños visibles (${r.damages.length})</h2>
      <div class="car-wrap" style="max-width:220px">${CAR_SVG}<div>${damageMarkers(r.damages)}</div></div>
      <p class="small muted" style="text-align:center">${damageLegend()}</p>
    </div>

    <div class="card">
      <h2>Fotos (${r.photos.length})</h2>
      <div class="photos" id="photos">
        ${r.photos.map((p) => `<div class="ph" data-src="/fotos/${esc(p.filename)}" style="background-image:url('/fotos/${esc(p.filename)}')"><button class="no-print" data-del="${p.id}">✕</button></div>`).join('')}
        <label class="photo-add no-print" for="addPhoto"><span>📷</span>Agregar</label>
      </div>
      <input type="file" id="addPhoto" accept="image/*" capture="environment" multiple hidden>
    </div>

    <div class="card">
      <h2>Firma del cliente</h2>
      ${r.signature ? `<img class="sig-img" src="${esc(r.signature)}" alt="Firma">` : '<div class="muted">Sin firma</div>'}
      <div class="print-only small">${esc(r.client_name)} ${r.client_rut ? '· RUT ' + esc(r.client_rut) : ''}</div>
    </div>

    <div class="card no-print">
      <h2>Historial de estados</h2>
      <ul class="timeline">
        ${r.log.map((l) => `<li><b>${esc(l.status)}</b> — ${fmtDateTime(l.created_at)} · ${esc(l.user_name || '')}${l.note ? `<div class="muted">${esc(l.note)}</div>` : ''}</li>`).join('')}
      </ul>
    </div>

    ${r.history.length ? `
    <div class="card no-print">
      <h2>Visitas anteriores de ${esc(r.plate)} (${r.history.length})</h2>
      ${r.history.map((h) => `<a class="list-item" href="#/r/${h.id}" style="box-shadow:none;border:1px solid var(--border)">
        <div class="info"><div class="top"><b>#${h.id} · ${fmtDate(h.created_at)}</b>${badge(h.status)}</div>
        <div class="sub">${esc(h.reason || 'Sin motivo')}${h.mileage ? ' · ' + fmtNum(h.mileage) + ' km' : ''}</div></div></a>`).join('')}
    </div>` : ''}

    ${ME.role === 'admin' ? `<button class="btn danger block no-print" id="delBtn" style="margin-top:20px">🗑️ Eliminar recepción</button>` : ''}
  `, { back: true });

  $('#stBtn').onclick = async () => {
    try {
      await api(`/api/receptions/${id}/status`, { method: 'POST', body: { status: $('#st').value, note: $('#stNote').value } });
      toast('Estado actualizado'); renderDetail(id);
    } catch (e) { toast(e.message, true); }
  };

  $$('#photos .ph').forEach((p) => (p.onclick = () => showPhoto(p.dataset.src)));
  $$('#photos [data-del]').forEach((b) => (b.onclick = async (e) => {
    e.stopPropagation();
    if (!confirm('¿Eliminar esta foto?')) return;
    await api('/api/photos/' + b.dataset.del, { method: 'DELETE' }).catch((er) => toast(er.message, true));
    renderDetail(id);
  }));
  $('#addPhoto').onchange = async (e) => {
    const files = [...e.target.files];
    try {
      for (let i = 0; i < files.length; i++) {
        toast(`Subiendo foto ${i + 1}/${files.length}…`);
        await api(`/api/receptions/${id}/photos`, { method: 'POST', body: { data: await resizeImage(files[i]) } });
      }
      toast('Fotos agregadas');
    } catch (er) { toast(er.message, true); }
    renderDetail(id);
  };

  const del = $('#delBtn');
  if (del) del.onclick = async () => {
    if (!confirm(`¿Eliminar definitivamente la recepción #${id} (${r.plate})? Esta acción no se puede deshacer.`)) return;
    await api('/api/receptions/' + id, { method: 'DELETE' });
    toast('Recepción eliminada'); location.hash = '#/';
  };
}

// ================== Usuarios (admin) ==================
async function renderUsers() {
  if (ME.role !== 'admin') { location.hash = '#/'; return; }
  const users = await api('/api/users');
  layout('Usuarios', `
    <form class="card" id="uf">
      <h2>Nuevo usuario</h2>
      <label>Nombre completo</label><input type="text" name="name" required>
      <div class="row">
        <div><label>Usuario (para entrar)</label><input type="text" name="username" required autocapitalize="none" placeholder="juan.perez"></div>
        <div><label>Contraseña inicial</label><input type="text" name="password" required minlength="6"></div>
      </div>
      <label>Rol</label>
      <select name="role"><option value="usuario">Usuario (recepción / mecánico)</option><option value="admin">Administrador</option></select>
      <div class="error" id="err"></div>
      <button class="btn accent block" style="margin-top:14px">Crear usuario</button>
      <p class="small muted">Al entrar por primera vez, se le pedirá cambiar la contraseña.</p>
    </form>
    <div class="card">
      <h2>Usuarios (${users.length})</h2>
      ${users.map((u) => `
        <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;padding:10px 0;border-top:1px solid var(--border)">
          <div style="min-width:0">
            <b>${esc(u.name)}</b> ${u.active ? '' : '<span class="badge">Desactivado</span>'}
            <div class="small muted">@${esc(u.username)} · ${u.role === 'admin' ? 'Administrador' : 'Usuario'}</div>
          </div>
          ${u.id === ME.id ? '<span class="small muted">(tú)</span>' : `
          <div style="display:flex;gap:6px;flex:none">
            <button class="btn light small" data-reset="${u.id}">Clave</button>
            <button class="btn ${u.active ? 'danger' : ''} small" data-toggle="${u.id}" data-active="${u.active ? 1 : 0}">${u.active ? 'Desactivar' : 'Activar'}</button>
          </div>`}
        </div>`).join('')}
    </div>`, { back: true });

  $('#uf').onsubmit = async (e) => {
    e.preventDefault();
    const f = e.target;
    try {
      await api('/api/users', { method: 'POST', body: { name: f.name.value, username: f.username.value, password: f.password.value, role: f.role.value } });
      toast('Usuario creado'); renderUsers();
    } catch (err) { $('#err').textContent = err.message; }
  };
  $$('[data-reset]').forEach((b) => (b.onclick = async () => {
    const p = prompt('Nueva contraseña (mínimo 6 caracteres). El usuario deberá cambiarla al entrar:');
    if (!p) return;
    try { await api('/api/users/' + b.dataset.reset, { method: 'PUT', body: { password: p } }); toast('Contraseña restablecida'); } catch (e) { toast(e.message, true); }
  }));
  $$('[data-toggle]').forEach((b) => (b.onclick = async () => {
    try { await api('/api/users/' + b.dataset.toggle, { method: 'PUT', body: { active: b.dataset.active !== '1' } }); renderUsers(); } catch (e) { toast(e.message, true); }
  }));
}

// ================== Navegación ==================
async function route() {
  if (!ME) {
    try { ME = (await api('/api/me')).user; } catch { return renderLogin(); }
  }
  if (ME.must_change_password) return renderCuenta(true);
  const h = location.hash.replace(/^#/, '') || '/';
  let m;
  if (h === '/') return renderList();
  if (h === '/nueva') return renderForm(null);
  if ((m = h.match(/^\/editar\/(\d+)$/))) return renderForm(Number(m[1]));
  if ((m = h.match(/^\/r\/(\d+)$/))) return renderDetail(Number(m[1]));
  if (h === '/usuarios') return renderUsers();
  if (h === '/cuenta') return renderCuenta(false);
  location.hash = '#/';
}

window.addEventListener('hashchange', route);
route();

if ('serviceWorker' in navigator) navigator.serviceWorker.register('/sw.js').catch(() => {});
