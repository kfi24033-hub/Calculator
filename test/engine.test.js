import test from "node:test";
import assert from "node:assert/strict";
import {
  MathExpressionError, evaluateExpression, differentiateExpression,
  formatExpression, integrateExpression, definiteIntegral, findRoots,
  findStationaryPoints, solveQuadratic, solveLinearSystem2x2,
  makeFunctionTable, generateRecurrence,
  matrixDeterminant, calculateStatistics, sumExpression, calculateSequence
} from "../src/engine.js";
import {
  evaluateCalculatorExpression, makeFractionTemplate, calculateComplex, formatComplex,
  parseMatrix, calculateMatrix, solvePolynomial, estimateLimit,
  convertBaseInteger, calculateBaseInteger, calculateVector,
  calculateFinancial, calculateAmortization, cashFlowNpv, cashFlowIrr, binomialProbability, solveLinearSystem, signedCoefficient, analyzeConic,
  evaluateSpreadsheet, runBasicProgram,
  calculateRegression, normalProbability, poissonProbability, listUnits, convertUnit,
  convertInterestRate, calculateCostMargin, daysBetweenDates, calculateDepreciation
} from "../src/calculator.js";

test("parses precedence, unary signs, implicit multiplication and factorials", () => {
  assert.equal(evaluateExpression("2 + 3 * 4"), 14);
  assert.equal(evaluateExpression("-2^2"), -4);
  assert.equal(evaluateExpression("2^3^2"), 512);
  assert.equal(evaluateExpression("2pi"), 2 * Math.PI);
  assert.equal(evaluateExpression("(2 + 3)!"), 120);
  assert.equal(evaluateExpression("(1 + 2)/(3 + 4)"), 3 / 7);
  assert.ok(Math.abs(evaluateExpression("1/2 + 1/3") - 5 / 6) < 1e-14);
  assert.equal(evaluateExpression("gcd(84, 30)"), 6);
  assert.equal(evaluateExpression("lcm(12, 18)"), 36);
  assert.equal(evaluateExpression("mod(17, 5)"), 2);
  assert.equal(evaluateExpression("dms(30, 15, 0)"), 30.25);
  assert.equal(evaluateExpression("frac(-2.75)"), -0.75);
});

test("evaluates scientific operations with explicit angle modes", () => {
  assert.ok(Math.abs(evaluateExpression("sin(30)", {}, { angleMode: "DEG" }) - 0.5) < 1e-14);
  assert.equal(evaluateExpression("log(100, 10)"), 2);
  assert.equal(evaluateExpression("root(-27, 3)"), -3);
  assert.equal(evaluateExpression("ncr(5, 2)"), 10);
  assert.equal(evaluateExpression("npr(5, 2)"), 20);
});

test("degree symbol marks an angle consistently in DEG and RAD modes", () => {
  assert.ok(Math.abs(evaluateExpression("sin(30°)", {}, { angleMode: "DEG" }) - 0.5) < 1e-14);
  assert.ok(Math.abs(evaluateExpression("sin(30°)", {}, { angleMode: "RAD" }) - 0.5) < 1e-14);
  assert.ok(Math.abs(evaluateExpression("30°", {}, { angleMode: "RAD" }) - Math.PI / 6) < 1e-14);
  assert.ok(Math.abs(evaluateExpression("30°", {}, { angleMode: "DEG" }) - 30) < 1e-14);
  assert.ok(Math.abs(evaluateExpression("cos(x°)", { x: 60 }, { angleMode: "RAD" }) - 0.5) < 1e-14);
});

test("resolves variables and reports domain errors without evaluating JavaScript", () => {
  assert.equal(evaluateExpression("x^2 + Ans", { x: 3, ans: 2 }), 11);
  assert.throws(() => evaluateExpression("1 / 0"), /divide by zero/);
  assert.throws(() => evaluateExpression("sqrt(-1)"), /undefined or outside/);
  assert.throws(() => evaluateExpression("process.exit()"), /Variable|Unexpected/);
});

