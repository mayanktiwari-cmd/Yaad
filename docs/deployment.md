# Deploy a preview

[Run locally](../README.md#run-locally) · [Configure Google](../ACCOUNTS.md) · [Configure live calls](../VOICE_AGENT.md)

From a checkout linked to your Amplify app, set the two required secrets in the target environment. Each command prompts privately. Reuse the existing visitor secret when updating a deployment so signed guest cookies remain valid.

```sh
aws amplifygen3 var set SARVAM_API_KEY --secret --scope ALL --env preview --region ap-south-1
aws amplifygen3 var set VISITOR_SECRET --secret --scope ALL --env preview --region ap-south-1
```

## Optional private originals

Use a dedicated private S3 bucket in the same account, with Block Public Access enabled and versioning off so deletion removes the object. Keep the bucket separate for each environment. Follow the [Amplify S3 integration guide](https://docs.aws.amazon.com/amplify/latest/userguide/integrations-amazon-s3.html). The integration provides server credentials, `BUCKET_NAME` and `BUCKET_REGION`. Do not configure public file URLs.

Connect the existing bucket once, replacing `YOUR_BUCKET` with its name.

```sh
aws amplifygen3 integration connect s3 --name yaad-originals --id YOUR_BUCKET --env preview --region ap-south-1
```

## Optional web facts

Create an API key in your Tavily dashboard and paste it at the hidden prompt. The lesson and reading chat routes read this secret at runtime.

```sh
aws amplifygen3 var set TAVILY_API_KEY --secret --scope ALL --env preview --region ap-south-1
```

## Deploy

**For Google sign-in, use the [Google preview deployment commands](../ACCOUNTS.md#4-deploy-with-google-every-time) every time.** Complete the one-time [provider setup](../ACCOUNTS.md) first.

For an **email-only** deployment, the command below applies pending migrations and publishes the release with Google disabled. Adjust the local PostgreSQL client path on other machines.

```sh
AWS_AMPLIFY_PSQL_BIN=/Library/PostgreSQL/19/bin/psql aws amplifygen3 deploy --env preview --region ap-south-1
```

## Check the release

Run the read-only smoke checks against your deployment. Replace the example URL if you deployed your own copy.

```sh
node scripts/smoke.mjs https://preview-4vg2--yaad.amplify.app
```

Upload a two-page PDF. Switch pages, zoom, toggle Text, select a passage, save it to Notebook, then reload the reading and confirm the original opens. Ask for a simple explanation and a related example. Select text from an answer and save a sticky note. Edit both titles and bodies in Notes and reload. Use a separate test visitor to verify file access is isolated. Test deletion only with disposable data.
