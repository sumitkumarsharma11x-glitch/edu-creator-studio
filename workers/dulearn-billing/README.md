# DULEARN Studio Billing

Dedicated Worker for DULEARN Studio. Keep it separate from the existing Test Series payment flow.

## Plans
- Free: ₹0, fixed DULEARN watermark.
- Pro monthly: ₹99 (9900 paise), 30 days.
- Pro yearly: ₹499 (49900 paise), 365 days.
- These are one-time purchases, not auto-renewing subscriptions.

## Endpoints
- GET /health
- GET /subscription (Supabase access token required)
- POST /create-order with {"plan":"monthly"} or {"plan":"yearly"} (token required)
- POST /verify-payment with Razorpay order/payment/signature (token required)
- POST /webhook/razorpay (Razorpay signature required; handles payment.captured and payment.refunded)

## Database migration
Run the updated schema.sql in the dedicated DULEARN Supabase project. It creates/replaces three SECURITY DEFINER functions:
- dulearn_apply_captured_payment: validates the matching order, inserts the payment once, marks the order paid, and rebuilds the entitlement in one database transaction.
- dulearn_mark_payment_refunded: marks the payment refunded and rebuilds the user's entitlement.
- dulearn_rebuild_subscription: derives the current entitlement from captured, non-refunded payments.

Per-user advisory transaction locks serialize simultaneous verify/webhook/refund events. The unique Razorpay payment ID makes repeated delivery idempotent. Do not expose service-role credentials to the browser.

## Deployment configuration
1. Use a NEW dedicated Supabase project for DULEARN. Never reuse the Test Series project.
2. Enable Supabase Auth and run schema.sql.
3. Deploy this folder as its own Cloudflare Worker named dulearn-billing.
4. Configure SUPABASE_URL and SUPABASE_ANON_KEY as Worker variables.
5. Set SUPABASE_SERVICE_ROLE_KEY, RAZORPAY_KEY_ID, RAZORPAY_KEY_SECRET and RAZORPAY_WEBHOOK_SECRET as Worker secrets.
6. Configure the Razorpay webhook URL to /webhook/razorpay for payment.captured and payment.refunded.
7. Configure CORS for the exact production and preview origins before testing those domains.
8. Test with Razorpay TEST mode, including duplicate webhook delivery, verify/webhook races, refund, user isolation and expiry. Do not enable live mode until those tests pass.

## Important limitations
- The current worker only permits the production origin https://studio.rojgardwaar.in. Preview origins need an explicit allowlist before preview testing.
- No live Worker deployment, Supabase migration, or Razorpay transaction is performed by this repository change.
- Refund handling depends on Razorpay delivering payment.refunded; reconcile refund state against Razorpay before production.
- Subscription rebuild is based on the payment records retained in this database. Do not manually delete payment history.