test("produces symbolic derivatives and supported antiderivatives", () => {
  assert.equal(formatExpression(differentiateExpression("x^3 - 3x")), "3 * x ^ 2 - 3");
  assert.equal(formatExpression(differentiateExpression("sin(x)")), "cos(x)");
  assert.equal(formatExpression(integrateExpression("x^2")), "x ^ 3 / 3");
  assert.equal(formatExpression(integrateExpression("sin(x)")), "-cos(x)");
  assert.throws(() => integrateExpression("sin(x^2)"), /not available/);
});

test("calculus respects the active degree mode for trigonometric functions", () => {
  const degreeDerivative = formatExpression(differentiateExpression("sin(x)", "x", { angleMode: "DEG" }));
  const degreePrimitive = formatExpression(integrateExpression("sin(x)", "x", { angleMode: "DEG" }));
  const derivativeOfPrimitive = formatExpression(differentiateExpression(degreePrimitive, "x", { angleMode: "DEG" }));
  assert.ok(Math.abs(evaluateExpression(degreeDerivative, { x: 0 }, { angleMode: "DEG" }) - Math.PI / 180) < 1e-12);
  assert.ok(Math.abs(evaluateExpression(derivativeOfPrimitive, { x: 30 }, { angleMode: "DEG" }) - 0.5) < 1e-8);
});

test("integrates accurately and respects reversed bounds", () => {
  assert.ok(Math.abs(definiteIntegral("x^2", 0, 3) - 9) < 1e-10);
  assert.ok(Math.abs(definiteIntegral("sin(x)", 0, Math.PI) - 2) < 1e-9);
  assert.ok(Math.abs(definiteIntegral("x", 3, 0) + 4.5) < 1e-10);
});

test("finds real roots and classifies stationary points", () => {
  assert.deepEqual(findRoots("x^2 - 4", -10, 10).map(value => Math.round(value)), [-2, 2]);
  assert.deepEqual(findRoots("1/x", -1, 1), []);
  const points = findStationaryPoints("x^3 - 3x", -3, 3);
  assert.equal(points.length, 2);
  assert.equal(points[0].type, "local maximum");
  assert.ok(Math.abs(points[0].x + 1) < 1e-7);
  assert.equal(points[1].type, "local minimum");
  assert.ok(Math.abs(points[1].y + 2) < 1e-7);
});

test("solves polynomial and simultaneous equations, and evaluates matrix determinants", () => {
  assert.deepEqual(solveQuadratic(1, 0, -4), { type: "real", roots: [-2, 2] });
  assert.deepEqual(solveQuadratic(1, 0, 1).roots.map(root => root.imaginary), [1, -1]);
  assert.deepEqual(solveQuadratic(0, 2, -6), { type: "linear", roots: [3] });
  assert.deepEqual(solveLinearSystem2x2(2, 1, 5, 1, -1, 1), { type: "unique", x: 2, y: 1 });
  assert.equal(solveLinearSystem2x2(1, 2, 3, 2, 4, 6).type, "singular");
  assert.equal(matrixDeterminant([[3, 2], [1, 4]]), 10);
  assert.equal(matrixDeterminant([[1, 2, 3], [0, 4, 5], [1, 0, 6]]), 22);
});

test("solves simultaneous equations with displayed positive and negative coefficient signs", () => {
  const positive = solveLinearSystem2x2(2, signedCoefficient(1, 1), 5, 1, signedCoefficient(1, 1), 3);
  assert.ok(Math.abs(positive.x - 2) < 1e-12 && Math.abs(positive.y - 1) < 1e-12);

  const negative = solveLinearSystem2x2(3, signedCoefficient(2, 1), 16, 5, signedCoefficient(1, -1), 7);
  assert.ok(Math.abs(negative.x - 30 / 13) < 1e-12);
  assert.ok(Math.abs(negative.y - 59 / 13) < 1e-12);
  assert.ok(Math.abs(3 * negative.x + 2 * negative.y - 16) < 1e-12);
  assert.ok(Math.abs(5 * negative.x - negative.y - 7) < 1e-12);
  assert.notEqual(negative.y, 19 / 13);
  assert.throws(() => signedCoefficient(-1, -1), /non-negative coefficient magnitude/);
});

