/** Mensaje de la API; las validaciones llegan como lista */
export function mensajeError(err: any, porDefecto: string): string {
  const mensaje = err?.response?.data?.message;
  if (Array.isArray(mensaje)) return mensaje.join('. ');
  return mensaje ?? porDefecto;
}
