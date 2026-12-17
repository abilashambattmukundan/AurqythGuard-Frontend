import { PublicClientApplication } from "@azure/msal-browser";

let client: PublicClientApplication | null = null;
let initialized: Promise<void> | null = null;

function getClient(): PublicClientApplication {
  const tenantId = import.meta.env.VITE_ENTRA_TENANT_ID?.trim();
  const clientId = import.meta.env.VITE_ENTRA_CLIENT_ID?.trim();
  if (!tenantId || !clientId) throw new Error("Microsoft Entra tenant and client IDs are not configured.");
  if (!client) {
    client = new PublicClientApplication({
      auth: {
        clientId,
        authority: `https://login.microsoftonline.com/${tenantId}`,
        redirectUri: window.location.origin,
      },
      cache: { cacheLocation: "memoryStorage", storeAuthStateInCookie: false },
    });
  }
  return client;
}

export async function signInWithEntra(): Promise<string> {
  const application = getClient();
  initialized ??= application.initialize();
  await initialized;
  const result = await application.loginPopup({
    scopes: ["openid", "profile", "email"],
    prompt: "select_account",
  });
  if (!result.idToken) throw new Error("Microsoft Entra did not return an ID token.");
  return result.idToken;
}
