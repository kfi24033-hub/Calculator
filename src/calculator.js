import { MathExpressionError, evaluateExpression, matrixDeterminant } from "./engine.js";

export function evaluateCalculatorExpression(source, context = {}) {
  const angleMode = context.angleMode ?? "DEG";
  const variables = { ...(context.variables ?? {}) };
  const answer = context.answer ?? 0;
  const assignment = source.trim().match(/^([a-zA-Z_]\w*)\s*=\s*(.+)$/);
  const name = assignment?.[1].toLowerCase();
  const expression = assignment ? assignment[2] : source;
  const value = evaluateExpression(expression, { ...variables, ans: answer }, { angleMode });
  if (name) variables[name] = value;
  return { value, variables, assigned: name ?? null };
}

export function makeFractionTemplate(selectedText = "") {
  const selected = String(selectedText);
  const text = selected ? `(${selected})/()` : "()/()";
  return { text, cursorOffset: selected ? text.length - 1 : 1 };
}

export function signedCoefficient(magnitude, sign) {
  const value = Number(magnitude), polarity = Number(sign);
  if (!Number.isFinite(value) || value < 0 || ![-1, 1].includes(polarity)) {
    throw new MathExpressionError("Enter a non-negative coefficient magnitude and choose its sign.");
  }
  return value * polarity;
}

export function formatComplex(value, precision = 10) {
  if (!Number.isFinite(value.real) || !Number.isFinite(value.imaginary)) {
    throw new MathExpressionError("Complex result is outside the supported numeric range.");
  }
  const clean = number => {
    if (Math.abs(number) < 1e-14 * Math.max(1, Math.hypot(value.real, value.imaginary))) return 0;
    const rounded = Number(number.toPrecision(precision));
    return Object.is(rounded, -0) ? 0 : rounded;
  };
  const real = clean(value.real), imaginary = clean(value.imaginary);
  if (imaginary === 0) return String(real);
  if (real === 0) return `${imaginary === 1 ? "" : imaginary === -1 ? "-" : imaginary}i`;
  return `${real} ${imaginary < 0 ? "-" : "+"} ${Math.abs(imaginary) === 1 ? "" : Math.abs(imaginary)}i`;
}

const complex = (real, imaginary = 0) => ({ real: Number(real), imaginary: Number(imaginary) });
const add = (a, b) => complex(a.real + b.real, a.imaginary + b.imaginary);
const multiply = (a, b) => complex(a.real * b.real - a.imaginary * b.imaginary, a.real * b.imaginary + a.imaginary * b.real);
const divide = (a, b) => {
  if (b.real === 0 && b.imaginary === 0) throw new MathExpressionError("Cannot divide by zero.");
  if (Math.abs(b.real) >= Math.abs(b.imaginary)) {
    const ratio = b.imaginary / b.real;
    const denominator = b.real + b.imaginary * ratio;
    return complex((a.real + a.imaginary * ratio) / denominator, (a.imaginary - a.real * ratio) / denominator);
  }
  const ratio = b.real / b.imaginary;
  const denominator = b.imaginary + b.real * ratio;
  return complex((a.real * ratio + a.imaginary) / denominator, (a.imaginary * ratio - a.real) / denominator);
};
const magnitude = a => Math.hypot(a.real, a.imaginary);
const log = a => complex(Math.log(magnitude(a)), Math.atan2(a.imaginary, a.real));
const exp = a => {
  const scale = Math.exp(a.real);
  return complex(scale * Math.cos(a.imaginary), scale * Math.sin(a.imaginary));
};
const power = (a, b) => {
  if (magnitude(a) === 0) {
    if (b.real > 0) return complex(0);
    throw new MathExpressionError("Zero cannot be raised to this complex power.");
  }
  return exp(multiply(b, log(a)));
};

export function calculateComplex(aReal, aImaginary, operation, bReal = 0, bImaginary = 0) {
  const a = complex(aReal, aImaginary), b = complex(bReal, bImaginary);
  if (![a.real, a.imaginary, b.real, b.imaginary].every(Number.isFinite)) {
    throw new MathExpressionError("Enter finite real and imaginary components.");
  }
  let result;
  switch (operation) {
    case "add": result = add(a, b); break;
    case "subtract": result = add(a, complex(-b.real, -b.imaginary)); break;
    case "multiply": result = multiply(a, b); break;
    case "divide": result = divide(a, b); break;
    case "power": result = power(a, b); break;
    case "sqrt": result = power(a, complex(0.5)); break;
    case "exp": result = exp(a); break;
    case "log": result = log(a); break;
    case "sin": result = complex(Math.sin(a.real) * Math.cosh(a.imaginary), Math.cos(a.real) * Math.sinh(a.imaginary)); break;
    case "cos": result = complex(Math.cos(a.real) * Math.cosh(a.imaginary), -Math.sin(a.real) * Math.sinh(a.imaginary)); break;
    case "conjugate": result = complex(a.real, -a.imaginary); break;
    case "magnitude": result = complex(magnitude(a)); break;
    default: throw new MathExpressionError("Choose a supported complex operation.");
  }
  if (![result.real, result.imaginary].every(Number.isFinite)) {
    throw new MathExpressionError("Complex result is outside the supported numeric range.");
  }
  return result;
}

function validateBase(base) {
  const radix = Number(base);
  if (![2, 8, 10, 16].includes(radix)) throw new MathExpressionError("Choose base 2, 8, 10, or 16.");
  return radix;
}

export function parseBaseInteger(text, base) {
  const radix = validateBase(base);
  const normalized = String(text).trim().replaceAll("_", "");
  const digits = radix === 2 ? /^[+-]?[01]+$/ : radix === 8 ? /^[+-]?[0-7]+$/
    : radix === 10 ? /^[+-]?\d+$/ : /^[+-]?[0-9a-f]+$/i;
  if (!digits.test(normalized)) throw new MathExpressionError(`Enter a valid base-${radix} integer.`);
  const sign = normalized.startsWith("-") ? -1 : 1;
  const unsigned = normalized.replace(/^[+-]/, "");
  const value = sign * Number.parseInt(unsigned, radix);
  if (!Number.isSafeInteger(value)) throw new MathExpressionError("Integer is outside the safe calculation range.");
  return value;
}

export function convertBaseInteger(text, inputBase) {
  const value = parseBaseInteger(text, inputBase);
  return {
    value,
    binary: value.toString(2),
    octal: value.toString(8),
    decimal: String(value),
    hexadecimal: value.toString(16).toUpperCase()
  };
}

export function calculateBaseInteger(first, second, operation, base) {
  const left = parseBaseInteger(first, base);
  const right = parseBaseInteger(second, base);
  if (["and", "or", "xor"].includes(operation)
    && [left, right].some(value => value < -2147483648 || value > 2147483647)) {
    throw new MathExpressionError("Bitwise operations are limited to signed 32-bit integers.");
  }
  let value;
  switch (operation) {
    case "add": value = left + right; break;
    case "subtract": value = left - right; break;
    case "multiply": value = left * right; break;
    case "divide":
      if (right === 0) throw new MathExpressionError("Cannot divide by zero.");
      value = Math.trunc(left / right); break;
    case "remainder":
      if (right === 0) throw new MathExpressionError("Cannot divide by zero.");
      value = left % right; break;
    case "and": value = left & right; break;
    case "or": value = left | right; break;
    case "xor": value = left ^ right; break;
    default: throw new MathExpressionError("Choose a supported integer operation.");
  }
  if (!Number.isSafeInteger(value)) throw new MathExpressionError("Integer result is outside the safe calculation range.");
  return { value, representation: value.toString(validateBase(base)).toUpperCase() };
}

