import { T } from './datos.js';
import { h } from './dom.js';
import { cabecera } from './componentes.js';
import { elegirInforme } from './descargas.js';

/* VISTA: INICIO
   Portada con las herramientas (T.entradas). Una entrada con «href» es un enlace a su vista.
   Una entrada sin «href» todavía no está disponible: se muestra apagada, con el aviso «Próximamente», y no lleva a ninguna parte. */

function entrada(x) {
  const partes = [h('span', { class: 'icono', 'aria-hidden': 'true' }), h('span', { class: 'rot', text: x.rotulo }),
    h('strong', { text: x.titulo }), h('span', { class: 'txt', text: x.texto })];
  if (x.href) return h('a', { class: 'entrada entrada-' + x.clave, href: x.href }, partes, h('span', { class: 'ir', text: x.boton + ' →' }));
  return h('div', { class: 'entrada entrada-' + x.clave + ' bloqueada', 'aria-disabled': 'true' }, partes, h('span', { class: 'pronto', text: x.boton }));
}

export function vistaInicio() {
  return [
    cabecera(T.rotulo, T.portada_titulo, T.portada_bajada),
    h('div', { class: 'entradas' }, T.entradas.map(entrada)),
    h('p', { class: 'portada-pie' }, h('button', { type: 'button', class: 'btn btn-sec', onclick: elegirInforme, text: T.abrir_informe }))
  ];
}
