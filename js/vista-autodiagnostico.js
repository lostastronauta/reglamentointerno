import { D, T, con, plural } from './datos.js';
import { h, limpiar } from './dom.js';
import { E, guardar, reiniciar, UI } from './estado.js';
import { ir } from './rutas.js';
import { rotuloDe, marcado, plano, secciones, preguntas, sinResponder, avance, visibles, pct } from './reglas.js';
import { cita, elegir, confirmar, medidor, cabecera } from './componentes.js';
import { leerDocx } from './leer-docx.js';
import { descargarInforme, elegirInforme } from './descargas.js';

/* VISTA: AUTODIAGNÓSTICO
   Dos ventanas. A la izquierda, el reglamento del establecimiento (PDF o Word), que se abre en el navegador: no se guarda
   ni se envía. A la derecha, dos pasos:
     1. las preguntas iniciales, en tarjetas de una línea, que se pliegan al terminar de responderlas;
     2. la lista: un indicador de avance, la leyenda con los filtros y los capítulos. Cada capítulo trae sus secciones en
        una línea, con una casilla que marca la sección entera; los contenidos de una sección se ven solo al abrirla.
   Debajo, el bloque para descargar el informe en Word y retomar el avance con él.
   La marca la pone el equipo: la herramienta cuenta marcas; no lee el reglamento ni evalúa su calidad.
   Partes: reglamentoEnWord() · pintarReglamento() · pintarPreguntas() · pintarAvance() · pintarBarra() · contenidoDe() ·
   seccionDe() · pintarLista() · bloqueGuardar(). */

const TIPOS_ACEPTADOS = 'application/pdf,.pdf,.docx,application/vnd.openxmlformats-officedocument.wordprocessingml.document';
const ROTULOS = ['OBLIGATORIO', 'CONDICIONAL', 'FACULTATIVO'];

