import { D, T, con } from './datos.js';
import { E, etiquetaDe } from './estado.js';
import { marcado, secciones, preguntas, faltanRespuestas, avance, grupos, pct } from './reglas.js';
import { textoCita } from './componentes.js';

/* INFORME EN WORD
   Genera, dentro del navegador y sin bibliotecas, un documento Word (.docx) con el avance del autodiagnóstico:
   el resumen, las respuestas y, por sección, cada contenido con su cita, su exigencia y su marca.
   El documento sirve para leer, imprimir y compartir, y además GUARDA EL AVANCE: las respuestas y las marcas son
   casillas de Word con una etiqueta invisible (ver estado.js). Al abrirlo de nuevo en la herramienta, leer-docx.js
   lee esas casillas y el avance se retoma. No hay otro archivo de avance.
   Un .docx es un ZIP con archivos XML. Este módulo tiene tres partes:
     1. zip(): escribe un ZIP sin compresión (método «stored»), con su suma de control CRC-32;
     2. tramo(), parrafo(), casillaWord(), tabla(): escriben el XML de Word (WordprocessingML);
     3. informeWord(): arma el cuerpo del documento; paquete() agrega estilos, pie de página y las partes del formato.
   Todo texto pasa por escXml() antes de entrar al XML. Los textos fijos del documento están en T.informe.
   Formato ZIP: https://pkware.cachefly.net/webdocs/casestudies/APPNOTE.TXT · Word: ECMA-376, parte 1. */

