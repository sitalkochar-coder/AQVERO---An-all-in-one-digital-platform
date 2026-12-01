# AQVERO Individual Income Tax Engine — Scope and Validation Plan

## Product scope

Individual personal income tax only for the first release. This is not a corporate-tax calculator. Support employees, self-employed people/sole traders, landlords, investors, and individuals with multiple income sources.

A selected country must load that country's own legal framework. Do not reuse India's five-head structure as a universal model. The selected tax year, tax residence, filing status, region/state where relevant, age, and other legally relevant facts must be explicit inputs.

## Non-negotiable accuracy rules

- Never present a country as calculation-ready until its applicable official rules have been checked for the selected tax year.
- Never silently assume residency, filing status, region, age, or eligibility.
- Show the calculation sequence, taxable base, rates, reliefs/credits, surcharges, local taxes, and excluded items.
- Keep separate income buckets where the law applies different rates or loss rules (for example, capital gains, dividends, interest, rental/property, and employment).
- Do not combine income categories before applying category-specific exemptions, expenses, loss restrictions, withholding credits, or special rates.
- Distinguish tax from social-security contributions, payroll taxes, national insurance, and other levies.
- Include official source links and a “rules last reviewed” date per country and tax year.
- If an answer depends on a fact not supplied, ask for it or show a clearly labelled scenario; never guess.
- If a complex rule is not implemented, identify it and prevent the result from being labelled a complete liability.

## Country modules and individual income schedules

### India
Use the Income-tax Act and rules applicable to the selected assessment year/financial year. Inputs and computation schedules must cover:
1. Salary: salary components, perquisites, allowances, exemptions, retirement benefits, standard deduction and employer/employee items where relevant.
2. House property: property type/use, ownership share, rent, municipal taxes, interest, deemed let-out cases, and house-property loss/set-off restrictions.
3. Profits and gains of business or profession: business/professional receipts, allowable expenses, depreciation, presumptive taxation eligibility, books/audit applicability, and special business income.
4. Capital gains: asset class, acquisition/transfer dates, cost and improvement, transfer expenses, holding period, grandfathering/indexation where applicable, exemptions/reinvestment, and short-/long-term/special rates.
5. Other sources: interest, dividends, gifts, family pension, winnings, and other specified income with category-specific rates/rules.
6. Regime comparison and regime-specific exemptions/deductions; Chapter VI-A deductions; eligible losses and carry-forward; rebate; surcharge and marginal relief; health and education cess; advance/self-assessment tax and TDS/TCS credits.
7. Return/filing status and special provisions that materially change computation.

Do not treat “deductions” as one free-form amount. Each deduction/exemption must be separately named, eligibility-limited, regime-aware, and capped according to the selected year.

### United States
Require tax year, federal filing status, age/dependency facts where relevant, and state/local jurisdiction when state estimates are enabled. Separate wages, self-employment/business income, rental/real-estate income, interest, ordinary and qualified dividends, short-/long-term capital gains, retirement income, Social Security and other income. Model adjustments, standard/itemized deductions, QBI where eligible, credits, AMT and other applicable taxes, net investment income/self-employment taxes, withholding and estimated payments. State/local tax is a separate module, not silently included in federal tax.

### Germany
Require tax year, residence/limited tax liability, individual/joint assessment, relevant family facts, and church-tax state/membership where applicable. Separate employment, business/self-employment, agriculture/forestry, capital investment, rental/lease, and other income categories under German income-tax law. Model income-related expenses, special expenses, extraordinary burdens, loss offsets, tariff/splitting, allowances, solidarity surcharge, church tax, and relevant withholding/credits. Social insurance must be shown separately.

### Netherlands
Require tax year, residency, AOW-age status, fiscal-partner status, and relevant eligibility facts. Model Box 1 (work and home, including employment, business, owner-occupied home and relevant deductions), Box 2 (substantial interest), and Box 3 (savings/investments) using the rules and transition regime applicable to the selected year. Include applicable tax credits, partner allocation, allowances and social-insurance components where relevant. Do not use one Box 1 rate schedule for all personal income.

### Singapore
Require year of assessment, tax residency status, and relevant personal/relief facts. Separate employment, trade/profession/business, rental, interest/dividend and other income; distinguish taxable from exempt income and Singapore-source/foreign-source treatment. Model allowable expenses, personal reliefs, donations, rebates, progressive resident rates, non-resident treatment, and relevant withholding. Do not apply resident rates to non-residents.

### United Kingdom
Require tax year, UK nation (England/Wales/Northern Ireland/Scotland), residence and relevant allowance/age facts. Separate employment, self-employment/trading, property, savings interest, dividends, capital gains, pensions and other taxable income. Model personal allowance taper, Scottish non-savings rates, savings/dividend allowances and bands, trading/property allowances, reliefs, pension contributions, losses, capital gains annual exempt amount/rates, high-income child benefit charge and other applicable charges. National Insurance is displayed separately from income tax.

## Release sequence

1. Build the common personal-tax profile and country-specific income schedules.
2. Implement and validate one country's complete individual computation module at a time, starting with India because its five-head computation is the most clearly specified initial use case.
3. Add the remaining country modules in priority order: United States, Germany, Netherlands, Singapore, United Kingdom (traffic rankings are a discovery signal, not a proxy for legal complexity).
4. Add cross-country tests, regression cases, boundary cases, official-source citations, and a per-country rules review date before marking a module ready.

## Current status

The existing calculator page is a simplified demonstration and is **not** a complete multi-country tax engine. Do not use it for filing, payment, or financial decisions. Its existing 2025 / FY 2025–26 reference calculations must be reviewed and replaced before production use.
