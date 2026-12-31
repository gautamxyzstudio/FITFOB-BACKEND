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
const crypto = require("node:crypto");

process.env.RAZORPAY_KEY_ID = "rzp_test_mock";
process.env.RAZORPAY_KEY_SECRET = "mock-only-unused-secret";
process.env.RAZORPAY_WEBHOOK_SECRET = "mock-webhook-secret";

function createMockContext(overrides = {}) {
  const state = {
    status: 200,
    body: undefined,
  };
  const ctx = {
    params: {},
    query: {},
    request: {
      headers: {},
      body: {},
      ip: "127.0.0.1",
    },
    state: {
      user: null,
    },
    get status() {
      return state.status;
    },
    set status(val) {
      state.status = val;
    },
    get body() {
      return state.body;
    },
    set body(val) {
      state.body = val;
    },
    send(payload) {
      state.status = 200;
      state.body = payload;
      return payload;
    },
    badRequest(message) {
      state.status = 400;
      state.body = { error: { status: 400, message } };
      return state.body;
    },
    unauthorized(message) {
      state.status = 401;
      state.body = { error: { status: 401, message } };
      return state.body;
    },
    forbidden(message) {
      state.status = 403;
      state.body = { error: { status: 403, message } };
      return state.body;
    },
    notFound(message) {
      state.status = 404;
      state.body = { error: { status: 404, message } };
      return state.body;
    },
    internalServerError(message) {
      state.status = 500;
      state.body = { error: { status: 500, message } };
      return state.body;
    },
    ...overrides,
  };
  return ctx;
}