export function calculateVector(first, second, operation) {
  const a = first.map(Number), b = second?.map(Number);
  if (a.length !== 3 || a.some(value => !Number.isFinite(value))
    || (b && (b.length !== 3 || b.some(value => !Number.isFinite(value))))) {
    throw new MathExpressionError("Enter three finite components for each vector.");
  }
  const norm = vector => Math.hypot(...vector);
  const dot = b ? a.reduce((sum, value, i) => sum + value * b[i], 0) : 0;
  switch (operation) {
    case "dot": return dot;
    case "cross": return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
    case "add": return a.map((value, i) => value + b[i]);
    case "subtract": return a.map((value, i) => value - b[i]);
    case "normA": return norm(a);
    case "normB": return norm(b);
    case "angle": {
      const denominator = norm(a) * norm(b);
      if (denominator === 0) throw new MathExpressionError("Angle is undefined for a zero vector.");
      const radians = Math.acos(Math.max(-1, Math.min(1, dot / denominator)));
      return radians * 180 / Math.PI;
    }
    case "unitA":
    case "unitB": {
      const vector = operation === "unitA" ? a : b;
      const length = norm(vector);
      if (length === 0) throw new MathExpressionError("A zero vector has no unit vector.");
      return vector.map(value => value / length);
    }
    default: throw new MathExpressionError("Choose a supported vector operation.");
  }
}

export function solveLinearSystem(coefficients, constants) {
  const n = coefficients.length;
  if (n < 2 || n > 6 || constants.length !== n
    || coefficients.some(row => row.length !== n || row.some(value => !Number.isFinite(Number(value))))
    || constants.some(value => !Number.isFinite(Number(value)))) {
    throw new MathExpressionError("Enter a finite square system with 2 to 6 equations.");
  }
  const matrix = coefficients.map((row, i) => [...row.map(Number), Number(constants[i])]);
  const scale = Math.max(1, ...matrix.flat().map(Math.abs));
  for (let column = 0; column < n; column += 1) {
    let pivot = column;
    for (let row = column + 1; row < n; row += 1) {
      if (Math.abs(matrix[row][column]) > Math.abs(matrix[pivot][column])) pivot = row;
    }
    if (Math.abs(matrix[pivot][column]) <= Number.EPSILON * scale * n) {
      return { type: "singular" };
    }
    [matrix[column], matrix[pivot]] = [matrix[pivot], matrix[column]];
    const divisor = matrix[column][column];
    for (let j = column; j <= n; j += 1) matrix[column][j] /= divisor;
    for (let row = 0; row < n; row += 1) {
      if (row === column) continue;
      const factor = matrix[row][column];
      for (let j = column; j <= n; j += 1) matrix[row][j] -= factor * matrix[column][j];
    }
  }
  const solution = matrix.map(row => row[n]);
  if (solution.some(value => !Number.isFinite(value))) throw new MathExpressionError("The solution is outside the supported numeric range.");
  return { type: "unique", solution };
}

function linearFit(xs, ys) {
  const count = xs.length;
  const meanX = xs.reduce((sum, value) => sum + value, 0) / count;
  const meanY = ys.reduce((sum, value) => sum + value, 0) / count;
  const sxx = xs.reduce((sum, value) => sum + (value - meanX) ** 2, 0);
  const syy = ys.reduce((sum, value) => sum + (value - meanY) ** 2, 0);
  const sxy = xs.reduce((sum, value, i) => sum + (value - meanX) * (ys[i] - meanY), 0);
  if (sxx === 0) throw new MathExpressionError("Regression is undefined when all transformed x-values are identical.");
  const slope = sxy / sxx;
  const intercept = meanY - slope * meanX;
  return { slope, intercept };
}

function fitNonlinearModel(xs, ys, initial, model, jacobian, parameterValid) {
  const score = parameters => xs.reduce((sum, x, index) => {
    const residual = ys[index] - model(x, parameters);
    return sum + residual * residual;
  }, 0);
  let bestParameters = initial, bestError = score(initial);
  const count = initial.length;
  let damping = 1e-3;
  for (let iteration = 0; iteration < 250; iteration += 1) {
    const normal = Array.from({ length: count }, () => Array(count).fill(0));
    const residuals = Array(count).fill(0);
    for (let index = 0; index < xs.length; index += 1) {
      const row = jacobian(xs[index], bestParameters);
      const residual = ys[index] - model(xs[index], bestParameters);
      for (let left = 0; left < count; left += 1) {
        residuals[left] += row[left] * residual;
        for (let right = 0; right < count; right += 1) normal[left][right] += row[left] * row[right];
      }
    }
    const damped = normal.map((row, index) => row.map((value, column) =>
      value + (index === column ? damping * Math.max(1, normal[index][index]) : 0)));
    const step = solveLinearSystem(damped, residuals);
    if (step.type !== "unique") { damping *= 10; if (damping > 1e12) break; continue; }
    const candidate = bestParameters.map((value, index) => value + step.solution[index]);
    if (!candidate.every(Number.isFinite) || !parameterValid(candidate)) { damping *= 10; if (damping > 1e12) break; continue; }
    const error = score(candidate);
    if (!Number.isFinite(error)) { damping *= 10; if (damping > 1e12) break; continue; }
    if (error < bestError) {
      const improvement = bestError - error;
      bestParameters = candidate;
      bestError = error;
      damping = Math.max(1e-12, damping / 3);
      if (improvement <= 1e-13 * Math.max(1, bestError)) break;
    } else {
      damping *= 10;
      if (damping > 1e12) break;
    }
  }
  return { parameters: bestParameters, residualSquares: bestError };
}

