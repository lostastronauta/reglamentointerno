import { D, T } from './datos.js';
import { E } from './estado.js';

/* REGLAS
   Cálculos sobre el avance, sin tocar la página: qué contenidos corresponden al establecimiento y cuántos están marcados.
   Todas las cuentas que muestra la interfaz y el informe salen de aquí.
   Vocabulario: c = contenido · s = sección (ver datos.js). */

/* Todas las secciones, en el orden de los capítulos. */
export const secciones = () => D.capitulos.reduce((a, cap) => a.concat(cap.secciones), []);

/* ---------- las preguntas iniciales ----------
   Dos tipos: 'perfil' (un hecho del establecimiento) y 'dec' (algo que el establecimiento decidió, en una sección).
   Cada una: { tipo, id, texto, opciones, depende }. La respuesta que dio la persona está en E[tipo][id].
   - opciones: [{ valor, texto, corto }]. Sin ellas, la pregunta es de «Sí» o «No».
   - depende: [{ perfil | decision, valor: [..], fuera }]. La pregunta se hace solo si la respuesta a otra, anterior, está
     entre esos valores. Si no lo está, no se muestra y vale «fuera». Ejemplo: la Jornada Escolar Completa se pregunta
     solo a quien recibe subvención o aportes del Estado; para los demás, la respuesta es «no». */
const SI_NO = [{ valor: 'si', texto: T.si }, { valor: 'no', texto: T.no }];
const TODAS = D.perfil.map((p) => ({ tipo: 'perfil', id: p.clave, texto: p.pregunta, opciones: p.opciones || SI_NO, depende: p.depende || [] }))
  .concat(secciones().reduce((a, s) => a.concat(s.decisiones.map((x) => ({ tipo: 'dec', id: x.id, texto: x.pregunta, opciones: SI_NO, depende: x.depende || [] }))), []));
const hallar = (tipo, id) => TODAS.find((p) => p.tipo === tipo && p.id === id);
const deQuien = (d) => (d.decision ? hallar('dec', d.decision) : hallar('perfil', d.perfil));

/* La respuesta vigente a una pregunta: la que dio la persona o, si la pregunta no se le hace, la que le corresponde
   («fuera»). Sin valor mientras falte su respuesta o la de una pregunta de la que depende. */
function respuesta(p) {
  if (!p) return undefined;
  for (let i = 0; i < p.depende.length; i++) {
    const v = respuesta(deQuien(p.depende[i]));
    if (!v) return undefined;
    if (p.depende[i].valor.indexOf(v) < 0) return p.depende[i].fuera;
  }
  const v = E[p.tipo][p.id];
  return p.opciones.some((o) => o.valor === v) ? v : undefined;
}

/* ¿Se le hace la pregunta a este establecimiento? */
const seHace = (p) => p.depende.every((d) => d.valor.indexOf(respuesta(deQuien(d))) >= 0);

/* ¿El contenido corresponde a este establecimiento? Depende de la respuesta a una pregunta (c.muestra_si): del perfil
   o una decisión. «valor» es la respuesta, o la lista de respuestas, con que corresponde.
   'si': corresponde y se muestra · 'no': no corresponde y no se muestra · 'falta': la pregunta está sin responder.
   No hay término medio: un contenido que se muestra corresponde al establecimiento. */
function cumple(c) {
  const m = c.muestra_si;
  if (!m) return 'si';
  const v = respuesta(m.decision ? hallar('dec', m.decision) : hallar('perfil', m.perfil));
  if (!v) return 'falta';
  return [].concat(m.valor).indexOf(v) >= 0 ? 'si' : 'no';
}

/* Lo que la página dice de un contenido que corresponde: 'OBLIGATORIO' (la normativa lo exige a este establecimiento) o
   'FACULTATIVO' (la normativa permite regularlo). Un contenido «CONDICIONAL» del contenido es obligatorio cuando su
   condición se cumple, y eso ya lo resolvió la pregunta. */
const tipoDe =(c) => (c.exigencia === 'FACULTATIVO' ? 'FACULTATIVO' : 'OBLIGATORIO');

/* El rótulo que se muestra junto al contenido. Las cuentas siguen a tipoDe(); el rótulo solo deja a la vista por qué
   corresponde: 'OBLIGATORIO' (todo reglamento lo contiene), 'CONDICIONAL' (obligatorio para este establecimiento porque
   cumple la condición que se muestra a su lado) o 'FACULTATIVO' (optativo: la normativa permite regularlo). */
export const rotuloDe = (c) => (c.exigencia === 'FACULTATIVO' ? 'FACULTATIVO' : (c.condicion ? 'CONDICIONAL' : 'OBLIGATORIO'));

/* Los contenidos de una sección que corresponden al establecimiento, en su orden. */
export const visibles = (s) => s.contenidos.filter((c) => cumple(c) === 'si');

/* La marca la pone el equipo: dice que el contenido está en su reglamento. Mide presencia, no calidad. */
export const marcado = (c) => !!E.marcas[c.id];

/* Texto en minúsculas y sin tildes, para comparar y buscar. */
export function plano(s) { return s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, ''); }

/* Las preguntas iniciales que se le hacen a este establecimiento, en orden: las del perfil y las decisiones de cada
   sección. Cambian con las respuestas: una pregunta que depende de otra aparece cuando esa respuesta la hace pertinente. */
export const preguntas = () => TODAS.filter(seHace);

/* Cuántas de esas preguntas quedan sin responder. */
export const sinResponder = () => preguntas().filter((p) => !respuesta(p)).length;

/* ¿Queda alguna pregunta sin responder (del perfil o de una sección)? */
export const faltanRespuestas = () => sinResponder() > 0;

/* Para una lista de secciones: [marcados, total] de lo exigido (ob) y de lo facultativo (fa), y cuántos contenidos
   esperan una respuesta. */
export function avance(lista) {
  const r = { ob: [0, 0], fa: [0, 0], esperan: 0 };
  lista.forEach((s) => s.contenidos.forEach((c) => {
    const v = cumple(c);
    if (v === 'falta') { r.esperan++; return; }
    if (v !== 'si') return;
    const k = tipoDe(c) === 'FACULTATIVO' ? r.fa : r.ob;
    k[1]++; if (marcado(c)) k[0]++;
  }));
  return r;
}

/* Los contenidos de una sección que corresponden al establecimiento, reunidos en grupos para marcarlos de una vez.
   Van juntos los del mismo tipo (obligatorio o facultativo) y la misma condición, en el orden de la sección.
   Devuelve [{ tipo, condicion, contenidos }]. El avance se sigue llevando por contenido: el grupo es solo presentación. */
export function grupos(s) {
  const lista = [];
  s.contenidos.filter((c) => cumple(c) === 'si').forEach((c) => {
    let g = lista.find((x) => x.tipo === tipoDe(c) && x.condicion === (c.condicion || ''));
    if (!g) { g = { tipo: tipoDe(c), rotulo: rotuloDe(c), condicion: c.condicion || '', contenidos: [] }; lista.push(g); }
    g.contenidos.push(c);
  });
  return lista;
}

/* Los contenidos del grupo al que pertenece un contenido, dado su id. Lista vacía si el contenido no existe o no corresponde. */
export function grupoCon(id) {
  let hallado = [];
  secciones().forEach((s) => grupos(s).forEach((g) => { if (g.contenidos.some((c) => c.id === id)) hallado = g.contenidos; }));
  return hallado;
}

/* Porcentaje entero de un par [marcados, total]. */
export const pct = (p) => (p[1] ? Math.round(100 * p[0] / p[1]) : 0);