function createFakeStore() {
  const clubOwners = [
    {
      id: 1,
      documentId: "gym-1",
      clubId: "CLUB-001",
      clubName: "Iron Peak Gym",
      ownerName: "Aarav Mehta",
      email: "aarav@ironpeak.in",
      phoneNumber: "9876543210",
      clubAddress: "12 MG Road",
      city: "Bengaluru",
      state: "Karnataka",
      pincode: "560001",
      payoutVerificationStatus: "incomplete",
    },
    {
      id: 2,
      documentId: "gym-2",
      clubId: "CLUB-002",
      clubName: "Pulse Fitness",
      ownerName: "Riya Sharma",
      email: "riya@pulsefit.in",
      phoneNumber: "9876543211",
      clubAddress: "45 Park Street",
      city: "Kolkata",
      state: "West Bengal",
      pincode: "700016",
      razorpayRouteAccountId: "acc_gym2ready",
      razorpayStakeholderId: "sth_gym2",
      razorpayProductId: "prd_gym2",
      payoutVerificationStatus: "payout_ready",
      razorpayAccountStatus: "activated",
      razorpayProductStatus: "activated",
    },
  ];

  const memberships = [
    {
      id: 101,
      documentId: "mem-101",
      membershipId: "MEM-101",
      paymentReference: "ref-mem-101",
      paymentStatus: "paid",
      membershipStatus: "active",
      transferStatus: "pending",
      customerPriceSnapshot: 1200,
      commissionAmountSnapshot: 200,
      gymPayoutSnapshot: 1000,
      currency: "INR",
      paidAt: "2026-12-20T10:00:00.000Z",
      client_detail: { id: 10, documentId: "client-10", name: "Karan", email: "karan@example.com" },
      gym_contract: { id: 20, documentId: "ctr-1", club_owner: clubOwners[0] },
    },
    {
      id: 102,
      documentId: "mem-102",
      membershipId: "MEM-102",
      paymentReference: "ref-mem-102",
      paymentStatus: "paid",
      membershipStatus: "active",
      transferStatus: "failed",
      transferError: "Bank account IFSC mismatch",
      providerTransferId: "trf_fail_102",
      customerPriceSnapshot: 1500,
      commissionAmountSnapshot: 250,
      gymPayoutSnapshot: 1250,
      currency: "INR",
      paidAt: "2026-12-21T10:00:00.000Z",
      client_detail: { id: 11, documentId: "client-11", name: "Neha", email: "neha@example.com" },
      gym_contract: { id: 21, documentId: "ctr-2", club_owner: clubOwners[1] },
    },
  ];

  const commissions = [
    {
      id: 201,
      documentId: "com-201",
      gym_membership: memberships[0],
      customerPrice: 1200,
      commissionAmount: 200,
      gymPayout: 1000,
      currency: "INR",
      paymentStatus: "paid",
      payoutStatus: "pending",
      capturedAt: "2026-12-20T10:00:00.000Z",
      payout_settlements: [],
    },
    {
      id: 202,
      documentId: "com-202",
      gym_membership: memberships[1],
      customerPrice: 1500,
      commissionAmount: 250,
      gymPayout: 1250,
      currency: "INR",
      paymentStatus: "paid",
      payoutStatus: "failed",
      providerTransferId: "trf_fail_102",
      payoutError: "Bank account IFSC mismatch",
      capturedAt: "2026-12-21T10:00:00.000Z",
      payout_settlements: [],
    },
  ];

  const contracts = [
    { documentId: "ctr-1", club_owner: clubOwners[0] },
  ];

  const userLinks = {
    1: { id: 1, document_id: "gym-1" },
    2: { id: 2, document_id: "gym-2" },
  };

  function matchWhere(record, where = {}) {
    return Object.entries(where).every(([key, val]) => {
      if (key === "$or") {
        return val.some((sub) => matchWhere(record, sub));
      }
      if (key === "$and") {
        return val.every((sub) => matchWhere(record, sub));
      }
      if (val && typeof val === "object" && "$null" in val) {
        return val.$null ? record[key] == null : record[key] != null;
      }
      if (val && typeof val === "object" && "$containsi" in val) {
        return String(record[key] || "")
          .toLowerCase()
          .includes(String(val.$containsi).toLowerCase());
      }
      if (val && typeof val === "object" && "club_owner" in val) {
        return matchWhere(record.gym_contract || {}, val);
      }
      if (val && typeof val === "object" && "gym_contract" in val) {
        return matchWhere(record.gym_membership || {}, val);
      }
      if (val && typeof val === "object" && "documentId" in val) {
        return record[key]?.documentId === val.documentId;
      }
      if (val && typeof val === "object" && "id" in val) {
        return record[key]?.id === val.id;
      }
      if (val && typeof val === "object" && "paymentStatus" in val) {
        return record[key]?.paymentStatus === val.paymentStatus &&
          (!val.gym_contract || matchWhere(record[key], { gym_contract: val.gym_contract }));
      }
      return record[key] === val;
    });
  }

  function getCollection(uid) {
    if (uid.includes("club-owner")) return clubOwners;
    if (uid.includes("gym-contract")) return contracts;
    if (uid.includes("gym-membership")) return memberships;
    if (uid.includes("commission-transaction")) return commissions;
    return [];
  }

  const connection = (tableExpr) => {
    const tableName = String(tableExpr).split(" ")[0];
    if (tableName === "up_users_club_owner_lnk") {
      let userId;
      const chain = {
        join: () => chain,
        where: (_col, val) => {
          userId = val;
          return chain;
        },
        select: () => chain,
        first: async () => userLinks[userId] || null,
      };
      return chain;
    }
    return {
      where: () => ({ select: () => ({ first: async () => null }) }),
    };
  };

  global.strapi = {
    log: {
      info: () => {},
      warn: () => {},
      error: () => {},
    },
    documents: (uid) => ({
      findMany: async ({ filters } = {}) =>
        getCollection(uid).filter((r) => matchWhere(r, filters)),
      findOne: async ({ documentId }) =>
        getCollection(uid).find((r) => r.documentId === documentId) || null,
      update: async ({ documentId, data }) => {
        const list = getCollection(uid);
        const item = list.find((r) => r.documentId === documentId);
        if (!item) return null;
        Object.assign(item, data);
        return item;
      },
    }),
    db: {
      connection,
      transaction: async (cb) => {
        const trx = () => ({});
        trx.raw = () => undefined;
        return cb({ trx });
      },
      query: (uid) => ({
        findOne: async ({ where } = {}) =>
          getCollection(uid).find((r) => matchWhere(r, where)) || null,
        findMany: async ({ where, limit = 100, offset = 0 } = {}) =>
          getCollection(uid)
            .filter((r) => matchWhere(r, where))
            .slice(offset, offset + limit),
        count: async ({ where } = {}) =>
          getCollection(uid).filter((r) => matchWhere(r, where)).length,
      }),
    },
  };

  return { clubOwners, memberships, commissions };
}

