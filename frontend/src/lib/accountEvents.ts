export const ACCOUNT_CHANGED_EVENT = "ccs:account-changed";

/** Tell shells/status screens that the signed-in account changed and /me should be reloaded. */
export function notifyAccountChanged(): void {
 if (typeof window === "undefined") return;
 window.dispatchEvent(new Event(ACCOUNT_CHANGED_EVENT));
}

export function subscribeAccountChanged(listener: () => void): () => void {
 if (typeof window === "undefined") return () => undefined;
 window.addEventListener(ACCOUNT_CHANGED_EVENT, listener);
 return () => window.removeEventListener(ACCOUNT_CHANGED_EVENT, listener);
}
