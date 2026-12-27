import test from 'node:test';
import assert from 'node:assert/strict';
import { parseAmount, parseMaterial, money, total, addMonths, daysBetween, whenLabel, longDate, phoneCL, calendarUrl } from './docs/lib.js';

test('montos hablados', () => {
  for (const [t, n] of [['80.000', 80000], ['80 mil', 80000], ['ochenta mil pesos', 80000], ['$280.000', 280000],
    ['ochenta lucas', 80000], ['doscientos ochenta mil quinientos', 280500], ['un millón doscientos mil', 1200000],
    ['un millón y medio', 1500000], ['treinta y cinco mil', 35000], ['mil', 1000], ['', 0], ['no sé', 0], ['80', 80]])
    assert.equal(parseAmount(t), n, t);
});
test('material con precio', () => {
  assert.deepEqual(parseMaterial('Manifold de agua fría y caliente 200 mil pesos'), { nombre: 'Manifold de agua fría y caliente', precio: 200000 });
  assert.deepEqual(parseMaterial('dos llaves de paso a $15.000'), { nombre: 'dos llaves de paso', precio: 15000 });
  assert.deepEqual(parseMaterial('codo de 1/2 tres mil'), { nombre: 'codo de 1/2', precio: 3000 });
  assert.deepEqual(parseMaterial('cañería de 20'), { nombre: 'cañería de 20', precio: 0 });
  assert.deepEqual(parseMaterial('flexible'), { nombre: 'flexible', precio: 0 });
});
test('totales y formato', () => {
  assert.equal(total({ manoObra: 80000, materiales: [{ precio: 200000 }] }), 280000);
  assert.equal(money(1280000), '$1.280.000');
});
test('garantía de 6 meses', () => {
  assert.equal(addMonths('2027-01-10', 6), '2027-07-10');
  assert.equal(addMonths('2026-08-31', 6), '2027-02-28');
  assert.equal(addMonths('2026-12-27', 6), '2027-06-27');
});
test('fechas', () => {
  assert.equal(daysBetween('2026-12-27', '2027-01-01'), 5);
  assert.equal(whenLabel('2026-12-27', '2026-12-28'), 'Mañana');
  assert.equal(longDate('2027-01-05', true), 'martes 5 de enero');
});
test('teléfono y calendario', () => {
  assert.equal(phoneCL('+56 9 1234 5678'), '56912345678');
  assert.equal(phoneCL('9 1234 5678'), '56912345678');
  assert.equal(phoneCL('123'), '');
  const u = new URL(calendarUrl({ persona: 'Ana', direccion: 'Calle 1', depto: 'Depto 2', trabajo: 'x', fecha: '2027-01-05', hora: '23:00' }));
  assert.equal(u.searchParams.get('dates'), '20270105T230000/20270106T010000');
});