let store;
let onboarding;
let razorpayUtils;
let payoutController;
let webhookController;

beforeEach(() => {
  store = createFakeStore();
  onboarding = require("./razorpay-route-onboarding.ts");
  razorpayUtils = require("./razorpay.ts");
  payoutController = require("../api/payout/controllers/payout.ts").default;
  webhookController = require("../api/webhook/controllers/webhook.ts").default;
});

afterEach(() => {
  delete process.env.ENABLE_MOCK_RAZORPAY_ROUTE;
  delete process.env.MOCK_RAZORPAY_ROUTE_STATUS;
  delete global.strapi;
});

test("deriveVerificationState maps all 5 onboarding states accurately", () => {
  assert.equal(
    onboarding.deriveVerificationState({
      owner: { payoutVerificationStatus: "incomplete" },
    }).verificationStatus,
    "incomplete"
  );

  assert.equal(
    onboarding.deriveVerificationState({
      owner: {
        razorpayRouteAccountId: "acc_1",
        razorpayStakeholderId: "sth_1",
        razorpayProductId: "prd_1",
        payoutAccountDetails: { settlements: { accountNumberMasked: "****1234" } },
      },
      account: { id: "acc_1", status: "created", live: false },
      product: { id: "prd_1", activation_status: "under_review", requirements: [] },
    }).verificationStatus,
    "under_review"
  );

  const needsChanges = onboarding.deriveVerificationState({
    owner: {
      razorpayRouteAccountId: "acc_1",
      razorpayStakeholderId: "sth_1",
      razorpayProductId: "prd_1",
      payoutAccountDetails: { settlements: { accountNumberMasked: "****1234" } },
    },
    account: { id: "acc_1", status: "created", live: false },
    product: {
      id: "prd_1",
      activation_status: "needs_clarification",
      requirements: [
        {
          field_reference: "stakeholders.kyc.pan",
          status: "required",
          reason_code: "document_mismatch",
        },
      ],
    },
  });
  assert.equal(needsChanges.verificationStatus, "needs_changes");
  assert.match(needsChanges.requiredAction, /stakeholders\.kyc\.pan/);

  const failed = onboarding.deriveVerificationState({
    owner: {
      razorpayRouteAccountId: "acc_1",
      razorpayStakeholderId: "sth_1",
      razorpayProductId: "prd_1",
      payoutAccountDetails: { settlements: { accountNumberMasked: "****1234" } },
    },
    account: { id: "acc_1", status: "suspended", suspension_reason: "Invalid KYC" },
  });
  assert.equal(failed.verificationStatus, "failed");
  assert.equal(failed.failureReason, "Invalid KYC");

  const ready = onboarding.deriveVerificationState({
    owner: {
      razorpayRouteAccountId: "acc_1",
      razorpayStakeholderId: "sth_1",
      razorpayProductId: "prd_1",
      payoutAccountDetails: { settlements: { accountNumberMasked: "****1234" } },
    },
    account: { id: "acc_1", status: "activated", live: true, hold_funds: false },
    product: { id: "prd_1", activation_status: "activated", requirements: [] },
  });
  assert.equal(ready.verificationStatus, "payout_ready");
  assert.equal(ready.requiredAction, null);
});