export function vistaAutodiagnostico() {
  const zReglamento = h('div', { class: 'ver-pdf' }), zPreguntas = h('section', { class: 'ver-paso' }), zAvance = h('div', { class: 'ver-avance' }),
    zBarra = h('div', { class: 'ver-barra-filtros' }), zLista = h('div');
  let fallo = '';

  /* ----- ventana izquierda: el reglamento ----- */
  const selector = h('input', { type: 'file', accept: TIPOS_ACEPTADOS, hidden: true, onchange: () => {
    const f = selector.files[0];
    if (!f) return;
    const abrir = (x) => { if (UI.archivo && UI.archivo.url) URL.revokeObjectURL(UI.archivo.url); UI.archivo = x; fallo = ''; UI.busca = ''; pintarReglamento(); };
    const rechazar = () => { fallo = T.reglamento_fallo; pintarReglamento(); };
    if (/\.docx$/i.test(f.name)) leerDocx(f).then((parrafos) => abrir({ nombre: f.name, parrafos: parrafos }), rechazar);
    else if (/\.pdf$/i.test(f.name) || f.type === 'application/pdf') abrir({ url: URL.createObjectURL(f), nombre: f.name });
    else rechazar();
    selector.value = '';
  } });

  /* El reglamento en Word se muestra como texto, con un buscador que recorre los párrafos hallados. */
  function reglamentoEnWord() {
    const cuerpo = h('div', { class: 'ver-doc', tabindex: '0', 'aria-label': T.reglamento_titulo }, UI.archivo.parrafos.map((x) => h(x.titulo ? 'h3' : 'p', { text: x.t })));
    const zHalladas = h('span', { class: 'nota', 'aria-live': 'polite' });
    let halladas = [], actual = -1;
    const mover = (paso) => {
      if (!halladas.length) return;
      if (actual >= 0) halladas[actual].classList.remove('actual');
      actual = (actual + paso + halladas.length) % halladas.length;
      halladas[actual].classList.add('actual');
      halladas[actual].scrollIntoView({ block: 'center' });
      zHalladas.textContent = con(T.cuenta_de, { a: actual + 1, b: halladas.length });
    };
    const buscar = () => {
      const q = plano(UI.busca.trim());
      halladas = []; actual = -1;
      Array.from(cuerpo.children).forEach((n) => { const si = q.length > 2 && plano(n.textContent).indexOf(q) >= 0; n.classList.toggle('hallada', si); n.classList.remove('actual'); if (si) halladas.push(n); });
      zHalladas.textContent = q.length > 2 && !halladas.length ? T.buscar_nada : '';
      mover(1);
    };
    const campo = h('input', { type: 'search', class: 'ver-buscar', 'aria-label': T.buscar, placeholder: T.buscar, oninput: () => { UI.busca = campo.value; buscar(); },
      onkeydown: (ev) => { if (ev.key === 'Enter') { ev.preventDefault(); mover(ev.shiftKey ? -1 : 1); } } });
    campo.value = UI.busca;
    const barraBuscar = h('div', { class: 'ver-pdf-cab' }, campo, zHalladas,
      h('button', { type: 'button', class: 'btn btn-sec btn-chico', text: T.buscar_anterior, 'aria-label': T.buscar_anterior_rotulo, onclick: () => mover(-1) }),
      h('button', { type: 'button', class: 'btn btn-sec btn-chico', text: T.buscar_siguiente, 'aria-label': T.buscar_siguiente_rotulo, onclick: () => mover(1) }));
    if (UI.busca) buscar();
    return [barraBuscar, cuerpo];
  }

  function pintarReglamento() {
    const a = UI.archivo;
    limpiar(zReglamento, a ? [
      h('div', { class: 'ver-pdf-cab' }, h('span', { text: a.nombre }), h('button', { type: 'button', class: 'btn btn-sec btn-chico', text: T.reglamento_cambiar, onclick: () => selector.click() })),
      a.parrafos ? reglamentoEnWord() : h('iframe', { src: a.url, title: T.reglamento_titulo })
    ] : h('div', { class: 'ver-vacio' }, h('h2', { text: T.reglamento_titulo }), h('p', { text: T.reglamento_bajada }),
      h('button', { type: 'button', class: 'btn btn-pri', text: T.reglamento_elegir, onclick: () => selector.click() }),
      fallo ? h('p', { class: 'aviso', role: 'alert', text: fallo }) : null, h('p', { class: 'nota', text: T.reglamento_nota })));
    zReglamento.appendChild(selector);
  }

  /* ----- ventana derecha, paso 1: las preguntas iniciales -----
     Cada pregunta va en una tarjeta de una línea, con su versión corta (T.preguntas_cortas); la pregunta completa queda
     como texto de ayuda al pasar el cursor y es la que leen los lectores de pantalla. Respondidas todas, el paso se
     pliega a una línea con un enlace para cambiarlas. */
  const titulo = (n, texto) => h('h2', { class: 'ver-paso-tit' }, h('span', { class: 'ver-num', 'aria-hidden': 'true', text: String(n) }), texto);

  function pintarPreguntas() {
    const lista = preguntas(), falta = sinResponder();
    const abiertas = UI.preguntas === null ? falta > 0 : UI.preguntas || falta > 0;
    if (!abiertas) {
      limpiar(zPreguntas, [titulo(1, T.paso1_titulo), h('p', { class: 'ver-paso-nota' }, con(T.preguntas_listo, { t: lista.length }) + ' ',
        h('button', { type: 'button', class: 'enlace', text: T.preguntas_cambiar, onclick: () => { UI.preguntas = true; pintarPreguntas(); } }))]);
      return;
    }
    limpiar(zPreguntas, [titulo(1, T.paso1_titulo),
      h('p', { class: 'ver-paso-nota', text: falta ? con(T.preguntas_falta, { n: falta, t: lista.length }) + ' ' + T.preguntas_bajada : T.preguntas_bajada }),
      h('div', { class: 'ver-pregs' }, lista.map((p) => h('fieldset', { class: 'ver-preg' + (E[p.tipo][p.id] ? '' : ' falta') + (p.opciones.length > 2 ? ' ancha' : '') },
        h('legend', { 'aria-label': p.texto, title: p.texto, text: T.preguntas_cortas[p.id] || p.texto }),
        elegir(p.tipo + '-' + p.id, p.opciones, E[p.tipo][p.id], (v) => { E[p.tipo][p.id] = v; if (falta && !sinResponder()) UI.preguntas = false; guardar(); pintarDerecha(); })))),
      falta ? null : h('p', { class: 'ver-paso-nota' }, h('button', { type: 'button', class: 'enlace', text: T.preguntas_cerrar, onclick: () => { UI.preguntas = false; pintarPreguntas(); } }))]);
  }

  /* ----- paso 2: avance, leyenda con filtros y lista ----- */
  function pintarAvance() {
    const r = avance(secciones()), p = pct(r.ob);
    limpiar(zAvance, [h('strong', { text: T.barra_exigidos }), h('span', { class: 'n', text: con(T.cuenta_de, { a: r.ob[0], b: r.ob[1] }) }),
      medidor(p, { role: 'progressbar', 'aria-label': T.barra_exigidos, 'aria-valuemin': '0', 'aria-valuemax': '100', 'aria-valuenow': String(p) }),
      h('p', { class: 'nota', text: con(T.avance_optativos, { a: r.fa[0], b: r.fa[1] }) + (sinResponder() ? ' ' + T.barra_falta : '') })]);
  }

  /* La leyenda de los tres rótulos y los filtros de la lista. */
  function pintarBarra() {
    const filtro = (clave) => h('button', { type: 'button', class: 'ver-filtro', 'aria-pressed': String(UI.filtro === clave), text: T.filtros[clave],
      onclick: () => { UI.filtro = clave; pintarBarra(); pintarLista(); } });
    limpiar(zBarra, [
      h('ul', { class: 'ver-leyenda', 'aria-label': T.leyenda_titulo }, ROTULOS.map((k) =>
        h('li', { title: T.leyenda[k] }, h('span', { class: 'ver-exig exig-' + k, text: T.exigencia_corta[k] }), ' ', T.leyenda_corta[k]))),
      h('div', { class: 'ver-filtros', role: 'group', 'aria-label': T.filtros_titulo }, Object.keys(T.filtros).map(filtro))]);
  }

  const pasaFiltro = (c) => UI.filtro === 'todo' || (UI.filtro === 'falta' ? !marcado(c) : rotuloDe(c) === 'FACULTATIVO');
  const condicionDe = (c) => { const t = c.condicion.replace(/^Alcance:\s*/, ''); return t.charAt(0).toUpperCase() + t.slice(1); };

  /* Un contenido: casilla, título (dos líneas; el clic lo muestra completo, con su fuente), condición y rótulo. */
  function contenidoDe(c, alCambiar) {
    const r = rotuloDe(c), abierto = !!UI.contenidos[c.id];
    const casilla = h('input', { type: 'checkbox', id: 'c-' + c.id, 'aria-label': c.titulo, onchange: () => { if (casilla.checked) E.marcas[c.id] = true; else delete E.marcas[c.id]; guardar(); alCambiar(); } });
    casilla.checked = marcado(c);
    const fila = h('li', { class: 'ver-item' + (abierto ? ' abierto' : '') }, casilla,
      h('button', { type: 'button', class: 'ver-item-txt', 'aria-expanded': String(abierto), title: abierto ? null : T.contenido_abrir,
        onclick: () => { UI.contenidos[c.id] = !UI.contenidos[c.id]; fila.replaceWith(contenidoDe(c, alCambiar)); } },
        h('span', { class: 'ver-item-tit', text: c.titulo }),
        c.condicion ? h('span', { class: 'ver-cond cond-' + r }, h('strong', { text: T.condicion_rotulos[r] + ' ' }), condicionDe(c)) : null,
        h('span', { class: 'ver-item-fuente' }, T.fuente + ' ', cita(c.cita))),
      h('span', { class: 'ver-exig exig-' + r, title: T.leyenda[r], text: T.exigencia_corta[r] }));
    return fila;
  }

  /* Una sección, en una línea: casilla que marca todos sus contenidos, título, cuenta y cuántos hay de cada rótulo.
     Sus contenidos se ven al abrirla. */
  function seccionDe(s, alCambiarCap) {
    const todos = visibles(s), esperan = avance([s]).esperan;
    if (!todos.some(pasaFiltro) && !(esperan && UI.filtro === 'todo')) return null;
    const caja = h('div', { class: 'ver-sec' });
    function pintarSeccion() {
      const lista = todos.filter(pasaFiltro), hechos = todos.filter(marcado).length, abierta = !!UI.secciones[s.id];
      const alCambiar = () => { pintarSeccion(); alCambiarCap(); };
      const casilla = h('input', { type: 'checkbox', 'aria-label': con(T.seccion_casilla, { s: s.titulo }), disabled: todos.length ? null : true,
        onchange: () => { todos.forEach((c) => { if (casilla.checked) E.marcas[c.id] = true; else delete E.marcas[c.id]; }); guardar(); alCambiar(); } });
      casilla.checked = todos.length > 0 && hechos === todos.length;
      casilla.indeterminate = hechos > 0 && hechos < todos.length;
      const n = {}; todos.forEach((c) => { n[rotuloDe(c)] = (n[rotuloDe(c)] || 0) + 1; });
      limpiar(caja, [h('div', { class: 'ver-sec-cab' }, casilla,
        h('button', { type: 'button', class: 'ver-sec-tit', 'aria-expanded': String(abierta), onclick: () => { UI.secciones[s.id] = !abierta; pintarSeccion(); } },
          h('span', { text: s.titulo }),
          h('small', { text: con(T.cuenta_de, { a: hechos, b: todos.length }) + ' · ' + (abierta ? T.seccion_ocultar : T.seccion_ver) })),
        h('span', { class: 'ver-puntos' }, ROTULOS.map((k) => (n[k] ? h('span', { class: 'ver-pt exig-' + k, title: n[k] + ' · ' + T.exigencia[k], text: String(n[k]) }) : null)))),
      abierta ? [esperan ? h('p', { class: 'nota ver-sec-nota', text: plural(esperan, T.espera_uno, T.espera_varios) }) : null,
        h('ul', { class: 'ver-lista' }, lista.map((c) => contenidoDe(c, alCambiar)))] : null]);
    }
    pintarSeccion();
    return caja;
  }

  function pintarLista() {
    const textoCuenta = (lista, zona) => {
      const r = avance(lista), a = r.ob[0] + r.fa[0], b = r.ob[1] + r.fa[1], completo = b > 0 && a === b;
      zona.textContent = completo ? T.completo : con(T.cuenta_de, { a: a, b: b });
      zona.className = 'cuenta' + (completo ? ' ok' : '');
    };
    const caps = D.capitulos.map((cap, n) => {
      const zCap = h('span', { class: 'cuenta' });
      const alCambiar = () => { textoCuenta(cap.secciones, zCap); pintarAvance(); };
      const bloques = cap.secciones.map((s) => seccionDe(s, alCambiar)).filter(Boolean);
      if (!bloques.length) return null;
      textoCuenta(cap.secciones, zCap);
      const abierto = UI.capitulos[n] === undefined ? n === 0 : UI.capitulos[n];
      const d = h('details', { class: 'ver-cap', open: abierto ? true : null }, h('summary', null, h('span', { text: cap.titulo }), zCap), bloques);
      d.addEventListener('toggle', () => { UI.capitulos[n] = d.open; });
      return d;
    }).filter(Boolean);
    limpiar(zLista, caps.length ? caps : h('p', { class: 'nota', text: T.filtro_vacio }));
  }

  function pintarDerecha() { pintarPreguntas(); pintarAvance(); pintarBarra(); pintarLista(); }

  /* ----- debajo de las ventanas: guardar y retomar el avance ----- */
  function bloqueGuardar() {
    const zBorrar = h('span');
    const botonBorrar = () => limpiar(zBorrar, h('button', { type: 'button', class: 'enlace', text: T.borrar_boton, onclick: () =>
      confirmar(zBorrar, T.borrar_confirmar, T.borrar, () => { reiniciar(); guardar(); ir(); }, botonBorrar) }));
    botonBorrar();
    return h('section', { class: 'caja guardar' }, h('h2', { text: T.guardar_titulo }),
      T.guardar_texto.map((x) => h('p', { text: x })),
      h('div', { class: 'acciones' },
        h('button', { type: 'button', class: 'btn btn-pri btn-descarga', text: T.boton_guardar, onclick: descargarInforme }),
        h('button', { type: 'button', class: 'btn btn-sec', text: T.abrir_informe, onclick: elegirInforme })),
      h('p', { class: 'nota' }, zBorrar));
  }

  pintarReglamento(); pintarDerecha();
  return [
    cabecera(T.auto_rotulo, T.auto_titulo, T.auto_bajada, h('a', { href: '#/inicio', text: T.volver_inicio })),
    h('div', { class: 'ver' }, zReglamento, h('div', null, zPreguntas, zAvance,
      h('section', { class: 'ver-paso' }, titulo(2, T.paso2_titulo), h('p', { class: 'ver-paso-nota', text: T.paso2_bajada }), zBarra, zLista))),
    bloqueGuardar()
  ];
}
