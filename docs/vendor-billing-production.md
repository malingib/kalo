# Vendor subscriptions: production release checklist

## Commercial defaults

The initial Kalo vendor plans are configured in `packages/features/vendor/planEntitlements.ts`:

| Plan | Monthly price | Published services | Inventory | WhatsApp automation |
| --- | ---: | ---: | --- | --- |
| Starter | Free | 3 | No | No |
| Basic | KES 1,000 | 10 | Yes | No |
| Professional | KES 2,500 | 30 | Yes | Yes |
| Business | KES 5,000 | Unlimited | Yes | Yes |

The billing grace period is seven days after the paid-through date. M-Pesa renewals are customer-authorized STK prompts; Kalo does not silently debit a vendor. A paid callback restores billing-suspended access, but does not override a platform-admin suspension.

## Vercel

The application is configured with a daily Vercel Cron Job (the connected Vercel project is on Hobby, which permits daily cron jobs only):

- `GET /api/cron/mpesa-subscriptions`
- Schedule: `0 2 * * *` (02:00 UTC / 05:00 East Africa Time)
- Authentication: Vercel supplies `Authorization: Bearer $CRON_SECRET`

The production Vercel project already has `CRON_SECRET`. `KALO_INTEGRATION_ENCRYPTION_KEY` has also been provisioned as a production-only encrypted environment variable. Keep it stable: rotating it requires re-encrypting all stored MobiWave WA integration credentials.

Required production M-Pesa variables (server-only):

- `DARAJA_CONSUMER_KEY`
- `DARAJA_CONSUMER_SECRET`
- `DARAJA_SHORTCODE`
- `DARAJA_PASSKEY`
- `DARAJA_CALLBACK_URL` (must resolve to `/api/mpesa/callback`)
- `DARAJA_CALLBACK_SECRET`
- `DARAJA_ENVIRONMENT=production`
- `MPESA_CREDENTIALS_ENCRYPTION_KEY` (32-byte key for stored vendor shortcode/passkey credentials)

Do not add placeholder values. The production Vercel environment currently lacks the Daraja variables above, so vendor paid-plan checkout and verified M-Pesa callbacks will remain unavailable until the merchant's live Daraja credentials and callback URL are configured.

## Database migration recovery

A previous production-like deployment attempt recorded `20261207070000_vendor_scoped_mobiwave_whatsapp` as failed because it tried to drop the unique index backing the `WhatsAppSession_phone_key` constraint. The migration has been corrected to drop the table constraint. Read-only inspection confirmed the failed attempt rolled back its DDL: the integration table and new indexes/columns were not created, and the old unique constraint remains.

After confirming the exact production Neon project, branch and database, recover the failed migration and apply the committed migrations using the production direct connection:

```bash
yarn prisma migrate resolve --rolled-back 20261207070000_vendor_scoped_mobiwave_whatsapp
yarn prisma migrate deploy
```

Use the production `DATABASE_URL` for application runtime and `DATABASE_DIRECT_URL` for Prisma migrations. Do not run `migrate reset`, `db push`, or manually delete migration history. Verify `_prisma_migrations` has no unfinished rows and inspect the `VendorProfile`, `WhatsAppIntegration`, `WhatsAppSession`, `WhatsAppWebhookEvent`, and `MPesaTransaction` schemas after deployment.

## Release gates

1. Configure live Daraja credentials and confirm the callback URL is publicly reachable.
2. Confirm the production Neon project/branch/database before migration recovery.
3. Apply and verify all pending Prisma migrations.
4. Deploy the reviewed `main` commit and verify the hourly cron invocation.
5. Run a real low-value STK payment in the Daraja production environment, then verify callback metadata, subscription period, vendor plan, booking deposit, receipt and reconciliation state.
6. Verify a vendor remains accessible during the seven-day grace period, is suspended after it, and is reactivated only after a verified successful renewal (unless manually suspended by an admin).

Do not treat a successful build or a successful STK prompt as proof that the payment was received. Only the verified Daraja callback and persisted reconciliation records establish payment success.
