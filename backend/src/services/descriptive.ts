export const REQUIRED_DISCLAIMER =
  "Information only, not investment advice. We are not a SEBI registered research analyst.";

export const GMP_DISCLAIMER = "Unofficial grey market quote, can be manipulated";

function fmtInr(value: number): string {
  return Number.isInteger(value)
    ? `₹${value.toLocaleString("en-IN")}`
    : `₹${value.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

function fmtDate(isoDate: string): string {
  const dt = new Date(`${isoDate.slice(0, 10)}T00:00:00Z`);
  if (Number.isNaN(dt.getTime())) return isoDate;
  return dt.toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  });
}

export function describeStatusAndDates(args: {
  status: string;
  openDate: string | null;
  closeDate: string | null;
  listingDate: string | null;
}): string {
  const { status, openDate, closeDate, listingDate } = args;
  if (status === "open" && openDate && closeDate) {
    return (
      `Bidding is open from ${fmtDate(openDate)} to ${fmtDate(closeDate)}.` +
      (listingDate ? ` Scheduled listing date is ${fmtDate(listingDate)}.` : "")
    );
  }
  if (status === "upcoming" && openDate && closeDate) {
    return (
      `Scheduled to open on ${fmtDate(openDate)} and close on ${fmtDate(closeDate)}.` +
      (listingDate ? ` Indicative listing date is ${fmtDate(listingDate)}.` : "")
    );
  }
  if (status === "closed" && closeDate) {
    return (
      `Bidding closed on ${fmtDate(closeDate)}.` +
      (listingDate ? ` Expected listing date is ${fmtDate(listingDate)}.` : "")
    );
  }
  if (status === "listed" && listingDate) {
    return `Listed on ${fmtDate(listingDate)}.`;
  }
  return "Key calendar dates are pending exchange announcement.";
}

export function describePriceAndLot(args: {
  priceBandLow: number | null;
  priceBandHigh: number | null;
  lotSize: number | null;
  minInvestment: number | null;
}): string {
  const { priceBandLow, priceBandHigh, lotSize, minInvestment } = args;
  if (priceBandLow === null || priceBandHigh === null) {
    return "Price band has not been announced yet.";
  }
  const band =
    priceBandLow === priceBandHigh
      ? fmtInr(priceBandHigh)
      : `${fmtInr(priceBandLow)} to ${fmtInr(priceBandHigh)}`;
  if (lotSize && minInvestment !== null) {
    return `Price band is ${band} per share. One retail lot is ${lotSize} shares (${fmtInr(minInvestment)} at the upper end of the band).`;
  }
  if (lotSize) {
    return `Price band is ${band} per share. Lot size is ${lotSize} shares.`;
  }
  return `Price band is ${band} per share.`;
}

export function describeIssueSplit(args: {
  totalIssueSizeCr: number | null;
  freshIssueSizeCr: number | null;
  ofsSizeCr: number | null;
}): string {
  const { totalIssueSizeCr, freshIssueSizeCr, ofsSizeCr } = args;
  if (totalIssueSizeCr === null || totalIssueSizeCr <= 0) {
    return "Issue size breakdown has not been announced yet.";
  }
  if (freshIssueSizeCr !== null && ofsSizeCr !== null) {
    const freshPct = Math.round((freshIssueSizeCr / totalIssueSizeCr) * 100);
    const ofsPct = 100 - freshPct;
    if (freshPct === 100) {
      return `Total issue size is ₹${totalIssueSizeCr.toLocaleString("en-IN")} crore, structured as 100% fresh issue.`;
    }
    if (ofsPct === 100) {
      return `Total issue size is ₹${totalIssueSizeCr.toLocaleString("en-IN")} crore, structured as 100% offer for sale.`;
    }
    return `Total issue size is ₹${totalIssueSizeCr.toLocaleString("en-IN")} crore: ${freshPct}% fresh issue and ${ofsPct}% offer for sale.`;
  }
  return `Total issue size is ₹${totalIssueSizeCr.toLocaleString("en-IN")} crore.`;
}

export function describeIssueStructure(args: {
  totalIssueSizeCr: number | null;
  freshIssueSizeCr: number | null;
  ofsSizeCr: number | null;
  topProceedsLabel?: string | null;
}): string {
  const base = describeIssueSplit(args);
  if (args.topProceedsLabel && args.totalIssueSizeCr && args.totalIssueSizeCr > 0) {
    return `${base} Proceeds mainly go to ${args.topProceedsLabel.toLowerCase()}.`;
  }
  return base;
}

export function describeSubscriptionSummary(args: {
  totalTimes: number | null;
  categoryTimes: Record<string, number>;
  source?: string | null;
}): string {
  if (args.totalTimes === null) {
    return "Subscription figures are not available yet for this issue.";
  }
  const parts = [`Overall subscription stands at ${args.totalTimes.toFixed(2)}x.`];
  const labels: [string, string][] = [
    ["qib", "QIB"],
    ["nii", "NII"],
    ["retail", "Retail"],
  ];
  const catBits = labels
    .filter(([k]) => args.categoryTimes[k] !== undefined)
    .map(([k, label]) => `${label} ${args.categoryTimes[k].toFixed(2)}x`);
  if (catBits.length > 0) {
    parts.push(`Category breakdown: ${catBits.join(", ")}.`);
  }
  if (args.source) {
    parts.push(`Reported by ${args.source}.`);
  }
  return parts.join(" ");
}

export function describePeerComparison(args: {
  metricLabel: string;
  subjectValue: number;
  peerMedian: number;
  nearTolerancePct?: number;
}): string {
  const tol = args.nearTolerancePct ?? 5.0;
  if (args.peerMedian === 0) {
    return `${args.metricLabel} is ${args.subjectValue.toFixed(2)}; peer median is not comparable.`;
  }
  const diffPct = ((args.subjectValue - args.peerMedian) / Math.abs(args.peerMedian)) * 100;
  const relation = Math.abs(diffPct) <= tol ? "near" : diffPct > 0 ? "above" : "below";
  return `${args.metricLabel} is ${args.subjectValue.toFixed(2)}, ${relation} the peer median of ${args.peerMedian.toFixed(2)}.`;
}

export function describeAnchorBook(args: {
  investorCount: number;
  totalAmountCr: number | null;
  lockin30d: string | null;
  lockin90d: string | null;
}): string {
  if (args.investorCount <= 0 || args.totalAmountCr === null) {
    return "Anchor book allotment details have not been published yet.";
  }
  const parts = [
    `Anchor allotment totals ₹${args.totalAmountCr.toLocaleString("en-IN", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })} crore across ${args.investorCount} investor${args.investorCount === 1 ? "" : "s"}.`,
  ];
  if (args.lockin30d && args.lockin90d) {
    parts.push(
      `50% lock-in ends on ${fmtDate(args.lockin30d)} and the remaining 50% ends on ${fmtDate(args.lockin90d)}.`
    );
  }
  return parts.join(" ");
}

export function describeGmpSummary(args: {
  gmpAmount: number | null;
  gmpPercent: number | null;
}): string {
  if (args.gmpAmount === null) {
    return "No unofficial grey market quote is available. Grey market quotes are unofficial and can be manipulated.";
  }
  const pctPart =
    args.gmpPercent !== null ? ` (${args.gmpPercent.toFixed(1)}% of upper band)` : "";
  return `Latest unofficial grey market quote is ${fmtInr(args.gmpAmount)}${pctPart}. This is an unofficial quote and can be manipulated.`;
}

export function describeReservationQuotas(args: {
  qibPct: number | null;
  niiPct: number | null;
  retailPct: number | null;
}): string {
  const parts: string[] = [];
  if (args.qibPct !== null) parts.push(`QIB ${args.qibPct.toFixed(0)}%`);
  if (args.niiPct !== null) parts.push(`NII ${args.niiPct.toFixed(0)}%`);
  if (args.retailPct !== null) parts.push(`Retail ${args.retailPct.toFixed(0)}%`);
  if (parts.length === 0) return "Category reservation quotas have not been announced yet.";
  return `Reservation split: ${parts.join(", ")}.`;
}

export function describeFinancialsTrend(args: {
  firstFy: string | null;
  lastFy: string | null;
  firstRev: number | null;
  lastRev: number | null;
  firstPat: number | null;
  lastPat: number | null;
  yearSpan: number;
}): string {
  if (!args.firstFy || !args.lastFy || args.firstRev === null || args.lastRev === null) {
    return "Restated yearly financial statements are not available yet.";
  }
  let text: string;
  if (args.firstRev > 0 && args.lastRev > 0 && args.yearSpan > 0) {
    const cagr = (Math.pow(args.lastRev / args.firstRev, 1 / args.yearSpan) - 1) * 100;
    const dir = cagr >= 0 ? "grew" : "declined";
    text = `Revenue ${dir} ${Math.abs(cagr).toFixed(0)}% a year from ₹${args.firstRev.toLocaleString("en-IN", { maximumFractionDigits: 1 })} crore in ${args.firstFy} to ₹${args.lastRev.toLocaleString("en-IN", { maximumFractionDigits: 1 })} crore in ${args.lastFy}.`;
  } else {
    text = `Revenue moved from ₹${args.firstRev.toLocaleString("en-IN", { maximumFractionDigits: 1 })} crore in ${args.firstFy} to ₹${args.lastRev.toLocaleString("en-IN", { maximumFractionDigits: 1 })} crore in ${args.lastFy}.`;
  }
  if (args.firstPat !== null && args.lastPat !== null) {
    text += ` Net profit moved from ₹${args.firstPat.toLocaleString("en-IN", { maximumFractionDigits: 1 })} crore in ${args.firstFy} to ₹${args.lastPat.toLocaleString("en-IN", { maximumFractionDigits: 1 })} crore in ${args.lastFy}.`;
  }
  return text;
}

export function describePromoterHolding(args: {
  prePct: number | null;
  postPct: number | null;
  maxPledgedPct: number | null;
  totalCases: number;
}): string {
  const parts: string[] = [];
  if (args.prePct !== null && args.postPct !== null) {
    parts.push(
      `Promoter and promoter-group holding changes from ${args.prePct.toFixed(1)}% pre-issue to ${args.postPct.toFixed(1)}% post-issue.`
    );
  }
  if (args.maxPledgedPct !== null) {
    parts.push(`Highest reported pledged share is ${args.maxPledgedPct.toFixed(1)}%.`);
  }
  parts.push(
    `RHP lists ${args.totalCases} pending litigation case${args.totalCases === 1 ? "" : "s"} across disclosed categories.`
  );
  return parts.join(" ");
}

export function describeRiskFactors(totalApproved: number, topCat?: string | null): string {
  if (totalApproved === 0) {
    return "No reviewed RHP risk factors have been published yet.";
  }
  const base = `Showing ${totalApproved} reviewed RHP risk item${totalApproved === 1 ? "" : "s"} with page references.`;
  return topCat ? `${base} Largest group: ${topCat.toLowerCase()}.` : base;
}
