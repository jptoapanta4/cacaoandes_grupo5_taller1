/** Resolución comentada. En el repositorio autónomo estas seis funciones son tareas. */
import {
  verificarFirma, examinarVotos, verificarPrueba, inspeccionarCadena,
  restaurarClave, huella, firmar,
} from './core.mjs';
import { createPublicKey } from 'node:crypto';

export function validarEvento(evento, organizaciones) {
  // Validar forma y pertenencia no demuestra que el hecho físico sea verdadero.
  if (!evento || typeof evento !== 'object' || Array.isArray(evento)) return false;
  const campos = ['id', 'lote', 'tipo', 'emisor', 'cantidad', 'fecha'];
  if (Object.keys(evento).length !== campos.length || campos.some(k => !Object.hasOwn(evento, k))) return false;
  if (![evento.id, evento.lote, evento.emisor].every(v => typeof v === 'string' && v.trim().length > 0)) return false;
  if (!organizaciones.includes(evento.emisor)) return false;
  if (!['REGISTRO', 'DESPACHO', 'RECEPCION'].includes(evento.tipo)) return false;
  if (!Number.isSafeInteger(evento.cantidad) || evento.cantidad <= 0) return false;
  if (typeof evento.fecha !== 'string' || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/.test(evento.fecha)) return false;
  const fecha = new Date(evento.fecha);
  return !Number.isNaN(fecha.getTime()) && fecha.toISOString() === evento.fecha;
}

export function verificarAutoria(tx, actores, red) {
  // La clave esperada viene del registro autorizado, nunca del propio mensaje.
  const emisor = tx?.evento?.emisor;
  if (!Object.hasOwn(actores, emisor)) return false;
  return verificarFirma(tx.evento, tx.firma, actores[emisor].publica, `EVENTO:${red}`);
}

export function evaluarQuorum(votos, validadores, hashBloque, red) {
  const resumen = examinarVotos(votos, validadores, hashBloque, red);
  // Política del caso: tres votos válidos, tres organizaciones y ningún voto inválido.
  return { ...resumen, aceptado: resumen.errores.length === 0 && resumen.votosValidos >= 3 && resumen.organizaciones >= 3 };
}

export function verificarInclusion(tx, prueba, raiz) {
  return verificarPrueba(tx, prueba, raiz);
}

export function validarCadena(cadena, contexto, checkpoint = null) {
  return inspeccionarCadena(cadena, contexto, { validarEvento, verificarAutoria, evaluarQuorum }, checkpoint);
}

export function recuperarCapacidad(respaldo, contrasena, huellaEsperada, desafio) {
  try {
    const privada = restaurarClave(respaldo, contrasena);
    // Descifrar no basta: debe recuperarse la identidad que la organización autorizó.
    if (huella(privada) !== huellaEsperada) return false;
    const firma = firmar(desafio, privada, 'RECUPERACION:AULA-S1');
    // La clave pública se deriva de la restaurada; la huella ya se comparó con la referencia.
    const publica = createPublicKey(privada).export({ type: 'spki', format: 'pem' }).toString();
    return verificarFirma(desafio, firma, publica, 'RECUPERACION:AULA-S1');
  } catch { return false; }
}

