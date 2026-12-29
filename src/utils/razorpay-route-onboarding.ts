function getRazorpayClient(customClient?: any) {
  if (process.env.ENABLE_MOCK_RAZORPAY_ROUTE === "true") {
    if (process.env.NODE_ENV === "production") {
      throw new RouteOnboardingError(
        "Mock Razorpay Route onboarding cannot be enabled in production.",
        403
      );
    }
    if (customClient) return customClient;
    return require("./razorpay-route-mock").mockRazorpayRouteClient;
  }
  if (customClient) return customClient;
  // Lazy import avoids requiring RAZORPAY_KEY_ID at module load time in unrelated tests.
  return require("./razorpay").razorpay;
}

export const CLUB_OWNER_UID = "api::club-owner.club-owner";

export const PAYOUT_VERIFICATION_STATUSES = [
  "incomplete",
  "under_review",
  "needs_changes",
  "failed",
  "payout_ready",
] as const;

export type PayoutVerificationStatus =
  (typeof PAYOUT_VERIFICATION_STATUSES)[number];

export class RouteOnboardingError extends Error {
  statusCode: number;

  constructor(message: string, statusCode = 400) {
    super(message);
    this.name = "RouteOnboardingError";
    this.statusCode = statusCode;
  }
}

export interface OnboardingRequirementItem {
  fieldReference: string | null;
  resolutionUrl: string | null;
  status: string;
  reasonCode: string | null;
  description: string | null;
}

export interface StoredOnboardingDetails {
  legalBusinessName?: string;
  customerFacingBusinessName?: string;
  businessType?: string;
  contactName?: string;
  email?: string;
  phone?: string;
  category?: string;
  subcategory?: string;
  registeredAddress?: {
    street1?: string;
    street2?: string;
    city?: string;
    state?: string;
    postalCode?: string;
    country?: string;
  };
  panMasked?: string;
  gstNumber?: string;
  cin?: string;
  stakeholder?: {
    name?: string;
    email?: string;
    phone?: string;
    panMasked?: string;
    relationship?: {
      director?: boolean;
      executive?: boolean;
    };
    percentageOwnership?: number;
    residentialAddress?: {
      street?: string;
      city?: string;
      state?: string;
      postalCode?: string;
      country?: string;
    };
  };
  settlements?: {
    beneficiaryName?: string;
    accountNumberMasked?: string;
    ifscCode?: string;
  };
  tncAccepted?: boolean;
  tncAcceptedAt?: string;
}

export interface OnboardingInputPayload {
  legalBusinessName?: string;
  customerFacingBusinessName?: string;
  businessType?: string;
  contactName?: string;
  email?: string;
  phone?: string;
  category?: string;
  subcategory?: string;
  registeredAddress?: {
    street1?: string;
    street2?: string;
    city?: string;
    state?: string;
    postalCode?: string;
    country?: string;
  };
  pan?: string;
  gstNumber?: string;
  cin?: string;
  stakeholder?: {
    name?: string;
    email?: string;
    phone?: string;
    pan?: string;
    relationship?: {
      director?: boolean;
      executive?: boolean;
    };
    percentageOwnership?: number;
    residentialAddress?: {
      street?: string;
      city?: string;
      state?: string;
      postalCode?: string;
      country?: string;
    };
  };
  settlements?: {
    beneficiaryName?: string;
    accountNumber?: string;
    ifscCode?: string;
  };
  tncAccepted?: boolean;
}

function cleanString(value: unknown): string | undefined {
  if (typeof value !== "string") return undefined;
  const trimmed = value.trim();
  return trimmed ? trimmed : undefined;
}

export function maskTail(value: string | undefined, visibleCount = 4): string | undefined {
  if (!value) return undefined;
  const cleaned = value.trim();
  if (cleaned.length <= visibleCount) return "*".repeat(cleaned.length);
  return `${"*".repeat(cleaned.length - visibleCount)}${cleaned.slice(-visibleCount)}`;
}

export function isGymPayoutReady(owner: {
  payoutVerificationStatus?: string | null;
  razorpayRouteAccountId?: string | null;
} | null | undefined): boolean {
  if (!owner) return false;
  const accountId = String(owner.razorpayRouteAccountId || "").trim();
  return (
    owner.payoutVerificationStatus === "payout_ready" &&
    /^acc_[A-Za-z0-9]+$/.test(accountId)
  );
}

