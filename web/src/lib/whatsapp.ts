// Meta's WhatsApp Embedded Signup in the browser: load the Facebook SDK, open the signup with ArchCRM's configuration,
// and return the code plus the number and account the organization chose.

export interface WaStatus {
  account: { phoneNumberId: string; wabaId: string; displayPhone: string | null; verifiedName: string | null; createdAt: string } | null;
  signup: { appId: string; configId: string; graphVersion: string } | null;
}
/** Where the organization makes its templates and pays Meta. */
export const WHATSAPP_MANAGER = 'https://business.facebook.com/wa/manage/home/';
export interface WaTemplate { name: string; language: string; category: string; body: string; params: number }

interface FbSdk {
  init: (o: Record<string, unknown>) => void;
  login: (cb: (r: { authResponse?: { code?: string } }) => void, o: Record<string, unknown>) => void;
}
declare global {
  interface Window { FB?: FbSdk; fbAsyncInit?: () => void }
}

let sdk: Promise<FbSdk> | null = null;
/** Load the Facebook SDK ahead of the click: browsers block Meta's window when it opens after a wait. */
export function loadSdk(appId: string, version: string) {
  sdk ??= new Promise<FbSdk>((resolve, reject) => {
    window.fbAsyncInit = () => {
      window.FB!.init({ appId, autoLogAppEvents: true, xfbml: false, version });
      resolve(window.FB!);
    };
    const s = document.createElement('script');
    s.src = 'https://connect.facebook.net/en_US/sdk.js';
    s.async = true;
    s.defer = true;
    s.crossOrigin = 'anonymous';
    s.onerror = () => {
      sdk = null;
      reject(new Error('Could not load Facebook. Check your connection or ad blocker and try again.'));
    };
    document.body.appendChild(s);
  });
  return sdk;
}

const metaOrigin = (origin: string) => /^https:\/\/([a-z0-9-]+\.)*facebook\.com$/.test(origin);

/** Returns null when the person closes the window without finishing. */
export async function launchEmbeddedSignup(cfg: { appId: string; configId: string; graphVersion: string }) {
  // Use the SDK already loaded with the page, so the window opens straight from the click.
  const FB = window.FB ?? (await loadSdk(cfg.appId, cfg.graphVersion));
  let session: { phoneNumberId: string; wabaId: string; businessId: string | null } | null = null;
  const onMessage = (event: MessageEvent) => {
    if (!metaOrigin(event.origin) || typeof event.data !== 'string') return;
    try {
      const data = JSON.parse(event.data) as { type?: string; event?: string; data?: { phone_number_id?: string; waba_id?: string; business_id?: string } };
      if (data.type === 'WA_EMBEDDED_SIGNUP' && data.event?.startsWith('FINISH') && data.data?.phone_number_id && data.data.waba_id) {
        session = { phoneNumberId: data.data.phone_number_id, wabaId: data.data.waba_id, businessId: data.data.business_id ?? null };
      }
    } catch {
      // Other messages from Facebook are not ours.
    }
  };
  window.addEventListener('message', onMessage);
  try {
    const code = await new Promise<string | null>((resolve) =>
      FB.login((r) => resolve(r.authResponse?.code ?? null), { config_id: cfg.configId, response_type: 'code', override_default_response_type: true, extras: { setup: {} } }),
    );
    // The session message can arrive just after the login callback.
    for (let i = 0; i < 20 && code && !session; i++) await new Promise((r) => setTimeout(r, 100));
    const s = session as { phoneNumberId: string; wabaId: string; businessId: string | null } | null;
    return code && s ? { code, ...s } : null;
  } finally {
    window.removeEventListener('message', onMessage);
  }
}
