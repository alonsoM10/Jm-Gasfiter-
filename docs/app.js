import { parseAmount, parseMaterial, money, total, isoDay, addMonths, daysBetween, longDate, whenLabel, phoneCL, calendarUrl } from './lib.js';
import { drawDoc, toPdf } from './pdf.js';

const app = document.getElementById('app');
const $ = (s) => app.querySelector(s);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const today = () => isoDay(new Date());
const go = (h) => { location.hash = h; };

// ---------- Datos (por ahora en este aparato) ----------
const read = (k, d) => { const v = localStorage.getItem(k); return v ? JSON.parse(v) : d; };
const write = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch { toast('No se pudo guardar: el teléfono no tiene espacio'); return false; } };
const jobs = () => read('jm.trabajos', []);
const job = (id) => jobs().find((j) => j.id === id);
const saveJob = (j) => write('jm.trabajos', [...jobs().filter((x) => x.id !== j.id), j]);
const blank = () => ({ id: crypto.randomUUID(), creado: today(), estado: 'presupuesto', persona: '', telefono: '', direccion: '', depto: '', trabajo: '', materiales: [], manoObra: 0 });
const draft = () => read('jm.borrador', null);

let toastTimer, toastAt = 0;
function toast(t) { const el = document.getElementById('toast'); el.textContent = t; el.classList.add('ver'); toastAt = Date.now(); clearTimeout(toastTimer); toastTimer = setTimeout(() => el.classList.remove('ver'), 4000); }

const svg = (p) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${p}</svg>`;
const I = {
  mic: svg('<rect x="9" y="2" width="6" height="12" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v4"/>'),
  cal: svg('<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 2v5M16 2v5"/>'),
  ok: svg('<path d="M4 13l5 5L20 6"/>'),
};
const top = (back, label, right = '') => `<header class="top"><a href="${back}">${label}</a><span>${right}</span></header>`;
function show(html) { stopMic(); if (Date.now() - toastAt > 300) document.getElementById('toast').classList.remove('ver'); app.innerHTML = html; scrollTo(0, 0); const h = $('h1'); if (h) { h.tabIndex = -1; h.focus({ preventScroll: true }); } }

// ---------- Voz ----------
const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
let rec = null;
function stopMic() { if (rec) { const r = rec; rec = null; r.onresult = r.onend = r.onerror = null; r.abort(); } }
function bindMic(onText) {
  const b = $('.mic'), st = $('.estado');
  if (!SR) { b.hidden = true; st.textContent = 'Este navegador no escucha. Escríbelo con el teclado.'; return; }
  const idle = (t = 'Toca el micrófono y habla') => { b.classList.remove('oyendo'); b.setAttribute('aria-label', 'Hablar'); st.textContent = t; };
  idle();
  b.onclick = () => {
    if (rec) { rec.stop(); return; }
    let problem = '';
    const r = rec = new SR(); r.lang = 'es-CL'; r.interimResults = true;
    r.onresult = (e) => { const all = [...e.results]; onText(all.map((x) => x[0].transcript).join(' ').trim(), all.every((x) => x.isFinal)); };
    r.onerror = (e) => { problem = { 'not-allowed': 'Falta dar permiso al micrófono en el teléfono', network: 'Sin internet no puedo escuchar. Escríbelo con el teclado.', 'no-speech': 'No escuché nada. Toca y prueba otra vez.' }[e.error] || 'No pude escuchar. Prueba otra vez.'; };
    r.onend = () => { rec = null; idle(problem || 'Si quedó mal, toca y repite'); };
    r.start(); b.classList.add('oyendo'); b.setAttribute('aria-label', 'Dejar de escuchar'); st.textContent = 'Te escucho…';
  };
}
const micHtml = `<button class="mic" type="button" aria-label="Hablar">${I.mic}</button><p class="estado" role="status"></p>`;

// ---------- Inicio ----------
const agendados = () => jobs().filter((j) => j.estado === 'agendado').sort((a, b) => (a.fecha + a.hora).localeCompare(b.fecha + b.hora));
function ficha(j, href = `#/trabajo/${j.id}`) {
  let head = 'Presupuesto', cls = '';
  if (j.estado === 'agendado') { head = `${whenLabel(today(), j.fecha)}, ${longDate(j.fecha, true)}, ${j.hora}`; if (daysBetween(today(), j.fecha) <= 5) cls = 'pronto'; }
  if (j.estado === 'listo') head = `Garantía hasta el ${longDate(j.garantiaHasta)}`;
  return `<a class="hoja" href="${href}"><span class="${cls}">${esc(head)}</span><span><b>${esc(j.persona)}</b><br>${esc([j.direccion, j.depto].filter(Boolean).join(', '))}</span><span>${esc(j.trabajo)}</span></a>`;
}
function home() {
  const next = agendados()[0], d = draft();
  show(`<header class="portada"><h1>JM Gasfiter</h1><img src="img/logo.png" alt=""></header>
  <div class="cuerpo">
    ${next ? `<p><b>Tu próximo trabajo</b></p>${ficha(next)}` : '<p>No tienes trabajos agendados.</p>'}
    ${d ? '<a class="btn azul" href="#/nuevo/0">Seguir el presupuesto que quedó a medias</a>' : ''}
    <button class="btn si gigante" id="nuevo">${I.mic}Nuevo presupuesto</button>
    <a class="btn gigante" href="#/trabajos">${I.cal}Mis trabajos</a>
    <a class="btn gigante" href="#/listos">${I.ok}Trabajo listo</a>
    <div class="pie"><a class="link" href="#/respaldo">Guardar una copia de los datos</a></div>
  </div>`);
  $('#nuevo').onclick = () => {
    if (d && !confirm('Hay un presupuesto a medias. ¿Borrarlo y empezar otro?')) return;
    write('jm.borrador', blank()); go('#/nuevo/0');
  };
}

