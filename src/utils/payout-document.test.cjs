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

const { test } = require("node:test");
const assert = require("node:assert/strict");
const { PDFParse } = require("pdf-parse");
const { renderDocument } = require("../api/payout/controllers/payout.ts");

async function extractText(documentType) {
  const buffer = await renderDocument({
    documentType,
    documentNumber: "TEST-MEM-001",
    issuedAt: "2026-12-17T00:00:00.000Z",
    membershipIdSnapshot: "MEM-001",
    amount: 1250,
    currency: "INR",
    issuerName: "Example Gym",
    issuerAddress: "1 Test Road",
    issuerTaxId: "TESTGSTIN",
    recipientName: "Test Client",
    recipientEmail: "client@example.test",
  });
  const parser = new PDFParse({ data: buffer });
  try {
    const result = await parser.getText();
    return result.text;
  } finally {
    await parser.destroy();
  }
}

test("gym invoice PDF contains its saved transaction and issuer details", async () => {
  const text = await extractText("gym_invoice");
  assert.match(text, /GYM MEMBERSHIP INVOICE/);
  assert.match(text, /TEST-MEM-001/);
  assert.match(text, /Example Gym/);
  assert.match(text, /INR 1250\.00/);
});

test("Fitfob receipt confirms payment without presenting a second charge", async () => {
  const text = await extractText("fitfob_receipt");
  assert.match(text, /FITFOB PAYMENT RECEIPT/);
  assert.match(text, /This receipt confirms payment/);
  assert.match(text, /It is not an additional charge/);
});