test("gym owner can start, resume, and update/resubmit Route onboarding", async () => {
  const calls = [];
  const fakeRazorpay = {
    accounts: {
      create: async (payload) => {
        calls.push({ op: "accounts.create", payload });
        return { id: "acc_gym1", status: "created", live: false };
      },
      edit: async (id, payload) => {
        calls.push({ op: "accounts.edit", id, payload });
        return { id, status: "created", live: false };
      },
      fetch: async (id) => ({ id, status: "created", live: false }),
    },
    stakeholders: {
      create: async (accId, payload) => {
        calls.push({ op: "stakeholders.create", accId, payload });
        return { id: "sth_gym1" };
      },
      edit: async (accId, sthId, payload) => {
        calls.push({ op: "stakeholders.edit", accId, sthId, payload });
        return { id: sthId };
      },
    },
    products: {
      requestProductConfiguration: async (accId, payload) => {
        calls.push({ op: "products.request", accId, payload });
        return { id: "prd_gym1", activation_status: "requested", requirements: [] };
      },
      edit: async (accId, prdId, payload) => {
        calls.push({ op: "products.edit", accId, prdId, payload });
        return { id: prdId, activation_status: "under_review", requirements: [] };
      },
      fetch: async (accId, prdId) => ({
        id: prdId,
        activation_status: "under_review",
        requirements: [],
      }),
    },
  };

  // Step 1: Start with business details only -> incomplete
  const afterStart = await onboarding.startOrResumeRouteOnboarding(
    store.clubOwners[0],
    {
      businessType: "proprietorship",
      pan: "ABCDE1234F",
    },
    { ip: "10.0.0.1", razorpayClient: fakeRazorpay }
  );
  assert.equal(afterStart.razorpayRouteAccountId, "acc_gym1");
  assert.equal(afterStart.payoutVerificationStatus, "incomplete");
  assert.equal(afterStart.payoutAccountDetails.panMasked, "******234F");

  // Step 2: Resume with stakeholder, settlement details & T&C -> under_review
  const afterResume = await onboarding.startOrResumeRouteOnboarding(
    afterStart,
    {
      stakeholder: { pan: "ABCDE1234F" },
      settlements: {
        beneficiaryName: "Aarav Mehta",
        accountNumber: "123456789012",
        ifscCode: "HDFC0001234",
      },
      tncAccepted: true,
    },
    { ip: "10.0.0.1", razorpayClient: fakeRazorpay }
  );
  assert.equal(afterResume.razorpayStakeholderId, "sth_gym1");
  assert.equal(afterResume.razorpayProductId, "prd_gym1");
  assert.equal(afterResume.payoutVerificationStatus, "under_review");
  assert.equal(afterResume.payoutAccountDetails.settlements.accountNumberMasked, "********9012");

  // Step 3: Update and resubmit when details need changes
  afterResume.payoutVerificationStatus = "needs_changes";
  const afterResubmit = await onboarding.startOrResumeRouteOnboarding(
    afterResume,
    {
      settlements: {
        beneficiaryName: "Aarav Mehta",
        accountNumber: "999988887777",
        ifscCode: "HDFC0005678",
      },
    },
    { ip: "10.0.0.1", razorpayClient: fakeRazorpay }
  );
  assert.equal(afterResubmit.payoutVerificationStatus, "under_review");
  assert.equal(afterResubmit.payoutAccountDetails.settlements.ifscCode, "HDFC0005678");
  assert.equal(calls.filter((c) => c.op === "accounts.create").length, 1);
});

