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
