// Resumen de prensa sobre periodismo y medios, con los criterios de búsqueda de la APM.
// Uso: npm run prensa-apm             → recoge, envía el correo y marca lo enviado como visto
//      npm run prensa-apm -- --prueba → solo genera una vista previa, sin enviar ni marcar nada
import path from 'node:path';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import * as clipping from '../clipping/index.js';
import { leerJson } from '../lib/archivos.js';
import { RAIZ, carpetaResultados, fechaLocal } from '../lib/salida.js';
import { componerCorreo } from '../diario/correo.js';
import { enviar } from '../lib/envio.js';

const CONFIG = 'prensa-apm.json';
const TITULO = 'Resumen de prensa: periodismo y medios';
const RUTA_ULTIMO_ENVIO = path.join(carpetaResultados('prensa-apm'), 'ultimo-envio.txt');

export async function ejecutar() {
  const prueba = process.argv.includes('--prueba');
  // El horario de GitHub es solo un respaldo: si cron-job.org ya lo lanzó hoy, no se repite.
  if (process.env.GITHUB_EVENT_NAME === 'schedule'
    && (await readFile(RUTA_ULTIMO_ENVIO, 'utf8').catch(() => '')).trim() === fechaLocal()) {
    console.log('El resumen de hoy ya se envió: no se repite.');
    return;
  }
  const { temasApm = [] } = await leerJson(path.join(RAIZ, 'config', CONFIG));

  const prensa = await clipping.recoger({ config: CONFIG, carpeta: 'prensa-apm', titulo: TITULO });
  const deApm = (r) => r.mencion || temasApm.some((t) => r.coincidencias.split(', ').includes(t));

  const apm = prensa.nuevos.filter(deApm);
  const resto = prensa.nuevos.filter((r) => !deApm(r));
  const secciones = [
    { titulo: 'La APM', corto: 'APM', registros: apm },
    { titulo: 'Medios y periodismo', corto: 'medios', registros: resto.filter((r) => r.seccion === 'especializados') },
    { titulo: 'Agencias y prensa general', corto: 'prensa general', registros: resto.filter((r) => r.seccion !== 'especializados') },
  ];

  const correo = componerCorreo(secciones, new Date(), {
    titulo: TITULO,
    aviso: process.env.AVISO_PRUEBA_APM
      ?? 'Prueba de resumen automático, elaborado con los criterios de búsqueda del resumen de prensa de la APM. No es el resumen oficial de la Asociación.',
    sinNovedades: 'Hoy no hay noticias nuevas sobre periodismo y medios.',
    pie: 'Fuentes: Dircomfidencial, Laboratorio de Periodismo, El Confidencial Digital, Reporteros Sin Fronteras, Infoperiodistas, FAPE, Revista de Innovación en Periodismo, Europa Press, EFE, The Conversation y Google News. Solo titular, fragmento y enlace a la fuente original.',
  });

  if (prueba) {
    const ruta = path.join(carpetaResultados('prensa-apm'), `correo-${fechaLocal()}.html`);
    await mkdir(path.dirname(ruta), { recursive: true });
    await writeFile(ruta, correo.html, 'utf8');
    console.log(`\nModo prueba: no se envía nada. Asunto: ${correo.asunto}\nVista previa: ${ruta}`);
    return;
  }

  // SOLO_A_MI=true manda el correo a tu dirección (CORREO_DESTINO) para revisarlo,
  // sin marcar nada como visto: el envío real a la APM incluirá las mismas noticias.
  const soloAMi = process.env.SOLO_A_MI === 'true';
  const destino = soloAMi ? process.env.CORREO_DESTINO : process.env.CORREO_DESTINO_APM;
  await enviar(correo, { remitente: 'Resumen de prensa', destino });
  console.log(`\nCorreo enviado${soloAMi ? ' (solo a ti)' : ''}: ${correo.asunto}`);
  if (!soloAMi) {
    await prensa.guardar();
    await writeFile(RUTA_ULTIMO_ENVIO, fechaLocal(), 'utf8');
  }
}
