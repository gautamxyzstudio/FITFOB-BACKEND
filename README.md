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
