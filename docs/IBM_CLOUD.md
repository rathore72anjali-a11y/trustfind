# IBM Cloud integration

TrustFind is designed to run on IBM Cloud. **This repository does not contain live IBM credentials, and cloud deployment has not been executed in this environment.**

## Object Storage (photographs and claim evidence)

1. Create an IBM Cloud Object Storage instance.
2. Create a **private** bucket (public access disabled).
3. Create a service credential with HMAC / IAM API key.
4. Put values in `backend/.env`:

```
STORAGE_DRIVER=ibm
IBM_COS_ENDPOINT=https://s3.us-south.cloud-object-storage.appdomain.cloud
IBM_COS_API_KEY_ID=...
IBM_COS_INSTANCE_CRN=...
IBM_COS_BUCKET=trustfind-private
IBM_COS_REGION=us-south
```

The backend uses `ibm-cos-sdk` to `putObject` and generate short-lived signed GET URLs. If these variables are missing, files are stored under `backend/local-storage/` and served from `/api/files/:token` for a few minutes.

Recommended bucket settings:

- No public ACLs
- Server-side encryption enabled
- Lifecycle expire incomplete multipart uploads
- Separate prefixes: `reports/`, `claims/`

## Application hosting

Suitable IBM Cloud runtimes:

- **Code Engine** (containers) for `frontend` static nginx + `backend` Node + `ai-service` Python
- **IBM Cloud Kubernetes Service**
- **Cloud Foundry / Node.js buildpack** for the API only

Suggested Code Engine services:

| Service | Image / command | Port |
| --- | --- | --- |
| api | `node backend/src/index.js` | 5000 |
| ai | `uvicorn app.main:app --host 0.0.0.0 --port 8001` | 8001 |
| web | `npm run build` in frontend, nginx | 8080 |
| mysql | IBM Cloud Databases for MySQL | 3306 |

Set `FRONTEND_URL` and `APP_PUBLIC_URL` to the public web origin. Set `AI_SERVICE_URL` to the private AI service URL.

## Logging and monitoring

- Route Node logs to **IBM Cloud Logs** (LogDNA) with `IBM_LOGDNA_INGESTION_KEY` when you add a shipper, or use Code Engine request metrics.
- Enable COS access logging if you need an object-level audit in addition to TrustFind `audit_logs`.
- Use IBM Cloud Monitoring for CPU, memory, and 5xx rates.

This app currently writes operational logs to stdout. That is enough for Code Engine and Kubernetes log forwarding. A LogDNA key is reserved in `.env.example` but is **not wired until you add the official logger package and key**.

## Secrets

Never put keys in Git. Use IBM Secrets Manager or Code Engine secret references mapped to environment variables.

## Cost notes (order of magnitude)

- COS: storage + Class A PUT and Class B GET; signed URL downloads count as GET.
- Code Engine: vCPU-seconds while revisions are scaled above zero.
- Databases for MySQL: instance hours.
- Logs: ingestion volume.

Turn unused Code Engine revisions to zero in development.

## Local mode without IBM Cloud

Leave `STORAGE_DRIVER=local` (default). The rest of the product, including matching and claims, still works.

## Verification status

- The COS code path (`ibm-cos-sdk` client, `putObject`, pre-signed `getObject`)
  is implemented but **has never been executed against a live bucket** here.
- No Code Engine, Kubernetes, Cloud Foundry or Databases-for-MySQL deployment
  was performed. The hosting table above is a recommended topology, not a
  tested deployment.
- What *was* exercised end to end is the local driver and the HMAC-signed
  `/api/files/:token` fallback, including expiry and tamper rejection.
- Treat every IBM-specific instruction as a checklist to follow in an account
  with real credentials, not as a report of a completed deployment.
