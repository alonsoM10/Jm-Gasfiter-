// Dibuja la plantilla de JM en un canvas (coordenadas de la plantilla original, 924x1307) y la guarda como PDF A4.
import { money, total, longDate } from './lib.js';
const W = 924, H = 1307, S = 2, NAVY = '#1d4671', INK = '#111';
const SPARTAN = '"League Spartan", sans-serif', ANTONIO = 'Antonio, sans-serif';
let logo;

async function assets() {
  await Promise.all([`700 40px Antonio`, `400 20px "League Spartan"`, `600 20px "League Spartan"`].map((f) => document.fonts.load(f, 'Añ$')));
  if (!logo) { const i = new Image(); i.src = 'img/logo.png'; await i.decode(); logo = i; }
}

function wrap(c, text, max) {
  const out = [];
  for (const par of String(text || '').split('\n')) {
    let line = '';
    for (const w of par.split(/\s+/).filter(Boolean)) {
      if (line && c.measureText(line + ' ' + w).width > max) { out.push(line); line = w; } else line = line ? line + ' ' + w : w;
    }
    if (line) out.push(line);
  }
  return out;
}

export async function drawDoc(job, tipo) {
  await assets();
  const cv = document.createElement('canvas'); cv.width = W * S; cv.height = H * S;
  const c = cv.getContext('2d'); c.scale(S, S);
  c.fillStyle = '#fff'; c.fillRect(0, 0, W, H);
  c.globalAlpha = 0.15; c.drawImage(logo, 60, 505, 800, 676); c.globalAlpha = 1;
  c.drawImage(logo, 52, 74, 222, 187);

  const text = (t, x, y, size, { font = SPARTAN, w = 600, color = NAVY, align = 'left', max } = {}) => {
    let s = size; c.fillStyle = color; c.textAlign = align;
    do { c.font = `${w} ${s}px ${font}`; s -= 0.5; } while (max && s > 10 && c.measureText(t).width > max);
    c.fillText(t, x, y);
  };
  c.strokeStyle = NAVY; c.lineWidth = 2.5;
  const line = (x1, y1, x2, y2) => { c.beginPath(); c.moveTo(x1, y1); c.lineTo(x2, y2); c.stroke(); };
  const box = (x, y, w, h, r) => { c.beginPath(); c.roundRect(x, y, w, h, r); c.stroke(); };

  text('JAVIER MIERES', 444, 118, 40, { font: ANTONIO, w: 700, align: 'center' });
  ['GASFITERÍA GENERAL', 'FILTRACIÓN DE AGUA', 'PRUEBA DE HUMO', 'INSTALACIONES SANITARIAS']
    .forEach((t, i) => text(t, 444, 148 + i * 29, 23, { w: 400, align: 'center' }));
  text('+56 9 6149 4129', 456, 322, 54, { font: ANTONIO, w: 700, align: 'center' });

  [['Presupuesto', 88, tipo === 'presupuesto'], ['Orden de Trabajo', 139, tipo === 'orden']].forEach(([t, y, on]) => {
    text(t, 832, y + 24, 23, { align: 'right' }); c.strokeRect(841, y, 34, 34);
    if (on) { c.fillStyle = INK; c.beginPath(); c.arc(858, y + 17, 13, 0, 7); c.fill(); }
  });
  c.strokeRect(668, 186, 216, 88); line(668, 245, 884, 245); line(733, 186, 733, 274); line(819, 186, 819, 274);
  const [y, m, d] = (tipo === 'orden' ? job.terminado || job.fecha || job.creado : job.creado).split('-');
  [[d, 'DÍA', 700], [m, 'MES', 776], [y, 'AÑO', 851]].forEach(([v, l, x]) => {
    text(v, x, 224, 25, { w: 400, color: INK, align: 'center' }); text(l, x, 267, 20, { align: 'center' });
  });

  box(37, 344, 855, 185, 22);
  [['Persona:', job.persona, 399], ['Dirección:', job.direccion, 457], ['Casa o Depto:', job.depto, 513]].forEach(([l, v, yy]) => {
    text(l, 52, yy - 9, 25, { w: 400 }); const x = 62 + c.measureText(l).width;
    line(x, yy, 890, yy); text(v || '', x + 14, yy - 9, 29, { max: 870 - x });
  });

  // Las filas se achican si el trabajo trae muchas líneas, para que siempre quepa en una hoja.
  let rows, rh, size, servicios, mats;
  for (let n = 10; ; n++) {
    rh = 592 / n; size = Math.min(32, rh * 0.54); c.font = `600 ${size}px ${SPARTAN}`;
    servicios = wrap(c, job.trabajo, 800);
    servicios.push('Garantía: 6 meses');
    if (tipo === 'orden' && job.garantiaHasta) servicios.push(`Válida hasta el ${longDate(job.garantiaHasta)}`);
    mats = (job.materiales || []).flatMap((x) => wrap(c, x.precio ? `${x.nombre} — ${money(x.precio)}` : x.nombre, 800));
    if (!mats.length) mats = ['Sin materiales'];
    if (servicios.length + mats.length + 2 <= n || n >= 40) { rows = n; break; }
  }
  box(37, 564, 855, 592, 22);
  for (let i = 1; i < rows; i++) line(37, 564 + i * rh, 892, 564 + i * rh);
  const row = (t, i, head) => text(t, 464, 564 + (i + 1) * rh - rh * 0.27, head ? Math.min(29, size) : size, { color: head ? NAVY : INK, align: 'center' });
  row('SERVICIOS PRESTADOS', 0, true); servicios.forEach((t, i) => row(t, i + 1));
  const start = Math.max(servicios.length + 1, Math.min(5, rows - mats.length - 1));
  row('MATERIALES', start, true); mats.forEach((t, i) => row(t, start + 1 + i));

  line(36, 1248, 336, 1248); text('Recibe Conforme', 189, 1273, 22, { align: 'center' });
  box(540, 1191, 349, 95, 20); line(540, 1239, 889, 1239);
  text('MANO DE OBRA', 532, 1225, 21, { align: 'right' }); text('TOTAL', 532, 1265, 21, { align: 'right' });
  text(money(job.manoObra), 714, 1225, 31, { align: 'center' }); text(money(total(job)), 714, 1273, 31, { align: 'center' });
  return cv;
}

