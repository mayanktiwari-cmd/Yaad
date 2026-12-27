# Account setup

Yaad uses the Amplify Gen 3 backend client for sign-in. The server checks each account request with getUser before it chooses an owner. The publishable key and backend URL may reach the browser. Service credentials stay on the server. Guest work remains separate. Delete my data clears the active workspace including originals. The Amplify login remains.

## Email

Deploy the auth block in amplify.jsonc. Confirm the runtime exposes AMPLIFY_BACKEND_URL and AMPLIFY_BACKEND_PUBLISHABLE_KEY. Verify sign-up, the verification email, sign-in and sign-out in a fresh browser. The demo requires no credentials.

## Google

1. In Amplify, open Yaad, preview and the backend. Copy the backend URL. In Google Cloud Console, configure Google Auth Platform branding, audience and test users, then create a Web application client under Clients. Set the authorised redirect URI to the backend URL followed by `/auth/callback/google`. Use the backend host here, not the Next.js URL.
2. In the preview environment, store GOOGLE_CLIENT_SECRET as a BACKEND secret. Keep GOOGLE_CLIENT_ID as a secret there as requested. Never put either value in Git. If needed, the documented CLI form below reads an already exported value via stdin.
3. In a private deployment copy of amplify.jsonc only, add the following key under backend.auth alongside emailAndPassword. Substitute the public OAuth client ID locally. The provider configuration documents a literal ID and an environment reference for the secret. Storing the ID in Amplify alone does not populate this field. Ensure each subsequent deployment includes this private configuration. The tracked configuration leaves Google off until credentials are supplied.
4. Deploy preview and open /login. The Google button appears when Amplify advertises the provider. Verify the redirect and a second session. Never paste credentials into chat.

```json
"socialProviders": {
  "google": {
    "clientId": "YOUR_CLIENT_ID.apps.googleusercontent.com",
    "clientSecret": "${env:GOOGLE_CLIENT_SECRET}"
  }
}
```

These commands store the two credentials as backend secrets without printing their values.

```sh
printf %s "$GOOGLE_CLIENT_ID" | aws amplifygen3 var set GOOGLE_CLIENT_ID --secret --scope BACKEND --env preview --region ap-south-1
printf %s "$GOOGLE_CLIENT_SECRET" | aws amplifygen3 var set GOOGLE_CLIENT_SECRET --secret --scope BACKEND --env preview --region ap-south-1
```

[Amplify social sign-in](https://docs.aws.amazon.com/amplify/latest/userguide/backend-auth-social.html) · [Server sessions](https://docs.aws.amazon.com/amplify/latest/userguide/backend-auth-server-side.html)

## Isolation check

Use two disposable test users and a local migrated database. Set TEST_ORIGIN to the loopback URL using 127.0.0.1 and supply their cookie headers privately in TEST_COOKIE_A and TEST_COOKIE_B. Run `node tests/integration/accounts.mjs`. The test creates a reading and notebook as B, checks A cannot access or edit either, and verifies the original text as B.
