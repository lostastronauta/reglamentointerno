/* RUTAS
   La página tiene una sola dirección; la parte que sigue al «#» dice qué vista mostrar:
     #/inicio · #/autodiagnostico
   Este módulo lee esa dirección y pide pintar. Quien pinta es el módulo principal, que registra su función con
   definirPintor(): así las vistas pueden pedir «volver a pintar» sin depender del módulo que las reúne a todas. */

/* Nombre de la vista que pide la dirección actual. */
export function ruta() {
  return (location.hash || '#/inicio').replace(/^#\/?/, '').split('/')[0] || 'inicio';
}

let pintor = () => {};
export function definirPintor(f) { pintor = f; }

/* Vuelve a pintar la vista que corresponde a la dirección actual. */
export function ir() { pintor(); }
