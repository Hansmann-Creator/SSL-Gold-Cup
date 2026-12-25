/* Die acht Figuren am Brett. Ihre Netze sind gross und kommen darum erst übers Netz, wenn jemand sie wählt:
   erst lade(wer) abwarten, dann figur(THREE, wer, farbe). Aussehen: sammelfigur.js, Bewegung: bewegung.js. */
import { sammelfigur } from './sammelfigur.js';
export const NAMEN = { frida: 'Frida', oskar: 'Oskar', santa: 'Weihnachtsmann', fuchs: 'Fips', baer: 'Bruno', hase: 'Hanni', katze: 'Minka', rentier: 'Rudi' };
const MODELL = {}, HOLT = {};
export const bereit = (wer) => !!MODELL[wer];
export const lade = (wer) => HOLT[wer] || (HOLT[wer] = import(`./modell-${wer}.js`).then((m) => { MODELL[wer] = m.default; }).catch((e) => { setTimeout(() => { delete HOLT[wer]; }, 4000); throw e; }));
export const figur = (THREE, wer, farbe = '#3277e0') => sammelfigur(THREE, wer, farbe, MODELL[wer]);
