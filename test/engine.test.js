import test from "node:test";
import assert from "node:assert/strict";
import {
  MathExpressionError, evaluateExpression, differentiateExpression,
  formatExpression, integrateExpression, definiteIntegral, findRoots,
  findStationaryPoints, solveQuadratic, solveLinearSystem2x2,
  matrixDeterminant, calculateStatistics, sumExpression, calculateSequence
} from "../src/engine.js";
import {
  evaluateCalculatorExpression, makeFractionTemplate, calculateComplex, formatComplex,
  parseMatrix, calculateMatrix, solvePolynomial, estimateLimit
} from "../src/calculator.js";

test("parses precedence, unary signs, implicit multiplication and factorials", () => {
  assert.equal(evaluateExpression("2 + 3 * 4"), 14);
  assert.equal(evaluateExpression("-2^2"), -4);
  assert.equal(evaluateExpression("2^3^2"), 512);
  assert.equal(evaluateExpression("2pi"), 2 * Math.PI);
  assert.equal(evaluateExpression("(2 + 3)!"), 120);
  assert.equal(evaluateExpression("(1 + 2)/(3 + 4)"), 3 / 7);
  assert.ok(Math.abs(evaluateExpression("1/2 + 1/3") - 5 / 6) < 1e-14);
});

test("evaluates scientific operations with explicit angle modes", () => {
  assert.ok(Math.abs(evaluateExpression("sin(30)", {}, { angleMode: "DEG" }) - 0.5) < 1e-14);
  assert.equal(evaluateExpression("log(100, 10)"), 2);
  assert.equal(evaluateExpression("root(-27, 3)"), -3);
  assert.equal(evaluateExpression("ncr(5, 2)"), 10);
  assert.equal(evaluateExpression("npr(5, 2)"), 20);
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

test("summarizes data and evaluates finite summations", () => {
  const summary = calculateStatistics([2, 4, 4, 6, 8]);
  assert.equal(summary.mean, 4.8);
  assert.equal(summary.median, 4);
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
