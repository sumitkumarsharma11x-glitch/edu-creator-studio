# DULEARN Studio Billing

Separate Worker for DULEARN Studio. Do not connect this to or modify the existing Test Series payment flow.

## Plans
- Free: ₹0, fixed DULEARN watermark.
- Pro monthly: ₹99 (9900 paise), 30 days.
- Pro yearly: ₹499 (49900 paise), 365 days.

## Endpoints
- GET /health
- GET /subscription (Supabase access token required)
- POST /create-order with {"plan":"monthly"} or {"plan":"yearly"} (token required)
- POST /verify-payment with Razorpay order/payment/signature (token required)
- POST /webhook/razorpay (Razorpay signature required)

## Setup
1. Use the dedicated DULEARN Supabase project (project ref: yevwuyxquyamolhvmdw); never reuse the Test Series project.
2. Enable Supabase Auth.
3. Confirm the three billing tables and RLS policies exist. Apply only the new webhook-event table portion from the updated schema if it is not already present; do not rerun duplicate policy creation blindly.
4. Deploy this folder as its own Cloudflare Worker named dulearn-billing.
5. Configure SUPABASE_URL and SUPABASE_ANON_KEY. Set ALLOWED_ORIGINS to a comma-separated exact allowlist, for example `https://studio.rojgardwaar.in,https://<your-preview-host>`; do not use `*` with authenticated requests.
6. Add secrets: SUPABASE_SERVICE_ROLE_KEY, RAZORPAY_KEY_ID, RAZORPAY_KEY_SECRET, RAZORPAY_WEBHOOK_SECRET.
7. Configure Razorpay TEST webhook to https://<worker-host>/webhook/razorpay for payment.captured.
8. Test order creation, captured payment verification, webhook retries, user isolation and expiry before enabling live mode.

## Still required before launch
The static Studio frontend still needs Supabase login UI, billing checkout integration and server-backed Pro feature gating. Worker URL and Supabase project credentials are not yet available, so no frontend billing is activated here.

Configure exact CORS origins for production and preview domains, Cloudflare rate limiting, refund/cancellation handling and recurring mandate/renewal flow before selling subscriptions. Webhook delivery IDs are recorded in `dulearn_webhook_events`; apply the updated schema before deploying this Worker. Current term logic grants 30/365 days after a captured one-time payment; it is not an auto-renewing Razorpay subscription.

Never commit actual secrets. Never expose the service-role key or Razorpay secret in browser code.
