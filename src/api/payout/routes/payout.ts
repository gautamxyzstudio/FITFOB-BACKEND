export default {
  routes: [
    {
      method: "GET",
      path: "/client/payout/memberships/:membershipId",
      handler: "payout.clientPurchase",
      config: { auth: {} },
    },
    {
      method: "GET",
      path: "/client/payout/invoices/:invoiceId/download",
      handler: "payout.downloadInvoice",
      config: { auth: {} },
    },
    {
      method: "GET",
      path: "/club-owner/payouts/summary",
      handler: "payout.ownerSummary",
      config: { auth: {} },
    },
    {
      method: "GET",
      path: "/club-owner/payouts/transactions",
      handler: "payout.ownerTransactions",
      config: { auth: {} },
    },
    {
      method: "GET",
      path: "/club-owner/payouts/transactions/:transactionId",
      handler: "payout.ownerTransaction",
      config: { auth: {} },
    },
    {
      method: "GET",
      path: "/admin/payouts/summary",
      handler: "payout.adminSummary",
      config: { auth: {} },
    },
    {
      method: "GET",
      path: "/admin/payouts/transactions",
      handler: "payout.adminTransactions",
      config: { auth: {} },
    },
    {
      method: "GET",
      path: "/admin/payouts/transactions/:transactionId",
      handler: "payout.adminTransaction",
      config: { auth: {} },
    },
    {
      method: "POST",
      path: "/admin/payouts/settlements",
      handler: "payout.recordSettlement",
      config: { auth: {} },
    },
  ],
};
