import { T } from './datos.js';
import { $, h, limpiar } from './dom.js';
import { ruta } from './rutas.js';

/* MARCO
   Lo que rodea a las vistas. El encabezado institucional, la barra y el pie están escritos en la plantilla;
   este módulo pinta lo único que cambia con la vista: el bloque de portada de la herramienta, sobre la barra. */

/* Bloque de portada del autodiagnóstico: ícono, título y bajada. La portada de inicio no lo lleva. */
export function pintarCartel() {
  limpiar($('cartel'), ruta() !== 'autodiagnostico' ? null : h('div', { class: 'cartel-in cartel-autodiagnostico' },
    h('span', { class: 'icono', 'aria-hidden': 'true' }),
    h('div', null, h('p', { class: 'cartel-titulo', text: T.cartel.titulo }), h('p', { class: 'cartel-bajada', text: T.cartel.bajada }))));
}
