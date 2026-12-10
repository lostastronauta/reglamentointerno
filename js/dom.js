/* DOM
   Herramientas mínimas para crear y cambiar elementos de la página. No hay biblioteca de interfaz:
   cada vista arma sus elementos con h() y los entrega al módulo principal, que los pone en <main>.
   Todo texto entra con textContent o como nodo de texto: nunca se interpreta como HTML. */

/* Elemento por su id. */
export const $ = (id) => document.getElementById(id);

/* Crea un elemento. h('p', { class: 'nota', text: 'Hola' }, hijo1, hijo2)
   Atributos especiales: class, text (texto del elemento) y on<evento> (escucha el evento).
   Un atributo con valor null o false se omite; con true, se pone sin valor.
   Los hijos pueden ser elementos, textos, listas de ellos o null (se omite). */
export function h(etiqueta, atributos) {
  const n = document.createElement(etiqueta);
  if (atributos) Object.keys(atributos).forEach((k) => {
    const v = atributos[k];
    if (v == null || v === false) return;
    if (k === 'class') n.className = v;
    else if (k === 'text') n.textContent = v;
    else if (k.slice(0, 2) === 'on') n.addEventListener(k.slice(2), v);
    else n.setAttribute(k, v === true ? '' : v);
  });
  for (let i = 2; i < arguments.length; i++) poner(n, arguments[i]);
  return n;
}

/* Agrega contenido a un elemento. */
function poner(n, contenido) {
  if (contenido == null || contenido === false) return;
  if (Array.isArray(contenido)) contenido.forEach((x) => poner(n, x));
  else n.appendChild(typeof contenido === 'string' ? document.createTextNode(contenido) : contenido);
}

/* Reemplaza el contenido de un elemento. */
export function limpiar(n, contenido) { n.textContent = ''; poner(n, contenido); }

/* Mensaje breve en la barra superior («Guardado 14:32»). La zona es aria-live: el lector de pantalla lo anuncia.
   Con detalle, el mensaje es la señal corta de guardado: lleva un visto y el detalle aparece al pasar el cursor. */
export function marca(texto, detalle) {
  const m = $('marca');
  m.textContent = texto;
  m.className = 'barra-marca' + (detalle ? ' ok' : '');
  if (detalle) m.setAttribute('title', detalle); else m.removeAttribute('title');
}
