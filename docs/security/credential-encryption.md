# Credential encryption operations

Kalo stores app/OAuth credential payloads in the `Credential.encryptedKey` column using AES-256-GCM. The legacy `Credential.key` JSON column is retained for schema compatibility but new writes set it to an empty object.

## Required runtime configuration

Configure these server-only variables in every environment that runs Kalo web/API workers:

- `KALO_KEYRING_CREDENTIALS_CURRENT`: the active key ID, for example `K1`.
- `KALO_KEYRING_CREDENTIALS_K1`: a 32-byte base64url-encoded key.

Generate a key with:

```sh
openssl rand -base64 32 | tr '+/' '-_' | tr -d '='
```

Never expose these values through `NEXT_PUBLIC_*`, client bundles, logs, or source control. Keep a secure offline backup of each key. The application cannot decrypt credentials if the key for the envelope's `kid` is lost.

## Deployment and legacy migration

1. Generate a new key ID and key material.
2. Configure `KALO_KEYRING_CREDENTIALS_CURRENT` and the matching key variable in all production runtimes before deploying the encrypted-credential code.
3. Deploy the code. New OAuth and repository credential writes now fail closed if encryption is not configured; they do not fall back to plaintext.
4. Run a dry-run from the repository root:

   ```sh
   yarn workspace @kalo/prisma migrate:credential-secrets
   ```

5. Review the scanned, legacy and rotation totals. Then apply the migration:

   ```sh
   yarn workspace @kalo/prisma migrate:credential-secrets --apply
   ```

The migration processes records in batches, encrypts legacy JSON values, re-encrypts envelopes whose KID is no longer current, and clears the legacy plaintext `key` value. It never prints credential payloads.

Run the migration only after the new application version is deployed. Older application versions expect plaintext `Credential.key` values and cannot read encrypted-only rows.

## Key rotation

1. Add the new key under a new KID while retaining every old KID required to decrypt existing envelopes.
2. Set `KALO_KEYRING_CREDENTIALS_CURRENT` to the new KID.
3. Deploy the new keyring configuration to every runtime.
4. Run the migration command in dry-run mode, review the count, then run with `--apply`.
5. Verify no records remain encrypted with the old KID before removing its environment variable. Keep a protected backup according to the organization's key-retention policy.

## Recovery

If a key is missing or invalid, credential reads and writes fail rather than returning ciphertext as if it were usable or persisting plaintext. Restore the correct key material and redeploy. Do not delete old KID variables until all records using them have been re-encrypted and verified.