export function normalizeRequirements(rawRequirements: unknown): OnboardingRequirementItem[] {
  if (!Array.isArray(rawRequirements)) return [];
  return rawRequirements
    .filter((item) => item && typeof item === "object")
    .map((item: any) => ({
      fieldReference: cleanString(item.field_reference ?? item.fieldReference) || null,
      resolutionUrl: cleanString(item.resolution_url ?? item.resolutionUrl) || null,
      status: cleanString(item.status) || "required",
      reasonCode: cleanString(item.reason_code ?? item.reasonCode) || null,
      description: cleanString(item.description ?? item.reason_description) || null,
    }));
}

function formatRequirementSummary(requirements: OnboardingRequirementItem[]): string | null {
  const actionable = requirements.filter(
    (item) => item.status !== "completed" && item.status !== "verified"
  );
  if (actionable.length === 0) return null;
  const labels = actionable.map((item) => {
    if (item.description) return item.description;
    if (item.fieldReference && item.reasonCode) {
      return `${item.fieldReference} (${item.reasonCode})`;
    }
    return item.fieldReference || item.reasonCode || "Additional verification details";
  });
  return `Update required details: ${labels.join(", ")}.`;
}

function getMissingStepsAction(owner: {
  razorpayRouteAccountId?: string | null;
  razorpayStakeholderId?: string | null;
  razorpayProductId?: string | null;
  payoutAccountDetails?: StoredOnboardingDetails | null;
}): string {
  const missing: string[] = [];
  if (!owner.razorpayRouteAccountId) {
    missing.push("create linked business account");
  }
  if (!owner.razorpayStakeholderId) {
    missing.push("submit stakeholder KYC details");
  }
  if (!owner.razorpayProductId) {
    missing.push("request Route product configuration and accept terms");
  } else if (!owner.payoutAccountDetails?.settlements?.accountNumberMasked) {
    missing.push("add bank settlement account details");
  }
  if (missing.length === 0) {
    return "Complete remaining Razorpay Route onboarding steps.";
  }
  return `Complete Route setup: ${missing.join(", ")}.`;
}