/* ---------- 1. ZIP sin compresión ---------- */
const TCRC = (() => { const t = []; for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
function crc32(b) { let c = 0xFFFFFFFF; for (let i = 0; i < b.length; i++) c = TCRC[(c ^ b[i]) & 0xFF] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; }

/* archivos: [[nombre, texto], …]. Devuelve un Blob con el ZIP: por cada archivo, un encabezado local y sus bytes;
   al final, el directorio central y el registro de cierre. */
export function zip(archivos) {
  const cod = new TextEncoder(), partes = [], central = [];
  let pos = 0;
  archivos.forEach((f) => {
    const nombre = cod.encode(f[0]), datos = cod.encode(f[1]), crc = crc32(datos), n = datos.length;
    const l = new DataView(new ArrayBuffer(30));
    l.setUint32(0, 0x04034b50, true); l.setUint16(4, 20, true); l.setUint16(6, 0x0800, true); l.setUint16(12, 0x21, true);
    l.setUint32(14, crc, true); l.setUint32(18, n, true); l.setUint32(22, n, true); l.setUint16(26, nombre.length, true);
    partes.push(new Uint8Array(l.buffer), nombre, datos);
    const c = new DataView(new ArrayBuffer(46));
    c.setUint32(0, 0x02014b50, true); c.setUint16(4, 20, true); c.setUint16(6, 20, true); c.setUint16(8, 0x0800, true); c.setUint16(14, 0x21, true);
    c.setUint32(16, crc, true); c.setUint32(20, n, true); c.setUint32(24, n, true); c.setUint16(28, nombre.length, true); c.setUint32(42, pos, true);
    central.push(new Uint8Array(c.buffer), nombre);
    pos += 30 + nombre.length + n;
  });
  const tam = central.reduce((a, x) => a + x.length, 0);
  const f = new DataView(new ArrayBuffer(22));
  f.setUint32(0, 0x06054b50, true); f.setUint16(8, archivos.length, true); f.setUint16(10, archivos.length, true); f.setUint32(12, tam, true); f.setUint32(16, pos, true);
  return new Blob(partes.concat(central, [new Uint8Array(f.buffer)]), { type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' });
}

/* ---------- 2. párrafos y tablas de Word ---------- */
/* Escapa un texto para XML y quita los caracteres de control que Word no acepta. */
const escXml = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '');
const NS = 'xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"';
/* Las casillas son de Word 2010 en adelante (espacio w14). «Ignorable» deja que un programa más antiguo abra el documento. */
const NS_CASILLAS = 'xmlns:w14="http://schemas.microsoft.com/office/word/2010/wordml" xmlns:mc="http://schemas.openxmlformats.org/markup-compatibility/2006" mc:Ignorable="w14"';

/* Un tramo de texto, para poner dentro de un párrafo o de una celda. */
function tramo(texto, negrita, chico) {
  return '<w:r>' + (negrita || chico ? '<w:rPr>' + (negrita ? '<w:b/>' : '') + (chico ? '<w:sz w:val="18"/>' : '') + '</w:rPr>' : '') +
    '<w:t xml:space="preserve">' + escXml(texto) + '</w:t></w:r>';
}

/* Un párrafo, con estilo opcional (Titulo, Dato, Titulo1, Titulo2). «dentro» son tramos y casillas ya escritos. */
function parrafo(dentro, estilo) {
  return '<w:p>' + (estilo ? '<w:pPr><w:pStyle w:val="' + estilo + '"/></w:pPr>' : '') + dentro + '</w:p>';
}
const par = (texto, estilo) => parrafo(tramo(texto), estilo);

/* Una casilla de Word (control de contenido), marcada o no. Su etiqueta (w:tag) no se ve en el documento: dice qué
   representa la casilla, y con ella leer-docx.js reconstruye el avance. La persona puede marcarla también en Word. */
function casillaWord(etiquetaDeCasilla, marcada) {
  const fuente = '<w:rFonts w:ascii="MS Gothic" w:eastAsia="MS Gothic" w:hAnsi="MS Gothic" w:hint="eastAsia"/>';
  return '<w:sdt><w:sdtPr><w:rPr>' + fuente + '</w:rPr><w:tag w:val="' + escXml(etiquetaDeCasilla) + '"/>' +
    '<w14:checkbox><w14:checked w14:val="' + (marcada ? '1' : '0') + '"/><w14:checkedState w14:val="2612" w14:font="MS Gothic"/><w14:uncheckedState w14:val="2610" w14:font="MS Gothic"/></w14:checkbox>' +
    '</w:sdtPr><w:sdtContent><w:r><w:rPr>' + fuente + '</w:rPr><w:t>' + (marcada ? '☒' : '☐') + '</w:t></w:r></w:sdtContent></w:sdt>';
}

/* Una tabla de cuatro columnas (contenido, cita, tipo y casilla), con bordes. filas: [[celda, …], …]. Una celda es:
     - un texto: tramos y casillas ya escritos, en un solo párrafo; o
     - { columnas, parrafos }: ocupa varias columnas y trae varios párrafos; un párrafo { punto } va con sangría. */
const ANCHOS = [2450, 1100, 800, 650];   // en cincuentavos de porcentaje: suman 5000 (100 %)
const ANCHO_UTIL = 9121;                        // ancho de la hoja carta menos los márgenes, en twips (ver paquete())
function tabla(filas) {
  const parrafoDeCelda = (x, centro) => '<w:p><w:pPr><w:spacing w:after="40"/>' + (x.punto ? '<w:ind w:left="200" w:hanging="200"/>' : '') +
    '<w:jc w:val="' + (centro ? 'center' : 'left') + '"/></w:pPr>' + (x.punto || x) + '</w:p>';
  const fila = (celdas) => {
    let k = 0;                                  // columna en que empieza la celda
    return '<w:tr>' + celdas.map((x) => {
      const c = typeof x === 'string' ? { columnas: 1, parrafos: [x] } : x;
      const ancho = ANCHOS.slice(k, k + c.columnas).reduce((a, b) => a + b, 0), centro = k > 2;
      k += c.columnas;
      return '<w:tc><w:tcPr><w:tcW w:w="' + ancho + '" w:type="pct"/>' + (c.columnas > 1 ? '<w:gridSpan w:val="' + c.columnas + '"/>' : '') + '</w:tcPr>' +
        c.parrafos.map((p) => parrafoDeCelda(p, centro)).join('') + '</w:tc>';
    }).join('') + '</w:tr>';
  };
  const borde = (n) => '<w:' + n + ' w:val="single" w:sz="4" w:space="0" w:color="808080"/>';
  return '<w:tbl><w:tblPr><w:tblW w:w="5000" w:type="pct"/><w:tblBorders>' + ['top', 'left', 'bottom', 'right', 'insideH', 'insideV'].map(borde).join('') + '</w:tblBorders></w:tblPr>' +
    '<w:tblGrid>' + ANCHOS.map((a) => '<w:gridCol w:w="' + Math.round(a * ANCHO_UTIL / 5000) + '"/>').join('') + '</w:tblGrid>' +
    filas.map(fila).join('') + '</w:tbl>' + par('', null);
}

/* ---------- 3. el documento ---------- */
const W = T.informe;                            // textos fijos del documento

/* Fecha de hoy, en palabras: «4 de diciembre de 2026». */
function hoy() {
  const f = new Date();
  return f.getDate() + ' de ' + W.meses[f.getMonth()] + ' de ' + f.getFullYear();
}

/* Las filas de un grupo de contenidos (ver grupos() en reglas.js), igual que en la página:
   - grupo parejo (todos marcados o ninguno): UNA fila, con los contenidos como puntos
     y una casilla para todos. Su etiqueta nombra al grupo por su primer contenido: ad1:grupo:marca:<id>.
   - grupo a medio marcar, o de un solo contenido: una fila y una casilla por contenido. */
function filasDeGrupo(g) {
  const lista = g.contenidos, n = lista.length, hechos = lista.filter(marcado).length;
  const tipo = tramo(T.exigencia[g.rotulo] + (g.condicion ? ' · ' + g.condicion : ''), false, true);
  if (n > 1 && (hechos === 0 || hechos === n)) {
    return [[
      { columnas: 2, parrafos: [tramo(con(T.grupo_rotulo, { n: n }), true, true)].concat(lista.map((c) => ({ punto: tramo('• ' + c.titulo + ' (' + textoCita(c.cita) + ')', false, true) }))) },
      tipo, casillaWord(etiquetaDe('grupo', 'marca', lista[0].id), hechos > 0)]];
  }
  return lista.map((c) => [tramo(c.titulo, false, true), tramo(textoCita(c.cita), false, true), tipo, casillaWord(etiquetaDe('marca', c.id), marcado(c))]);
}

/* El informe: título, fecha, aclaración, resumen, las preguntas con sus respuestas y, por capítulo y sección, una tabla
   con los contenidos que corresponden, en grupos. Las respuestas y las marcas van como casillas: así el documento guarda el avance. */
export function informeWord() {
  const total = avance(secciones());
  const linea = (rotulo, p) => rotulo + ': ' + con(T.barra_cuenta, { a: p[0], b: p[1], p: pct(p) });
  /* Una pregunta: su texto y, debajo, una casilla por respuesta posible. «Sí» y «No» van en una línea; las opciones
     propias de una pregunta, una por línea. Solo van las preguntas que se le hacen a este establecimiento. */
  const pregunta = (p) => {
    const valor = E[p.tipo][p.id], casilla = (o) => casillaWord(etiquetaDe(p.tipo, p.id, o.valor), valor === o.valor) + tramo(' ' + o.texto);
    return par(p.texto, null) + (p.opciones.length > 2 ? p.opciones.map((o) => parrafo(casilla(o), null)).join('') :
      parrafo(p.opciones.map(casilla).join(tramo('     ')), null));
  };
  let b = par(W.titulo, 'Titulo') + par(con(W.fecha, { fecha: hoy() }), 'Dato') + par(W.nota, 'Dato') + par(W.retomar, 'Dato') +
    par(W.resumen, 'Titulo1') + par(linea(T.barra_exigidos, total.ob), null) + par(linea(T.barra_facultativos, total.fa), null);
  if (faltanRespuestas()) b += par(T.barra_falta, null);
  b += par(T.preguntas_titulo, 'Titulo1') + preguntas().map(pregunta).join('');
  D.capitulos.forEach((cap) => {
    const bloques = cap.secciones.map((s) => {
      const filas = [];
      grupos(s).forEach((g) => filasDeGrupo(g).forEach((f) => filas.push(f)));
      if (!filas.length) return '';
      return par(s.titulo, 'Titulo2') + tabla([W.columnas.map((t) => tramo(t, true, true))].concat(filas));
    }).join('');
    if (bloques) b += par(cap.titulo, 'Titulo1') + bloques;
  });
  return paquete(b);
}

/* Completa el documento: cuerpo, estilos (Calibri 11, títulos), pie con número de página y las partes que exige el formato.
   Devuelve la lista [[nombre, texto], …] que recibe zip(). Hoja tamaño carta. */
function paquete(b) {
  const doc = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:document ' + NS + ' ' + NS_CASILLAS + '><w:body>' + b +
    '<w:sectPr><w:footerReference w:type="default" r:id="rId2"/><w:pgSz w:w="12240" w:h="15840"/><w:pgMar w:top="1418" w:right="1418" w:bottom="1418" w:left="1701" w:header="709" w:footer="709" w:gutter="0"/></w:sectPr></w:body></w:document>';
  const est = (id, nombre, tam, negrita, antes, despues, nivel, centro) => '<w:style w:type="paragraph" w:styleId="' + id + '"><w:name w:val="' + nombre + '"/>' +
    '<w:basedOn w:val="Normal"/><w:next w:val="Normal"/><w:qFormat/><w:pPr>' + (nivel != null ? '<w:keepNext/><w:outlineLvl w:val="' + nivel + '"/>' : '') +
    '<w:spacing w:before="' + antes + '" w:after="' + despues + '"/>' + (centro ? '<w:jc w:val="center"/>' : '') + '</w:pPr><w:rPr>' + (negrita ? '<w:b/>' : '') + '<w:sz w:val="' + tam + '"/></w:rPr></w:style>';
  const estilos = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:styles ' + NS + '><w:docDefaults><w:rPrDefault><w:rPr><w:rFonts w:ascii="Calibri" w:hAnsi="Calibri" w:cs="Calibri"/><w:sz w:val="22"/><w:lang w:val="es-CL"/></w:rPr></w:rPrDefault>' +
    '<w:pPrDefault><w:pPr><w:spacing w:after="160" w:line="276" w:lineRule="auto"/><w:jc w:val="both"/></w:pPr></w:pPrDefault></w:docDefaults>' +
    '<w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/><w:qFormat/></w:style>' +
    est('Titulo', 'Title', 40, true, 600, 240, null, true) + est('Dato', 'Dato de portada', 22, false, 0, 80, null, true) +
    est('Titulo1', 'heading 1', 30, true, 480, 160, 0, false) + est('Titulo2', 'heading 2', 24, true, 280, 100, 1, false) + '</w:styles>';
  const pie = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:ftr ' + NS + '><w:p><w:pPr><w:jc w:val="center"/></w:pPr><w:r><w:fldChar w:fldCharType="begin"/></w:r>' +
    '<w:r><w:instrText xml:space="preserve"> PAGE </w:instrText></w:r><w:r><w:fldChar w:fldCharType="separate"/></w:r><w:r><w:t>1</w:t></w:r><w:r><w:fldChar w:fldCharType="end"/></w:r></w:p></w:ftr>';
  const R = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships', P = 'application/vnd.openxmlformats-officedocument.wordprocessingml.';
  return [
    ['[Content_Types].xml', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/>' +
      '<Override PartName="/word/document.xml" ContentType="' + P + 'document.main+xml"/><Override PartName="/word/styles.xml" ContentType="' + P + 'styles+xml"/><Override PartName="/word/footer1.xml" ContentType="' + P + 'footer+xml"/></Types>'],
    ['_rels/.rels', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="' + R + '/officeDocument" Target="word/document.xml"/></Relationships>'],
    ['word/_rels/document.xml.rels', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="' + R + '/styles" Target="styles.xml"/><Relationship Id="rId2" Type="' + R + '/footer" Target="footer1.xml"/></Relationships>'],
    ['word/document.xml', doc], ['word/styles.xml', estilos], ['word/footer1.xml', pie]
  ];
}
