/**
 * AQVERO ChatGPT tools — deterministic calculation core.
 * No network, storage, account, or personal-data access.
 * Monetary inputs are plain numbers in the currency chosen by the caller.
 */

const finite = (value, name) => {
  const n = Number(value);
  if (!Number.isFinite(n)) throw new TypeError(name + " must be a finite number");
  return n;
};
const nonNegative = (value, name) => {
  const n = finite(value, name);
  if (n < 0) throw new RangeError(name + " cannot be negative");
  return n;
};
const positive = (value, name) => {
  const n = finite(value, name);
  if (n <= 0) throw new RangeError(name + " must be greater than zero");
  return n;
};
const round2 = n => Math.round((n + Number.EPSILON) * 100) / 100;

export function calculatePercentage(value, percentage) {
  const amount = finite(value, "value");
  const rate = finite(percentage, "percentage");
  return { value: amount, percentage: rate, result: round2(amount * rate / 100) };
}

export function calculateGst(amount, rate, mode = "exclusive") {
  const base = nonNegative(amount, "amount");
  const taxRate = nonNegative(rate, "rate");
  if (taxRate > 1000) throw new RangeError("rate is too large");
  if (mode === "exclusive") {
    const gst = round2(base * taxRate / 100);
    return { mode, baseAmount: round2(base), gstRate: taxRate, gstAmount: gst, total: round2(base + gst) };
  }
  if (mode === "inclusive") {
    const baseAmount = round2(base / (1 + taxRate / 100));
    return { mode, baseAmount, gstRate: taxRate, gstAmount: round2(base - baseAmount), total: round2(base) };
  }
  throw new RangeError('mode must be "exclusive" or "inclusive"');
}

export function calculateDiscount(price, discountPercentage) {
  const original = nonNegative(price, "price");
  const rate = finite(discountPercentage, "discountPercentage");
  if (rate < 0 || rate > 100) throw new RangeError("discountPercentage must be between 0 and 100");
  const savings = round2(original * rate / 100);
  return { originalPrice: round2(original), discountPercentage: rate, savings, finalPrice: round2(original - savings) };
}

export function calculateEmi(principal, annualRate, months) {
  const p = positive(principal, "principal");
  const annual = nonNegative(annualRate, "annualRate");
  const n = positive(months, "months");
  if (!Number.isInteger(n) || n > 1200) throw new RangeError("months must be a whole number from 1 to 1200");
  const r = annual / 1200;
  const emi = r === 0 ? p / n : p * r * Math.pow(1 + r, n) / (Math.pow(1 + r, n) - 1);
  const total = emi * n;
  return { principal: round2(p), annualInterestRate: annual, months: n, monthlyEmi: round2(emi), totalPayment: round2(total), totalInterest: round2(total - p) };
}

export function calculateCompoundInterest(principal, annualRate, years, compoundsPerYear = 1) {
  const p = nonNegative(principal, "principal");
  const rate = nonNegative(annualRate, "annualRate");
  const time = nonNegative(years, "years");
  const frequency = positive(compoundsPerYear, "compoundsPerYear");
  if (!Number.isInteger(frequency) || frequency > 365) throw new RangeError("compoundsPerYear must be a whole number from 1 to 365");
  const amount = p * Math.pow(1 + rate / (100 * frequency), frequency * time);
  return { principal: round2(p), annualInterestRate: rate, years: time, compoundsPerYear: frequency, maturityAmount: round2(amount), interestEarned: round2(amount - p) };
}

const UNITS = {
  length: { m: 1, km: 1000, cm: 0.01, mm: 0.001, mile: 1609.344, ft: 0.3048, in: 0.0254 },
  mass: { kg: 1, g: 0.001, mg: 0.000001, tonne: 1000, lb: 0.45359237, oz: 0.028349523125 },
  volume: { l: 1, ml: 0.001, m3: 1000, us_gallon: 3.785411784 },
  time: { second: 1, minute: 60, hour: 3600, day: 86400 }
};

export function convertUnits(value, category, from, to) {
  const amount = finite(value, "value");
  const units = UNITS[category];
  if (!units || !(from in units) || !(to in units)) {
    throw new RangeError("Unsupported category or unit. Supported categories: length, mass, volume, time.");
  }
  return { value: amount, category, from, to, result: round2(amount * units[from] / units[to]) };
}

export const toolDefinitions = [
  { name: "calculate_percentage", description: "Calculate a percentage of a number.", inputSchema: { type: "object", properties: { value: { type: "number" }, percentage: { type: "number" } }, required: ["value", "percentage"], additionalProperties: false } },
  { name: "calculate_gst", description: "Calculate GST/VAT on an amount, either added on top or extracted from a tax-inclusive amount. Does not provide tax advice.", inputSchema: { type: "object", properties: { amount: { type: "number" }, rate: { type: "number", minimum: 0, maximum: 1000 }, mode: { type: "string", enum: ["exclusive", "inclusive"], default: "exclusive" } }, required: ["amount", "rate"], additionalProperties: false } },
  { name: "calculate_discount", description: "Calculate the savings and final price after a percentage discount.", inputSchema: { type: "object", properties: { price: { type: "number", minimum: 0 }, discountPercentage: { type: "number", minimum: 0, maximum: 100 } }, required: ["price", "discountPercentage"], additionalProperties: false } },
  { name: "calculate_emi", description: "Estimate monthly loan EMI, total payment and interest using a reducing-balance monthly rate.", inputSchema: { type: "object", properties: { principal: { type: "number", exclusiveMinimum: 0 }, annualRate: { type: "number", minimum: 0 }, months: { type: "integer", minimum: 1, maximum: 1200 } }, required: ["principal", "annualRate", "months"], additionalProperties: false } },
  { name: "calculate_compound_interest", description: "Calculate compound growth for a single lump-sum principal, excluding taxes, fees and contributions.", inputSchema: { type: "object", properties: { principal: { type: "number", minimum: 0 }, annualRate: { type: "number", minimum: 0 }, years: { type: "number", minimum: 0 }, compoundsPerYear: { type: "integer", minimum: 1, maximum: 365, default: 1 } }, required: ["principal", "annualRate", "years"], additionalProperties: false } },
  { name: "convert_units", description: "Convert common length, mass, volume or time units. Use supported unit identifiers such as km, mile, kg, lb, l, ml, hour and minute.", inputSchema: { type: "object", properties: { value: { type: "number" }, category: { type: "string", enum: ["length", "mass", "volume", "time"] }, from: { type: "string" }, to: { type: "string" } }, required: ["value", "category", "from", "to"], additionalProperties: false } }
];

export function callCalculationTool(name, args) {
  switch (name) {
    case "calculate_percentage": return calculatePercentage(args.value, args.percentage);
    case "calculate_gst": return calculateGst(args.amount, args.rate, args.mode ?? "exclusive");
    case "calculate_discount": return calculateDiscount(args.price, args.discountPercentage);
    case "calculate_emi": return calculateEmi(args.principal, args.annualRate, args.months);
    case "calculate_compound_interest": return calculateCompoundInterest(args.principal, args.annualRate, args.years, args.compoundsPerYear ?? 1);
    case "convert_units": return convertUnits(args.value, args.category, args.from, args.to);
    default: throw new RangeError("Unknown AQVERO calculation tool");
  }
}
