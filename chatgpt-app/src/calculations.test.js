import test from "node:test";
import assert from "node:assert/strict";
import {
  calculatePercentage, calculateGst, calculateDiscount, calculateEmi,
  calculateCompoundInterest, convertUnits, callCalculationTool
} from "./calculations.js";

test("percentage calculation", () => {
  assert.deepEqual(calculatePercentage(4500, 18), { value: 4500, percentage: 18, result: 810 });
});

test("GST exclusive and inclusive", () => {
  assert.deepEqual(calculateGst(10000, 18), { mode: "exclusive", baseAmount: 10000, gstRate: 18, gstAmount: 1800, total: 11800 });
  assert.deepEqual(calculateGst(11800, 18, "inclusive"), { mode: "inclusive", baseAmount: 10000, gstRate: 18, gstAmount: 1800, total: 11800 });
});

test("discount calculation", () => {
  assert.deepEqual(calculateDiscount(1999, 25), { originalPrice: 1999, discountPercentage: 25, savings: 499.75, finalPrice: 1499.25 });
});

test("EMI zero-interest and positive-interest cases", () => {
  assert.equal(calculateEmi(12000, 0, 12).monthlyEmi, 1000);
  assert.equal(calculateEmi(500000, 10, 60).monthlyEmi, 10623.52);
});

test("compound interest", () => {
  assert.deepEqual(calculateCompoundInterest(10000, 10, 2, 1), { principal: 10000, annualInterestRate: 10, years: 2, compoundsPerYear: 1, maturityAmount: 12100, interestEarned: 2100 });
});

test("unit conversion", () => {
  assert.deepEqual(convertUnits(100, "length", "mile", "km"), { value: 100, category: "length", from: "mile", to: "km", result: 160.93 });
  assert.throws(() => convertUnits(1, "length", "lightyear", "km"), RangeError);
});

test("input validation and tool dispatch", () => {
  assert.throws(() => calculateDiscount(100, 120), RangeError);
  assert.throws(() => calculateEmi(1000, 8, 0), RangeError);
  assert.throws(() => calculateGst(100, 18, "other"), RangeError);
  assert.equal(callCalculationTool("calculate_percentage", { value: 200, percentage: 5 }).result, 10);
  assert.throws(() => callCalculationTool("not_a_tool", {}), RangeError);
});
