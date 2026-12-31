const INVOICE_UID = "api::membership-invoice.membership-invoice";

async function findExistingInvoice(membershipDocumentId: string, documentType: string) {
  const invoices = await (strapi.documents(INVOICE_UID as any) as any).findMany({
    filters: {
      gym_membership: { documentId: membershipDocumentId },
      documentType,
    },
    limit: 1,
  });
  return invoices?.[0] ?? null;
}

export async function ensureMembershipInvoices(
  membership: any,
  membershipId: string,
  issuedAt: Date,
  amount: number
) {
  if (!membership?.documentId) {
    throw new Error("Cannot issue documents without a membership record.");
  }
  if (!(issuedAt instanceof Date) || Number.isNaN(issuedAt.getTime())) {
    throw new Error("Cannot issue documents without a valid payment date.");
  }
  if (!Number.isFinite(amount) || amount <= 0) {
    throw new Error("Cannot issue documents without a valid payment amount.");
  }

  const owner = membership.gym_contract?.club_owner;
  const client = membership.client_detail;
  const snapshots = [
    {
      documentType: "gym_invoice",
      documentNumber: `GYM-${membershipId}`,
      issuerName: owner?.clubName || owner?.ownerName || "Gym",
      issuerAddress: owner?.clubAddress || null,
      issuerTaxId: membership.gymGstNumberSnapshot || owner?.gstNumber || null,
    },
    {
      documentType: "fitfob_receipt",
      documentNumber: `FITFOB-${membershipId}`,
      issuerName: "Fitfob",
      issuerAddress: null,
      issuerTaxId: null,
    },
  ];

  for (const invoice of snapshots) {
    const existing = await findExistingInvoice(
      membership.documentId,
      invoice.documentType
    );
    if (existing) continue;

    await (strapi.documents(INVOICE_UID as any) as any).create({
      data: {
        ...invoice,
        issuedAt: issuedAt.toISOString(),
        membershipIdSnapshot: membershipId,
        amount,
        gymGstRegistered: Boolean(membership.gymGstRegisteredSnapshot),
        gymGstRate: Number(membership.gymGstRateSnapshot || 0),
        gymGstAmount: Number(membership.gymGstAmountSnapshot || 0),
        gymCgstAmount: Number(membership.gymCgstAmountSnapshot || 0),
        gymSgstAmount: Number(membership.gymSgstAmountSnapshot || 0),
        gymPayoutBeforeGst: Number(membership.gymPayoutBeforeGstSnapshot || 0),
        gymPayout: Number(membership.gymPayoutSnapshot || 0),
        fitfobCommission: Number(membership.commissionAmountSnapshot || 0),
        fitfobGstRate: Number(membership.fitfobGstRateSnapshot ?? 18),
        fitfobGstAmount: Number(membership.fitfobGstAmountSnapshot || 0),
        fitfobCgstAmount: Number(membership.fitfobCgstAmountSnapshot || 0),
        fitfobSgstAmount: Number(membership.fitfobSgstAmountSnapshot || 0),
        fitfobNetEarnings: Number(membership.fitfobNetEarningsSnapshot || 0),
        currency: membership.currency || "INR",
        recipientName: client?.name || null,
        recipientEmail: client?.email || null,
        gym_membership: {
          connect: [{ documentId: membership.documentId }],
        },
      },
    });
  }
}