test("summarizes data and evaluates finite summations", () => {
  const summary = calculateStatistics([2, 4, 4, 6, 8]);
  assert.equal(summary.mean, 4.8);
  assert.equal(summary.median, 4);
  assert.equal(summary.sum, 24);
  assert.equal(summary.sumSquares, 136);
  assert.equal(summary.lowerQuartile, 3);
  assert.equal(summary.upperQuartile, 7);
  assert.equal(summary.min, 2);
  assert.equal(summary.max, 8);
  assert.ok(Math.abs(sumExpression("n^2", 1, 10) - 385) < 1e-12);
  assert.throws(() => sumExpression("n", 1, 100001), /100,000/);
});

test("calculates arithmetic and geometric sequence terms and sums", () => {
  assert.deepEqual(calculateSequence("arithmetic", 3, 2, 10), { nthTerm: 21, sum: 120 });
  assert.deepEqual(calculateSequence("geometric", 2, 3, 4), { nthTerm: 54, sum: 80 });
  assert.deepEqual(calculateSequence("geometric", 7, 1, 5), { nthTerm: 7, sum: 35 });
  assert.throws(() => calculateSequence("arithmetic", 1, 1, 0), /whole number/);
});

test("generates bounded function tables and first-order recurrence sequences", () => {
  assert.deepEqual(makeFunctionTable("x^2", -2, 2, 1), [
    { x: -2, y: 4 }, { x: -1, y: 1 }, { x: 0, y: 0 }, { x: 1, y: 1 }, { x: 2, y: 4 }
  ]);
  assert.deepEqual(generateRecurrence("a + n", 1, 5), [1, 2, 4, 7, 11]);
  assert.throws(() => makeFunctionTable("x", 1, 2, -1), /directed toward/);
});

test("the application's calculator evaluation path honors degree and radian modes", () => {
  assert.ok(Math.abs(evaluateCalculatorExpression("sin(30)", { angleMode: "DEG" }).value - 0.5) < 1e-14);
  assert.ok(Math.abs(evaluateCalculatorExpression("sin(pi/2)", { angleMode: "RAD" }).value - 1) < 1e-14);
  const assigned = evaluateCalculatorExpression("x = 4", { angleMode: "DEG" });
  assert.equal(assigned.variables.x, 4);
  assert.equal(evaluateCalculatorExpression("x^2 + Ans", { variables: assigned.variables, answer: 2 }).value, 18);
});

test("fraction keypad templates place the cursor in the numerator or denominator", () => {
  assert.deepEqual(makeFractionTemplate(), { text: "()/()", cursorOffset: 1 });
  const selected = makeFractionTemplate("1 + 2");
  assert.equal(selected.text, "(1 + 2)/()");
  assert.equal(selected.text[selected.cursorOffset - 1], "(");
  assert.equal(selected.text[selected.cursorOffset], ")");
});

test("calculates complex arithmetic, principal functions, and explicit errors", () => {
  assert.equal(formatComplex(calculateComplex(1, 2, "multiply", 3, 4)), "-5 + 10i");
  assert.equal(formatComplex(calculateComplex(0, 0, "sqrt", 0, 0)), "0");
  assert.equal(formatComplex(calculateComplex(-1, 0, "sqrt", 0, 0)), "i");
  assert.equal(formatComplex(calculateComplex(1, 1, "divide", 1, -1)), "i");
  assert.throws(() => calculateComplex(1, 2, "divide", 0, 0), /divide by zero/);
});

test("converts and calculates signed integers in base-N mode", () => {
  assert.deepEqual(convertBaseInteger("FF", 16), { value: 255, binary: "11111111", octal: "377", decimal: "255", hexadecimal: "FF" });
  assert.equal(calculateBaseInteger("1010", "11", "add", 2).representation, "1101");
  assert.equal(calculateBaseInteger("-17", "5", "remainder", 10).value, -2);
  assert.throws(() => convertBaseInteger("102", 2), /valid base-2/);
});

