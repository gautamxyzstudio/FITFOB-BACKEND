export type MembershipTaxBreakdown = {
  gymGstRegistered: boolean;
  gymGstRate: number;
  gymGstAmount: number;
  gymCgstAmount: number;
  gymSgstAmount: number;
  gymPayoutBeforeGst: number;
  gymPayout: number;
  fitfobGstRate: number;
  fitfobGstAmount: number;
  fitfobCgstAmount: number;
  fitfobSgstAmount: number;
  fitfobNetEarnings: number;
};

function roundPaise(value: number) {
  return Math.round(value);
}

/**
 * Applies the membership checkout tax policy: an unregistered gym has 5% of
 * its pre-tax payout withheld and recorded as GST payable; Fitfob records 18%
 * GST against its commission. This records tax amounts, it does not remit them.
 */
export function calculateMembershipTaxBreakdown(input: {
  gymPayoutBeforeGstPaise: number;
  fitfobCommissionPaise: number;
  gymGstRegistered: boolean;
}): MembershipTaxBreakdown {
  const { gymPayoutBeforeGstPaise, fitfobCommissionPaise, gymGstRegistered } = input;
  if (
    !Number.isSafeInteger(gymPayoutBeforeGstPaise) || gymPayoutBeforeGstPaise < 0 ||
    !Number.isSafeInteger(fitfobCommissionPaise) || fitfobCommissionPaise < 0
  ) throw new Error("Invalid membership tax base amount.");

  const gymGstRate = gymGstRegistered ? 0 : 5;
  const gymGstAmountPaise = roundPaise(gymPayoutBeforeGstPaise * gymGstRate / 100);
  const fitfobGstAmountPaise = roundPaise(fitfobCommissionPaise * 18 / 100);
  return {
    gymGstRegistered,
    gymGstRate,
    gymGstAmount: gymGstAmountPaise / 100,
    gymCgstAmount: roundPaise(gymGstAmountPaise / 2) / 100,
    gymSgstAmount: (gymGstAmountPaise - roundPaise(gymGstAmountPaise / 2)) / 100,
    gymPayoutBeforeGst: gymPayoutBeforeGstPaise / 100,
    gymPayout: (gymPayoutBeforeGstPaise - gymGstAmountPaise) / 100,
    fitfobGstRate: 18,
    fitfobGstAmount: fitfobGstAmountPaise / 100,
    fitfobCgstAmount: roundPaise(fitfobGstAmountPaise / 2) / 100,
    fitfobSgstAmount: (fitfobGstAmountPaise - roundPaise(fitfobGstAmountPaise / 2)) / 100,
    fitfobNetEarnings: (fitfobCommissionPaise - fitfobGstAmountPaise) / 100,
  };
}
