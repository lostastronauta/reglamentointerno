import { T } from './datos.js';
import { $, marca, h } from './dom.js';
import { E, guardar, abrirCasillas } from './estado.js';
import { grupoCon } from './reglas.js';
import { ir } from './rutas.js';
import { leerCasillas } from './leer-docx.js';
import { zip, informeWord } from './informe-docx.js';

/* DESCARGAR Y ABRIR EL INFORME
   Lo que sale de la página y lo que entra, siempre por acción de la persona y sin pasar por un servidor:
   - sale: el informe en Word, que además guarda el avance en sus casillas;
   - entra: un informe descargado antes, para retomar el avance. */

/* Entrega un archivo al navegador para que lo descargue. */
function bajar(blob, nombre) {
  const a = h('a', { href: URL.createObjectURL(blob), download: nombre });
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}

/* Descarga el informe en Word. */
export function descargarInforme() {
  bajar(zip(informeWord()), T.archivo_nombre + '.docx');
  marca(T.informe_descargado);
}

/* Abre el selector de archivos para elegir un informe guardado. */
export function elegirInforme() { $('archivo').click(); }

/* Conecta el selector de archivos de la plantilla (<input id="archivo">). El informe se lee en el navegador:
   de él se toman solo sus casillas. Si no trae casillas de este autodiagnóstico, se rechaza y el avance no cambia. */
export function conectarInforme() {
  $('archivo').addEventListener('change', (ev) => {
    const f = ev.target.files[0];
    if (!f) return;
    const rechazar = () => marca(T.informe_invalido);
    leerCasillas(f).then((casillas) => {
      const deGrupo = abrirCasillas(casillas);
      if (!deGrupo) { rechazar(); return; }
      /* Una casilla de grupo vale para todos los contenidos de su grupo. */
      deGrupo.forEach((id) => grupoCon(id).forEach((c) => { E.marcas[c.id] = true; }));
      guardar();
      if (location.hash === '#/autodiagnostico') ir(); else location.hash = '#/autodiagnostico';   // el cambio de dirección vuelve a pintar
      marca(T.informe_abierto);
    }, rechazar);
    ev.target.value = '';
  });
}
