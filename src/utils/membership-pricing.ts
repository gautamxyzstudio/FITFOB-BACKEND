export const FREE_PROMO_USER_LIMIT = 2;
export const DEFAULT_COMMISSION_RATE_DENOMINATOR = 6;
export const DEFAULT_COMMISSION_RATE_PERCENT = 100 / 6;

export function calculateDefaultCommissionPaise(
  customerPricePaise: number
) {
  if (!Number.isSafeInteger(customerPricePaise) || customerPricePaise < 0) {
    throw new Error("Invalid customer price.");
  }

  return Math.round(
    customerPricePaise /
      DEFAULT_COMMISSION_RATE_DENOMINATOR
  );
}

export function calculateDefaultCommission(customerPrice: number) {
  const customerPricePaise = Math.round(customerPrice * 100);
  return Number(
    (calculateDefaultCommissionPaise(customerPricePaise) / 100).toFixed(2)
  );
}
