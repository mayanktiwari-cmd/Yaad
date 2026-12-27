# Account setup

Yaad uses the Amplify Gen 3 backend client for sign-in. The server checks each account request with getUser before it chooses an owner. The publishable key and backend URL may reach the browser. Service credentials stay on the server. Guest work remains separate. Delete my data clears the active workspace including originals. The Amplify login remains.

## Email

Deploy the auth block in amplify.jsonc. Confirm the runtime exposes AMPLIFY_BACKEND_URL and AMPLIFY_BACKEND_PUBLISHABLE_KEY. Verify sign-up, the verification email, sign-in and sign-out in a fresh browser. The demo requires no credentials.

## Google on the preview environment

Run these commands from the Yaad project root in zsh. Use the same AWS account and region that host the preview.

### 1. Get the callback address

Print the exact redirect URI for the preview's [active backend](https://docs.aws.amazon.com/cli/latest/reference/amplifygen3/backend/info.html).

```zsh
backend_url="$(aws amplifygen3 backend info --env preview --region ap-south-1 --query BackendUrl --output text)" &&
  [[ "$backend_url" == https://* ]] && printf '%s/auth/callback/google\n' "${backend_url%/}"
```

If no HTTPS address appears, check the active backend in Amplify before continuing. Google redirects to Amplify first. The SDK then completes the return to Yaad in the original browser tab.

### 2. Create a Google web client

1. In [Google Auth Platform](https://console.cloud.google.com/auth/overview), select a project or create one for Yaad.
2. Choose **Get started** if prompted. Enter Yaad, a support email and developer contact email. Choose **External** for personal Gmail accounts. Save. Under **Audience**, add your account under **Test users** while testing.
3. Under **Clients**, choose **Create client** and **Web application**. Name it Yaad Preview. Under **Authorized redirect URIs**, add exactly the HTTPS address from step 1. Create the client. Save the client ID and secret privately when shown.
4. Keep **Try demo** available for anyone who doesn't have a test account.

[Google web OAuth](https://developers.google.com/identity/protocols/oauth2/web-server) · [Amplify social sign-in](https://docs.aws.amazon.com/amplify/latest/userguide/backend-auth-social.html)

### 3. Set the two backend secrets

Paste the **client secret** at the [hidden prompt](https://docs.aws.amazon.com/cli/latest/reference/amplifygen3/var/set.html).

```zsh
aws amplifygen3 var set GOOGLE_CLIENT_SECRET --secret --scope BACKEND --env preview --region ap-south-1
```

Run the whole block together. Paste the **client ID** at the prompt. This validates it, prepares the preview file and stores the ID in Amplify.

```zsh
(
  set -e
  read -rs 'GOOGLE_CLIENT_ID?Google client ID: '
  echo
  GOOGLE_CLIENT_ID="$GOOGLE_CLIENT_ID" node scripts/prepare-google-preview.mjs
  printf '%s' "$GOOGLE_CLIENT_ID" | aws amplifygen3 var set GOOGLE_CLIENT_ID --secret --scope BACKEND --env preview --region ap-south-1
)
```

The client ID is a public OAuth identifier. Amplify uses its literal value in the provider settings. The script puts it in the Git-ignored `out/yaad-preview.jsonc` with only the reference `${env:GOOGLE_CLIENT_SECRET}` for the secret. The tracked configuration retains email sign-in and carries no Google credentials. If you remove the generated file, repeat the ID step.

### 4. Deploy with Google every time

The following command refreshes the preview file from the current project, applies pending migrations and publishes the build. Adjust the PostgreSQL client path on other machines. [The CLI uses the specified file](https://docs.aws.amazon.com/cli/latest/reference/amplifygen3/deploy.html) for this upload. Omitting `--config` deploys the email-only configuration.

```zsh
node scripts/prepare-google-preview.mjs &&
  AWS_AMPLIFY_PSQL_BIN=/Library/PostgreSQL/19/bin/psql aws amplifygen3 deploy --config out/yaad-preview.jsonc --env preview --region ap-south-1
```

Confirm that no migrations are pending.

```zsh
aws amplifygen3 migration list --env preview --region ap-south-1
```

Open `/login` in a private browser. **Continue with Google** appears when Amplify advertises the provider. Sign in and complete or skip first-time setup, reload, then sign out via **Profile → Manage sign-in**. Sign in again to confirm the same account returns. Check email and demo separately. If Google reports `redirect_uri_mismatch`, compare the URI with step 1, including the scheme, hostname and trailing slash.

## Isolation check

Use two disposable test users and a local migrated database. Set TEST_ORIGIN to the loopback URL using 127.0.0.1 and supply their cookie headers privately in TEST_COOKIE_A and TEST_COOKIE_B. Run `node tests/integration/accounts.mjs`. The test creates a reading and notebook as B, checks A cannot access or edit either, and verifies the original text as B.