export function deriveVerificationState(params: {
  owner: {
    razorpayRouteAccountId?: string | null;
    razorpayStakeholderId?: string | null;
    razorpayProductId?: string | null;
    razorpayAccountStatus?: string | null;
    razorpayProductStatus?: string | null;
    payoutAccountDetails?: StoredOnboardingDetails | null;
    payoutVerificationStatus?: string | null;
    payoutRequiredAction?: string | null;
    payoutFailureReason?: string | null;
    payoutRequirements?: unknown;
  };
  account?: any;
  product?: any;
  event?: string;
}): {
  verificationStatus: PayoutVerificationStatus;
  razorpayAccountStatus: string | null;
  razorpayProductStatus: string | null;
  requiredAction: string | null;
  requirements: OnboardingRequirementItem[];
  failureReason: string | null;
} {
  const { owner, account, product, event } = params;
  const accountId = account?.id || owner.razorpayRouteAccountId || null;
  const stakeholderId = owner.razorpayStakeholderId || null;
  const productId = product?.id || owner.razorpayProductId || null;

  const rawAccountStatus =
    cleanString(account?.status) ||
    cleanString(owner.razorpayAccountStatus) ||
    null;
  const rawProductStatus =
    cleanString(product?.activation_status) ||
    cleanString(owner.razorpayProductStatus) ||
    null;

  const requirements = product?.requirements !== undefined
    ? normalizeRequirements(product.requirements)
    : normalizeRequirements(owner.payoutRequirements);

  const accountStatus = rawAccountStatus?.toLowerCase() || null;
  const productStatus = rawProductStatus?.toLowerCase() || null;
  const eventName = event?.toLowerCase() || "";

  const explicitFailureReason =
    cleanString(account?.suspension_reason) ||
    cleanString(account?.error?.description) ||
    cleanString(product?.rejection_reason) ||
    cleanString(product?.error?.description) ||
    null;

  // Terminal / blocked failure states take precedence
  if (
    accountStatus === "suspended" ||
    accountStatus === "rejected" ||
    accountStatus === "failed" ||
    productStatus === "rejected" ||
    productStatus === "suspended" ||
    productStatus === "failed" ||
    eventName.endsWith(".suspended") ||
    eventName.endsWith(".rejected")
  ) {
    const failureReason =
      explicitFailureReason ||
      owner.payoutFailureReason ||
      "Razorpay Route verification failed or account was suspended.";
    return {
      verificationStatus: "failed",
      razorpayAccountStatus: rawAccountStatus,
      razorpayProductStatus: rawProductStatus,
      requiredAction: "Review the failure reason, update details, and resubmit or contact support.",
      requirements,
      failureReason,
    };
  }

  // Needs changes / clarification
  const actionableRequirements = requirements.filter(
    (item) => item.status !== "completed" && item.status !== "verified"
  );
  if (
    accountStatus === "needs_clarification" ||
    productStatus === "needs_clarification" ||
    eventName.endsWith(".needs_clarification") ||
    actionableRequirements.length > 0
  ) {
    return {
      verificationStatus: "needs_changes",
      razorpayAccountStatus: rawAccountStatus,
      razorpayProductStatus: rawProductStatus,
      requiredAction:
        formatRequirementSummary(requirements) ||
        owner.payoutRequiredAction ||
        "Update and resubmit the requested verification details.",
      requirements,
      failureReason: null,
    };
  }

  // Incomplete if core Route onboarding pieces or bank settlement details are missing
  const hasSettlementDetails = Boolean(
    product?.active_configuration?.settlements?.account_number ||
      owner.payoutAccountDetails?.settlements?.accountNumberMasked
  );

  if (!accountId || !stakeholderId || !productId || !hasSettlementDetails) {
    return {
      verificationStatus: "incomplete",
      razorpayAccountStatus: rawAccountStatus,
      razorpayProductStatus: rawProductStatus,
      requiredAction: getMissingStepsAction({
        razorpayRouteAccountId: accountId,
        razorpayStakeholderId: stakeholderId,
        razorpayProductId: productId,
        payoutAccountDetails: owner.payoutAccountDetails,
      }),
      requirements,
      failureReason: null,
    };
  }

  // Payout ready when product is activated and account is not held/inactive
  const isAccountActive =
    account?.live === true ||
    accountStatus === "activated" ||
    (!accountStatus && eventName === "account.activated");
  const isProductActive =
    productStatus === "activated" ||
    eventName === "product.route.activated" ||
    eventName === "product.payment_gateway.activated";
  const isHoldFunds = account?.hold_funds === true;

  if (isProductActive && isAccountActive && !isHoldFunds) {
    return {
      verificationStatus: "payout_ready",
      razorpayAccountStatus: rawAccountStatus || "activated",
      razorpayProductStatus: rawProductStatus || "activated",
      requiredAction: null,
      requirements: [],
      failureReason: null,
    };
  }

  if (isHoldFunds || eventName === "account.funds_hold") {
    return {
      verificationStatus: "needs_changes",
      razorpayAccountStatus: rawAccountStatus,
      razorpayProductStatus: rawProductStatus,
      requiredAction: "Funds are currently on hold by Razorpay. Contact support or resolve account requirements.",
      requirements,
      failureReason: null,
    };
  }

  // Otherwise submitted and awaiting Razorpay review
  return {
    verificationStatus: "under_review",
    razorpayAccountStatus: rawAccountStatus,
    razorpayProductStatus: rawProductStatus || "under_review",
    requiredAction: null,
    requirements,
    failureReason: null,
  };
}

