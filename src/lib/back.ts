// Android's back button closes the top-most dismissible layer (dialog, drawer, panel) first.
// Layers register a handler while they are open; the handler returns true when it consumed the press.
type Handler = () => boolean;

const handlers: Handler[] = [];

export function pushBackHandler(handler: Handler): () => void {
  handlers.push(handler);
  return () => {
    const i = handlers.indexOf(handler);
    if (i >= 0) handlers.splice(i, 1);
  };
}

export function handleBack(): boolean {
  for (let i = handlers.length - 1; i >= 0; i--) {
    if (handlers[i]()) return true;
  }
  return false;
}

/** Test helper: number of registered handlers. */
export function backHandlerCount(): number {
  return handlers.length;
}