test("calculates 3D vector operations and handles undefined zero-vector cases", () => {
  assert.equal(calculateVector([1, 2, 3], [4, 5, 6], "dot"), 32);
  assert.deepEqual(calculateVector([1, 2, 3], [4, 5, 6], "cross"), [-3, 6, -3]);
  assert.equal(calculateVector([1, 0, 0], [0, 1, 0], "angle"), 90);
  assert.deepEqual(calculateVector([3, 0, 4], null, "unitA"), [0.6, 0, 0.8]);
  assert.throws(() => calculateVector([0, 0, 0], [1, 0, 0], "angle"), /zero vector/);
});

test("calculates simple, compound, and periodic-payment financial values", () => {
  assert.equal(calculateFinancial({ mode: "simple", principal: 1000, annualRate: 5, years: 2 }), 1100);
  assert.ok(Math.abs(calculateFinancial({ mode: "compound", principal: 1000, annualRate: 12, years: 1, periodsPerYear: 12 }) - 1126.8250301) < 1e-6);
  assert.equal(calculateFinancial({ mode: "annuityFuture", principal: 0, annualRate: 0, years: 10, periodsPerYear: 12, payment: 100 }), 12000);
  assert.throws(() => calculateFinancial({ mode: "compound", principal: -1, annualRate: 5, years: 2 }), /cannot be negative/);
});

test("calculates loan amortization schedules, including zero-interest loans", () => {
  const loan = calculateAmortization({ principal: 100000, annualRate: 5, years: 30, periodsPerYear: 12 });
  assert.ok(Math.abs(loan.payment - 536.8216230121) < 1e-8);
  assert.equal(loan.schedule.length, 360);
  assert.ok(Math.abs(loan.schedule.at(-1).balance) < 1e-8);
  assert.ok(Math.abs(loan.totalPaid - 193255.784284) < 0.01);
  assert.deepEqual(calculateAmortization({ principal: 1200, annualRate: 0, years: 2, periodsPerYear: 12 }), {
    payment: 50, totalPaid: 1200, totalInterest: 0,
    schedule: Array.from({ length: 24 }, (_, index) => ({
      period: index + 1, payment: 50, principal: 50, interest: 0, balance: 1200 - 50 * (index + 1)
    }))
  });
  assert.throws(() => calculateAmortization({ principal: 100, annualRate: 5, years: 100, periodsPerYear: 24 }), /1,200 payments/);
});

test("calculates cash-flow NPV and reports multiple bracketed IRRs", () => {
  assert.ok(Math.abs(cashFlowNpv([-1000, 300, 400, 500], 5) - 80.44487636) < 1e-8);
  const rates = cashFlowIrr([-1000, 1100]);
  assert.equal(rates.length, 1);
  assert.ok(Math.abs(rates[0] - 10) < 1e-8);
  const multiple = cashFlowIrr([-100, 230, -132]);
  assert.equal(multiple.length, 2);
  assert.ok(Math.abs(multiple[0] - 10) < 1e-6);
  assert.ok(Math.abs(multiple[1] - 20) < 1e-6);
  assert.throws(() => cashFlowIrr([100, 200]), /one positive and one negative/);
  assert.throws(() => cashFlowNpv([-100, 110], -100), /greater than −100%/);
});

test("supports additional TVM conversion, cost-margin, date, and depreciation modes", () => {
  const effective = convertInterestRate(12, 12);
  assert.ok(Math.abs(effective - 12.6825030132) < 1e-9);
  assert.ok(Math.abs(convertInterestRate(effective, 12, "effectiveToNominal") - 12) < 1e-9);
  assert.deepEqual(calculateCostMargin({ cost: 60, sellingPrice: 100, marginPercent: 0, solveFor: "margin" }), {
    cost: 60, sellingPrice: 100, marginPercent: 40
  });
  assert.equal(calculateCostMargin({ cost: 60, sellingPrice: 100, marginPercent: 40, solveFor: "sellingPrice" }).sellingPrice, 100);
  assert.equal(calculateCostMargin({ cost: 60, sellingPrice: 100, marginPercent: 40, solveFor: "cost" }).cost, 60);
  assert.equal(daysBetweenDates("2024-02-28", "2024-03-01"), 2);
  assert.equal(daysBetweenDates("2024-01-31", "2024-01-01"), -30);
  assert.throws(() => daysBetweenDates("2023-02-29", "2023-03-01"), /valid start date/);
  assert.deepEqual(calculateDepreciation({ cost: 10000, salvage: 1000, usefulLife: 5, year: 2 }), {
    depreciation: 1800, remainingValue: 6400
  });
  const declining = calculateDepreciation({ cost: 1000, salvage: 100, usefulLife: 3, year: 2, method: "decliningBalance" });
  assert.ok(Math.abs(declining.depreciation - 2000 / 9) < 1e-12);
  assert.ok(Math.abs(declining.remainingValue - 1000 / 9) < 1e-12);
});