function mergeOnboardingDetails(
  owner: any,
  input: OnboardingInputPayload
): StoredOnboardingDetails {
  const existing: StoredOnboardingDetails = owner.payoutAccountDetails || {};
  const pan = cleanString(input.pan);
  const stakeholderPan = cleanString(input.stakeholder?.pan);
  const accountNumber = cleanString(input.settlements?.accountNumber);

  return {
    legalBusinessName:
      cleanString(input.legalBusinessName) ??
      existing.legalBusinessName ??
      cleanString(owner.clubName),
    customerFacingBusinessName:
      cleanString(input.customerFacingBusinessName) ??
      existing.customerFacingBusinessName ??
      cleanString(owner.clubName),
    businessType: cleanString(input.businessType) ?? existing.businessType,
    contactName:
      cleanString(input.contactName) ??
      existing.contactName ??
      cleanString(owner.ownerName),
    email:
      cleanString(input.email) ??
      existing.email ??
      cleanString(owner.email),
    phone:
      cleanString(input.phone) ??
      existing.phone ??
      cleanString(owner.phoneNumber),
    category: cleanString(input.category) ?? existing.category ?? "healthcare",
    subcategory:
      cleanString(input.subcategory) ??
      existing.subcategory ??
      "fitness_and_wellness",
    registeredAddress: {
      street1:
        cleanString(input.registeredAddress?.street1) ??
        existing.registeredAddress?.street1 ??
        cleanString(owner.clubAddress),
      street2:
        cleanString(input.registeredAddress?.street2) ??
        existing.registeredAddress?.street2,
      city:
        cleanString(input.registeredAddress?.city) ??
        existing.registeredAddress?.city ??
        cleanString(owner.city),
      state:
        cleanString(input.registeredAddress?.state) ??
        existing.registeredAddress?.state ??
        cleanString(owner.state),
      postalCode:
        cleanString(input.registeredAddress?.postalCode) ??
        existing.registeredAddress?.postalCode ??
        cleanString(owner.pincode),
      country:
        cleanString(input.registeredAddress?.country) ??
        existing.registeredAddress?.country ??
        "IN",
    },
    panMasked: pan ? maskTail(pan.toUpperCase(), 4) : existing.panMasked,
    gstNumber:
      cleanString(input.gstNumber) ??
      existing.gstNumber ??
      cleanString(owner.gstNumber),
    cin: cleanString(input.cin) ?? existing.cin,
    stakeholder: {
      name:
        cleanString(input.stakeholder?.name) ??
        existing.stakeholder?.name ??
        cleanString(owner.ownerName),
      email:
        cleanString(input.stakeholder?.email) ??
        existing.stakeholder?.email ??
        cleanString(owner.email),
      phone:
        cleanString(input.stakeholder?.phone) ??
        existing.stakeholder?.phone ??
        cleanString(owner.phoneNumber),
      panMasked: stakeholderPan
        ? maskTail(stakeholderPan.toUpperCase(), 4)
        : existing.stakeholder?.panMasked,
      relationship: {
        director:
          input.stakeholder?.relationship?.director ??
          existing.stakeholder?.relationship?.director ??
          true,
        executive:
          input.stakeholder?.relationship?.executive ??
          existing.stakeholder?.relationship?.executive ??
          true,
      },
      percentageOwnership:
        input.stakeholder?.percentageOwnership ??
        existing.stakeholder?.percentageOwnership ??
        100,
      residentialAddress: {
        street:
          cleanString(input.stakeholder?.residentialAddress?.street) ??
          existing.stakeholder?.residentialAddress?.street ??
          cleanString(owner.clubAddress),
        city:
          cleanString(input.stakeholder?.residentialAddress?.city) ??
          existing.stakeholder?.residentialAddress?.city ??
          cleanString(owner.city),
        state:
          cleanString(input.stakeholder?.residentialAddress?.state) ??
          existing.stakeholder?.residentialAddress?.state ??
          cleanString(owner.state),
        postalCode:
          cleanString(input.stakeholder?.residentialAddress?.postalCode) ??
          existing.stakeholder?.residentialAddress?.postalCode ??
          cleanString(owner.pincode),
        country:
          cleanString(input.stakeholder?.residentialAddress?.country) ??
          existing.stakeholder?.residentialAddress?.country ??
          "IN",
      },
    },
    settlements: {
      beneficiaryName:
        cleanString(input.settlements?.beneficiaryName) ??
        existing.settlements?.beneficiaryName ??
        cleanString(owner.ownerName),
      accountNumberMasked: accountNumber
        ? maskTail(accountNumber, 4)
        : existing.settlements?.accountNumberMasked,
      ifscCode:
        cleanString(input.settlements?.ifscCode)?.toUpperCase() ??
        existing.settlements?.ifscCode,
    },
    tncAccepted: input.tncAccepted ?? existing.tncAccepted ?? false,
    tncAcceptedAt:
      input.tncAccepted && !existing.tncAcceptedAt
        ? new Date().toISOString()
        : existing.tncAcceptedAt,
  };
}

function extractRazorpayErrorMessage(error: any, fallback: string): string {
  return (
    error?.error?.description ||
    error?.description ||
    error?.message ||
    fallback
  );
}

function buildAccountCreatePayload(
  owner: any,
  details: StoredOnboardingDetails,
  input: OnboardingInputPayload
) {
  const email = details.email;
  const phone = details.phone;
  const legalBusinessName = details.legalBusinessName;
  const businessType = details.businessType;
  const contactName = details.contactName;

  if (!email || !phone || !legalBusinessName || !businessType || !contactName) {
    throw new RouteOnboardingError(
      "Business email, phone, legalBusinessName, businessType, and contactName are required to create a Razorpay Route account."
    );
  }

  const addr = details.registeredAddress || {};
  if (!addr.street1 || !addr.city || !addr.state || !addr.postalCode) {
    throw new RouteOnboardingError(
      "Registered business address (street1, city, state, postalCode) is required."
    );
  }

  const pan = cleanString(input.pan)?.toUpperCase();
  const gst = cleanString(input.gstNumber)?.toUpperCase() || details.gstNumber;
  const cin = cleanString(input.cin)?.toUpperCase() || details.cin;

  return {
    email,
    phone,
    type: "route",
    reference_id: owner.documentId || owner.clubId,
    business_type: businessType,
    legal_business_name: legalBusinessName,
    customer_facing_business_name:
      details.customerFacingBusinessName || legalBusinessName,
    contact_name: contactName,
    profile: {
      category: details.category || "healthcare",
      subcategory: details.subcategory || "fitness_and_wellness",
      addresses: {
        registered: {
          street1: addr.street1,
          ...(addr.street2 ? { street2: addr.street2 } : {}),
          city: addr.city,
          state: addr.state,
          postal_code: addr.postalCode,
          country: addr.country || "IN",
        },
      },
    },
    ...(pan || gst || cin
      ? {
          legal_info: {
            ...(pan ? { pan } : {}),
            ...(gst ? { gst } : {}),
            ...(cin ? { cin } : {}),
          },
        }
      : {}),
  };
}

