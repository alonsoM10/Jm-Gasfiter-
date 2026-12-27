// Lógica pura: montos hablados, fechas y totales. Sin navegador, se prueba con node.
const UNITS = {
  un: 1, uno: 1, una: 1, dos: 2, tres: 3, cuatro: 4, cinco: 5, seis: 6, siete: 7, ocho: 8, nueve: 9, diez: 10,
  once: 11, doce: 12, trece: 13, catorce: 14, quince: 15, dieciseis: 16, diecisiete: 17, dieciocho: 18, diecinueve: 19,
  veinte: 20, veintiun: 21, veintiuno: 21, veintidos: 22, veintitres: 23, veinticuatro: 24, veinticinco: 25,
  veintiseis: 26, veintisiete: 27, veintiocho: 28, veintinueve: 29, treinta: 30, cuarenta: 40, cincuenta: 50,
  sesenta: 60, setenta: 70, ochenta: 80, noventa: 90, cien: 100, ciento: 100, doscientos: 200, trescientos: 300,
  cuatrocientos: 400, quinientos: 500, seiscientos: 600, setecientos: 700, ochocientos: 800, novecientos: 900,
};
const MIL = new Set(['mil', 'luca', 'lucas', 'k']);
const MILLON = new Set(['millon', 'millones', 'palo', 'palos']);
const FILLER = new Set(['y', 'pesos', 'peso', 'de', '$']);

const clean = (w) => w.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[,;:.]+$/, '');

function tokenValue(word) {
  const w = clean(word);
  if (w in UNITS) return { n: UNITS[w] };
  if (MIL.has(w)) return { mil: true };
  if (MILLON.has(w)) return { millon: true };
  if (w === 'medio') return { medio: true };
  const m = w.match(/^\$?(\d{1,3}(?:\.\d{3})+|\d+)(k)?$/);
  if (m) return { n: Number(m[1].replace(/\./g, '')) * (m[2] ? 1000 : 1) };
  return null;
}

export function parseAmount(text) {
  let total = 0, cur = 0, seen = false, hadMillon = false;
  for (const word of String(text || '').trim().split(/\s+/)) {
    const t = tokenValue(word);
    if (!t) continue;
    seen = true;
    if (t.n !== undefined) cur += t.n;
    else if (t.mil) { total += (cur || 1) * 1000; cur = 0; }
    else if (t.millon) { total += (cur || 1) * 1e6; cur = 0; hadMillon = true; }
    else if (t.medio && hadMillon) total += 500000;
  }
  return seen ? total + cur : 0;
}

// "manifold de agua fría 200 mil" -> { nombre, precio }
export function parseMaterial(text) {
  const words = String(text || '').trim().split(/\s+/).filter(Boolean);
  let i = words.length;
  while (i > 0 && (tokenValue(words[i - 1]) || FILLER.has(clean(words[i - 1])))) i--;
  while (i < words.length && FILLER.has(clean(words[i])) && clean(words[i]) !== '$') i++;
  const precio = parseAmount(words.slice(i).join(' '));
  if (i === 0 || precio < 100) return { nombre: words.join(' '), precio: 0 };
  let end = i;
  while (end > 1 && ['a', 'por', 'en', 'vale', 'cuesta', '-', '—', 'de', 'y'].includes(clean(words[end - 1]))) end--;
  return { nombre: words.slice(0, end).join(' '), precio };
}

export const money = (n) => '$' + Math.round(n || 0).toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.');
export const total = (job) => (job.manoObra || 0) + (job.materiales || []).reduce((s, m) => s + (m.precio || 0), 0);

const pad = (n) => String(n).padStart(2, '0');
export const isoDay = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export function addMonths(iso, months) {
  const [y, m, d] = iso.split('-').map(Number);
  const last = new Date(y, m - 1 + months + 1, 0);
  return isoDay(new Date(last.getFullYear(), last.getMonth(), Math.min(d, last.getDate())));
}
export function daysBetween(a, b) {
  const u = (s) => { const [y, m, d] = s.split('-').map(Number); return Date.UTC(y, m - 1, d); };
  return Math.round((u(b) - u(a)) / 864e5);
}
const DIAS = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
export function longDate(iso, weekday = false) {
  const [y, m, d] = iso.split('-').map(Number);
  return `${weekday ? DIAS[new Date(y, m - 1, d).getDay()] + ' ' : ''}${d} de ${MESES[m - 1]}${weekday ? '' : ' de ' + y}`;
}
export function whenLabel(today, iso) {
  const n = daysBetween(today, iso);
  if (n < 0) return n === -1 ? 'Era ayer' : `Era hace ${-n} días`;
  return n === 0 ? 'Hoy' : n === 1 ? 'Mañana' : `En ${n} días`;
}

export function phoneCL(text) {
  const d = String(text || '').replace(/\D/g, '');
  if (d.length === 9) return '56' + d;
  if (d.length === 8) return '569' + d;
  return d.length === 11 && d.startsWith('56') ? d : '';
}

export function calendarUrl(job) {
  const [y, m, d] = job.fecha.split('-').map(Number), [h, mi] = job.hora.split(':').map(Number);
  const f = (x) => isoDay(x).replace(/-/g, '') + 'T' + pad(x.getHours()) + pad(x.getMinutes()) + '00';
  const place = [job.direccion, job.depto].filter(Boolean).join(', ');
  const q = new URLSearchParams({
    action: 'TEMPLATE', text: `Trabajo: ${job.persona}`,
    dates: f(new Date(y, m - 1, d, h, mi)) + '/' + f(new Date(y, m - 1, d, h + 2, mi)),
    ctz: 'America/Santiago', location: job.direccion || '',
    details: [place, job.trabajo, job.telefono].filter(Boolean).join('\n'),
  });
  return 'https://calendar.google.com/calendar/render?' + q;
}