// ---------- Presupuesto paso a paso ----------
const STEPS = [
  { k: 'persona', q: '¿Cómo se llama el cliente?', need: 'Falta el nombre del cliente' },
  { k: 'telefono', q: '¿Cuál es su teléfono?', tel: true },
  { k: 'direccion', q: '¿En qué dirección es el trabajo?', need: 'Falta la dirección' },
  { k: 'depto', q: '¿Qué número de casa o depto?' },
  { k: 'trabajo', q: '¿Qué trabajo hay que hacer?', long: true, need: 'Falta decir qué trabajo es' },
  { k: 'materiales', q: '¿Qué materiales vas a usar?', mats: true },
  { k: 'manoObra', q: '¿Cuánto cobras por la mano de obra?', money: true, need: 'Falta cuánto cobras' },
];
function wizard(i) {
  const d = draft(), s = STEPS[i];
  if (!d || !s) return go('#/');
  const last = i === STEPS.length - 1;
  const set = (v) => { d[s.k] = v; write('jm.borrador', d); };
  const field = s.long ? `<textarea class="campo" aria-label="${s.q}">${esc(d[s.k])}</textarea>`
    : `<input class="campo" aria-label="${s.q}" autocomplete="off" ${s.tel || s.money ? 'inputmode="numeric"' : ''} value="${s.mats ? '' : esc(s.money ? (d.manoObra || '') : d[s.k])}">`;
  show(`${top(i ? `#/nuevo/${i - 1}` : '#/', 'Volver', `Paso ${i + 1} de ${STEPS.length}`)}
  <div class="cuerpo"><h1>${s.q}</h1>
    ${s.mats ? '<p>Di uno a la vez con su precio, por ejemplo: «llave de paso 15 mil».</p><ul class="mats" hidden></ul>' : ''}
    ${field}${s.money ? '<p class="monto" aria-live="polite"></p><button class="btn" id="miles" hidden></button>' : ''}
    ${s.mats ? '<button class="btn" id="add">Agregar material</button>' : ''}
    ${micHtml}
    <div class="pie"><button class="btn si" id="sig">${last ? 'Ver el presupuesto' : 'Siguiente'}</button></div>
  </div>`);
  const f = $('.campo');
  let sync = () => set(f.value.trim());
  if (s.money) sync = () => {
    const n = parseAmount(f.value); set(n); $('.monto').textContent = n ? money(n) : '';
    const m = $('#miles'); m.hidden = !(n > 0 && n < 1000); m.textContent = `Son ${money(n * 1000)}`; m.onclick = () => { f.value = n * 1000; sync(); };
  };
  let add = () => true;
  if (s.mats) {
    sync = () => {};
    const list = () => {
      const ul = $('.mats'); ul.hidden = !d.materiales.length;
      ul.innerHTML = d.materiales.map((m, n) => `<li><span>${esc(m.nombre)}<br><b>${m.precio ? money(m.precio) : 'Sin precio'}</b></span><button data-n="${n}" aria-label="Quitar ${esc(m.nombre)}">×</button></li>`).join('');
      ul.querySelectorAll('button').forEach((b) => { b.onclick = () => { set(d.materiales.filter((_, n) => n !== +b.dataset.n)); list(); }; });
    };
    add = () => { const v = f.value.trim(); if (v) { set([...d.materiales, parseMaterial(v)]); f.value = ''; list(); } };
    $('#add').onclick = () => { stopMicSoft(); if (f.value.trim()) add(); else toast('Primero di o escribe el material'); };
    list();
  }
  const stopMicSoft = () => { if (rec) { stopMic(); bind(); } };
  const bind = () => {
    const before = s.long && f.value.trim() ? f.value.trim() + ' ' : '';
    bindMic((t) => {
      let v = s.tel ? t.replace(/[^\d+]/g, '') : t;
      if (!s.tel && !s.money && v) v = v[0].toUpperCase() + v.slice(1);
      f.value = v; sync();
    });
    if (before) { const b = $('.mic'), c = b.onclick; if (c) b.onclick = () => { if (!rec && confirm('¿Borrar lo escrito y decirlo de nuevo?')) { f.value = ''; sync(); c(); } else if (rec) c(); }; }
  };
  bind(); sync(); f.oninput = sync;
  f.onkeydown = (e) => { if (e.key === 'Enter' && !s.long) { e.preventDefault(); (s.mats && f.value.trim() ? $('#add') : $('#sig')).click(); } };
  $('#sig').onclick = () => {
    stopMic(); sync(); if (s.mats) add();
    if (s.need && !d[s.k]) { bind(); return toast(s.need); }
    if (s.tel && d.telefono && !phoneCL(d.telefono)) { bind(); return toast('Revisa el teléfono: deben ser 9 números'); }
    if (!last) return go(`#/nuevo/${i + 1}`);
    if (!saveJob(d)) return;
    localStorage.removeItem('jm.borrador'); location.replace(`#/trabajo/${d.id}`);
  };
}