export function analyzeConic(a, b, c, d, e, f) {
  const [A, B, C, D, E, F] = [a, b, c, d, e, f].map(Number);
  if (![A, B, C, D, E, F].every(Number.isFinite)) {
    throw new MathExpressionError("Enter finite coefficients for Ax² + Bxy + Cy² + Dx + Ey + F = 0.");
  }
  const scale = Math.max(1, Math.abs(A), Math.abs(B), Math.abs(C), Math.abs(D), Math.abs(E), Math.abs(F));
  const tolerance = 64 * Number.EPSILON * scale;
  if (Math.max(Math.abs(A), Math.abs(B), Math.abs(C)) <= tolerance) {
    const type = Math.hypot(D, E) <= tolerance ? Math.abs(F) <= tolerance ? "entire plane" : "no real locus" : "line";
    return { type, discriminant: 0, center: null, angleDegrees: null, radii: null };
  }
  const discriminant = B * B - 4 * A * C;
  const theta = 0.5 * Math.atan2(B, A - C);
  const cosine = Math.cos(theta), sine = Math.sin(theta);
  const midpoint = (A + C) / 2;
  const spread = Math.hypot((A - C) / 2, B / 2);
  const lambda1 = midpoint + spread, lambda2 = midpoint - spread;
  const eigenTolerance = 64 * Number.EPSILON * Math.max(1, Math.abs(lambda1), Math.abs(lambda2), scale);
  const angleDegrees = theta * 180 / Math.PI;
  if (Math.abs(lambda1) > eigenTolerance && Math.abs(lambda2) > eigenTolerance) {
    const determinant = 4 * A * C - B * B;
    const center = {
      x: (-2 * C * D + B * E) / determinant,
      y: (B * D - 2 * A * E) / determinant
    };
    const constantAtCenter = A * center.x ** 2 + B * center.x * center.y + C * center.y ** 2
      + D * center.x + E * center.y + F;
    if (![center.x, center.y, constantAtCenter].every(Number.isFinite)) {
      throw new MathExpressionError("Conic center is outside the supported numeric range.");
    }
    if (discriminant < -eigenTolerance) {
      const squaredRadii = [-constantAtCenter / lambda1, -constantAtCenter / lambda2];
      if (squaredRadii.every(value => value > eigenTolerance)) {
        const radii = squaredRadii.map(Math.sqrt);
        const type = Math.abs(radii[0] - radii[1]) <= 1e-10 * Math.max(1, ...radii) ? "circle" : "ellipse";
        return { type, discriminant, center, angleDegrees, radii };
      }
      if (squaredRadii.every(value => Math.abs(value) <= eigenTolerance)) {
        return { type: "point", discriminant, center, angleDegrees, radii: [0, 0] };
      }
      return { type: "no real locus", discriminant, center, angleDegrees, radii: null };
    }
    if (Math.abs(constantAtCenter) <= tolerance) {
      return { type: "intersecting lines", discriminant, center, angleDegrees, radii: null };
    }
    return { type: "hyperbola", discriminant, center, angleDegrees, radii: null };
  }
  const axisCosine = Math.abs(lambda1) > eigenTolerance ? cosine : -sine;
  const axisSine = Math.abs(lambda1) > eigenTolerance ? sine : cosine;
  const nullCosine = -axisSine, nullSine = axisCosine;
  const axisLambda = Math.abs(lambda1) > eigenTolerance ? lambda1 : lambda2;
  const axisAngleDegrees = Math.atan2(axisSine, axisCosine) * 180 / Math.PI;
  const nullDirectionLinear = D * nullCosine + E * nullSine;
  if (Math.abs(nullDirectionLinear) > tolerance) {
    return { type: "parabola", discriminant, center: null, angleDegrees: axisAngleDegrees, radii: null };
  }
  const linearAlongAxis = D * axisCosine + E * axisSine;
  const shiftedConstant = F - linearAlongAxis ** 2 / (4 * axisLambda);
  const ratio = -shiftedConstant / axisLambda;
  const type = ratio > tolerance ? "parallel lines" : Math.abs(ratio) <= tolerance ? "double line" : "no real locus";
  return { type, discriminant, center: null, angleDegrees: axisAngleDegrees, radii: null };
}

export function calculateRegression(xValues, yValues, model = "linear") {
  if (!Array.isArray(xValues) || !Array.isArray(yValues) || xValues.length !== yValues.length || xValues.length < 2
    || xValues.some(value => !Number.isFinite(Number(value))) || yValues.some(value => !Number.isFinite(Number(value)))) {
    throw new MathExpressionError("Enter matching x and y lists with at least two finite observations.");
  }
  const xs = xValues.map(Number), ys = yValues.map(Number), count = xs.length;
  let coefficients, predict;
  if (model === "linear") {
    coefficients = linearFit(xs, ys);
    predict = x => coefficients.slope * x + coefficients.intercept;
  } else if (["quadratic", "cubic", "quartic"].includes(model)) {
    const degree = { quadratic: 2, cubic: 3, quartic: 4 }[model];
    if (count < degree + 1) throw new MathExpressionError(`${model[0].toUpperCase()}${model.slice(1)} regression requires at least ${degree + 1} data pairs.`);
    const sums = (power, yPower = 0) => xs.reduce((sum, x, i) => sum + x ** power * ys[i] ** yPower, 0);
    const system = Array.from({ length: degree + 1 }, (_, row) =>
      Array.from({ length: degree + 1 }, (_, column) => sums(2 * degree - row - column)));
    const constants = Array.from({ length: degree + 1 }, (_, row) => sums(degree - row, 1));
    const solution = solveLinearSystem(system, constants);
    if (solution.type !== "unique") throw new MathExpressionError(`${model[0].toUpperCase()}${model.slice(1)} regression is undefined for these data.`);
    const descending = solution.solution;
    coefficients = { polynomial: descending, degree };
    predict = x => descending.reduce((value, coefficient) => value * x + coefficient, 0);
  } else if (model === "logarithmic") {
    if (xs.some(x => x <= 0)) throw new MathExpressionError("Logarithmic regression requires every x-value to be positive.");
    const fit = linearFit(xs.map(Math.log), ys);
    coefficients = { scale: fit.slope, intercept: fit.intercept };
    predict = x => coefficients.scale * Math.log(x) + coefficients.intercept;
  } else if (model === "exponential") {
    if (ys.some(y => y <= 0)) throw new MathExpressionError("Exponential regression requires every y-value to be positive.");
    const fit = linearFit(xs, ys.map(Math.log));
    coefficients = { scale: Math.exp(fit.intercept), rate: fit.slope };
    predict = x => coefficients.scale * Math.exp(coefficients.rate * x);
  } else if (model === "power") {
    if (xs.some(x => x <= 0) || ys.some(y => y <= 0)) {
      throw new MathExpressionError("Power regression requires every x- and y-value to be positive.");
    }
    const fit = linearFit(xs.map(Math.log), ys.map(Math.log));
    coefficients = { scale: Math.exp(fit.intercept), exponent: fit.slope };
    predict = x => coefficients.scale * x ** coefficients.exponent;
  } else if (model === "sinusoidal") {
    if (count < 4) throw new MathExpressionError("Sinusoidal regression requires at least four data pairs.");
    const minX = Math.min(...xs), maxX = Math.max(...xs), span = maxX - minX;
    if (!(span > 0)) throw new MathExpressionError("Sinusoidal regression requires distinct x-values.");
    const mean = ys.reduce((sum, value) => sum + value, 0) / count;
    const amplitude = (Math.max(...ys) - Math.min(...ys)) / 2;
    if (amplitude === 0) throw new MathExpressionError("Sinusoidal regression requires varying y-values.");
    const modelFunction = (x, [a, b, phase, offset]) => a * Math.sin(b * x + phase) + offset;
    const jacobian = (x, [a, b, phase]) => [
      Math.sin(b * x + phase), a * x * Math.cos(b * x + phase),
      a * Math.cos(b * x + phase), 1
    ];
    let best;
    for (const frequency of [0.25, 0.5, 1, 1.5, 2, 3].map(multiplier => multiplier * 2 * Math.PI / span)) {
      for (const phase of [0, Math.PI / 2, Math.PI, 3 * Math.PI / 2]) {
        const fit = fitNonlinearModel(xs, ys, [amplitude, frequency, phase, mean], modelFunction, jacobian,
          params => Math.abs(params[1]) <= 100 * Math.PI / span);
        if (!best || fit.residualSquares < best.residualSquares) best = fit;
      }
    }
    if (!best || !Number.isFinite(best.residualSquares)) throw new MathExpressionError("Sinusoidal regression did not converge for these data.");
    coefficients = { amplitude: best.parameters[0], frequency: best.parameters[1], phase: best.parameters[2], offset: best.parameters[3] };
    predict = x => modelFunction(x, best.parameters);
  } else if (model === "logistic") {
    if (count < 4) throw new MathExpressionError("Logistic regression requires at least four data pairs.");
    const minX = Math.min(...xs), maxX = Math.max(...xs), span = maxX - minX;
    if (!(span > 0)) throw new MathExpressionError("Logistic regression requires distinct x-values.");
    const minY = Math.min(...ys), maxY = Math.max(...ys);
    if (minY === maxY) throw new MathExpressionError("Logistic regression requires varying y-values.");
    const increasing = ys.at(-1) >= ys[0];
    const initial = [increasing ? maxY - minY : minY - maxY, (increasing ? 1 : -1) * 4 / span, (minX + maxX) / 2, increasing ? minY : maxY];
    const logistic = value => value >= 0 ? 1 / (1 + Math.exp(-value)) : Math.exp(value) / (1 + Math.exp(value));
    const modelFunction = (x, [amplitude, rate, midpoint, offset]) => offset + amplitude * logistic(rate * (x - midpoint));
    const jacobian = (x, [amplitude, rate, midpoint]) => {
      const position = logistic(rate * (x - midpoint));
      const derivative = position * (1 - position);
      return [position, amplitude * (x - midpoint) * derivative, -amplitude * rate * derivative, 1];
    };
    const fit = fitNonlinearModel(xs, ys, initial, modelFunction, jacobian,
      params => Math.abs(params[1]) <= 1000 / span && Math.abs(params[2]) <= 1e12 * Math.max(1, Math.abs(minX), Math.abs(maxX)));
    if (!Number.isFinite(fit.residualSquares)) throw new MathExpressionError("Logistic regression did not converge for these data.");
    coefficients = { amplitude: fit.parameters[0], rate: fit.parameters[1], midpoint: fit.parameters[2], offset: fit.parameters[3] };
    predict = x => modelFunction(x, fit.parameters);
  } else {
    throw new MathExpressionError("Choose a supported linear, polynomial, logarithmic, exponential, power, sinusoidal, or logistic regression.");
  }
  if (Object.values(coefficients).some(value => (Array.isArray(value) ? value : [value]).some(item => !Number.isFinite(item)))) throw new MathExpressionError("Regression result is outside the supported numeric range.");
  const mean = ys.reduce((sum, value) => sum + value, 0) / count;
  const totalSquares = ys.reduce((sum, value) => sum + (value - mean) ** 2, 0);
  const residualSquares = ys.reduce((sum, value, index) => sum + (value - predict(xs[index])) ** 2, 0);
  const rSquared = totalSquares === 0 ? null : Math.max(0, Math.min(1, 1 - residualSquares / totalSquares));
  const correlation = model === "linear" && totalSquares > 0
    ? Math.sign(coefficients.slope) * Math.sqrt(rSquared) : null;
  return { model, ...coefficients, correlation, rSquared };
}

