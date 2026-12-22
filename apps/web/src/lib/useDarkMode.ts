import { useEffect, useState } from 'react';

const CLAVE = 'gestion-pas-tema';

function temaOscuroGuardado(): boolean {
  return localStorage.getItem(CLAVE) === 'oscuro';
}

/** Aplica el tema guardado antes del primer render (claro por defecto) */
export function aplicarTemaGuardado() {
  document.documentElement.classList.toggle('dark', temaOscuroGuardado());
}

export function useDarkMode() {
  const [dark, setDark] = useState(temaOscuroGuardado);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', dark);
    localStorage.setItem(CLAVE, dark ? 'oscuro' : 'claro');
  }, [dark]);

  return { dark, toggle: () => setDark((d) => !d) };
}
