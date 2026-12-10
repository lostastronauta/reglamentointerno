/* DATOS
   Lo que la página recibe ya armado: el contenido (capítulos, secciones, contenidos y preguntas) y los textos de la interfaz.
   El constructor lo deja en la página como JSON, dentro de <script id="datos">. Este módulo solo lo lee: no lo cambia.
   Para cambiar un texto de la interfaz se edita el archivo de textos, no el programa (ver docs/guia_comunicaciones.md).

   Forma del contenido (ver docs/contenido.md):
     D.capitulos = [{ titulo, secciones: [{ id, titulo, decisiones: [{ id, pregunta, depende? }], contenidos: [contenido] }] }]
     contenido   = { id, titulo, exigencia, cita, condicion?, muestra_si? }
     D.perfil    = [{ clave, pregunta, opciones?, depende? }]   preguntas sobre el establecimiento (ver reglas.js)
     D.refs      = { cita: título del numeral }   para mostrar cada cita en lenguaje claro */

export const D = JSON.parse(document.getElementById('datos').textContent);

/* Textos de la interfaz. */
export const T = D.textos;

/* Clave de localStorage. Cambia con D.clave: una versión con otra clave no lee el avance de la anterior. */
export const BASE = 'autodiagnostico-ri:' + D.clave;

/* Reemplaza las marcas {nombre} de un texto por sus valores: con('{a} de {b}', { a: 3, b: 10 }) → '3 de 10'. */
export function con(texto, valores) {
  return texto.replace(/\{(\w+)\}/g, (todo, k) => (k in valores ? String(valores[k]) : todo));
}

/* Elige el singular o el plural de un texto según la cantidad, y pone la cantidad en {n}. */
export function plural(n, uno, varios) {
  return con(n === 1 ? uno : varios, { n: n });
}
