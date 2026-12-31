import crypto from "node:crypto";

type MockVerificationStatus =
  | "under_review"
  | "needs_changes"
  | "failed"
  | "payout_ready";

const supportedStatuses: MockVerificationStatus[] = [
  "under_review",
  "needs_changes",
  "failed",
  "payout_ready",
];

function getVerificationStatus(): MockVerificationStatus {
  const configured = process.env.MOCK_RAZORPAY_ROUTE_STATUS || "under_review";
  if (!supportedStatuses.includes(configured as MockVerificationStatus)) {
    throw new Error(
      `Invalid MOCK_RAZORPAY_ROUTE_STATUS "${configured}". Expected one of: ${supportedStatuses.join(", ")}.`
    );
  }
  return configured as MockVerificationStatus;
}

function mockId(prefix: string, value: string): string {
  const hash = crypto.createHash("sha256").update(value).digest("hex").slice(0, 20);
  return `${prefix}_mock${hash}`;
}

function accountEntity(id: string) {
  const status = getVerificationStatus();
  if (status === "failed") {
    return {
      id,
      status: "suspended",
      live: false,
      suspension_reason: "Simulated verification failure.",
    };
  }
  if (status === "payout_ready") {
    return { id, status: "activated", live: true, hold_funds: false };
  }
  return { id, status: "created", live: false };
}

function productEntity(id: string) {
  const status = getVerificationStatus();
  if (status === "needs_changes") {
    return {
      id,
      activation_status: "needs_clarification",
      requirements: [
        {
          field_reference: "stakeholders.kyc.pan",
          status: "required",
          reason_code: "document_mismatch",
          description: "Mock review: please update the stakeholder PAN details.",
        },
      ],
    };
  }
  if (status === "failed") {
    return {
      id,
      activation_status: "rejected",
      rejection_reason: "Simulated verification failure.",
      requirements: [],
    };
  }
  return {
    id,
    activation_status: status === "payout_ready" ? "activated" : "under_review",
    requirements: [],
  };
}

export const mockRazorpayRouteClient = {
  accounts: {
    async create(payload: { reference_id?: string }) {
      return accountEntity(mockId("acc", payload.reference_id || "demo"));
    },
    async edit(id: string) {
      return accountEntity(id);
    },
    async fetch(id: string) {
      return accountEntity(id);
    },
  },
  stakeholders: {
    async create(accountId: string) {
      return { id: mockId("sth", accountId) };
    },
    async edit(_accountId: string, stakeholderId: string) {
      return { id: stakeholderId };
    },
  },
  products: {
    async requestProductConfiguration(accountId: string) {
      return productEntity(mockId("prd", accountId));
    },
    async edit(_accountId: string, productId: string) {
      return productEntity(productId);
    },
    async fetch(_accountId: string, productId: string) {
      return productEntity(productId);
    },
  },
};
