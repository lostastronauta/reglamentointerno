/* LEER WORD
   Lee un documento Word (.docx) dentro del navegador, sin bibliotecas y sin enviarlo a ningún lugar. Dos usos:
     - leerDocx(): el texto de un reglamento, para mostrarlo junto a la lista de contenidos;
     - leerCasillas(): las casillas de un informe del autodiagnóstico, para retomar el avance.
   Un .docx es un archivo ZIP; el cuerpo está en la entrada «word/document.xml». Pasos de documentoXml():
     1. ubicar el registro final del ZIP y, con él, el directorio central (la lista de entradas);
     2. recorrer el directorio hasta la entrada word/document.xml;
     3. descomprimirla con DecompressionStream, que trae el navegador;
     4. interpretarla como XML (nunca como HTML).
   Límite conocido: el texto se toma solo de los párrafos, en el orden del archivo (incluye los de las tablas); no se leen
   imágenes, encabezados, pies ni notas. Navegadores sin DecompressionStream no pueden abrir Word: la vista muestra un aviso.
   Formato ZIP: https://pkware.cachefly.net/webdocs/casestudies/APPNOTE.TXT (secciones 4.3.7, 4.3.12 y 4.3.16). */

const FIRMA_FIN = 0x06054b50;                   // «end of central directory record»
const ESPACIO_W = 'http://schemas.openxmlformats.org/wordprocessingml/2006/main';
const ESPACIO_W14 = 'http://schemas.microsoft.com/office/word/2010/wordml';      // casillas de Word 2010 en adelante
const ESTILO_DE_TITULO = /^(heading|t[ií]tulo|title)/i;

/* El cuerpo del documento, como XML. Falla si el archivo no es un .docx. */
async function documentoXml(archivo) {
  const buf = await archivo.arrayBuffer(), dv = new DataView(buf), u8 = new Uint8Array(buf), dec = new TextDecoder();
  let fin = buf.byteLength - 22;                // el registro final mide 22 bytes o más: se busca su firma desde el final
  while (fin >= 0 && dv.getUint32(fin, true) !== FIRMA_FIN) fin--;
  if (fin < 0) throw new Error('no es un documento Word');
  let pos = dv.getUint32(fin + 16, true);       // inicio del directorio central
  for (let i = dv.getUint16(fin + 10, true); i > 0; i--) {      // una vuelta por entrada
    const largoNombre = dv.getUint16(pos + 28, true), largoExtra = dv.getUint16(pos + 30, true), largoComentario = dv.getUint16(pos + 32, true);
    if (dec.decode(u8.subarray(pos + 46, pos + 46 + largoNombre)) === 'word/document.xml') {
      const local = dv.getUint32(pos + 42, true);                // encabezado local de la entrada
      const inicio = local + 30 + dv.getUint16(local + 26, true) + dv.getUint16(local + 28, true);
      const bytes = u8.slice(inicio, inicio + dv.getUint32(pos + 20, true));
      const sinComprimir = dv.getUint16(pos + 10, true) === 0;
      const xml = sinComprimir ? dec.decode(bytes) :
        await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).text();
      return new DOMParser().parseFromString(xml, 'application/xml');
    }
    pos += 46 + largoNombre + largoExtra + largoComentario;
  }
  throw new Error('no es un documento Word');
}

/* Devuelve los párrafos con texto: [{ t: texto, titulo: true|false }]. */
export async function leerDocx(archivo) {
  const doc = await documentoXml(archivo);
  return Array.from(doc.getElementsByTagNameNS(ESPACIO_W, 'p')).map((n) => {
    const estilo = n.getElementsByTagNameNS(ESPACIO_W, 'pStyle')[0];
    return { t: Array.from(n.getElementsByTagNameNS(ESPACIO_W, 't')).map((x) => x.textContent).join('').trim(),
      titulo: ESTILO_DE_TITULO.test(estilo ? estilo.getAttributeNS(ESPACIO_W, 'val') || '' : '') };
  }).filter((x) => x.t);
}

/* Devuelve las casillas del documento: [{ etiqueta, marcada }]. Una casilla es un control de contenido de Word (w:sdt)
   con una etiqueta (w:tag) y un estado (w14:checked). El texto del documento no se mira. */
export async function leerCasillas(archivo) {
  const doc = await documentoXml(archivo);
  return Array.from(doc.getElementsByTagNameNS(ESPACIO_W, 'sdt')).map((n) => {
    const tag = n.getElementsByTagNameNS(ESPACIO_W, 'tag')[0], estado = n.getElementsByTagNameNS(ESPACIO_W14, 'checked')[0];
    if (!tag || !estado) return null;
    const valor = estado.getAttributeNS(ESPACIO_W14, 'val');
    return { etiqueta: tag.getAttributeNS(ESPACIO_W, 'val') || '', marcada: valor === '1' || valor === 'true' };
  }).filter(Boolean);
}