test("mock Route provider simulates supported verification states and sync", async () => {
  const input = {
    legalBusinessName: "Iron Peak Fitness",
    businessType: "proprietorship",
    contactName: "Aarav Mehta",
    email: "aarav@ironpeak.in",
    phone: "9876543210",
    registeredAddress: {
      street1: "12 MG Road",
      city: "Bengaluru",
      state: "Karnataka",
      postalCode: "560001",
    },
    stakeholder: {
      name: "Aarav Mehta",
      email: "aarav@ironpeak.in",
      phone: "9876543210",
      pan: "ABCDE1234F",
    },
    settlements: {
      beneficiaryName: "Aarav Mehta",
      accountNumber: "123456789012",
      ifscCode: "HDFC0001234",
    },
    tncAccepted: true,
  };

  for (const [status, expected] of [
    ["under_review", "under_review"],
    ["needs_changes", "needs_changes"],
    ["failed", "failed"],
    ["payout_ready", "payout_ready"],
  ]) {
    store = createFakeStore();
    process.env.ENABLE_MOCK_RAZORPAY_ROUTE = "true";
    process.env.MOCK_RAZORPAY_ROUTE_STATUS = status;

    const updated = await onboarding.startOrResumeRouteOnboarding(
      store.clubOwners[0],
      input
    );
    assert.equal(updated.payoutVerificationStatus, expected);
    assert.match(updated.razorpayRouteAccountId, /^acc_mock[A-Fa-f0-9]+$/);
    assert.equal(updated.razorpayStakeholderId.startsWith("sth_mock"), true);
    assert.equal(updated.razorpayProductId.startsWith("prd_mock"), true);

    const synced = await onboarding.syncRouteOnboardingStatus(updated);
    assert.equal(synced.payoutVerificationStatus, expected);
  }
});

test("mock Route provider is rejected in production and invalid statuses fail explicitly", async () => {
  const originalNodeEnv = process.env.NODE_ENV;
  process.env.ENABLE_MOCK_RAZORPAY_ROUTE = "true";
  process.env.NODE_ENV = "production";
  await assert.rejects(() => onboarding.syncRouteOnboardingStatus({}), (error) => {
    assert.match(error.message, /cannot be enabled in production/);
    assert.equal(error.statusCode, 403);
    return true;
  });
  if (originalNodeEnv === undefined) delete process.env.NODE_ENV;
  else process.env.NODE_ENV = originalNodeEnv;

  process.env.MOCK_RAZORPAY_ROUTE_STATUS = "unknown";
  await assert.rejects(
    () =>
      onboarding.syncRouteOnboardingStatus({
        documentId: "gym-1",
        razorpayRouteAccountId: "acc_mock1",
      }),
    /Invalid MOCK_RAZORPAY_ROUTE_STATUS/
  );
});

test("membership transfer checkout is blocked until gym linked account is payout_ready", async () => {
  for (const status of ["incomplete", "under_review", "needs_changes", "failed"]) {
    await assert.rejects(
      () =>
        razorpayUtils.createMembershipOrder({
          clientDocumentId: "client-1",
          contractDocumentId: "ctr-1",
          planPriceDocumentId: "plan-1",
          idempotencyKey: `key-${status}`,
          duration: "monthly",
          durationMonths: 1,
          customerPrice: 1200,
          commissionMode: "default",
          routeAccountId: "acc_valid123",
          payoutVerificationStatus: status,
          currency: "INR",
          mock: false,
        }),
      /not payout ready/
    );
  }
});

