const FUNCTIONS = new Set([
  "sin", "cos", "tan", "asin", "acos", "atan", "sinh", "cosh", "tanh",
  "asinh", "acosh", "atanh", "sqrt", "cbrt", "abs", "exp", "ln", "log",
  "root", "ncr", "npr", "floor", "ceil", "round", "sign", "trunc", "frac",
  "mod", "gcd", "lcm", "rand", "randint", "dms", "min", "max"
]);

export class MathExpressionError extends Error {
  constructor(message) {
    super(message);
    this.name = "MathExpressionError";
  }
}

function tokenize(source) {
  const text = source.replaceAll("π", "pi").replaceAll("φ", "phi")
    .replaceAll("÷", "/").replaceAll("×", "*").replaceAll("−", "-");
  const tokens = [];
  let index = 0;
  while (index < text.length) {
    if (/\s/.test(text[index])) { index += 1; continue; }
    const rest = text.slice(index);
    const number = rest.match(/^(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?/);
    if (number) {
      const value = Number(number[0]);
      if (!Number.isFinite(value)) throw new MathExpressionError("Number is out of range.");
      tokens.push({ type: "number", value });
      index += number[0].length;
      continue;
    }
    const identifier = rest.match(/^[a-zA-Z_][a-zA-Z_0-9]*/);
    if (identifier) {
      tokens.push({ type: "identifier", value: identifier[0].toLowerCase() });
      index += identifier[0].length;
      continue;
    }
    if ("+-*/^!%(),°".includes(text[index])) {
      tokens.push({ type: text[index] === "(" || text[index] === ")" || text[index] === "," || text[index] === "!" || text[index] === "%" || text[index] === "°" ? text[index] : "operator", value: text[index] });
      index += 1;
      continue;
    }
    throw new MathExpressionError(`Unexpected character “${text[index]}”.`);
  }
  if (!tokens.length) throw new MathExpressionError("Enter an expression to calculate.");
  return tokens;
}

class Parser {
  constructor(source) {
    this.tokens = tokenize(source);
    this.index = 0;
  }
  peek() { return this.tokens[this.index]; }
  take() { return this.tokens[this.index++]; }
  parse() {
    const tree = this.expression(0);
    if (this.peek()) throw new MathExpressionError(`Unexpected “${this.peek().value}”.`);
    return tree;
  }
  expression(minimum) {
    let left = this.prefix();
    while (this.peek()) {
      const token = this.peek();
      if (token.type === "!" || token.type === "%" || token.type === "°") {
        if (40 < minimum) break;
        this.take();
        left = { type: "postfix", op: token.type, value: left };
        continue;
      }
      let operator = token.type === "operator" ? token.value : null;
      let implicit = false;
      if (!operator && (token.type === "number" || token.type === "identifier" || token.type === "(")) {
        operator = "*";
        implicit = true;
      }
      const precedence = operator === "+" || operator === "-" ? 10
        : operator === "*" || operator === "/" ? 20
          : operator === "^" ? 30 : -1;
      if (precedence < minimum) break;
      if (!implicit) this.take();
      const right = this.expression(operator === "^" ? precedence : precedence + 1);
      left = { type: "binary", op: operator, left, right };
    }
    return left;
  }
  prefix() {
    const token = this.take();
    if (!token) throw new MathExpressionError("Expression is incomplete.");
    if (token.type === "number") return { type: "number", value: token.value };
    if (token.type === "operator" && (token.value === "+" || token.value === "-")) {
      return { type: "unary", op: token.value, value: this.expression(25) };
    }
    if (token.type === "(") {
      const inner = this.expression(0);
      if (this.peek()?.type !== ")") throw new MathExpressionError("A closing parenthesis is missing.");
      this.take();
      return inner;
    }
    if (token.type === "identifier") {
      if (FUNCTIONS.has(token.value) && this.peek()?.type === "(") {
        this.take();
        const args = [];
        if (this.peek()?.type !== ")") {
          do {
            args.push(this.expression(0));
            if (this.peek()?.type !== ",") break;
            this.take();
          } while (true);
        }
        if (this.peek()?.type !== ")") throw new MathExpressionError("A closing parenthesis is missing.");
        this.take();
        return { type: "call", name: token.value, args };
      }
      return token.value === "pi" ? { type: "number", value: Math.PI }
        : token.value === "e" ? { type: "number", value: Math.E }
          : token.value === "phi" ? { type: "number", value: (1 + Math.sqrt(5)) / 2 }
            : { type: "variable", name: token.value };
    }
    throw new MathExpressionError(`Unexpected “${token.value}”.`);
  }
}

export function parseExpression(source) {
  if (typeof source !== "string") throw new MathExpressionError("Expression must be text.");
  return new Parser(source).parse();
}

function finite(value) {
  if (!Number.isFinite(value)) throw new MathExpressionError("The result is undefined or outside the real-number domain.");
  return value;
}
function integer(value, label) {
  if (!Number.isInteger(value) || value < 0) throw new MathExpressionError(`${label} must be a non-negative integer.`);
  return value;
}
function factorial(value) {
  integer(value, "Factorial input");
  if (value > 170) throw new MathExpressionError("Factorials are supported up to 170!.");
  let result = 1;
  for (let i = 2; i <= value; i += 1) result *= i;
  return result;
}
function gcd(a, b) {
  integer(Math.abs(a), "gcd arguments");
  integer(Math.abs(b), "gcd arguments");
  while (b !== 0) [a, b] = [b, a % b];
  return Math.abs(a);
}

function evaluateCall(name, args, options) {
  const one = () => {
    if (args.length !== 1) throw new MathExpressionError(`${name} expects one argument.`);
    return args[0];
  };
  const angleIn = options.angleMode === "DEG" ? Math.PI / 180 : 1;
  const angleOut = options.angleMode === "DEG" ? 180 / Math.PI : 1;
  let value;
  switch (name) {
    case "sin": value = Math.sin(one() * angleIn); break;
    case "cos": value = Math.cos(one() * angleIn); break;
    case "tan": value = Math.tan(one() * angleIn); break;
    case "asin": value = Math.asin(one()) * angleOut; break;
    case "acos": value = Math.acos(one()) * angleOut; break;
    case "atan": value = Math.atan(one()) * angleOut; break;
    case "sinh": value = Math.sinh(one()); break;
    case "cosh": value = Math.cosh(one()); break;
    case "tanh": value = Math.tanh(one()); break;
    case "asinh": value = Math.asinh(one()); break;
    case "acosh": value = Math.acosh(one()); break;
    case "atanh": value = Math.atanh(one()); break;
    case "sqrt": value = Math.sqrt(one()); break;
    case "cbrt": value = Math.cbrt(one()); break;
    case "abs": value = Math.abs(one()); break;
    case "exp": value = Math.exp(one()); break;
    case "ln": value = Math.log(one()); break;
    case "log":
      if (args.length < 1 || args.length > 2) throw new MathExpressionError("log expects one argument, or a value and base.");
      value = Math.log(args[0]) / (args.length === 2 ? Math.log(args[1]) : Math.LN10);
      break;
    case "root":
      if (args.length !== 2) throw new MathExpressionError("root expects a value and an index.");
      if (args[0] < 0 && Number.isInteger(args[1]) && Math.abs(args[1] % 2) === 1) value = -((-args[0]) ** (1 / args[1]));
      else value = args[0] ** (1 / args[1]);
      break;
    case "ncr":
    case "npr": {
      if (args.length !== 2) throw new MathExpressionError(`${name} expects n and r.`);
      const n = integer(args[0], "n");
      const r = integer(args[1], "r");
      if (r > n) throw new MathExpressionError("r cannot be greater than n.");
      if (n > 170) throw new MathExpressionError("n must be 170 or less.");
      value = name === "npr" ? factorial(n) / factorial(n - r) : factorial(n) / (factorial(r) * factorial(n - r));
      break;
    }
    case "floor": value = Math.floor(one()); break;
    case "ceil": value = Math.ceil(one()); break;
    case "round": value = Math.round(one()); break;
    case "sign": value = Math.sign(one()); break;
    case "trunc": value = Math.trunc(one()); break;
    case "frac": value = one() - Math.trunc(args[0]); break;
    case "mod":
      if (args.length !== 2) throw new MathExpressionError("mod expects two arguments.");
      if (args[1] === 0) throw new MathExpressionError("Cannot divide by zero.");
      value = args[0] % args[1];
      break;
    case "gcd":
    case "lcm":
      if (args.length !== 2 || !args.every(Number.isInteger)) throw new MathExpressionError(`${name} expects two integers.`);
      value = name === "gcd" ? gcd(args[0], args[1]) : args[0] === 0 || args[1] === 0 ? 0 : Math.abs((args[0] / gcd(args[0], args[1])) * args[1]);
      break;
    case "rand":
      if (args.length !== 0) throw new MathExpressionError("rand expects no arguments.");
      value = Math.random();
      break;
    case "randint":
      if (args.length !== 2 || !args.every(Number.isSafeInteger) || args[1] < args[0]) {
        throw new MathExpressionError("randint expects ordered integer lower and upper bounds.");
      }
      if (args[1] - args[0] > 2 ** 32) throw new MathExpressionError("randint range is too large.");
      value = args[0] + Math.floor(Math.random() * (args[1] - args[0] + 1));
      break;
    case "dms":
      if (args.length !== 3 || !args.every(Number.isFinite) || Math.abs(args[1]) >= 60 || Math.abs(args[2]) >= 60) {
        throw new MathExpressionError("dms expects degrees, minutes, and seconds; minutes and seconds must be less than 60.");
      }
      value = Math.sign(args[0] || 1) * (Math.abs(args[0]) + Math.abs(args[1]) / 60 + Math.abs(args[2]) / 3600);
      break;
    case "min":
    case "max":
      if (args.length < 1) throw new MathExpressionError(`${name} expects at least one argument.`);
      value = Math[name](...args);
      break;
    default: throw new MathExpressionError(`Unknown function “${name}”.`);
  }
  return finite(value);
}

function evaluateNode(node, scope, options) {
  switch (node.type) {
    case "number": return node.value;
    case "variable": {
      const value = scope[node.name];
      if (value === undefined) throw new MathExpressionError(`Variable “${node.name}” has no value.`);
      return finite(Number(value));
    }
    case "unary": return node.op === "-" ? -evaluateNode(node.value, scope, options) : evaluateNode(node.value, scope, options);
    case "postfix": {
      const value = evaluateNode(node.value, scope, options);
      if (node.op === "!") return factorial(value);
      if (node.op === "%") return value / 100;
      return options.angleMode === "DEG" ? value : value * Math.PI / 180;
    }
    case "binary": {
      const left = evaluateNode(node.left, scope, options);
      const right = evaluateNode(node.right, scope, options);
      switch (node.op) {
        case "+": return finite(left + right);
        case "-": return finite(left - right);
        case "*": return finite(left * right);
        case "/":
          if (right === 0) throw new MathExpressionError("Cannot divide by zero.");
          return finite(left / right);
        case "^": return finite(left ** right);
        default: throw new MathExpressionError("Unsupported operator.");
      }
    }
    case "call": return evaluateCall(node.name, node.args.map(arg => evaluateNode(arg, scope, options)), options);
    default: throw new MathExpressionError("Invalid expression.");
  }
}

export function evaluateExpression(source, variables = {}, options = {}) {
  return evaluateNode(parseExpression(source), variables, { angleMode: options.angleMode ?? "RAD" });
}

const num = value => ({ type: "number", value });
const variable = name => ({ type: "variable", name });
const unary = (op, value) => ({ type: "unary", op, value });
const binary = (op, left, right) => ({ type: "binary", op, left, right });
const call = (name, ...args) => ({ type: "call", name, args });
function isNumber(node, value) { return node?.type === "number" && (value === undefined || node.value === value); }
function simplify(node) {
  if (node.type === "unary") {
    const value = simplify(node.value);
    if (isNumber(value)) return num(node.op === "-" ? -value.value : value.value);
    if (node.op === "-" && value.type === "unary" && value.op === "-") return value.value;
    return unary(node.op, value);
  }
  if (node.type === "binary") {
    const left = simplify(node.left);
    const right = simplify(node.right);
    if (isNumber(left) && isNumber(right)) {
      const op = node.op;
      const result = op === "+" ? left.value + right.value : op === "-" ? left.value - right.value
        : op === "*" ? left.value * right.value : op === "/" ? left.value / right.value : left.value ** right.value;
      if (Number.isFinite(result)) return num(result);
    }
    if (node.op === "+" && isNumber(left, 0)) return right;
    if ((node.op === "+" || node.op === "-") && isNumber(right, 0)) return left;
    if (node.op === "*" && (isNumber(left, 0) || isNumber(right, 0))) return num(0);
    if (node.op === "*" && isNumber(left, 1)) return right;
    if (node.op === "*" && isNumber(right, 1)) return left;
    if (node.op === "/" && isNumber(right, 1)) return left;
    if (node.op === "^" && isNumber(right, 1)) return left;
    if (node.op === "^" && isNumber(right, 0)) return num(1);
    return binary(node.op, left, right);
  }
  if (node.type === "call") return call(node.name, ...node.args.map(simplify));
  if (node.type === "postfix") return { ...node, value: simplify(node.value) };
  return node;
}

function differentiateNode(node, variableName, angleMode) {
  switch (node.type) {
    case "number": return num(0);
    case "variable": return num(node.name === variableName ? 1 : 0);
    case "unary": return unary(node.op, differentiateNode(node.value, variableName, angleMode));
    case "postfix":
      if (node.op === "!") throw new MathExpressionError("Cannot symbolically differentiate factorials.");
      return binary("*", num(node.op === "%" ? 0.01 : angleMode === "DEG" ? 1 : Math.PI / 180), differentiateNode(node.value, variableName, angleMode));
    case "binary": {
      const { left, right, op } = node;
      const dl = differentiateNode(left, variableName, angleMode);
      const dr = differentiateNode(right, variableName, angleMode);
      if (op === "+") return binary("+", dl, dr);
      if (op === "-") return binary("-", dl, dr);
      if (op === "*") return binary("+", binary("*", dl, right), binary("*", left, dr));
      if (op === "/") return binary("/", binary("-", binary("*", dl, right), binary("*", left, dr)), binary("^", right, num(2)));
      if (right.type === "number") return binary("*", binary("*", right, binary("^", left, num(right.value - 1))), dl);
      return binary("*", binary("^", left, right), binary("+",
        binary("*", dr, call("ln", left)),
        binary("*", right, binary("/", dl, left))));
    }
    case "call": {
      const arg = node.args[0];
      if (!arg || node.args.length !== 1) throw new MathExpressionError(`Cannot symbolically differentiate ${node.name} with these arguments.`);
      const dArg = differentiateNode(arg, variableName, angleMode);
      const toRadians = angleMode === "DEG" ? Math.PI / 180 : 1;
      const fromRadians = angleMode === "DEG" ? 180 / Math.PI : 1;
      const outer = {
        sin: () => binary("*", num(toRadians), call("cos", arg)),
        cos: () => binary("*", num(-toRadians), call("sin", arg)),
        tan: () => binary("*", num(toRadians), binary("/", num(1), binary("^", call("cos", arg), num(2)))),
        ln: () => binary("/", num(1), arg),
        log: () => binary("/", num(1), binary("*", arg, num(Math.LN10))),
        exp: () => call("exp", arg),
        sqrt: () => binary("/", num(1), binary("*", num(2), call("sqrt", arg))),
        abs: () => binary("/", arg, call("abs", arg)),
        sinh: () => call("cosh", arg),
        cosh: () => call("sinh", arg),
        tanh: () => binary("/", num(1), binary("^", call("cosh", arg), num(2))),
        asin: () => binary("*", num(fromRadians), binary("/", num(1), call("sqrt", binary("-", num(1), binary("^", arg, num(2)))))),
        acos: () => binary("*", num(-fromRadians), binary("/", num(1), call("sqrt", binary("-", num(1), binary("^", arg, num(2)))))),
        atan: () => binary("*", num(fromRadians), binary("/", num(1), binary("+", num(1), binary("^", arg, num(2))))),
        asinh: () => binary("/", num(1), call("sqrt", binary("+", binary("^", arg, num(2)), num(1)))),
        cbrt: () => binary("/", num(1), binary("*", num(3), binary("^", call("cbrt", arg), num(2)))),
        asinh: () => binary("/", num(1), call("sqrt", binary("+", binary("^", arg, num(2)), num(1))))
      }[node.name];
      if (!outer) throw new MathExpressionError(`Symbolic differentiation of ${node.name} is not supported.`);
      return binary("*", outer(), dArg);
    }
    default: throw new MathExpressionError("Cannot differentiate this expression.");
  }
}

export function differentiateExpression(source, variableName = "x", options = {}) {
  return simplify(differentiateNode(parseExpression(source), variableName, options.angleMode ?? "RAD"));
}

function precedence(node) {
  if (node.type === "binary") return node.op === "+" || node.op === "-" ? 10 : node.op === "*" || node.op === "/" ? 20 : 30;
  if (node.type === "unary") return 25;
  if (node.type === "postfix") return 40;
  return 50;
}
export function formatExpression(node, parentPrecedence = 0) {
  let result;
  if (node.type === "number") result = Number.isInteger(node.value) ? String(node.value) : String(Number(node.value.toPrecision(10)));
  else if (node.type === "variable") result = node.name;
  else if (node.type === "unary") result = `${node.op}${formatExpression(node.value, 25)}`;
  else if (node.type === "postfix") result = `${formatExpression(node.value, 40)}${node.op}`;
  else if (node.type === "call") result = `${node.name}(${node.args.map(arg => formatExpression(arg)).join(", ")})`;
  else {
    const prec = precedence(node);
    const left = formatExpression(node.left, prec);
    const right = formatExpression(node.right, prec + (node.op === "^" ? -1 : 1));
    result = node.op === "*" && isNumber(node.left, -1) ? `-${formatExpression(node.right, prec)}`
      : `${left} ${node.op} ${right}`;
  }
  return precedence(node) < parentPrecedence ? `(${result})` : result;
}

function integrateNode(node, variableName, angleMode) {
  if (node.type === "number" || (node.type === "variable" && node.name !== variableName)) {
    return binary("*", node, variable(variableName));
  }
  if (node.type === "variable" && node.name === variableName) return binary("/", binary("^", variableName === "x" ? variable("x") : variable(variableName), num(2)), num(2));
  if (node.type === "unary") return unary(node.op, integrateNode(node.value, variableName, angleMode));
  if (node.type === "binary") {
    const { left, right, op } = node;
    if (op === "+" || op === "-") return binary(op, integrateNode(left, variableName, angleMode), integrateNode(right, variableName, angleMode));
    if (op === "*") {
      if (left.type !== "number" && right.type === "number") return binary("*", right, integrateNode(left, variableName, angleMode));
      if (left.type === "number") return binary("*", left, integrateNode(right, variableName, angleMode));
    }
    if (op === "^" && left.type === "variable" && left.name === variableName && right.type === "number") {
      if (right.value === -1) return call("ln", call("abs", variable(variableName)));
      return binary("/", binary("^", variable(variableName), num(right.value + 1)), num(right.value + 1));
    }
    throw new MathExpressionError("An exact antiderivative is not available for this expression. Use a definite integral instead.");
  }
  if (node.type === "call" && node.args.length === 1 && node.args[0].type === "variable" && node.args[0].name === variableName) {
    const fromRadians = angleMode === "DEG" ? 180 / Math.PI : 1;
    switch (node.name) {
      case "sin": return binary("*", num(-fromRadians), call("cos", variable(variableName)));
      case "cos": return binary("*", num(fromRadians), call("sin", variable(variableName)));
      case "exp": return call("exp", variable(variableName));
      case "ln": return binary("-", binary("*", variable(variableName), call("ln", variable(variableName))), variable(variableName));
      case "sinh": return call("cosh", variable(variableName));
      case "cosh": return call("sinh", variable(variableName));
      default: break;
    }
  }
  throw new MathExpressionError("An exact antiderivative is not available for this expression. Use a definite integral instead.");
}

export function integrateExpression(source, variableName = "x", options = {}) {
  return simplify(integrateNode(parseExpression(source), variableName, options.angleMode ?? "RAD"));
}

export function definiteIntegral(source, lower, upper, options = {}) {
  const a = Number(lower), b = Number(upper);
  if (!Number.isFinite(a) || !Number.isFinite(b)) throw new MathExpressionError("Integration bounds must be finite numbers.");
  if (a === b) return 0;
  const sign = a < b ? 1 : -1;
  const left = Math.min(a, b), right = Math.max(a, b);
  const f = x => evaluateExpression(source, { ...options.variables, [options.variableName ?? "x"]: x }, options);
  const fa = f(left), fb = f(right), middle = (left + right) / 2, fm = f(middle);
  const whole = (right - left) * (fa + 4 * fm + fb) / 6;
  const tolerance = options.tolerance ?? 1e-9;
  const maxDepth = options.maxDepth ?? 20;
  function refine(lo, hi, flo, fmid, fhi, estimate, epsilon, depth) {
    const mid = (lo + hi) / 2, q1 = (lo + mid) / 2, q3 = (mid + hi) / 2;
    const fq1 = f(q1), fq3 = f(q3);
    const first = (mid - lo) * (flo + 4 * fq1 + fmid) / 6;
    const second = (hi - mid) * (fmid + 4 * fq3 + fhi) / 6;
    const delta = first + second - estimate;
    if (depth <= 0) {
      if (Math.abs(delta) > epsilon * 15) throw new MathExpressionError("Integral did not converge within the refinement limit.");
      return first + second + delta / 15;
    }
    if (Math.abs(delta) <= epsilon * 15) return first + second + delta / 15;
    return refine(lo, mid, flo, fq1, fmid, first, epsilon / 2, depth - 1)
      + refine(mid, hi, fmid, fq3, fhi, second, epsilon / 2, depth - 1);
  }
  return finite(sign * refine(left, right, fa, fm, fb, whole, tolerance, maxDepth));
}

export function derivativeAt(source, x, options = {}) {
  const h = Math.max(1e-5, Math.abs(x) * 1e-5);
  const variables = options.variables ?? {};
  const at = point => evaluateExpression(source, { ...variables, [options.variableName ?? "x"]: point }, options);
  return finite((at(x - 2 * h) - 8 * at(x - h) + 8 * at(x + h) - at(x + 2 * h)) / (12 * h));
}

export function findRoots(source, lower, upper, options = {}) {
  let a = Number(lower), b = Number(upper);
  if (!Number.isFinite(a) || !Number.isFinite(b) || a === b) throw new MathExpressionError("Choose two different finite bounds.");
  if (a > b) [a, b] = [b, a];
  const variableName = options.variableName ?? "x";
  const f = x => evaluateExpression(source, { ...options.variables, [variableName]: x }, options);
  const samples = options.samples ?? 800;
  const roots = [];
  let x0 = a, y0;
  try { y0 = f(x0); } catch { y0 = NaN; }
  for (let i = 1; i <= samples; i += 1) {
    const x1 = a + (b - a) * i / samples;
    let y1;
    try { y1 = f(x1); } catch { y1 = NaN; }
    if (Number.isFinite(y0) && Math.abs(y0) < 1e-9) roots.push(x0);
    if (Number.isFinite(y0) && Number.isFinite(y1) && y0 * y1 < 0) {
      let lo = x0, hi = x1, flo = y0;
      let validBracket = true;
      for (let step = 0; step < 70 && hi - lo > 1e-12; step += 1) {
        const mid = (lo + hi) / 2;
        let fm;
        try { fm = f(mid); } catch { validBracket = false; break; }
        if (Math.abs(fm) < 1e-13) { lo = mid; hi = mid; break; }
        if (flo * fm <= 0) hi = mid;
        else { lo = mid; flo = fm; }
      }
      if (validBracket) {
        const candidate = (lo + hi) / 2;
        try {
          if (Math.abs(f(candidate)) <= 1e-7) roots.push(candidate);
        } catch { /* A discontinuity is not a real root. */ }
      }
    }
    x0 = x1; y0 = y1;
  }
  if (Number.isFinite(y0) && Math.abs(y0) < 1e-9) roots.push(x0);
  return roots.filter((root, index) => roots.findIndex(other => Math.abs(root - other) < 1e-6) === index);
}

export function findStationaryPoints(source, lower, upper, options = {}) {
  const derivative = differentiateExpression(source, options.variableName ?? "x", options);
  const derivativeText = formatExpression(derivative);
  const roots = findRoots(derivativeText, lower, upper, options);
  const delta = Math.max(1e-4, Math.abs(Number(upper) - Number(lower)) / 10000);
  return roots.map(x => {
    const y = evaluateExpression(source, { ...options.variables, [options.variableName ?? "x"]: x }, options);
    const before = derivativeAt(source, x - delta, options);
    const after = derivativeAt(source, x + delta, options);
    const type = before > 0 && after < 0 ? "local maximum" : before < 0 && after > 0 ? "local minimum" : "stationary point";
    return { x, y, type };
  });
}

export function solveQuadratic(a, b, c) {
  a = Number(a); b = Number(b); c = Number(c);
  if (![a, b, c].every(Number.isFinite)) throw new MathExpressionError("Enter finite equation coefficients.");
  if (a === 0) {
    if (b === 0) return { type: c === 0 ? "all" : "none", roots: [] };
    return { type: "linear", roots: [-c / b] };
  }
  const discriminant = b * b - 4 * a * c;
  if (!Number.isFinite(discriminant)) throw new MathExpressionError("The equation coefficients are outside the supported numeric range.");
  if (discriminant < 0) {
    const real = -b / (2 * a);
    const imaginary = Math.sqrt(-discriminant) / (2 * Math.abs(a));
    if (!Number.isFinite(real) || !Number.isFinite(imaginary)) throw new MathExpressionError("The equation roots are outside the supported numeric range.");
    return { type: "complex", roots: [{ real, imaginary }, { real, imaginary: -imaginary }] };
  }
  if (discriminant === 0) return { type: "real", roots: [-b / (2 * a)] };
  const root = Math.sqrt(discriminant);
  const q = -0.5 * (b + Math.sign(b || 1) * root);
  const roots = q === 0 ? [-b / (2 * a)] : [q / a, c / q];
  return { type: "real", roots: roots.map(finite).sort((left, right) => left - right) };
}

export function solveLinearSystem2x2(a, b, c, d, e, f) {
  const values = [a, b, c, d, e, f].map(Number);
  if (!values.every(Number.isFinite)) throw new MathExpressionError("Enter finite coefficients for both equations.");
  [a, b, c, d, e, f] = values;
  const determinant = a * e - b * d;
  if (!Number.isFinite(determinant)) throw new MathExpressionError("The equation coefficients are outside the supported numeric range.");
  if (Math.abs(determinant) <= Number.EPSILON * Math.max(1, Math.abs(a * e), Math.abs(b * d))) {
    return { type: "singular" };
  }
  return { type: "unique", x: finite((c * e - b * f) / determinant), y: finite((a * f - c * d) / determinant) };
}

export function matrixDeterminant(matrix) {
  if (!Array.isArray(matrix) || matrix.length === 0 || matrix.length > 8
    || matrix.some(row => !Array.isArray(row) || row.length !== matrix.length || row.some(value => !Number.isFinite(Number(value))))) {
    throw new MathExpressionError("Enter a finite square matrix with between 1 and 8 rows.");
  }
  const values = matrix.map(row => row.map(Number));
  let determinant = 1;
  for (let column = 0; column < values.length; column += 1) {
    let pivot = column;
    for (let row = column + 1; row < values.length; row += 1) {
      if (Math.abs(values[row][column]) > Math.abs(values[pivot][column])) pivot = row;
    }
    if (values[pivot][column] === 0) return 0;
    if (pivot !== column) { [values[pivot], values[column]] = [values[column], values[pivot]]; determinant *= -1; }
    const pivotValue = values[column][column];
    determinant *= pivotValue;
    for (let row = column + 1; row < values.length; row += 1) {
      const factor = values[row][column] / pivotValue;
      for (let col = column + 1; col < values.length; col += 1) values[row][col] -= factor * values[column][col];
    }
  }
  return finite(determinant);
}

export function calculateStatistics(values) {
  if (!Array.isArray(values) || values.length === 0 || values.some(value => !Number.isFinite(Number(value)))) {
    throw new MathExpressionError("Enter a comma-separated list of finite numbers.");
  }
  const sorted = values.map(Number).sort((a, b) => a - b);
  const mean = sorted.reduce((sum, value) => sum + value, 0) / sorted.length;
  const median = sorted.length % 2 ? sorted[(sorted.length - 1) / 2]
    : (sorted[sorted.length / 2 - 1] + sorted[sorted.length / 2]) / 2;
  const variance = sorted.reduce((sum, value) => sum + (value - mean) ** 2, 0) / sorted.length;
  const sampleVariance = sorted.length > 1
    ? sorted.reduce((sum, value) => sum + (value - mean) ** 2, 0) / (sorted.length - 1)
    : null;
  const lowerHalf = sorted.slice(0, Math.floor(sorted.length / 2));
  const upperHalf = sorted.slice(Math.ceil(sorted.length / 2));
  const middle = values => values.length % 2 ? values[(values.length - 1) / 2]
    : values.length ? (values[values.length / 2 - 1] + values[values.length / 2]) / 2 : null;
  return {
    count: sorted.length,
    sum: sorted.reduce((total, value) => total + value, 0),
    sumSquares: sorted.reduce((total, value) => total + value * value, 0),
    mean,
    median,
    lowerQuartile: middle(lowerHalf),
    upperQuartile: middle(upperHalf),
    min: sorted[0],
    max: sorted.at(-1),
    populationVariance: variance,
    sampleVariance,
    populationSD: Math.sqrt(variance),
    sampleSD: sampleVariance === null ? null : Math.sqrt(sampleVariance)
  };
}

export function sumExpression(source, lower, upper, options = {}) {
  const start = Number(lower), end = Number(upper);
  if (!Number.isInteger(start) || !Number.isInteger(end) || end < start) {
    throw new MathExpressionError("Summation bounds must be integers with the upper bound at least the lower bound.");
  }
  if (end - start + 1 > 100000) throw new MathExpressionError("Summations are limited to 100,000 terms.");
  let total = 0;
  for (let n = start; n <= end; n += 1) {
    total += evaluateExpression(source, { ...options.variables, [options.variableName ?? "n"]: n }, options);
    if (!Number.isFinite(total)) throw new MathExpressionError("The sum is undefined or outside the real-number domain.");
  }
  return total;
}

export function calculateSequence(type, firstTerm, parameter, termCount) {
  const first = Number(firstTerm), step = Number(parameter), n = Number(termCount);
  if (![first, step, n].every(Number.isFinite)) throw new MathExpressionError("Sequence values must be finite numbers.");
  if (!Number.isInteger(n) || n < 1 || n > 1000000) throw new MathExpressionError("Choose a whole number of terms from 1 to 1,000,000.");
  let nthTerm, sum;
  if (type === "arithmetic") {
    nthTerm = first + (n - 1) * step;
    sum = n * (2 * first + (n - 1) * step) / 2;
  } else if (type === "geometric") {
    nthTerm = first * step ** (n - 1);
    sum = step === 1 ? first * n : first * (1 - step ** n) / (1 - step);
  } else {
    throw new MathExpressionError("Choose an arithmetic or geometric sequence.");
  }
  return { nthTerm: finite(nthTerm), sum: finite(sum) };
}

export function makeFunctionTable(source, start, end, step, options = {}) {
  const first = Number(start), last = Number(end), increment = Number(step);
  if (![first, last, increment].every(Number.isFinite) || increment === 0 || (last - first) * increment < 0) {
    throw new MathExpressionError("Use finite table bounds and a non-zero step directed toward the end value.");
  }
  const count = Math.floor((last - first) / increment + 1e-12) + 1;
  if (count < 1 || count > 300) throw new MathExpressionError("Function tables are limited to 300 rows.");
  return Array.from({ length: count }, (_, index) => {
    const x = first + index * increment;
    return { x, y: evaluateExpression(source, { ...options.variables, [options.variableName ?? "x"]: x }, options) };
  });
}

export function generateRecurrence(source, firstTerm, count, options = {}) {
  const initial = Number(firstTerm), terms = Number(count);
  if (!Number.isFinite(initial) || !Number.isInteger(terms) || terms < 1 || terms > 1000) {
    throw new MathExpressionError("Enter a finite first term and a whole number of terms from 1 to 1,000.");
  }
  const values = [initial];
  for (let n = 1; n < terms; n += 1) {
    const next = evaluateExpression(source, {
      ...options.variables,
      n,
      a: values[n - 1],
      previous: values[n - 1]
    }, options);
    values.push(finite(next));
  }
  return values;
}
