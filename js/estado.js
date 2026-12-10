import { D, T, BASE } from './datos.js';
import { marca } from './dom.js';

/* ESTADO
   El avance del autodiagnóstico (E): las respuestas y las marcas del equipo, dónde se guardan y cómo se leen.
   - Se guarda en localStorage de este navegador. Nada se envía a un servidor.
   - La persona se lo lleva en el informe en Word, que guarda el avance en sus casillas y se puede volver a abrir.
   - No hay ingreso ni cuentas: la página no sabe de qué establecimiento es el avance.
   Solo este módulo reemplaza E y usa localStorage; los demás leen E, cambian sus campos y llaman a guardar(). */

/* ---------- forma del avance ----------
   formato y v: identifican el avance guardado y su versión · clave: versión del contenido con que se creó
   perfil: respuestas sobre el establecimiento, por clave ('si' | 'no', o el valor de una de las opciones de la pregunta)
   dec: decisiones de cada sección, por id ('si' | 'no')
   marcas: contenidos que el equipo marcó como presentes en su reglamento, por id (true) */
const FORMATO = 'autodiagnostico-ri';
const VERSION_FORMATO = 1;

function vacio() {
  return { formato: FORMATO, v: VERSION_FORMATO, clave: D.clave, perfil: {}, dec: {}, marcas: {} };
}

const esAvance = (o) => !!o && o.formato === FORMATO && o.v === VERSION_FORMATO;

/* Las respuestas que admite cada pregunta del perfil con opciones propias, por clave. Las demás admiten 'si' o 'no'. */
const OPCIONES = {};
D.perfil.forEach((p) => { if (p.opciones) OPCIONES[p.clave] = p.opciones.map((o) => o.valor); });

/* Lleva un objeto leído (del navegador o de las casillas de un informe) a la forma actual.
   Copia solo lo que reconoce: respuestas que la pregunta admite y marcas verdaderas. Lo demás se descarta. */
function normalizar(o) {
  const e = vacio();
  if (!esAvance(o)) return e;
  const copiar = (destino, origen, vale) => {
    if (!origen || typeof origen !== 'object') return;
    Object.keys(origen).forEach((k) => { if (vale(origen[k], k)) destino[k] = origen[k]; });
  };
  const esRespuesta = (x) => x === 'si' || x === 'no', esMarca = (x) => x === true;
  const esDelPerfil = (x, k) => (OPCIONES[k] ? OPCIONES[k].indexOf(x) >= 0 : esRespuesta(x));
  copiar(e.perfil, o.perfil, esDelPerfil); copiar(e.dec, o.dec, esRespuesta);
  copiar(e.marcas, o.marcas, esMarca);
  return e;
}

function cargar() { try { return normalizar(JSON.parse(localStorage.getItem(BASE))); } catch (e) { return vacio(); } }

export let E = cargar();

/* ---------- guardar ---------- */
let tGuardar = 0;
/* Guarda E en el navegador, con una pausa breve para no escribir en cada clic, y lo avisa en la barra. */
export function guardar() {
  clearTimeout(tGuardar);
  tGuardar = setTimeout(() => {
    try {
      localStorage.setItem(BASE, JSON.stringify(E));
      marca(T.guardado_corto + ' ' + new Date().toLocaleTimeString('es-CL', { hour: '2-digit', minute: '2-digit', hour12: false }), T.guardado_ok);
    } catch (e) { marca(T.guardado_fallo); }
  }, 250);
}

/* ---------- el avance como casillas del informe ----------
   El informe en Word guarda el avance en sus casillas. Cada casilla lleva una etiqueta invisible que dice qué representa:
     ad1:marca:<id del contenido>        el contenido está presente en el reglamento
     ad1:perfil:<clave>:si | :no         respuesta a una pregunta sobre el establecimiento
     ad1:perfil:<clave>:<valor>          lo mismo, en una pregunta con opciones propias (una casilla por opción)
     ad1:dec:<id de la decisión>:si | :no   respuesta a una decisión de una sección
     ad1:grupo:marca:<id>                todos los contenidos del grupo de ese contenido están presentes
   «ad1» identifica el formato y su versión. Escribe las etiquetas informe-docx.js; las lee leer-docx.js.
   Una etiqueta «ad1» que no esté en esta lista se ignora. */
const PREFIJO = 'ad1';
export const etiquetaDe = (tipo, id, valor) => [PREFIJO, tipo, id].concat(valor ? [valor] : []).join(':');

/* Reemplaza el avance por el que traen las casillas de un informe: [{ etiqueta, marcada }].
   Devuelve null si ninguna casilla es de este formato. Si no, devuelve los id de las casillas de grupo que venían
   marcadas: quien llama marca los contenidos de cada grupo (ver descargas.js), porque qué contenidos forman un grupo
   depende de las respuestas, y eso lo sabe reglas.js.
   Una pregunta con dos casillas marcadas a la vez queda sin respuesta. */
export function abrirCasillas(casillas) {
  const o = vacio(), deGrupo = [];
  let propias = 0;
  casillas.forEach((k) => {
    const p = String(k.etiqueta).split(':');
    if (p[0] !== PREFIJO) return;
    propias++;
    if (!k.marcada) return;
    if (p[1] === 'marca') o.marcas[p[2]] = true;
    else if (p[1] === 'perfil' || p[1] === 'dec') o[p[1]][p[2]] = o[p[1]][p[2]] ? 'ambas' : p[3];
    else if (p[1] === 'grupo' && p[2] === 'marca') deGrupo.push(p[3]);
  });
  if (!propias) return null;
  E = normalizar(o);                                    // descarta lo que no sea una respuesta admitida o una marca
  return deGrupo;
}

/* Borra el avance: respuestas y marcas. */
export function reiniciar() { E = vacio(); }

/* ---------- estado de la interfaz ----------
   Lo que la página recuerda mientras está abierta y no se guarda. */
export const UI = {
  archivo: null,        // reglamento abierto: { url, nombre } (PDF) o { nombre, parrafos } (Word)
  busca: '',            // texto buscado en el reglamento en Word
  filtro: 'todo',       // qué muestra la lista: 'todo', 'falta' (lo que falta marcar) u 'optativo'
  preguntas: null,      // preguntas iniciales desplegadas (true/false); null: desplegadas mientras falten respuestas
  capitulos: {},        // capítulos desplegados, por su posición (true/false); sin dato, solo el primero
  secciones: {},        // secciones con sus contenidos a la vista, por id (true)
  contenidos: {}        // contenidos con su texto completo y su fuente a la vista, por id (true)
};
