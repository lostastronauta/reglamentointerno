import { D, T } from './datos.js';
import { h, limpiar } from './dom.js';

/* COMPONENTES
   Piezas de interfaz que usan las vistas: cita, grupo de opciones, confirmación, barra de medida y cabecera de vista.
   Cada función devuelve elementos; no los inserta. Las clases CSS que usan están en estilos/componentes.css. */

/* Texto de una cita. «[RI1 §V.3]» se escribe con el nombre de la circular: «Circular, V.3».
   Una cita que no es de una circular de la herramienta (una ley, por ejemplo) se escribe tal cual, sin corchetes. */
export function textoCita(c) {
  const m = /^\[(\S+) §(.+)\]$/.exec(c || '');
  return m ? (T.cita_nombres[m[1]] || T.cita_prefijo) + ' ' + m[2] : (c || '').replace(/^\[|\]$/g, '');
}

/* Cita de origen, como elemento. Al pasar el cursor muestra el título del numeral. */
export function cita(c) {
  if (!c) return null;
  return h('span', { class: 'cita', title: D.refs[c] || null, text: textoCita(c) });
}

/* Un grupo de opciones para elegir una: [{ valor, texto, corto }]; «Sí» y «No» son el caso más común (ver reglas.js).
   Muestra el texto corto, si lo hay; el texto completo queda como ayuda al pasar el cursor y es el que leen los lectores
   de pantalla. alCambiar recibe el valor elegido. */
export function elegir(nombre, opciones, valor, alCambiar) {
  return h('div', { class: 'opciones' }, opciones.map((o) => {
    const i = h('input', { type: 'radio', name: nombre, value: o.valor, onchange: () => alCambiar(o.valor) });
    i.checked = valor === o.valor;
    if (o.corto) i.setAttribute('aria-label', o.texto);
    return h('label', o.corto ? { class: 'opcion', title: o.texto } : { class: 'opcion' }, i, o.corto || o.texto);
  }));
}

/* Pide confirmar una acción que borra, en el mismo lugar del botón (sin ventana emergente). */
export function confirmar(zona, pregunta, verbo, alAceptar, alCancelar) {
  limpiar(zona, h('span', { class: 'confirmar' }, pregunta,
    h('button', { type: 'button', class: 'btn btn-alerta btn-chico', text: verbo, onclick: alAceptar }),
    h('button', { type: 'button', class: 'btn btn-sec btn-chico', text: T.cancelar, onclick: alCancelar })));
}

/* Barra de medida, llena hasta el porcentaje dado. El ancho se fija por código; todo lo demás, en el CSS (.medidor). */
export function medidor(porcentaje, atributos) {
  const lleno = h('span');
  lleno.style.width = porcentaje + '%';
  return h('span', Object.assign({ class: 'medidor' }, atributos), lleno);
}

/* Cabecera de una vista: rótulo, título (h1) y bajada. */
export function cabecera(rotulo, titulo, bajada, extra) {
  return h('div', { class: 'vista-cab' }, h('p', { class: 'vista-rotulo', text: rotulo }), h('h1', { text: titulo }),
    bajada ? h('p', { class: 'bajada' }, bajada, extra ? [' ', extra] : null) : null);
}