// ---------- Trabajo: documento y acciones ----------
async function detalle(id) {
  const j = job(id); if (!j) return go('#/');
  const orden = j.estado === 'listo', tipo = orden ? 'orden' : 'presupuesto', tel = phoneCL(j.telefono);
  const mapa = 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(j.direccion);
  show(`${top('#/trabajos', 'Mis trabajos')}
  <div class="cuerpo"><h1>${esc(j.persona)}</h1>
    ${j.estado === 'agendado' ? `<p><b>${whenLabel(today(), j.fecha)}, ${longDate(j.fecha, true)} a las ${j.hora}</b></p>` : ''}
    ${orden ? `<p>Trabajo terminado. La garantía dura hasta el <b>${longDate(j.garantiaHasta)}</b>.</p>` : ''}
    ${j.estado === 'agendado' ? `<a class="btn si" href="#/terminar/${id}">${I.ok}Trabajo listo</a><a class="btn azul" href="${esc(calendarUrl(j))}" target="_blank" rel="noopener">${I.cal}Poner aviso en el calendario</a><a class="btn" href="${esc(mapa)}" target="_blank" rel="noopener">Cómo llegar</a>` : ''}
    <button class="btn ${j.estado === 'agendado' ? '' : 'si'}" id="enviar" disabled>Preparando el PDF…</button>
    ${j.estado === 'presupuesto' ? `<a class="btn azul" href="#/agendar/${id}">${I.cal}El cliente aceptó: agendar</a>` : ''}
    ${tel ? `<a class="btn" href="tel:+${tel}">Llamar al cliente</a>` : ''}
    <img class="doc" alt="${orden ? 'Orden de trabajo' : 'Presupuesto'} de ${esc(j.persona)}, total ${money(total(j))}">
    ${j.estado === 'agendado' ? `<a class="link" href="#/agendar/${id}">Cambiar el día o la hora</a>` : ''}
    ${orden ? '' : '<button class="link" id="editar">Corregir los datos</button>'}
    <button class="link rojo" id="borrar">Borrar este trabajo</button>
  </div>`);
  if ($('#editar')) $('#editar').onclick = () => {
    if (draft() && draft().id !== id && !confirm('Hay otro presupuesto a medias. ¿Borrarlo para corregir este?')) return;
    write('jm.borrador', j); go('#/nuevo/0');
  };
  $('#borrar').onclick = () => { if (confirm(`¿Borrar el trabajo de ${j.persona}? No se puede recuperar.`)) { write('jm.trabajos', jobs().filter((x) => x.id !== id)); go('#/trabajos'); } };

  const btn = $('#enviar'), img = $('.doc');
  try {
    const cv = await drawDoc(j, tipo), pdf = await toPdf(cv);
    if (!btn.isConnected) return;
    img.src = cv.toDataURL('image/jpeg', 0.8);
    const name = `${orden ? 'Orden de trabajo' : 'Presupuesto'} ${j.persona}`.replace(/[^\p{L}\p{N} -]/gu, '') + '.pdf';
    const file = new File([pdf], name, { type: 'application/pdf' }), can = navigator.canShare?.({ files: [file] });
    btn.disabled = false; btn.textContent = can ? 'Enviar PDF por WhatsApp' : 'Descargar PDF';
    btn.onclick = async () => {
      if (can) { try { await navigator.share({ files: [file] }); } catch (e) { if (e.name !== 'AbortError') toast('No se pudo enviar. Prueba otra vez.'); } return; }
      const a = document.createElement('a'); a.href = URL.createObjectURL(file); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1e4); toast('PDF descargado');
    };
  } catch (e) { console.error(e); if (btn.isConnected) btn.textContent = 'No se pudo crear el PDF. Vuelve a entrar.'; }
}