function erf(value) {
  const sign = value < 0 ? -1 : 1;
  const x = Math.abs(value);
  const t = 1 / (1 + 0.3275911 * x);
  const polynomial = (((((1.061405429 * t - 1.453152027) * t) + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t;
  return sign * (1 - polynomial * Math.exp(-x * x));
}

export function normalProbability(value, mean = 0, standardDeviation = 1, cumulative = false) {
  const x = Number(value), mu = Number(mean), sigma = Number(standardDeviation);
  if (![x, mu, sigma].every(Number.isFinite) || sigma <= 0) {
    throw new MathExpressionError("Enter finite values and a standard deviation greater than zero.");
  }
  const z = (x - mu) / sigma;
  return cumulative ? Math.max(0, Math.min(1, (1 + erf(z / Math.SQRT2)) / 2))
    : Math.exp(-0.5 * z * z) / (sigma * Math.sqrt(2 * Math.PI));
}

const UNIT_DEFINITIONS = {
  length: { m: 1, km: 1000, cm: 0.01, mm: 0.001, in: 0.0254, ft: 0.3048, yd: 0.9144, mi: 1609.344, nmi: 1852 },
  mass: { kg: 1, g: 0.001, mg: 1e-6, lb: 0.45359237, oz: 0.028349523125 },
  time: { s: 1, min: 60, h: 3600, day: 86400 },
  speed: { "m/s": 1, "km/h": 1 / 3.6, mph: 0.44704, knot: 0.5144444444444445 },
  area: { "m²": 1, "km²": 1e6, "cm²": 1e-4, ha: 10000, acre: 4046.8564224, "ft²": 0.09290304 },
  volume: { "m³": 1, L: 0.001, mL: 1e-6, "US gal": 0.003785411784, "US qt": 0.000946352946 },
  pressure: { Pa: 1, kPa: 1000, bar: 100000, atm: 101325, psi: 6894.757293168, mmHg: 133.322387415 },
  energy: { J: 1, kJ: 1000, cal: 4.184, kcal: 4184, Wh: 3600, kWh: 3600000, eV: 1.602176634e-19 },
  power: { W: 1, kW: 1000, hp: 745.6998715822702 },
  angle: { rad: 1, deg: Math.PI / 180, grad: Math.PI / 200 }
};

export function listUnits(category) {
  if (category === "temperature") return ["°C", "°F", "K"];
  const definition = UNIT_DEFINITIONS[category];
  if (!definition) throw new MathExpressionError("Choose a supported unit category.");
  return Object.keys(definition);
}

export function convertUnit(value, category, from, to) {
  const number = Number(value);
  if (!Number.isFinite(number)) throw new MathExpressionError("Enter a finite value to convert.");
  const checked = result => {
    if (!Number.isFinite(result)) throw new MathExpressionError("Converted value is outside the supported numeric range.");
    return result;
  };
  if (category === "temperature") {
    const toKelvin = { "°C": x => x + 273.15, "°F": x => (x - 32) * 5 / 9 + 273.15, K: x => x };
    const fromKelvin = { "°C": x => x - 273.15, "°F": x => (x - 273.15) * 9 / 5 + 32, K: x => x };
    if (!toKelvin[from] || !fromKelvin[to]) throw new MathExpressionError("Choose Celsius, Fahrenheit, or kelvin.");
    return checked(fromKelvin[to](toKelvin[from](number)));
  }
  const units = UNIT_DEFINITIONS[category];
  if (!units || units[from] === undefined || units[to] === undefined) throw new MathExpressionError("Units do not match the selected category.");
  return checked(number * units[from] / units[to]);
}

function spreadsheetColumnIndex(columnName) {
  let index = 0;
  for (const character of columnName) index = index * 26 + character.charCodeAt(0) - 64;
  return index - 1;
}

export function evaluateSpreadsheet(inputRows) {
  if (!Array.isArray(inputRows) || inputRows.length < 1 || inputRows.length > 20
    || inputRows.some(row => !Array.isArray(row) || row.length > 12)) {
    throw new MathExpressionError("Spreadsheet supports up to 20 rows and 12 columns.");
  }
  const rows = inputRows.map(row => row.map(value => String(value ?? "").trim()));
  const cache = new Map(), active = new Set();
  const readCell = address => {
    const match = String(address).toUpperCase().match(/^\$?([A-Z]{1,2})\$?(\d{1,2})$/);
    if (!match) throw new MathExpressionError(`Invalid spreadsheet cell reference: ${address}.`);
    const column = spreadsheetColumnIndex(match[1]), row = Number(match[2]) - 1;
    if (row < 0 || row >= rows.length || column < 0 || column >= 12) {
      throw new MathExpressionError(`Cell ${address} is outside the available sheet.`);
    }
    const key = `${match[1]}${row + 1}`;
    if (cache.has(key)) return cache.get(key);
    if (active.has(key)) throw new MathExpressionError(`Circular spreadsheet reference at ${key}.`);
    active.add(key);
    const source = rows[row][column] ?? "";
    let value;
    if (source === "") value = 0;
    else if (!source.startsWith("=")) {
      value = Number(source);
      if (!Number.isFinite(value)) throw new MathExpressionError(`Cell ${key} must contain a number or formula.`);
    } else {
      let expression = source.slice(1).trim();
      if (!expression) throw new MathExpressionError(`Cell ${key} has an empty formula.`);
      const ranges = /\b(SUM|AVERAGE|AVG|MIN|MAX)\(\s*\$?([A-Z]{1,2})\$?(\d{1,2})\s*:\s*\$?([A-Z]{1,2})\$?(\d{1,2})\s*\)/gi;
      expression = expression.replace(ranges, (_, operation, startCol, startRow, endCol, endRow) => {
        const c0 = spreadsheetColumnIndex(startCol.toUpperCase()), c1 = spreadsheetColumnIndex(endCol.toUpperCase());
        const r0 = Number(startRow) - 1, r1 = Number(endRow) - 1;
        const values = [];
        for (let r = Math.min(r0, r1); r <= Math.max(r0, r1); r += 1) {
          for (let c = Math.min(c0, c1); c <= Math.max(c0, c1); c += 1) {
            values.push(readCell(`${String.fromCharCode(65 + c)}${r + 1}`));
          }
        }
        if (!values.length) throw new MathExpressionError("Spreadsheet ranges cannot be empty.");
        const total = values.reduce((sum, item) => sum + item, 0);
        const name = operation.toUpperCase();
        return String(name === "SUM" ? total : name === "AVERAGE" || name === "AVG" ? total / values.length
          : name === "MIN" ? Math.min(...values) : Math.max(...values));
      });
      expression = expression.replace(/(?<![A-Z0-9_])\$?([A-Z]{1,2})\$?(\d{1,2})(?![A-Z0-9_])/gi,
        reference => String(readCell(reference)));
      value = evaluateExpression(expression);
    }
    active.delete(key);
    if (!Number.isFinite(value)) throw new MathExpressionError(`Cell ${key} produced a non-finite result.`);
    cache.set(key, value);
    return value;
  };
  return rows.map((row, rowIndex) => row.map((_, columnIndex) =>
    readCell(`${String.fromCharCode(65 + columnIndex)}${rowIndex + 1}`)));
}

export function runBasicProgram(source, initialVariables = {}) {
  const lines = String(source).split(/\r?\n/).map(line => line.replace(/'.*$/, "").trim()).filter(Boolean);
  if (!lines.length || lines.length > 200) throw new MathExpressionError("Enter a BASIC-style program with 1 to 200 non-empty lines.");
  const variables = Object.fromEntries(Object.entries(initialVariables).map(([name, value]) => [name.toLowerCase(), Number(value)]));
  if (Object.values(variables).some(value => !Number.isFinite(value))) throw new MathExpressionError("Program variables must be finite numbers.");
  const matching = new Map(), blockStack = [];
  lines.forEach((line, index) => {
    if (/^FOR\b/i.test(line) || /^IF\b.+\bTHEN\s*$/i.test(line)) blockStack.push({ type: /^FOR\b/i.test(line) ? "FOR" : "IF", index });
    else if (/^NEXT\b/i.test(line) || /^ENDIF$/i.test(line)) {
      const expected = /^NEXT\b/i.test(line) ? "FOR" : "IF";
      const start = blockStack.pop();
      if (!start || start.type !== expected) throw new MathExpressionError(`Unmatched ${expected === "FOR" ? "NEXT" : "ENDIF"} at program line ${index + 1}.`);
      matching.set(start.index, index);
      matching.set(index, start.index);
    }
  });
  if (blockStack.length) throw new MathExpressionError(`Missing ${blockStack.at(-1).type === "FOR" ? "NEXT" : "ENDIF"} after program line ${blockStack.at(-1).index + 1}.`);
  const evaluate = expression => evaluateExpression(expression, variables);
  const condition = expression => {
    const match = expression.match(/^(.+?)\s*(<=|>=|<>|!=|==|=|<|>)\s*(.+)$/);
    if (!match) throw new MathExpressionError("BASIC IF conditions require a comparison operator.");
    const left = evaluate(match[1]), right = evaluate(match[3]);
    switch (match[2]) {
      case "<": return left < right;
      case ">": return left > right;
      case "<=": return left <= right;
      case ">=": return left >= right;
      case "=":
      case "==": return left === right;
      default: return left !== right;
    }
  };
  const splitArguments = expression => {
    const parts = [];
    let depth = 0, start = 0;
    for (let i = 0; i < expression.length; i += 1) {
      if (expression[i] === "(") depth += 1;
      if (expression[i] === ")") depth -= 1;
      if (expression[i] === "," && depth === 0) { parts.push(expression.slice(start, i)); start = i + 1; }
    }
    parts.push(expression.slice(start));
    return parts;
  };
  const loops = new Map(), output = [];
  let pc = 0, instructions = 0;
  const execute = command => {
    const display = command.match(/^(?:DISP|PRINT)\s+(.+)$/i);
    if (display) {
      output.push(splitArguments(display[1]).map(item => String(evaluate(item.trim()))).join(" "));
      if (output.length > 1000) throw new MathExpressionError("Program output is limited to 1,000 lines.");
      return;
    }
    const assignment = command.match(/^(?:LET\s+)?([A-Za-z_]\w*)\s*=\s*(.+)$/i)
      ?? command.match(/^(.+?)\s*→\s*([A-Za-z_]\w*)$/);
    if (assignment) {
      const target = command.includes("→") ? assignment[2] : assignment[1];
      const expression = command.includes("→") ? assignment[1] : assignment[2];
      variables[target.toLowerCase()] = evaluate(expression);
      return;
    }
    throw new MathExpressionError(`Unsupported BASIC command at program line ${pc + 1}.`);
  };
  while (pc < lines.length) {
    if (++instructions > 10000) throw new MathExpressionError("Program exceeded the 10,000-instruction safety limit.");
    const line = lines[pc];
    if (/^FOR\b/i.test(line)) {
      const loop = line.match(/^FOR\s+([A-Za-z_]\w*)\s*=\s*(.+?)\s+TO\s+(.+?)(?:\s+STEP\s+(.+))?$/i);
      if (!loop) throw new MathExpressionError(`Invalid FOR loop at program line ${pc + 1}.`);
      const name = loop[1].toLowerCase();
      const start = evaluate(loop[2]), end = evaluate(loop[3]), step = loop[4] === undefined ? 1 : evaluate(loop[4]);
      if (step === 0) throw new MathExpressionError("BASIC FOR loop step cannot be zero.");
      variables[name] = start;
      loops.set(pc, { name, end, step, next: matching.get(pc) });
      if ((step > 0 && start > end) || (step < 0 && start < end)) { loops.delete(pc); pc = matching.get(pc) + 1; continue; }
      pc += 1; continue;
    }
    if (/^NEXT\b/i.test(line)) {
      const forIndex = matching.get(pc), loop = loops.get(forIndex);
      const next = line.match(/^NEXT(?:\s+([A-Za-z_]\w*))?$/i);
      if (!next || (next[1] && next[1].toLowerCase() !== loop.name)) {
        throw new MathExpressionError(`NEXT variable does not match FOR at program line ${forIndex + 1}.`);
      }
      variables[loop.name] += loop.step;
      if ((loop.step > 0 && variables[loop.name] <= loop.end) || (loop.step < 0 && variables[loop.name] >= loop.end)) pc = forIndex + 1;
      else { loops.delete(forIndex); pc += 1; }
      continue;
    }
    if (/^IF\b/i.test(line)) {
      const match = line.match(/^IF\s+(.+?)\s+THEN(?:\s+(.*))?$/i);
      if (!match) throw new MathExpressionError(`Invalid IF statement at program line ${pc + 1}.`);
      if (!condition(match[1])) {
        pc = match[2] ? pc + 1 : matching.get(pc) + 1;
        continue;
      }
      if (match[2]) execute(match[2]);
      pc += 1; continue;
    }
    if (/^ENDIF$/i.test(line)) { pc += 1; continue; }
    if (/^(STOP|END)$/i.test(line)) break;
    execute(line);
    pc += 1;
  }
  return { variables, output };
}

export function calculateFinancial({ mode, principal, annualRate, periodsPerYear = 1, years, payment = 0 }) {
  const pv = Number(principal), rate = Number(annualRate) / 100;
  const periods = Number(periodsPerYear), duration = Number(years), pmt = Number(payment);
  if (![pv, rate, periods, duration, pmt].every(Number.isFinite) || pv < 0 || periods <= 0 || duration < 0) {
    throw new MathExpressionError("Enter finite values; principal and years cannot be negative, and periods per year must be positive.");
  }
  const n = Math.round(periods * duration);
  if (mode === "compound") {
    return pv * (1 + rate / periods) ** n;
  }
  if (mode === "simple") return pv * (1 + rate * duration);
  if (mode === "annuityFuture") {
    const periodicRate = rate / periods;
    if (periodicRate === 0) return pv + pmt * n;
    return pv * (1 + periodicRate) ** n + pmt * (((1 + periodicRate) ** n - 1) / periodicRate);
  }
  if (mode === "annuityPresent") {
    const periodicRate = rate / periods;
    if (periodicRate === 0) return pv + pmt * n;
    return pv + pmt * ((1 - (1 + periodicRate) ** -n) / periodicRate);
  }
  throw new MathExpressionError("Choose compound interest, simple interest, or an annuity calculation.");
}

export function calculateAmortization({ principal, annualRate, periodsPerYear = 12, years }) {
  const pv = Number(principal), annual = Number(annualRate) / 100;
  const periods = Number(periodsPerYear), duration = Number(years);
  if (![pv, annual, periods, duration].every(Number.isFinite) || pv < 0 || annual < 0
    || !Number.isInteger(periods) || periods < 1 || duration <= 0) {
    throw new MathExpressionError("Enter a non-negative principal and rate, positive years, and a whole number of payments per year.");
  }
  const count = Math.round(periods * duration);
  if (count < 1 || count > 1200) throw new MathExpressionError("Amortization schedules are limited to 1,200 payments.");
  const rate = annual / periods;
  const payment = rate === 0 ? pv / count : pv * rate / (1 - (1 + rate) ** -count);
  if (!Number.isFinite(payment)) throw new MathExpressionError("Payment is outside the supported numeric range.");
  let balance = pv, totalInterest = 0;
  const schedule = [];
  for (let period = 1; period <= count; period += 1) {
    const interest = balance * rate;
    const paid = period === count ? balance + interest : payment;
    const principalPaid = paid - interest;
    balance = Math.max(0, balance - principalPaid);
    totalInterest += interest;
    schedule.push({ period, payment: paid, principal: principalPaid, interest, balance });
  }
  return { payment, totalPaid: schedule.reduce((sum, item) => sum + item.payment, 0), totalInterest, schedule };
}

function validateCashFlows(flows) {
  const values = Array.isArray(flows) ? flows.map(Number) : String(flows).split(/[,\s]+/).filter(Boolean).map(Number);
  if (values.length < 2 || values.length > 255 || values.some(value => !Number.isFinite(value))) {
    throw new MathExpressionError("Enter 2 to 255 finite cash flows, starting with the time-zero amount.");
  }
  return values;
}

export function cashFlowNpv(cashFlows, annualRate) {
  const flows = validateCashFlows(cashFlows), rate = Number(annualRate) / 100;
  if (!Number.isFinite(rate) || rate <= -1) throw new MathExpressionError("Annual discount rate must be finite and greater than −100%.");
  let value = flows[0];
  for (let period = 1; period < flows.length; period += 1) value += flows[period] / (1 + rate) ** period;
  if (!Number.isFinite(value)) throw new MathExpressionError("NPV is outside the supported numeric range.");
  return value;
}

export function cashFlowIrr(cashFlows) {
  const flows = validateCashFlows(cashFlows);
  if (!flows.some(value => value < 0) || !flows.some(value => value > 0)) {
    throw new MathExpressionError("IRR requires at least one positive and one negative cash flow.");
  }
  const npvAt = rate => {
    let value = flows[0];
    for (let period = 1; period < flows.length; period += 1) value += flows[period] / (1 + rate) ** period;
    return value;
  };
  const lowerLog = Math.log(1e-6), upperLog = Math.log(101);
  const samples = 2048, roots = [];
  let previousRate = Math.exp(lowerLog) - 1, previousValue = npvAt(previousRate);
  const addRoot = rate => {
    if (!roots.some(existing => Math.abs(existing - rate) < 1e-7)) roots.push(rate);
  };
  if (previousValue === 0) addRoot(previousRate);
  for (let index = 1; index <= samples; index += 1) {
    const logRate = lowerLog + (upperLog - lowerLog) * index / samples;
    const rate = Math.exp(logRate) - 1, value = npvAt(rate);
    if (value === 0) addRoot(rate);
    else if (Number.isFinite(previousValue) && Number.isFinite(value) && previousValue !== 0
      && Math.sign(previousValue) !== Math.sign(value)) {
      let left = previousRate, right = rate, fLeft = previousValue;
      for (let iteration = 0; iteration < 100; iteration += 1) {
        const middle = (left + right) / 2, fMiddle = npvAt(middle);
        if (!Number.isFinite(fMiddle)) break;
        if (Math.abs(fMiddle) < 1e-12 || Math.abs(right - left) < 1e-12) { left = right = middle; break; }
        if (Math.sign(fMiddle) === Math.sign(fLeft)) { left = middle; fLeft = fMiddle; }
        else right = middle;
      }
      addRoot((left + right) / 2);
    }
    previousRate = rate;
    previousValue = value;
  }
  return roots.map(rate => rate * 100);
}

export function convertInterestRate(rate, periodsPerYear, direction = "nominalToEffective") {
  const value = Number(rate) / 100, periods = Number(periodsPerYear);
  if (!Number.isFinite(value) || value <= -1 || !Number.isInteger(periods) || periods < 1 || periods > 365) {
    throw new MathExpressionError("Enter a rate greater than −100% and an integer compounding frequency from 1 to 365.");
  }
  if (direction === "nominalToEffective") return ((1 + value / periods) ** periods - 1) * 100;
  if (direction === "effectiveToNominal") return ((1 + value) ** (1 / periods) - 1) * periods * 100;
  throw new MathExpressionError("Choose nominal-to-effective or effective-to-nominal conversion.");
}

export function calculateCostMargin({ cost, sellingPrice, marginPercent, solveFor = "margin" }) {
  let c = Number(cost), s = Number(sellingPrice), m = Number(marginPercent);
  if (!["cost", "sellingPrice", "margin"].includes(solveFor)) throw new MathExpressionError("Choose cost, selling price, or margin as the unknown.");
  if (solveFor !== "cost" && (!Number.isFinite(s) || s <= 0)) throw new MathExpressionError("Selling price must be greater than zero.");
  if (solveFor !== "sellingPrice" && (!Number.isFinite(c) || c < 0)) throw new MathExpressionError("Cost must be a non-negative finite amount.");
  if (solveFor !== "margin" && (!Number.isFinite(m) || m < 0 || m >= 100)) throw new MathExpressionError("Margin must be at least 0% and less than 100%.");
  if (solveFor === "margin") m = (s - c) / s * 100;
  if (solveFor === "cost") c = s * (1 - m / 100);
  if (solveFor === "sellingPrice") s = c / (1 - m / 100);
  if (![c, s, m].every(Number.isFinite) || c < 0 || s <= 0 || m < 0 || m >= 100) {
    throw new MathExpressionError("These cost, price, and margin values do not produce a valid non-negative margin below 100%.");
  }
  return { cost: c, sellingPrice: s, marginPercent: m };
}

export function daysBetweenDates(startDate, endDate) {
  const parse = (input, label) => {
    const match = String(input).match(/^(\d{4})-(\d{2})-(\d{2})$/);
    if (!match) throw new MathExpressionError(`Enter ${label} as YYYY-MM-DD.`);
    const [, yearText, monthText, dayText] = match;
    const year = Number(yearText), month = Number(monthText), day = Number(dayText);
    const date = new Date(0);
    date.setUTCHours(0, 0, 0, 0);
    date.setUTCFullYear(year, month - 1, day);
    if (date.getUTCFullYear() !== year || date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day) {
      throw new MathExpressionError(`Enter a valid ${label.toLowerCase()}.`);
    }
    return date.getTime();
  };
  return (parse(endDate, "end date") - parse(startDate, "start date")) / 86400000;
}

export function calculateDepreciation({ cost, salvage = 0, usefulLife, year, method = "straightLine", factor = 200 }) {
  const assetCost = Number(cost), residual = Number(salvage), life = Number(usefulLife), selectedYear = Number(year);
  const multiplier = Number(factor);
  if (![assetCost, residual, life, selectedYear, multiplier].every(Number.isFinite)
    || assetCost < 0 || residual < 0 || residual > assetCost || !Number.isInteger(life) || life < 1
    || !Number.isInteger(selectedYear) || selectedYear < 1 || selectedYear > life) {
    throw new MathExpressionError("Enter finite cost/residual values, a positive whole-number life, and a year within that life.");
  }
  if (method === "straightLine") {
    const annual = (assetCost - residual) / life;
    return { depreciation: annual, remainingValue: assetCost - annual * selectedYear };
  }
  if (method !== "decliningBalance" || multiplier <= 0 || multiplier > 1000) {
    throw new MathExpressionError("Choose straight-line or declining-balance depreciation with a factor from 0 to 1,000%.");
  }
  let remainingValue = assetCost, depreciation = 0;
  for (let period = 1; period <= selectedYear; period += 1) {
    depreciation = Math.min(remainingValue - residual, remainingValue * multiplier / life / 100);
    if (period === selectedYear) remainingValue -= depreciation;
    else remainingValue -= depreciation;
  }
  return { depreciation, remainingValue };
}

function logCombination(n, k) {
  let sum = 0;
  for (let i = 1; i <= k; i += 1) sum += Math.log(n - k + i) - Math.log(i);
  return sum;
}

export function binomialProbability(trials, probability, observed, cumulative = false) {
  const n = Number(trials), p = Number(probability), x = Number(observed);
  if (!Number.isInteger(n) || n < 0 || n > 10000 || !Number.isFinite(p) || p < 0 || p > 1
    || !Number.isInteger(x) || x < 0 || x > n) {
    throw new MathExpressionError("Use an integer trial count from 0 to 10,000, a probability from 0 to 1, and a valid integer outcome.");
  }
  const probabilityAt = k => {
    if (p === 0) return k === 0 ? 1 : 0;
    if (p === 1) return k === n ? 1 : 0;
    return Math.exp(logCombination(n, k) + k * Math.log(p) + (n - k) * Math.log1p(-p));
  };
  if (!cumulative) return probabilityAt(x);
  let sum = 0;
  for (let k = 0; k <= x; k += 1) sum += probabilityAt(k);
  return Math.min(1, sum);
}

export function poissonProbability(rate, observed, cumulative = false) {
  const lambda = Number(rate), x = Number(observed);
  if (!Number.isFinite(lambda) || lambda < 0 || !Number.isInteger(x) || x < 0 || x > 10000) {
    throw new MathExpressionError("Use a non-negative finite rate and a whole-number outcome from 0 to 10,000.");
  }
  const probabilityAt = k => {
    if (lambda === 0) return k === 0 ? 1 : 0;
    let logFactorial = 0;
    for (let i = 2; i <= k; i += 1) logFactorial += Math.log(i);
    return Math.exp(-lambda + k * Math.log(lambda) - logFactorial);
  };
  if (!cumulative) return probabilityAt(x);
  let sum = 0;
  for (let k = 0; k <= x; k += 1) sum += probabilityAt(k);
  return Math.min(1, sum);
}

export function parseMatrix(text) {
  const rows = text.trim().split(/[;\n]+/).map(row => row.split(/[,\s]+/).filter(Boolean).map(Number));
  if (!rows.length || rows.some(row => row.some(value => !Number.isFinite(value)))) {
    throw new MathExpressionError("Enter matrix rows as finite numbers separated by commas or spaces.");
  }
  if (!rows[0].length || rows.some(row => row.length !== rows[0].length)) throw new MathExpressionError("Every matrix row must have the same number of entries.");
  if (rows.length > 8 || rows[0].length > 8) throw new MathExpressionError("Matrices are limited to 8 × 8.");
  return rows;
}

export function matrixInverse(matrix) {
  const n = matrix.length;
  if (!n || matrix.some(row => row.length !== n || row.some(value => !Number.isFinite(value)))) {
    throw new MathExpressionError("Inverse requires a finite square matrix.");
  }
  const scale = Math.max(...matrix.flat().map(Math.abs));
  const augmented = matrix.map((row, i) => [...row, ...Array.from({ length: n }, (_, j) => Number(i === j))]);
  for (let column = 0; column < n; column += 1) {
    let pivot = column;
    for (let row = column + 1; row < n; row += 1) {
      if (Math.abs(augmented[row][column]) > Math.abs(augmented[pivot][column])) pivot = row;
    }
    if (augmented[pivot][column] === 0 || Math.abs(augmented[pivot][column]) <= Number.EPSILON * scale) {
      throw new MathExpressionError("This matrix is singular and has no inverse.");
    }
    [augmented[column], augmented[pivot]] = [augmented[pivot], augmented[column]];
    const divisor = augmented[column][column];
    augmented[column] = augmented[column].map(value => value / divisor);
    for (let row = 0; row < n; row += 1) {
      if (row === column) continue;
      const factor = augmented[row][column];
      augmented[row] = augmented[row].map((value, index) => value - factor * augmented[column][index]);
    }
  }
  return augmented.map(row => row.slice(n));
}

export function calculateMatrix(matrixA, operation, matrixB = null) {
  const rowsA = matrixA.length, columnsA = matrixA[0]?.length ?? 0;
  if (!rowsA || !columnsA || rowsA > 8 || columnsA > 8 || matrixA.some(row => row.length !== columnsA || row.some(value => !Number.isFinite(value)))) {
    throw new MathExpressionError("Enter a finite matrix with at most 8 rows and columns.");
  }
  if (operation === "determinant") {
    if (rowsA !== columnsA) throw new MathExpressionError("A determinant is defined only for square matrices.");
    return matrixDeterminant(matrixA);
  }
  if (operation === "transpose") return matrixA[0].map((_, column) => matrixA.map(row => row[column]));
  if (operation === "inverse") return matrixInverse(matrixA);
  if (!matrixB || !matrixB.length || matrixB.some(row => !row.length || row.some(value => !Number.isFinite(value)))) {
    throw new MathExpressionError("Enter a second finite matrix.");
  }
  if (operation === "add" || operation === "subtract") {
    if (matrixB.length !== rowsA || matrixB.some(row => row.length !== columnsA)) throw new MathExpressionError("Matrix addition and subtraction require matching dimensions.");
    const sign = operation === "add" ? 1 : -1;
    return matrixA.map((row, i) => row.map((value, j) => value + sign * matrixB[i][j]));
  }
  if (operation === "multiply") {
    const columnsB = matrixB[0].length;
    if (matrixB.some(row => row.length !== columnsB) || columnsA !== matrixB.length) {
      throw new MathExpressionError("Matrix multiplication requires the columns of A to match the rows of B.");
    }
    return matrixA.map(row => matrixB[0].map((_, column) => row.reduce((sum, value, k) => sum + value * matrixB[k][column], 0)));
  }
  throw new MathExpressionError("Choose a supported matrix operation.");
}

export function solvePolynomial(coefficients, options = {}) {
  const values = coefficients.map(Number);
  if (!values.length || values.some(value => !Number.isFinite(value))) throw new MathExpressionError("Enter finite polynomial coefficients in descending order.");
  while (values.length > 1 && values[0] === 0) values.shift();
  const degree = values.length - 1;
  if (degree < 1) throw new MathExpressionError("A non-zero polynomial of degree at least 1 is required.");
  if (degree > 8) throw new MathExpressionError("Polynomial solving is limited to degree 8.");
  if (degree === 1) return [{ real: -values[1] / values[0], imaginary: 0 }];
  if (degree === 2) {
    return solveQuadratic(...values).roots.map(root => typeof root === "number" ? { real: root, imaginary: 0 } : root);
  }
  const lead = values[0];
  const monic = values.map(value => value / lead);
  const radius = Math.max(1, 1 + Math.max(...monic.slice(1).map(Math.abs)));
  let roots = Array.from({ length: degree }, (_, k) => {
    const angle = 2 * Math.PI * (k + 0.5) / degree;
    return complex(radius * Math.cos(angle), radius * Math.sin(angle));
  });
  let converged = false;
  for (let iteration = 0; iteration < 4000; iteration += 1) {
    let maxChange = 0;
    const next = roots.map((root, index) => {
      let value = complex(monic[0]);
      for (let coefficient = 1; coefficient < monic.length; coefficient += 1) {
        value = add(multiply(value, root), complex(monic[coefficient]));
      }
      let denominator = complex(1);
      for (let other = 0; other < roots.length; other += 1) {
        if (other !== index) denominator = multiply(denominator, add(root, complex(-roots[other].real, -roots[other].imaginary)));
      }
      if (magnitude(denominator) < 1e-24) denominator = add(denominator, complex(1e-12, 1e-12));
      const delta = divide(value, denominator);
      maxChange = Math.max(maxChange, magnitude(delta));
      return add(root, complex(-delta.real, -delta.imaginary));
    });
    roots = next;
    if (maxChange < 1e-12) { converged = true; break; }
  }
  const residual = roots.map(root => {
    let value = complex(monic[0]);
    for (let coefficient = 1; coefficient < monic.length; coefficient += 1) value = add(multiply(value, root), complex(monic[coefficient]));
    return magnitude(value);
  });
  if (!converged || residual.some(value => value > 1e-7)) {
    throw new MathExpressionError("Polynomial solver did not converge reliably; try a lower degree or simpler coefficients.");
  }
  return roots.map(root => ({
    real: root.real,
    imaginary: Math.abs(root.imaginary) <= 1e-7 * Math.max(1, Math.abs(root.real)) ? 0 : root.imaginary
  }))
    .sort((a, b) => a.real - b.real || a.imaginary - b.imaginary);
}

export function estimateLimit(source, point, direction = "both", options = {}) {
  const at = Number(point);
  if (!Number.isFinite(at)) throw new MathExpressionError("Limit point must be finite.");
  if (!["left", "right", "both"].includes(direction)) throw new MathExpressionError("Choose left, right, or two-sided limit.");
  const variableName = options.variableName ?? "x";
  const sampleSide = sign => {
    const samples = [];
    for (let i = 0; i < 24; i += 1) {
      const h = Math.max(1, Math.abs(at)) * 0.1 * (0.5 ** i);
      try {
        samples.push(evaluateExpression(source, { ...options.variables, [variableName]: at + sign * h }, options));
      } catch {
        if (!samples.length) throw new MathExpressionError(`The function is not defined immediately to the ${sign < 0 ? "left" : "right"} of this point.`);
        break;
      }
    }
    if (samples.length < 6) throw new MathExpressionError("Not enough valid samples to estimate the limit.");
    const tail = samples.slice(-5);
    const scale = Math.max(1, ...tail.map(Math.abs));
    const differences = tail.slice(1).map((value, index) => Math.abs(value - tail[index]));
    const converged = differences.slice(-2).every(value => value <= 1e-7 * scale)
      && differences.at(-1) <= differences[0] * 1.1;
    if (converged) return tail.at(-1);
    const first = samples.at(-6), last = samples.at(-1);
    const sameSign = Math.sign(first) === Math.sign(last);
    const growsWithoutFlattening = tail.slice(1).every((value, index) => Math.abs(value) > Math.abs(tail[index]))
      && differences.at(-1) >= differences[0] * 0.5;
    if (sameSign && growsWithoutFlattening && Math.abs(last) > Math.max(10, Math.abs(first) * 1.1)) {
      return Math.sign(last) * Infinity;
    }
    throw new MathExpressionError(`The ${sign < 0 ? "left" : "right"}-hand limit did not converge to a finite value.`);
  };
  if (direction !== "both") return sampleSide(direction === "left" ? -1 : 1);
  const left = sampleSide(-1), right = sampleSide(1);
  if (left === right) return left;
  if (Number.isFinite(left) && Number.isFinite(right) && Math.abs(left - right) <= 1e-7 * Math.max(1, Math.abs(left), Math.abs(right))) return (left + right) / 2;
  throw new MathExpressionError("The two-sided limit does not exist because the one-sided limits differ.");
}
