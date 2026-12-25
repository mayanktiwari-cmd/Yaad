import { createClient } from "@aws-amplifygen3/backend-client-js";
import { fromNodeProviderChain } from "@aws-sdk/credential-providers";

export function getDbClient() {
  const backendUrl = process.env.AMPLIFY_BACKEND_URL?.trim();
  if (!backendUrl) {
    throw new Error(
      "Database is not configured (AMPLIFY_BACKEND_URL is missing). Run local backend or deploy Amplify PostgreSQL first.",
    );
  }
  return createClient(backendUrl, {
    awsCredentialsProvider: fromNodeProviderChain(),
  });
}
