# Orbit Scientific

A dependency-free scientific calculator with symbolic differentiation, numerical
integration and root finding, and an interactive function plotter. The app runs
entirely in the browser; calculation history, variables, memory, angle mode and
appearance are stored locally in the browser.

## Run locally

```sh
npm run start
```

Open <http://127.0.0.1:4173>. No package installation is required. Run the
calculation-engine tests with `npm test`.

## Expression syntax

Use `+`, `-`, `*`, `/`, `^`, parentheses, implicit multiplication (`2x`, `3pi`),
postfix factorial (`5!`) and percent (`25%`). Constants include `pi`, `e`, and
`phi`; `Ans` reuses the previous result. Assign variables with an expression
such as `x = 3`, then use them in later expressions.
The calculator's `a/b` key inserts a fraction template; after entering the
numerator, press the right arrow to move the cursor into the denominator.

Available functions include `sin`, `cos`, `tan`, their inverse and hyperbolic
forms, `sqrt`, `cbrt`, `root(value, index)`, `abs`, `exp`, `ln`, `log(value[, base])`,
`ncr`, `npr`, `floor`, `ceil`, `round`, and `sign`. Trigonometric evaluation,
graphing and supported calculus operations follow the selected degree/radian
mode. Expressions are parsed by the local mathematical parser; arbitrary
JavaScript is not evaluated.

## Calculus and graphing

Differentiation applies symbolic rules to supported arithmetic and common
functions. Definite integrals use adaptive Simpson quadrature and report domain
or convergence errors. Indefinite integration is symbolic only for supported
forms (including powers, sums, constant multiples, and common basic functions);
unsupported antiderivatives are reported rather than guessed. Limits are
estimated from shrinking one-sided samples and two-sided limits require
agreement. The root finder uses bracketed numerical search over the requested
interval. Stationary points are found from the symbolic derivative, numerically
solved, and classified by the behavior around each point.

The graphing studio supports multiple functions, derivative overlays,
configurable bounds, zooming, panning, coordinate inspection, x-intercepts, and
stationary-point markers. Additional tools solve polynomials through degree 8,
2 × 2 simultaneous equations, complex arithmetic, and matrix operations for
matrices up to 8 × 8. Descriptive statistics and finite sums are also available.
The sequence explorer reports nth terms and partial sums for arithmetic and
geometric sequences.
Numerical algorithms use JavaScript floating-point arithmetic, so displayed
digits are rounded and results are not arbitrary-precision.
