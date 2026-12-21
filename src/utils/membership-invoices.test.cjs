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

const { afterEach, test } = require("node:test");
const assert = require("node:assert/strict");
const { ensureMembershipInvoices } = require("./membership-invoices.ts");

afterEach(() => {
  delete global.strapi;
});

test("a paid membership gets one gym invoice and one non-billing Fitfob receipt", async () => {
  const invoices = [];
  global.strapi = {
    documents: () => ({
      findMany: async ({ filters }) =>
        invoices.filter(
          (invoice) =>
            invoice.gym_membership.documentId ===
              filters.gym_membership.documentId &&
            invoice.documentType === filters.documentType
        ),
      create: async ({ data }) => {
        const invoice = {
          ...data,
          documentId: `invoice-${invoices.length + 1}`,
          gym_membership: data.gym_membership.connect[0],
        };
        invoices.push(invoice);
        return invoice;
      },
    }),
  };

  const membership = {
    documentId: "membership-doc",
    currency: "INR",
    client_detail: { name: "Client Name", email: "client@example.test" },
    gym_contract: {
      club_owner: {
        clubName: "Example Gym",
        clubAddress: "1 Test Road",
        gstNumber: "TESTGSTIN",
      },
    },
  };
  const paidAt = new Date("2026-12-17T10:00:00.000Z");

  await ensureMembershipInvoices(membership, "MEM-001", paidAt, 1250);
  await ensureMembershipInvoices(membership, "MEM-001", paidAt, 1250);

  assert.equal(invoices.length, 2);
  const gymInvoice = invoices.find((item) => item.documentType === "gym_invoice");
  const fitfobReceipt = invoices.find((item) => item.documentType === "fitfob_receipt");
  assert.equal(gymInvoice.documentNumber, "GYM-MEM-001");
  assert.equal(gymInvoice.issuerTaxId, "TESTGSTIN");
  assert.equal(gymInvoice.amount, 1250);
  assert.equal(fitfobReceipt.documentNumber, "FITFOB-MEM-001");
  assert.equal(fitfobReceipt.issuerName, "Fitfob");
  assert.equal(fitfobReceipt.amount, 1250);
});

test("invalid payment snapshots cannot issue membership documents", async () => {
  global.strapi = { documents: () => { throw new Error("should not be called"); } };
  await assert.rejects(
    ensureMembershipInvoices(
      { documentId: "membership-doc" },
      "MEM-001",
      new Date("2026-12-17T10:00:00.000Z"),
      0
    ),
    /valid payment amount/
  );
});