test("calculates exact and cumulative binomial probabilities", () => {
  assert.ok(Math.abs(binomialProbability(10, 0.5, 5) - 0.24609375) < 1e-14);
  assert.ok(Math.abs(binomialProbability(10, 0.5, 5, true) - 0.623046875) < 1e-14);
  assert.equal(binomialProbability(10, 0, 0), 1);
  assert.equal(binomialProbability(10, 1, 10), 1);
  assert.throws(() => binomialProbability(10, 1.5, 5), /probability from 0 to 1/);
  assert.ok(Math.abs(poissonProbability(3, 2) - 0.2240418077) < 1e-9);
  assert.ok(Math.abs(poissonProbability(3, 2, true) - 0.4231900811) < 1e-9);
  assert.equal(poissonProbability(0, 0), 1);
});

test("solves general linear systems up to six variables", () => {
  const result = solveLinearSystem([[2, 1, -1], [-3, -1, 2], [-2, 1, 2]], [8, -11, -3]);
  assert.equal(result.type, "unique");
  assert.ok(result.solution.every((value, i) => Math.abs(value - [2, 3, -1][i]) < 1e-12));
  assert.equal(solveLinearSystem([[1, 2], [2, 4]], [3, 6]).type, "singular");
  assert.throws(() => solveLinearSystem([[1]], [1]), /2 to 6/);
});

test("classifies standard conics and degenerate loci", () => {
  const circle = analyzeConic(1, 0, 1, 0, 0, -4);
  assert.equal(circle.type, "circle");
  assert.deepEqual(circle.center, { x: 0, y: 0 });
  assert.deepEqual(circle.radii, [2, 2]);
  const ellipse = analyzeConic(1 / 9, 0, 1 / 4, 0, 0, -1);
  assert.equal(ellipse.type, "ellipse");
  assert.deepEqual(ellipse.radii, [2, 3]);
  assert.equal(analyzeConic(1, 0, -1, 0, 0, -1).type, "hyperbola");
  assert.equal(analyzeConic(0, 0, 1, -1, 0, 0).type, "parabola");
  assert.equal(analyzeConic(1, 0, 0, 0, 0, -1).type, "parallel lines");
  assert.equal(analyzeConic(1, 0, 0, 0, 0, 0).type, "double line");
  assert.equal(analyzeConic(0, 0, 0, 1, 0, 1).type, "line");
  assert.throws(() => analyzeConic(1, 0, Infinity, 0, 0, -1), /finite coefficients/);
});