function buildAccountUpdatePayload(
  details: StoredOnboardingDetails,
  input: OnboardingInputPayload
) {
  const payload: Record<string, any> = {};
  if (input.legalBusinessName) payload.legal_business_name = details.legalBusinessName;
  if (input.customerFacingBusinessName) {
    payload.customer_facing_business_name = details.customerFacingBusinessName;
  }
  if (input.contactName) payload.contact_name = details.contactName;
  if (input.phone) payload.phone = details.phone;

  if (input.registeredAddress || input.category || input.subcategory) {
    const addr = details.registeredAddress || {};
    payload.profile = {
      ...(details.category ? { category: details.category } : {}),
      ...(details.subcategory ? { subcategory: details.subcategory } : {}),
      ...(input.registeredAddress && addr.street1 && addr.city && addr.state && addr.postalCode
        ? {
            addresses: {
              registered: {
                street1: addr.street1,
                ...(addr.street2 ? { street2: addr.street2 } : {}),
                city: addr.city,
                state: addr.state,
                postal_code: addr.postalCode,
                country: addr.country || "IN",
              },
            },
          }
        : {}),
    };
  }

  const pan = cleanString(input.pan)?.toUpperCase();
  const gst = cleanString(input.gstNumber)?.toUpperCase();
  const cin = cleanString(input.cin)?.toUpperCase();
  if (pan || gst || cin) {
    payload.legal_info = {
      ...(pan ? { pan } : {}),
      ...(gst ? { gst } : {}),
      ...(cin ? { cin } : {}),
    };
  }

  return payload;
}

function hasStakeholderCreateInput(
  details: StoredOnboardingDetails,
  input: OnboardingInputPayload
): boolean {
  return Boolean(
    cleanString(input.stakeholder?.pan) &&
      details.stakeholder?.name &&
      details.stakeholder?.email &&
      details.stakeholder?.phone
  );
}

function buildStakeholderCreatePayload(
  details: StoredOnboardingDetails,
  input: OnboardingInputPayload
) {
  const st = details.stakeholder || {};
  const pan = cleanString(input.stakeholder?.pan)?.toUpperCase();
  if (!pan || !st.name || !st.email || !st.phone) {
    throw new RouteOnboardingError(
      "Stakeholder name, email, phone, and PAN are required."
    );
  }

  const resAddr = st.residentialAddress || {};
  return {
    name: st.name,
    email: st.email,
    phone: {
      primary: st.phone,
    },
    relationship: {
      director: st.relationship?.director ?? true,
      executive: st.relationship?.executive ?? true,
    },
    kyc: {
      pan,
    },
    percentage_ownership: st.percentageOwnership ?? 100,
    ...(resAddr.street && resAddr.city && resAddr.state && resAddr.postalCode
      ? {
          addresses: {
            residential: {
              street: resAddr.street,
              city: resAddr.city,
              state: resAddr.state,
              postal_code: resAddr.postalCode,
              country: resAddr.country || "IN",
            },
          },
        }
      : {}),
  };
}

function buildStakeholderUpdatePayload(
  details: StoredOnboardingDetails,
  input: OnboardingInputPayload
) {
  const st = details.stakeholder || {};
  const payload: Record<string, any> = {};
  if (input.stakeholder?.name) payload.name = st.name;
  if (input.stakeholder?.phone) payload.phone = { primary: st.phone };
  if (input.stakeholder?.relationship) payload.relationship = st.relationship;
  if (input.stakeholder?.percentageOwnership !== undefined) {
    payload.percentage_ownership = st.percentageOwnership;
  }
  const pan = cleanString(input.stakeholder?.pan)?.toUpperCase();
  if (pan) payload.kyc = { pan };
  if (input.stakeholder?.residentialAddress) {
    const resAddr = st.residentialAddress || {};
    if (resAddr.street && resAddr.city && resAddr.state && resAddr.postalCode) {
      payload.addresses = {
        residential: {
          street: resAddr.street,
          city: resAddr.city,
          state: resAddr.state,
          postal_code: resAddr.postalCode,
          country: resAddr.country || "IN",
        },
      };
    }
  }
  return payload;
}

