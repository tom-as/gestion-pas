export function mensajeError(err: unknown, porDefecto: string): string {
  const mensaje = (err as { response?: { data?: { message?: string | string[] } } })?.response?.data?.message;
  if (Array.isArray(mensaje)) return mensaje.join('. ');
  return mensaje ?? porDefecto;
}