test("calculates linear regression and normal density/cumulative values", () => {
  const regression = calculateRegression([1, 2, 3, 4, 5], [2, 4, 5, 4, 5]);
  assert.ok(Math.abs(regression.slope - 0.6) < 1e-12);
  assert.ok(Math.abs(regression.intercept - 2.2) < 1e-12);
  assert.ok(Math.abs(regression.correlation - 0.7745966692) < 1e-9);
  assert.ok(Math.abs(regression.rSquared - 0.6) < 1e-12);
  const quadratic = calculateRegression([1, 2, 3, 4], [3, 5, 9, 15], "quadratic");
  assert.ok(Math.abs(quadratic.polynomial[0] - 1) < 1e-10);
  assert.ok(Math.abs(quadratic.polynomial[1] + 1) < 1e-10);
  assert.ok(Math.abs(quadratic.polynomial[2] - 3) < 1e-10);
  assert.equal(quadratic.rSquared, 1);
  const cubic = calculateRegression([0, 1, 2, 3], [2, 4, 8, 20], "cubic");
  assert.ok(Math.abs(cubic.rSquared - 1) < 1e-10);
  const quartic = calculateRegression([0, 1, 2, 3, 4], [1, 2, 17, 100, 337], "quartic");
  assert.ok(Math.abs(quartic.rSquared - 1) < 1e-9);
  const logarithmic = calculateRegression([1, Math.E, Math.E ** 2], [4, 7, 10], "logarithmic");
  assert.ok(Math.abs(logarithmic.scale - 3) < 1e-12 && Math.abs(logarithmic.intercept - 4) < 1e-12);
  const exponential = calculateRegression([0, 1, 2], [2, 2 * Math.E, 2 * Math.E ** 2], "exponential");
  assert.ok(Math.abs(exponential.scale - 2) < 1e-12 && Math.abs(exponential.rate - 1) < 1e-12);
  const power = calculateRegression([1, 2, 4], [3, 12, 48], "power");
  assert.ok(Math.abs(power.scale - 3) < 1e-12 && Math.abs(power.exponent - 2) < 1e-12);
  const sinusoidalX = [-2, -1, 0, 1, 2, 3];
  const sinusoidal = calculateRegression(sinusoidalX, sinusoidalX.map(x => 2 * Math.sin(1.2 * x + 0.3) + 1), "sinusoidal");
  assert.ok(Math.abs(sinusoidal.amplitude - 2) < 1e-5);
  assert.ok(Math.abs(sinusoidal.frequency - 1.2) < 1e-5);
  assert.ok(Math.abs(sinusoidal.rSquared - 1) < 1e-12);
  const logisticX = [-3, -2, -1, 0, 1, 2, 3];
  const logistic = calculateRegression(logisticX, logisticX.map(x => 1 + 4 / (1 + Math.exp(-1.5 * (x - 0.5)))), "logistic");
  assert.ok(Math.abs(logistic.rate - 1.5) < 1e-5);
  assert.ok(Math.abs(logistic.rSquared - 1) < 1e-12);
  assert.throws(() => calculateRegression([-1, 1], [1, 2], "logarithmic"), /x-value to be positive/);
  assert.ok(Math.abs(normalProbability(0, 0, 1) - 1 / Math.sqrt(2 * Math.PI)) < 1e-12);
  assert.ok(Math.abs(normalProbability(1.9599639845, 0, 1, true) - 0.975) < 1e-6);
  assert.throws(() => normalProbability(0, 0, 0), /standard deviation/);
});

test("converts physical units and affine temperature scales", () => {
  assert.equal(convertUnit(1, "length", "km", "m"), 1000);
  assert.equal(convertUnit(1, "mass", "kg", "lb"), 2.2046226218487757);
  assert.equal(convertUnit(0, "temperature", "°C", "°F"), 32);
  assert.equal(convertUnit(32, "temperature", "°F", "°C"), 0);
  assert.equal(convertUnit(180, "angle", "deg", "rad"), Math.PI);
  assert.ok(listUnits("pressure").includes("psi"));
  assert.throws(() => convertUnit(1, "length", "m", "kg"), /do not match/);
});

test("evaluates spreadsheet formulas, ranges, dependencies, and circular-reference errors", () => {
  const sheet = evaluateSpreadsheet([
    ["2", "3", "=A1+B1"],
    ["=SUM(A1:B1)", "=AVERAGE(A1:B1)", "=MAX(A1:B1)"],
    ["=MIN(A1:B2)", "=A2*2", "=AVG(A1:A2)"],
    ["=log(100,10)", "=A4+1"]
  ]);
  assert.deepEqual(sheet, [
    [2, 3, 5],
    [5, 2.5, 3],
    [2, 10, 3.5],
    [2, 3]
  ]);
  assert.throws(() => evaluateSpreadsheet([["=B1", "=A1"]]), /Circular spreadsheet reference/);
  assert.throws(() => evaluateSpreadsheet([["", "=B2"]]), /outside the available sheet/);
  assert.throws(() => evaluateSpreadsheet([["=process.exit()"]]), /Variable|Unexpected/);
});

