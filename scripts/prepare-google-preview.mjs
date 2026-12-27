import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";

// Amplify expects the public client ID inline and the secret as a reference.
// Rebuild from tracked settings each time so later deploys keep new config.
const output = "out/yaad-preview.jsonc";
const config = JSON.parse(readFileSync("amplify.jsonc", "utf8"));
const saved = () => existsSync(output)
  ? JSON.parse(readFileSync(output, "utf8")).env.preview.backend.auth.socialProviders.google.clientId
  : "";
const clientId = (process.env.GOOGLE_CLIENT_ID ?? saved()).trim();
if (clientId.length > 256 || !/^[\w-]+\.apps\.googleusercontent\.com$/.test(clientId)) {
  throw new Error("Set GOOGLE_CLIENT_ID to the Google Web application client ID. See ACCOUNTS.md.");
}

const preview = config.env.preview;
preview.backend ??= {};
const auth = preview.backend.auth ?? structuredClone(config.backend.auth);
auth.socialProviders ??= {};
auth.socialProviders.google = { clientId, clientSecret: "${env:GOOGLE_CLIENT_SECRET}" };
preview.backend.auth = auth;

mkdirSync("out", { recursive: true });
writeFileSync(output, JSON.stringify(config, null, 2) + "\n", { mode: 0o600 });
