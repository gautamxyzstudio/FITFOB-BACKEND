const fs = require("node:fs");
const ts = require("typescript");
require.extensions[".ts"] = (module, filename) => {
  const source = fs.readFileSync(filename, "utf8");
  const output = ts.transpile(source, {
    module: ts.ModuleKind.CommonJS,
    target: ts.ScriptTarget.ES2019,
    esModuleInterop: true,
  });
  module._compile(output, filename);
};

const { afterEach, beforeEach, test } = require("node:test");
const assert = require("node:assert/strict");
process.env.RAZORPAY_KEY_ID = "rzp_test_mock";
process.env.RAZORPAY_KEY_SECRET = "mock-only-unused-secret";

const promotion = {
  id: 1,
  documentId: "promo-1",
  userLimit: 2,
  promotionType: "zero_commission",
  isActive: true,
};

function matches(record, filters = {}) {
  return Object.entries(filters).every(([key, value]) => {
    if (
      key === "client_detail" ||
      key === "gym_contract" ||
      key === "membership_plan_price"
    ) {
      return record[key]?.documentId === value.documentId;
    }
    return record[key] === value;
  });
}

function createFakeStrapi() {
  const memberships = [];
  const contracts = [
    { documentId: "contract-1", club_owner: { gstNumber: "" } },
  ];
  let reserved = 0;
  const trx = () => ({
    where: () => ({
      whereRaw: () => ({
        update: async () => {
          if (reserved >= 2) return 0;
          reserved += 1;
          return 1;
        },
      }),
    }),
  });
  trx.raw = () => undefined;
  const documents = (uid) => ({
    findMany: async ({ filters } = {}) => {
      if (uid.includes("gym-promotion")) return [promotion];
      if (uid.includes("gym-contract")) {
        return contracts.filter((record) => matches(record, filters));
      }
      return memberships.filter((record) => matches(record, filters));
    },
    create: async ({ data }) => {
      const record = {
        ...data,
        documentId: `membership-${memberships.length + 1}`,
        client_detail: data.client_detail.connect[0],
        gym_contract: data.gym_contract.connect[0],
        membership_plan_price: data.membership_plan_price.connect[0],
      };
      memberships.push(record);
      return record;
    },
  });
  global.strapi = {
    documents,
    db: { transaction: async (callback) => callback({ trx }) },
  };
  return { memberships, getReserved: () => reserved };
}

let store;
let createMembershipOrder;
beforeEach(() => {
  store = createFakeStrapi();
  ({ createMembershipOrder } = require("./razorpay.ts"));
});
afterEach(() => { delete global.strapi; });
afterEach(() => {
  delete process.env.ENABLE_MOCK_RAZORPAY_ROUTE;
});

function checkout(client, key, plan = "plan-1") {
  return createMembershipOrder({
    clientDocumentId: client,
    contractDocumentId: "contract-1",
    planPriceDocumentId: plan,
    idempotencyKey: key,
    duration: "monthly",
    durationMonths: 1,
    customerPrice: 1200,
    commissionMode: "default",
    routeAccountId: "",
    currency: "INR",
    mock: true,
  });
}

test("first and second unique clients receive the zero-commission promotion", async () => {
  const first = await checkout("client-1", "key-1");
  const second = await checkout("client-2", "key-2");
  assert.equal(first.promotionApplied, true);
  assert.equal(first.commissionAmount, 0);
  assert.equal(first.gymPayout, 114000);
  assert.equal(second.promotionApplied, true);
  assert.equal(second.commissionAmount, 0);
  assert.equal(second.gymPayout, 114000);
  assert.equal(store.getReserved(), 2);
});

test("third unique client pays the normal commission split", async () => {
  await checkout("client-1", "key-1");
  await checkout("client-2", "key-2");
  const third = await checkout("client-3", "key-3");
  assert.equal(third.promotionApplied, false);
  assert.equal(third.commissionAmount, 20000);
  assert.equal(third.gymPayout, 95000);
});

test("a client who already redeemed the promotion cannot redeem it again", async () => {
  await checkout("client-1", "key-1");
  const repeat = await checkout("client-1", "key-2", "plan-2");
  assert.equal(repeat.promotionApplied, false);
  assert.equal(repeat.commissionAmount, 20000);
  assert.equal(repeat.gymPayout, 95000);
});

test("idempotent retry reuses the pending mock checkout", async () => {
  const first = await checkout("client-1", "same-key");
  const retry = await checkout("client-1", "same-key");
  assert.equal(retry.reused, true);
  assert.equal(retry.mock, true);
  assert.equal(retry.mockOrderId, first.mockOrderId);
  assert.equal(store.memberships.length, 1);
  assert.equal(store.getReserved(), 1);
});

test("reusing an idempotency key for another plan is rejected", async () => {
  await checkout("client-1", "same-key");
  await assert.rejects(
    checkout("client-1", "same-key", "plan-2"),
    /idempotency key has already been used for a different checkout/
  );
  assert.equal(store.memberships.length, 1);
  assert.equal(store.getReserved(), 1);
});

test("real checkout rejects a missing Route account ID with a clear error", async () => {
  await assert.rejects(
    createMembershipOrder({
      clientDocumentId: "client-1",
      contractDocumentId: "contract-1",
      planPriceDocumentId: "plan-1",
      idempotencyKey: "real-checkout",
      duration: "monthly",
      durationMonths: 1,
      customerPrice: 1200,
      commissionMode: "default",
      routeAccountId: "",
      currency: "INR",
    }),
    /No Razorpay Route linked-account ID is configured/
  );
});

test("real membership checkout is blocked while mock Route onboarding is enabled", async () => {
  process.env.ENABLE_MOCK_RAZORPAY_ROUTE = "true";
  const controller = require("../api/buy-membership/controllers/buy-membership.ts").default;
  const ctx = {};

  await controller.buy(ctx);

  assert.equal(ctx.status, 403);
  assert.match(ctx.body.message, /Real membership checkout is disabled/);
});
