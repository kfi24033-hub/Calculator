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
Append the degree key (`°`) to enter an angle in degrees explicitly, for example
`sin(30°)` works in either angle mode.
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
systems of up to six linear equations, complex arithmetic, and matrix operations
for matrices up to 8 × 8. Descriptive statistics, linear regression, and finite
sums are available. The sequence explorer reports nth terms and partial sums
for arithmetic and geometric sequences.

The analysis workspace also includes integer BASE-N conversion/arithmetic
(binary, octal, decimal, hexadecimal), 3D vector operations, normal/binomial/
Poisson probability, common scientific unit conversions, function tables, and
first-order recurrence sequences. Financial tools cover simple and compound
interest, periodic-payment values, loan amortization, and finite payment
schedules. Spreadsheet cells support numeric formulas, references, and
`SUM`, `AVERAGE`, `MIN`, and `MAX` ranges. The BASIC-style runner supports
numeric assignments, `FOR`/`NEXT`, `IF`/`ENDIF`, and `DISP`; it uses the safe
expression parser and has execution and output limits.

## fx-9860GII research and coverage

The feature mapping below is based on Casio's
[fx-9860GII software user manual (v2.11)](https://www.casio.com/content/dam/casio/global/support/manuals/calculators/pdf/004-en/f/fx-9860GII_Soft_v211_EN.pdf)
and the
[fx-9860GII function-key and icon guide](https://edu.casio.com/content/dam/casio/global/edu-casio-com/support/pdf/graphing-models/fx-9860g-ii---fx-9860g-ii-sd/00_CASIO_QuickStartGuide%20_fx-9860GII_Function%20keys%20and%20icons.pdf)
and
[Casio's fx-9860GII statistics quick-start guide](https://edu.casio.com/content/dam/casio/global/edu-casio-com/support/pdf/graphing-models/fx-9860g-ii---fx-9860g-ii-sd/04_CASIO_QuickStartGuide%20_fx-9860GII_STATISTICS.pdf).
Casio documents separate modes for calculation, statistics, graphing, dynamic
graphs, equations, conics, tables, recursion, spreadsheets, programming,
financial calculations, eActivity, and data-analyzer/link/system utilities.

| fx-9860GII mode or function family | Orbit coverage |
| --- | --- |
| RUN-MAT: arithmetic, scientific functions, fractions, complex numbers, matrices, BASE-N | Implemented as expression, complex, matrix, and integer-base tools. |
| GRAPH and DYNA: multiple function plots, graph analysis, parameter families | Implemented in the Graphing tab, including roots, stationary points, derivative overlays, and a live parameter `k` slider. |
| STAT: descriptive statistics and regression | Mean, quartiles, sums, standard deviations, and linear/quadratic/cubic/quartic/logarithmic/exponential/power/sinusoidal/logistic regressions are implemented. Casio's full statistical graph and test menus are not reproduced. |
| EQUA: simultaneous and polynomial solving | Implemented for linear systems and polynomial roots (up to degree 8), plus quadratic equations. |
| TABLE and RECUR | Function tables, arithmetic/geometric sequences, and first-order recurrence generation are implemented. |
| S-SHT: spreadsheet | A small formula sheet is implemented; this is not a full spreadsheet application. |
| PRGM: BASIC | A sandboxed numeric BASIC subset is implemented, not the full Casio command set or device I/O environment. |
| TVM: financial modes | Simple/compound interest, periodic payments, loan amortization, cash-flow NPV and IRR search, nominal/effective conversion, cost/price/margin, date differences, and straight-line/declining-balance depreciation are implemented. Bond calculations are not implemented. |
| CONICS | The analysis tools classify general second-degree conics and report center, rotation, or ellipse radii where defined. Implicit conic plotting is not implemented. |
| eActivity, E-CON2, LINK, add-ins, and device/system menus | Not emulated. eActivity and add-ins are separate calculator applications; E-CON2 and LINK depend on external hardware or device transfer. |

This is a researched, explicitly scoped desktop implementation—not a Casio
firmware emulator or a claim of complete fx-9860GII feature parity. Casio's
statistics guide includes graph types and tools that are not replicated as a
full STAT mode. Nonlinear sinusoidal and logistic regressions use numerical
least-squares fitting and may report non-convergence for data that do not
support the selected model. Numerical algorithms use JavaScript floating-point
arithmetic, so displayed digits are rounded and results are not arbitrary-
precision.