export async function startOrResumeRouteOnboarding(
  owner: any,
  input: OnboardingInputPayload,
  options: {
    ip?: string;
    razorpayClient?: any;
  } = {}
) {
  const client = getRazorpayClient(options.razorpayClient);
  const nowIso = new Date().toISOString();
  const details = mergeOnboardingDetails(owner, input);
  const productName = process.env.RAZORPAY_ROUTE_PRODUCT_NAME || "route";
  const clientIp = options.ip || "127.0.0.1";

  let accountId: string | null = owner.razorpayRouteAccountId || null;
  let stakeholderId: string | null = owner.razorpayStakeholderId || null;
  let productId: string | null = owner.razorpayProductId || null;
  let accountEntity: any = null;
  let productEntity: any = null;

  // Step 1: Linked Account
  if (!accountId) {
    const createPayload = buildAccountCreatePayload(owner, details, input);
    try {
      accountEntity = await client.accounts.create(createPayload);
      accountId = accountEntity.id;
    } catch (error: any) {
      throw new RouteOnboardingError(
        extractRazorpayErrorMessage(error, "Unable to create Razorpay Route account."),
        502
      );
    }
  } else {
    const updatePayload = buildAccountUpdatePayload(details, input);
    try {
      if (Object.keys(updatePayload).length > 0) {
        accountEntity = await client.accounts.edit(accountId, updatePayload);
      } else {
        accountEntity = await client.accounts.fetch(accountId);
      }
    } catch (error: any) {
      throw new RouteOnboardingError(
        extractRazorpayErrorMessage(error, "Unable to update Razorpay Route account."),
        502
      );
    }
  }

  // Step 2: Stakeholder
  if (accountId) {
    if (!stakeholderId && hasStakeholderCreateInput(details, input)) {
      try {
        const stakeholder = await client.stakeholders.create(
          accountId,
          buildStakeholderCreatePayload(details, input)
        );
        stakeholderId = stakeholder.id;
      } catch (error: any) {
        throw new RouteOnboardingError(
          extractRazorpayErrorMessage(error, "Unable to create Razorpay stakeholder."),
          502
        );
      }
    } else if (stakeholderId && input.stakeholder) {
      const updatePayload = buildStakeholderUpdatePayload(details, input);
      if (Object.keys(updatePayload).length > 0) {
        try {
          await client.stakeholders.edit(accountId, stakeholderId, updatePayload);
        } catch (error: any) {
          throw new RouteOnboardingError(
            extractRazorpayErrorMessage(error, "Unable to update Razorpay stakeholder."),
            502
          );
        }
      }
    }
  }

  // Step 3: Product configuration & bank settlement details
  const hasSettlementInput = Boolean(
    cleanString(input.settlements?.accountNumber) &&
      cleanString(input.settlements?.ifscCode) &&
      details.settlements?.beneficiaryName
  );
  const tncAccepted = Boolean(input.tncAccepted ?? details.tncAccepted);

  if (accountId) {
    if (!productId && (tncAccepted || hasSettlementInput)) {
      try {
        productEntity = await client.products.requestProductConfiguration(
          accountId,
          {
            product_name: productName,
            ...(tncAccepted ? { tnc_accepted: true, ip: clientIp } : {}),
          }
        );
        productId = productEntity.id;
      } catch (error: any) {
        throw new RouteOnboardingError(
          extractRazorpayErrorMessage(error, "Unable to request Razorpay Route product configuration."),
          502
        );
      }
    }

    if (productId && (hasSettlementInput || input.tncAccepted)) {
      const productUpdate: Record<string, any> = {};
      if (hasSettlementInput) {
        productUpdate.settlements = {
          account_number: cleanString(input.settlements?.accountNumber),
          ifsc_code: cleanString(input.settlements?.ifscCode)?.toUpperCase(),
          beneficiary_name: details.settlements?.beneficiaryName,
        };
      }
      if (input.tncAccepted) {
        productUpdate.tnc_accepted = true;
        productUpdate.ip = clientIp;
      }
      try {
        productEntity = await client.products.edit(
          accountId,
          productId,
          productUpdate
        );
      } catch (error: any) {
        throw new RouteOnboardingError(
          extractRazorpayErrorMessage(error, "Unable to update Razorpay Route settlement settings."),
          502
        );
      }
    } else if (productId && !productEntity) {
      try {
        productEntity = await client.products.fetch(accountId, productId);
      } catch (error: any) {
        throw new RouteOnboardingError(
          extractRazorpayErrorMessage(error, "Unable to fetch Razorpay Route product status."),
          502
        );
      }
    }
  }

  const derived = deriveVerificationState({
    owner: {
      ...owner,
      razorpayRouteAccountId: accountId,
      razorpayStakeholderId: stakeholderId,
      razorpayProductId: productId,
      payoutAccountDetails: details,
    },
    account: accountEntity,
    product: productEntity,
  });

  const updateData: Record<string, any> = {
    razorpayRouteAccountId: accountId,
    razorpayStakeholderId: stakeholderId,
    razorpayProductId: productId,
    payoutVerificationStatus: derived.verificationStatus,
    razorpayAccountStatus: derived.razorpayAccountStatus,
    razorpayProductStatus: derived.razorpayProductStatus,
    payoutRequiredAction: derived.requiredAction,
    payoutRequirements: derived.requirements,
    payoutFailureReason: derived.failureReason,
    payoutAccountDetails: details,
    payoutOnboardingStartedAt: owner.payoutOnboardingStartedAt || nowIso,
    payoutLastSyncedAt: nowIso,
  };

  if (
    derived.verificationStatus !== "incomplete" &&
    !owner.payoutSubmittedAt
  ) {
    updateData.payoutSubmittedAt = nowIso;
  }
  if (
    derived.verificationStatus === "payout_ready" &&
    !owner.payoutVerifiedAt
  ) {
    updateData.payoutVerifiedAt = nowIso;
  }

  const updated = await (strapi.documents(CLUB_OWNER_UID as any) as any).update({
    documentId: owner.documentId,
    data: updateData,
  });

  return updated;
}

