# Security checkpoint (12 November 2026)

Tracked operational credentials/defaults were removed from the working source. Git history was not rewritten. This is not evidence of provider revocation.

The account owner must revoke/rotate historical Supabase database passwords, service-role/anonymous keys as applicable, n8n API keys, AI provider keys, JWT signing secrets, and any reused marketplace sample passwords. Check provider access logs and active sessions. Do not reuse historical resources for fresh staging/production. Record only provider, owner, date and revocation evidence reference; keep values in a private secret manager.

Private .env files are ignored and excluded from Docker contexts. Use service .env.example files and configure fresh secrets through the selected host's private settings. Never paste secrets in reports. Run `python scripts/secret_scan.py .`; it prints rule IDs/paths only and does not audit history or prove absence of every secret.

No provider revocations, real submissions, client messages, payments, or production deployments were performed by this cleanup. Managed recovery, current role/ownership controls and financial integrations remain release gates.