test("Razorpay verification and transfer webhooks keep account and transfer statuses current and separate", async () => {
  const sign = (payload) => {
    const raw = Buffer.from(JSON.stringify(payload), "utf8");
    const sig = crypto
      .createHmac("sha256", process.env.RAZORPAY_WEBHOOK_SECRET)
      .update(raw)
      .digest("hex");
    return { raw, sig };
  };

  store.clubOwners[0].razorpayRouteAccountId = "acc_gym1";
  store.clubOwners[0].razorpayStakeholderId = "sth_gym1";
  store.clubOwners[0].razorpayProductId = "prd_gym1";
  store.clubOwners[0].payoutAccountDetails = {
    settlements: { accountNumberMasked: "****1234" },
  };

  // Verification webhook: account + product activated -> payout_ready
  const verifyPayload = {
    event: "product.route.activated",
    payload: {
      account: { entity: { id: "acc_gym1", status: "activated", live: true, hold_funds: false } },
      product: { entity: { id: "prd_gym1", account_id: "acc_gym1", activation_status: "activated", requirements: [] } },
    },
  };
  const vSigned = sign(verifyPayload);
  const vCtx = createMockContext({
    request: {
      headers: { "x-razorpay-signature": vSigned.sig },
      body: { [Symbol.for("unparsedBody")]: vSigned.raw },
    },
  });
  await webhookController.handle(vCtx);
  assert.equal(vCtx.status, 200);
  assert.equal(store.clubOwners[0].payoutVerificationStatus, "payout_ready");

  // Transfer webhook: transfer.failed updates membership/commission transfer status, NOT account verification status
  const transferPayload = {
    event: "transfer.failed",
    payload: {
      transfer: {
        entity: {
          id: "trf_999",
          notes: { paymentReference: "ref-mem-101" },
          error: { description: "Settlement bank rejected transfer" },
        },
      },
    },
  };
  const tSigned = sign(transferPayload);
  const tCtx = createMockContext({
    request: {
      headers: { "x-razorpay-signature": tSigned.sig },
      body: { [Symbol.for("unparsedBody")]: tSigned.raw },
    },
  });
  await webhookController.handle(tCtx);
  assert.equal(tCtx.status, 200);
  assert.equal(store.memberships[0].transferStatus, "failed");
  assert.equal(store.memberships[0].transferError, "Settlement bank rejected transfer");
  assert.equal(store.commissions[0].payoutStatus, "failed");
  assert.equal(store.commissions[0].payoutError, "Settlement bank rejected transfer");
  assert.equal(store.clubOwners[0].payoutVerificationStatus, "payout_ready");
});

test("owner and admin routes enforce role and gym ownership isolation", async () => {
  // Owner 1 can read own transactions, cannot read Owner 2's transaction, cannot access admin queue
  const owner1OwnTxCtx = createMockContext({
    state: { user: { id: 1, role: { name: "clubowner" } } },
    params: { transactionId: "com-201" },
  });
  await payoutController.ownerTransaction(owner1OwnTxCtx);
  assert.equal(owner1OwnTxCtx.status, 200);
  assert.equal(owner1OwnTxCtx.body.payout.status, "pending");
  assert.equal(owner1OwnTxCtx.body.gym.verificationStatus, "incomplete");

  const owner1OtherTxCtx = createMockContext({
    state: { user: { id: 1, role: { name: "clubowner" } } },
    params: { transactionId: "com-202" },
  });
  await payoutController.ownerTransaction(owner1OtherTxCtx);
  assert.equal(owner1OtherTxCtx.status, 404);

  const ownerAdminQueueCtx = createMockContext({
    state: { user: { id: 1, role: { name: "clubowner" } } },
  });
  await payoutController.adminOnboardingQueue(ownerAdminQueueCtx);
  assert.equal(ownerAdminQueueCtx.status, 403);

  // Admin can view onboarding queue by verification status and open gym payout profile
  const adminQueueCtx = createMockContext({
    state: { user: { id: 99, role: { name: "admin" } } },
    query: { status: "payout_ready" },
  });
  await payoutController.adminOnboardingQueue(adminQueueCtx);
  assert.equal(adminQueueCtx.status, 200);
  assert.equal(adminQueueCtx.body.results.length, 1);
  assert.equal(adminQueueCtx.body.results[0].gymId, "gym-2");
  assert.equal(adminQueueCtx.body.counts.incomplete, 1);
  assert.equal(adminQueueCtx.body.counts.payout_ready, 1);

  const adminProfileCtx = createMockContext({
    state: { user: { id: 99, role: { name: "admin" } } },
    params: { gymId: "gym-1" },
  });
  await payoutController.adminOnboardingProfile(adminProfileCtx);
  assert.equal(adminProfileCtx.status, 200);
  assert.equal(adminProfileCtx.body.data.verificationStatus, "incomplete");
});
