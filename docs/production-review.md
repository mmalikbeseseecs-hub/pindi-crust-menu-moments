# Pindi Crust production review

## Storefront and account data

- The catalog held one available product, Alfredo, and one category during review. No products were marked as featured. The homepage now lists current items in that case when the recommendations section is enabled. Labels such as best seller still depend on published flags.
- Empty branch, review and statistics results no longer stand in for published content. The site retains default branding and decorative photography. Store contact details, fees and payment destinations still need to be published by the owner.
- Cart and favorite storage now includes the backend and shopper identity. Older unscoped records are ignored. A nonempty guest basket replaces the account basket at sign-in to avoid silently adding items to checkout. Guest favorites merge. Private query results are cleared at sign-out and account changes.

## Defensive changes and evidence

- The production HTML policy restricts framing, form submissions, script execution and API connections. Check the response policy against the nonce on every inline script whenever the server renderer changes. The app still needs inline styles for its component library.
- Staff navigation and direct page access use the same module list. Sidebar customization only affects this browser. Database grants, row-level security and role checks remain authoritative for data access. Staff should verify a person's identity independently before granting access because self-registration does not require email confirmation.
- Existing installations use `supabase/updates/002_tracking_privacy.sql`. New installations use `supabase/schema.sql`. Run `supabase/verify.sql` after deployment. It checks 23 tables and the required grants, signup trigger, realtime and asset storage. It does not prove all business policies correct.
- The database test created temporary signup, menu, order and contact records in a transaction, exercised guest checkout, repeated submission, order tracking with a size, and public form submissions, then rolled back. No customer or payment records were needed for this test.
- Tracking returns private order fields only to the account owner or staff. Phone-based guest tracking is limited to online guest orders. Reports export quoted CSV or TSV cells and print through text nodes. The POS retry key is scoped to an open sale.

## Release checks

Run `npm test`, `node node_modules/typescript/bin/tsc --noEmit` and `npm run build`. Set `RUN_SUPABASE_SMOKE=1` for the extra read-only public API test with a configured backend. Verify the deployed domain serves the intended Supabase host. Check sign-in, a guest basket, checkout, receipt visibility and admin navigation with authorized test accounts before accepting real orders.

## Remaining owner decisions and limits

- Confirm the business terms on refunds, delivery, support and retention before relying on those statements. No changes were made to refund entitlements or retention commitments.
- Consider requiring MFA for staff and email verification for new accounts. Neither was enabled in this review. Guest order lookup still relies on order number and phone. For stronger protection, use an independently delivered tracking link.
- Plan abuse monitoring and server-side rate limits for public submissions. Edge controls on the storefront alone would not cover direct database API requests.
- This was a code review and functional verification. It did not include penetration testing, real payment transfers, outbound email testing, a live staff session, or an independent dependency audit.