export async function syncRouteOnboardingStatus(
  owner: any,
  options: { razorpayClient?: any } = {}
) {
  const client = getRazorpayClient(options.razorpayClient);
  const nowIso = new Date().toISOString();

  if (!owner.razorpayRouteAccountId) {
    const derived = deriveVerificationState({ owner });
    return (strapi.documents(CLUB_OWNER_UID as any) as any).update({
      documentId: owner.documentId,
      data: {
        payoutVerificationStatus: derived.verificationStatus,
        payoutRequiredAction: derived.requiredAction,
        payoutRequirements: derived.requirements,
        payoutFailureReason: derived.failureReason,
        payoutLastSyncedAt: nowIso,
      },
    });
  }

  let accountEntity: any = null;
  let productEntity: any = null;

  try {
    accountEntity = await client.accounts.fetch(owner.razorpayRouteAccountId);
    if (owner.razorpayProductId) {
      productEntity = await client.products.fetch(
        owner.razorpayRouteAccountId,
        owner.razorpayProductId
      );
    }
  } catch (error: any) {
    throw new RouteOnboardingError(
      extractRazorpayErrorMessage(error, "Unable to sync Razorpay Route verification status."),
      502
    );
  }

  const derived = deriveVerificationState({
    owner,
    account: accountEntity,
    product: productEntity,
  });

  return (strapi.documents(CLUB_OWNER_UID as any) as any).update({
    documentId: owner.documentId,
    data: {
      payoutVerificationStatus: derived.verificationStatus,
      razorpayAccountStatus: derived.razorpayAccountStatus,
      razorpayProductStatus: derived.razorpayProductStatus,
      payoutRequiredAction: derived.requiredAction,
      payoutRequirements: derived.requirements,
      payoutFailureReason: derived.failureReason,
      payoutLastSyncedAt: nowIso,
      ...(derived.verificationStatus === "payout_ready" && !owner.payoutVerifiedAt
        ? { payoutVerifiedAt: nowIso }
        : {}),
    },
  });
}

