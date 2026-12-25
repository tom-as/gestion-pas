// avisa al AuthContext cuando la api devuelve 401
type Listener = () => void;

let _onUnauthorized: Listener | null = null;

export function setUnauthorizedListener(fn: Listener) {
  _onUnauthorized = fn;
}

export function emitUnauthorized() {
  _onUnauthorized?.();
}
