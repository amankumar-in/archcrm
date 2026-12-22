/** Set while this browser is in a support session. On its own, so the pieces that check it need nothing else. */
export const SUPPORT_KEY = 'archcrm.support';
export const inSupport = () => localStorage.getItem(SUPPORT_KEY) !== null;
