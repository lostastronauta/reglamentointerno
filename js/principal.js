import { $, limpiar } from './dom.js';
import { ruta, definirPintor, ir } from './rutas.js';
import { pintarCartel } from './marco.js';
import { descargarInforme, conectarInforme } from './descargas.js';
import { vistaInicio } from './vista-inicio.js';
import { vistaAutodiagnostico } from './vista-autodiagnostico.js';

/* PRINCIPAL
   Punto de partida: reúne los módulos, decide qué vista corresponde a la dirección y conecta los botones fijos
   de la plantilla. Es el único módulo que conoce todas las vistas. Para agregar una vista: escribir su módulo,
   declararlo en la lista de módulos de la configuración y sumar su ruta en pintarVista(). */

function pintarVista() {
  const m = $('contenido'), enAutodiagnostico = ruta() === 'autodiagnostico';
  document.body.classList.toggle('ancha', enAutodiagnostico);       // dos ventanas, a todo el ancho
  document.body.classList.toggle('portada', !enAutodiagnostico);    // la portada va sin los botones de la barra
  limpiar(m, enAutodiagnostico ? vistaAutodiagnostico() : vistaInicio());
  pintarCartel();
  window.scrollTo(0, 0);
  m.focus({ preventScroll: true });
}

/* ---------- inicio ---------- */
definirPintor(pintarVista);
conectarInforme();
$('b-guardar').addEventListener('click', descargarInforme);
window.addEventListener('hashchange', ir);

/* El alto real de la barra fija ordena las ventanas del autodiagnóstico: se mide y se deja en la variable --barra-alto. */
const barraFija = document.querySelector('.barra');
const medirBarra = () => document.documentElement.style.setProperty('--barra-alto', (getComputedStyle(barraFija).position === 'sticky' ? barraFija.offsetHeight : 0) + 'px');
if (window.ResizeObserver) new ResizeObserver(medirBarra).observe(barraFija);
medirBarra();

ir();
