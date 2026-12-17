import { PublicClientApplication } from "@azure/msal-browser";

let client: PublicClientApplication | null = null;
let initialized: Promise<void> | null = null;

function getClient(): PublicClientApplication {
  const tenantId = import.meta.env.VITE_ENTRA_TENANT_ID?.trim();
  const clientId = import.meta.env.VITE_ENTRA_CLIENT_ID?.trim();
  if (!tenantId || !clientId) throw new Error("Microsoft Entra tenant and SPA client IDs are not configured.");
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
  const apiScope = import.meta.env.VITE_ENTRA_API_SCOPE?.trim();
  if (!apiScope) throw new Error("Microsoft Entra API scope is not configured.");
  const result = await application.loginPopup({
    scopes: ["openid", "profile", "email", apiScope],
    prompt: "select_account",
  });
  if (!result.accessToken) throw new Error("Microsoft Entra did not return an API access token.");
  return result.accessToken;
}
