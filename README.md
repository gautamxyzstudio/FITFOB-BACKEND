# 🚀 Getting started with Strapi

Strapi comes with a full featured [Command Line Interface](https://docs.strapi.io/dev-docs/cli) (CLI) which lets you scaffold and manage your project in seconds.

### `develop`

Start your Strapi application with autoReload enabled. [Learn more](https://docs.strapi.io/dev-docs/cli#strapi-develop)

```
npm run develop
# or
yarn develop
```

### `start`

Start your Strapi application with autoReload disabled. [Learn more](https://docs.strapi.io/dev-docs/cli#strapi-start)

```
npm run start
# or
yarn start
```

### `build`

Build your admin panel. [Learn more](https://docs.strapi.io/dev-docs/cli#strapi-build)

```
npm run build
# or
yarn build
```

## ⚙️ Deployment

Strapi gives you many possible deployment options for your project including [Strapi Cloud](https://cloud.strapi.io). Browse the [deployment section of the documentation](https://docs.strapi.io/dev-docs/deployment) to find the best solution for your use case.

```
yarn strapi deploy
```

## Gym membership payments

Online gym membership orders use Razorpay Route order transfers. Enable Route and create a linked account for each gym before accepting online purchases. An Admin or SuperAdmin must set that gym's `razorpayRouteAccountId` using `PUT /api/club-owners/:id`.

The first two unique clients per gym contract reserve a zero-commission slot when checkout starts; a failed payment attempt keeps the same order and reservation available for retry. Abandoned orders do not automatically release a slot while they may still be payable. Later checkouts use a default commission of one-sixth of the customer price (16.67% when displayed), rounded to paise. Gateway fees and GST are not deducted from these split amounts in this phase; Fitfob must cover payment-processing costs separately. Configure the Razorpay webhook endpoint for `payment.captured`, `transfer.processed`, and `transfer.failed`.

## Membership payouts and purchase documents

Successful captured membership payments create commission transaction snapshots and two client documents: a gym membership invoice and a Fitfob payment receipt for the same payment. The Fitfob receipt is confirmation only and is not an additional charge. PDF downloads are generated on demand and require the owning client to authenticate.

Gym owners can use:

- `GET /api/club-owner/payouts/summary?from=YYYY-MM-DD&to=YYYY-MM-DD`
- `GET /api/club-owner/payouts/transactions?page=1&pageSize=20`
- `GET /api/club-owner/payouts/transactions/:transactionId`

Admins can use the corresponding `/api/admin/payouts/...` summary, transactions, and transaction-detail endpoints. The admin transaction list includes paid and still-pending membership checkouts and accepts `from`, `to`, `page`, `pageSize`, `search`, `gymId`, `clientId`, `paymentStatus`, and `payoutStatus` filters. Summary dates are based on the client payment capture date.

`transfer.processed` means the transfer was processed by Razorpay; it does not mean the bank settlement is confirmed. Admins record confirmed bank settlements using `POST /api/admin/payouts/settlements` with `transactionId`, `settlementReference`, `idempotencyKey`, `amount`, and optional `settledAt`/`notes`. The endpoint rejects allocations above the remaining gym payout. Settlements are immutable allocations; refund handling is not included yet.

Example admin request:

```json
{
  "data": {
    "transactionId": "<commission-transaction-document-id>",
    "settlementReference": "<bank-settlement-reference>",
    "idempotencyKey": "<unique-request-key>",
    "amount": 1000.00,
    "settledAt": "2026-12-17T10:00:00.000Z",
    "notes": "Confirmed against bank statement"
  }
}
```

The gym PDF currently snapshots available gym name, address, and GSTIN details, but does not calculate or display a tax breakdown. Confirm statutory invoice requirements and configure the correct issuer/tax details before using it as a production tax invoice.

## 📚 Learn more

- [Resource center](https://strapi.io/resource-center) - Strapi resource center.
- [Strapi documentation](https://docs.strapi.io) - Official Strapi documentation.
- [Strapi tutorials](https://strapi.io/tutorials) - List of tutorials made by the core team and the community.
- [Strapi blog](https://strapi.io/blog) - Official Strapi blog containing articles made by the Strapi team and the community.
- [Changelog](https://strapi.io/changelog) - Find out about the Strapi product updates, new features and general improvements.

Feel free to check out the [Strapi GitHub repository](https://github.com/strapi/strapi). Your feedback and contributions are welcome!

## ✨ Community

- [Discord](https://discord.strapi.io) - Come chat with the Strapi community including the core team.
- [Forum](https://forum.strapi.io/) - Place to discuss, ask questions and find answers, show your Strapi project and get feedback or just talk with other Community members.
- [Awesome Strapi](https://github.com/strapi/awesome-strapi) - A curated list of awesome things related to Strapi.

---

<sub>🤫 Psst! [Strapi is hiring](https://strapi.io/careers).</sub>
# Mock membership checkout (non-production only)

`POST /api/membership-checkout/mock-buy` is available only when `NODE_ENV` is
not `production` and `ENABLE_MOCK_MEMBERSHIP_PAYMENTS=true`. It requires the
same authenticated client and request fields as `/api/membership-checkout/buy`:

```json
{
  "data": {
    "gym_contract_plan_rate": "<plan-rate-document-id>",
    "idempotencyKey": "<unique-checkout-key>"
  }
}
```

Mock checkouts still create pending `gym_memberships` rows and reserve any
eligible promotion slot. Use only an isolated non-production database with
test clients, contracts, and plan rates. Never point this endpoint at a
production database. To clean up, first stop test requests, identify mock rows
with `payment_provider = 'mock'` (or `paymentProvider = 'mock'` via Strapi),
and delete only the test rows. For each deleted row with `promotion_applied =
true`, decrement that promotion's `reserved_user_count` by one (clamped at zero);
do not alter `used_user_count`. Do not delete unrelated or Razorpay rows. Prefer
resetting the isolated test database after the test run.

Mock responses are marked `mock: true`; payment and membership remain pending.
They do not indicate payment capture or create a real Razorpay order or transfer.
Use a unique idempotency key per checkout; retries for the same client, contract,
and plan reuse the existing checkout, while reusing the key for a different
checkout is rejected.

# Mock Razorpay Route onboarding (non-production only)

Set `ENABLE_MOCK_RAZORPAY_ROUTE=true` in a non-production environment to route
the existing gym-owner onboarding endpoints through a fake Route provider
instead of Razorpay. The fake provider creates synthetic `acc_mock`, `sth_mock`,
and `prd_mock` IDs and does not send onboarding details to Razorpay.

Set `MOCK_RAZORPAY_ROUTE_STATUS` to `under_review` (default), `needs_changes`,
`failed`, or `payout_ready` to choose the status shown by the onboarding and
sync endpoints. Restart the backend after changing the value. Only use this
mode with test gym-owner data and an isolated non-production database. The
mock provider is rejected when `NODE_ENV=production`; mock-ready status does
not represent a real Razorpay account or enable real transfers. While this mode
is enabled, the real membership checkout endpoint is blocked; use the separate
mock checkout endpoint for frontend testing, with
`ENABLE_MOCK_MEMBERSHIP_PAYMENTS=true` enabled as documented above.