export async function toPdf(cv) {
  const jpg = new Uint8Array(await (await new Promise((r) => cv.toBlob(r, 'image/jpeg', 0.9))).arrayBuffer());
  const enc = new TextEncoder(), parts = [], offs = []; let len = 0;
  const put = (x) => { const b = typeof x === 'string' ? enc.encode(x) : x; parts.push(b); len += b.length; };
  const obj = (n, body) => { offs[n] = len; put(`${n} 0 obj\n`); body(); put('\nendobj\n'); };
  const draw = 'q 595 0 0 842 0 0 cm /I Do Q';
  put('%PDF-1.4\n');
  obj(1, () => put('<</Type/Catalog/Pages 2 0 R>>'));
  obj(2, () => put('<</Type/Pages/Kids[3 0 R]/Count 1>>'));
  obj(3, () => put('<</Type/Page/Parent 2 0 R/MediaBox[0 0 595 842]/Resources<</XObject<</I 4 0 R>>>>/Contents 5 0 R>>'));
  obj(4, () => { put(`<</Type/XObject/Subtype/Image/Width ${cv.width}/Height ${cv.height}/ColorSpace/DeviceRGB/BitsPerComponent 8/Filter/DCTDecode/Length ${jpg.length}>>\nstream\n`); put(jpg); put('\nendstream'); });
  obj(5, () => put(`<</Length ${draw.length}>>\nstream\n${draw}\nendstream`));
  const x = len;
  put(`xref\n0 6\n0000000000 65535 f \n${offs.slice(1).map((o) => String(o).padStart(10, '0') + ' 00000 n \n').join('')}trailer\n<</Size 6/Root 1 0 R>>\nstartxref\n${x}\n%%EOF`);
  return new Blob(parts, { type: 'application/pdf' });
}