export async function applyRazorpayVerificationWebhook(params: {
  event: string;
  account?: any;
  product?: any;
}) {
  const { event, account, product } = params;
  const accountId = cleanString(account?.id) || cleanString(product?.account_id);
  if (!accountId) {
    return { matched: false, reason: "Missing Razorpay account ID." };
  }

  const owner = await strapi.db.query(CLUB_OWNER_UID).findOne({
    where: { razorpayRouteAccountId: accountId },
  });

  if (!owner?.documentId) {
    return { matched: false, accountId, reason: "No matching gym owner found." };
  }

  const nowIso = new Date().toISOString();
  const derived = deriveVerificationState({
    owner,
    account,
    product,
    event,
  });

  const updated = await (strapi.documents(CLUB_OWNER_UID as any) as any).update({
    documentId: owner.documentId,
    data: {
      ...(product?.id && !owner.razorpayProductId
        ? { razorpayProductId: product.id }
        : {}),
      payoutVerificationStatus: derived.verificationStatus,
      razorpayAccountStatus: derived.razorpayAccountStatus,
      razorpayProductStatus: derived.razorpayProductStatus,
      payoutRequiredAction: derived.requiredAction,
      payoutRequirements: derived.requirements,
      payoutFailureReason: derived.failureReason,
      payoutLastSyncedAt: nowIso,
      ...(derived.verificationStatus === "payout_ready" && !owner.payoutVerifiedAt
        ? { payoutVerifiedAt: nowIso }
        : {}),
    },
  });

  return {
    matched: true,
    accountId,
    gymDocumentId: updated.documentId,
    verificationStatus: derived.verificationStatus,
  };
}

export function formatOnboardingProfile(owner: any, includeAdminFields = false) {
  const verificationStatus: PayoutVerificationStatus =
    PAYOUT_VERIFICATION_STATUSES.includes(owner.payoutVerificationStatus)
      ? owner.payoutVerificationStatus
      : "incomplete";

  const details: StoredOnboardingDetails = owner.payoutAccountDetails || {};
  const base = {
    gym: {
      id: owner.documentId,
      clubId: owner.clubId || null,
      clubName: owner.clubName || null,
      ownerName: owner.ownerName || null,
      email: owner.email || null,
      phoneNumber: owner.phoneNumber || null,
      city: owner.city || null,
      state: owner.state || null,
      gstNumber: owner.gstNumber || null,
    },
    verificationStatus,
    payoutReady: isGymPayoutReady(owner),
    requiredAction: owner.payoutRequiredAction || null,
    requirements: normalizeRequirements(owner.payoutRequirements),
    failureReason: owner.payoutFailureReason || null,
    steps: {
      accountCreated: Boolean(owner.razorpayRouteAccountId),
      stakeholderCreated: Boolean(owner.razorpayStakeholderId),
      productRequested: Boolean(owner.razorpayProductId),
      bankDetailsConfigured: Boolean(details.settlements?.accountNumberMasked),
      tncAccepted: Boolean(details.tncAccepted),
    },
    razorpay: {
      accountId: owner.razorpayRouteAccountId || null,
      stakeholderId: owner.razorpayStakeholderId || null,
      productId: owner.razorpayProductId || null,
      accountStatus: owner.razorpayAccountStatus || null,
      productStatus: owner.razorpayProductStatus || null,
    },
    details,
    timestamps: {
      onboardingStartedAt: owner.payoutOnboardingStartedAt || null,
      submittedAt: owner.payoutSubmittedAt || null,
      verifiedAt: owner.payoutVerifiedAt || null,
      lastSyncedAt: owner.payoutLastSyncedAt || null,
    },
  };

  if (includeAdminFields) {
    return {
      ...base,
      adminNotes: owner.payoutAdminNotes || null,
    };
  }

  return base;
}

export function formatAdminOnboardingQueueItem(owner: any) {
  const verificationStatus: PayoutVerificationStatus =
    PAYOUT_VERIFICATION_STATUSES.includes(owner.payoutVerificationStatus)
      ? owner.payoutVerificationStatus
      : "incomplete";

  return {
    gymId: owner.documentId,
    clubId: owner.clubId || null,
    clubName: owner.clubName || null,
    ownerName: owner.ownerName || null,
    email: owner.email || null,
    phoneNumber: owner.phoneNumber || null,
    city: owner.city || null,
    state: owner.state || null,
    verificationStatus,
    payoutReady: isGymPayoutReady(owner),
    requiredAction: owner.payoutRequiredAction || null,
    failureReason: owner.payoutFailureReason || null,
    razorpayRouteAccountId: owner.razorpayRouteAccountId || null,
    razorpayAccountStatus: owner.razorpayAccountStatus || null,
    razorpayProductStatus: owner.razorpayProductStatus || null,
    onboardingStartedAt: owner.payoutOnboardingStartedAt || null,
    submittedAt: owner.payoutSubmittedAt || null,
    verifiedAt: owner.payoutVerifiedAt || null,
    lastSyncedAt: owner.payoutLastSyncedAt || null,
  };
}