function agendar(id) {
  const j = job(id); if (!j) return go('#/');
  show(`${top(`#/trabajo/${id}`, 'Volver')}
  <form class="cuerpo"><h1>¿Cuándo es el trabajo de ${esc(j.persona)}?</h1>
    <label for="fe">Día</label><input class="campo" id="fe" type="date" min="${today()}" value="${j.fecha || ''}" required>
    <label for="ho">Hora</label><input class="campo" id="ho" type="time" value="${j.hora || '09:00'}" required>
    <div class="pie"><button class="btn si">Agendar</button></div></form>`);
  $('form').onsubmit = (e) => {
    e.preventDefault();
    if (saveJob({ ...j, estado: 'agendado', fecha: $('#fe').value, hora: $('#ho').value })) { toast('Agendado. Ahora pon el aviso en el calendario.'); location.replace(`#/trabajo/${id}`); }
  };
}

function terminar(id) {
  const j = job(id); if (!j) return go('#/');
  const hasta = addMonths(today(), 6);
  show(`${top(`#/trabajo/${id}`, 'Volver')}
  <div class="cuerpo"><h1>¿Terminaste el trabajo de ${esc(j.persona)}?</h1>
    <p>La garantía de 6 meses empieza hoy y termina el <b>${longDate(hasta)}</b>.</p>
    <div class="pie"><button class="btn si" id="si">${I.ok}Sí, está listo</button><a class="btn" href="#/trabajo/${id}">Todavía no</a></div></div>`);
  $('#si').onclick = () => { if (saveJob({ ...j, estado: 'listo', terminado: today(), garantiaHasta: hasta })) { toast('Listo. Ahora envía la garantía al cliente.'); location.replace(`#/trabajo/${id}`); } };
}

function lista() {
  const all = jobs(), a = agendados();
  const sec = (t, l) => l.length ? `<h1>${t}</h1><div class="lista">${l.map((j) => ficha(j)).join('')}</div>` : '';
  const pres = all.filter((j) => j.estado === 'presupuesto').sort((x, y) => y.creado.localeCompare(x.creado));
  const fin = all.filter((j) => j.estado === 'listo').sort((x, y) => y.terminado.localeCompare(x.terminado));
  show(`${top('#/', 'Inicio')}<div class="cuerpo">${sec('Agendados', a) + sec('Esperando respuesta', pres) + sec('Terminados', fin) || '<h1>Todavía no hay trabajos</h1><p>Vuelve al inicio y toca «Nuevo presupuesto».</p>'}</div>`);
}
function listos() {
  const a = agendados();
  show(`${top('#/', 'Inicio')}<div class="cuerpo"><h1>${a.length ? '¿Qué trabajo terminaste?' : 'No hay trabajos agendados'}</h1>${a.length ? `<div class="lista">${a.map((j) => ficha(j, `#/terminar/${j.id}`)).join('')}</div>` : '<p>Primero agenda un trabajo desde «Mis trabajos».</p>'}</div>`);
}

function respaldo() {
  show(`${top('#/', 'Inicio')}<div class="cuerpo"><h1>Copia de los datos</h1><p>Los trabajos están guardados solo en este aparato. Guarda una copia para no perderlos.</p>
    <button class="btn si" id="bajar">Guardar copia</button><button class="btn" id="subir">Recuperar una copia</button><input type="file" id="arch" accept=".json,application/json" hidden></div>`);
  $('#bajar').onclick = () => {
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify({ app: 'jm-gasfiter', trabajos: jobs() })], { type: 'application/json' }));
    a.download = `JM Gasfiter ${today()}.json`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1e4);
  };
  $('#subir').onclick = () => $('#arch').click();
  $('#arch').onchange = async (e) => {
    try {
      const d = JSON.parse(await e.target.files[0].text());
      if (d.app !== 'jm-gasfiter' || !Array.isArray(d.trabajos)) throw 0;
      const have = new Set(jobs().map((j) => j.id)), nuevos = d.trabajos.filter((j) => j.id && !have.has(j.id));
      if (write('jm.trabajos', [...jobs(), ...nuevos])) toast(`Trabajos recuperados: ${nuevos.length}`);
    } catch { toast('Ese archivo no es una copia de JM Gasfiter'); }
    e.target.value = '';
  };
}

function route() {
  const [, r, a] = location.hash.split('/');
  ({ nuevo: () => wizard(+a), trabajo: () => detalle(a), agendar: () => agendar(a), terminar: () => terminar(a), trabajos: lista, listos, respaldo }[r] || home)();
}
addEventListener('hashchange', route);
route();
navigator.storage?.persist?.();
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js');
