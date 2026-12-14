// MSAL = Microsoft Authentication Library. It send the user to Microsoft's
// sgin-in page and reads the anwer when microsoft sends them back.

import { PublicClientApplication } from "@azure/msal-browser";

export const msal = new PublicClientApplication({
    auth: {
        clientId: import.meta.env.VITE_MS_CLIENT_ID,
        // Only accounts from our company's tenant can sign in.
        authority: `https://login.microsoftonline.com/${import.meta.env.VITE_MS_TENANT_ID}`,
        // Where Microsoft sends the user back. This must be registered in Entra exactly.
        redirectUri: window.location.origin,
    },
});


//Run once when the page loads. If we just came back from Microsoft's
//sing-in page, this returns the result (including the ID token); Otherwise null.

export const msalReady = msal.initialize().then( ()=> msal.handleRedirectPromise());


//Send the user to Microsift's sing-in page. 
export function signInWithMicrosoft(){
    return msal.loginRedirect({
        scopes: ["openid", "profile", "email", "offline_access"],
        prompt: "select_account", 
    });
}