test("runs bounded calculator BASIC programs without evaluating JavaScript", () => {
  const result = runBasicProgram([
    "total = 0",
    "FOR i = 1 TO 5",
    "total = total + i",
    "NEXT",
    "IF total > 10 THEN",
    "DISP total, total^2",
    "ENDIF"
  ].join("\n"));
  assert.equal(result.variables.total, 15);
  assert.equal(result.variables.i, 6);
  assert.deepEqual(result.output, ["15 225"]);
  assert.throws(() => runBasicProgram("DISP process.exit()"), /Variable|Unexpected/);
  assert.throws(() => runBasicProgram("FOR i = 1 TO 2\nNEXT j"), /NEXT variable does not match/);
  assert.throws(() => runBasicProgram("total = 0\nFOR i = 1 TO 100000\ntotal = total + 1\nNEXT"), /10,000-instruction safety limit/);
});

test("supports matrix algebra beyond a single 2 × 2 determinant", () => {
  const a = parseMatrix("1, 2; 3, 4");
  const b = parseMatrix("5, 6; 7, 8");
  assert.deepEqual(calculateMatrix(a, "multiply", b), [[19, 22], [43, 50]]);
  assert.deepEqual(calculateMatrix(a, "transpose"), [[1, 3], [2, 4]]);
  const inverse = calculateMatrix(a, "inverse");
  assert.ok(Math.abs(inverse[0][0] + 2) < 1e-12 && Math.abs(inverse[0][1] - 1) < 1e-12);
  assert.ok(Math.abs(inverse[1][0] - 1.5) < 1e-12 && Math.abs(inverse[1][1] + 0.5) < 1e-12);
  assert.equal(calculateMatrix(parseMatrix("1, 2, 3; 0, 4, 5; 1, 0, 6"), "determinant"), 22);
  assert.deepEqual(calculateMatrix(parseMatrix("1, 2, 3; 4, 5, 6"), "multiply", parseMatrix("7, 8; 9, 10; 11, 12")), [[58, 64], [139, 154]]);
  assert.throws(() => calculateMatrix([[1, 2], [2, 4]], "inverse"), /singular/);
});

test("finds polynomial roots through degree four and reports nonconvergence", () => {
  const cubic = solvePolynomial([1, 0, 0, -1]);
  assert.equal(cubic.length, 3);
  assert.ok(cubic.every(root => Math.abs(root.real ** 3 - 3 * root.real * root.imaginary ** 2 - 1) < 1e-7));
  const quartic = solvePolynomial([1, 0, 0, 0, 1]);
  assert.equal(quartic.length, 4);
  assert.ok(quartic.every(root => Math.abs((root.real ** 2 + root.imaginary ** 2) ** 2 - 1) < 1e-7));
  const repeated = solvePolynomial([1, -1, -1, 1]);
  assert.deepEqual(repeated.map(root => Number(root.real.toFixed(7))), [-1, 1, 1]);
  assert.ok(repeated.every(root => root.imaginary === 0));
  assert.throws(() => solvePolynomial([1, 0, 0, 0, 0, 0, 0, 0, 0, 1]), /degree 8/);
});

test("estimates finite, one-sided, and divergent limits", () => {
  assert.ok(Math.abs(estimateLimit("sin(x)/x", 0, "both") - 1) < 1e-7);
  assert.ok(Math.abs(estimateLimit("(x^2 - 1)/(x - 1)", 1, "both") - 2) < 1e-7);
  assert.ok(Math.abs(estimateLimit("sin(x)/x", 0, "both", { angleMode: "DEG" }) - Math.PI / 180) < 1e-12);
  assert.equal(estimateLimit("1/x^2", 0, "right"), Infinity);
  assert.equal(estimateLimit("ln(x)", 0, "right"), -Infinity);
  assert.throws(() => estimateLimit("1/x", 0, "both"), /does not exist|did not converge/);
});
