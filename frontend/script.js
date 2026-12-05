"use strict";

const form = document.querySelector("#prediction-form");
const inputs = [...form.querySelectorAll("input")];
const screens = {
  welcome: document.querySelector("#welcome-screen"),
  input: document.querySelector("#input-screen"),
  loading: document.querySelector("#loading-screen"),
  result: document.querySelector("#result-screen"),
  "request-error": document.querySelector("#request-error-screen"),
};
let pendingPrediction;
let isPredicting = false;
let lastValues = null;

// BEGIN PHASE 3.1 MOCKS — no API calls or model inference.
// Direct previews: #welcome, #input, #validation, #loading, #benign,
// #malignant, #request-error. Select a Predict outcome with
// ?mock=benign (default), ?mock=malignant, or ?mock=request-error.
// Replace this block and its call sites during backend integration.
const mock = {
  results: {
    benign: { label: "Benign", benign: 87, malignant: 13 },
    malignant: { label: "Malignant", benign: 13, malignant: 87 },
  },

  validationExample() {
    form.reset();
    form.elements.texture_worst.value = "abc";
    form.elements.concave_points_worst.value = "-10";
    showErrors({
      texture_worst: "Enter a valid number",
      concave_points_worst: "Enter a non-negative number",
    });
  },

  // Values arrive as JSON-ready numbers; the fixture does not use them yet.
  predict(_values, onComplete, retry) {
    const selected = new URLSearchParams(window.location.search).get("mock");
    const outcome = selected === "malignant" ? "malignant"
      : selected === "request-error" && !retry ? "request-error" : "benign";
    // A retry succeeds with the benign fixture after a simulated request error.
    return window.setTimeout(() => onComplete(outcome), 1600);
  },
};
// END PHASE 3.1 MOCKS

function getInputError(input) {
  const text = input.value.trim();
  const label = input.labels[0].textContent;
  if (text === "") return `${label} is required.`;

  // Decimal notation (including exponents), without JavaScript-only hex/binary syntax.
  const isDecimal = /^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?$/.test(text);
  const value = Number(text);
  if (!isDecimal || !Number.isFinite(value)) {
    return `${label}: enter a finite number.`;
  }
  if (value < 0) return `${label}: enter zero or greater.`;
  return "";
}

function validateForm() {
  const errors = {};
  const values = {};
  for (const input of inputs) {
    const error = getInputError(input);
    if (error) {
      errors[input.name] = error;
    } else {
      values[input.name] = Number(input.value.trim());
    }
  }
  return { errors, values };
}

function setFieldError(input, error = "") {
  document.getElementById(`${input.id}-error`).textContent = error;
  if (error) {
    input.setAttribute("aria-invalid", "true");
  } else {
    input.removeAttribute("aria-invalid");
  }
}

function showErrors(errors = {}) {
  for (const input of inputs) {
    setFieldError(input, errors[input.name]);
  }
}

function renderResult(outcome) {
  const result = mock.results[outcome];
  document.querySelector("#class-banner").className = `class-banner ${outcome}`;
  document.querySelector("#predicted-class").textContent = result.label;
  for (const name of ["benign", "malignant"]) {
    document.getElementById(`${name}-percentage`).textContent = `${result[name]}%`;
    const bar = document.getElementById(`${name}-bar`);
    bar.setAttribute("aria-valuenow", result[name]);
    bar.firstElementChild.style.width = `${result[name]}%`;
  }
}

function renderScreen(moveFocus = false) {
  let route = window.location.hash.slice(1) || "welcome";
  const isResult = route === "benign" || route === "malignant";
  if ((!Object.hasOwn(screens, route) || route === "result") && route !== "validation" && !isResult) {
    route = "welcome";
  }
  const active = isResult ? "result" : route === "validation" ? "input" : route;
  for (const [name, screen] of Object.entries(screens)) {
    screen.hidden = name !== active;
  }
  isPredicting = active === "loading";
  form.querySelector('[type="submit"]').disabled = isPredicting;
  document.querySelector("#try-again").disabled = isPredicting;
  if (!isPredicting) {
    window.clearTimeout(pendingPrediction);
    pendingPrediction = undefined;
  }
  if (isResult) renderResult(route);
  const heading = screens[active].querySelector("h1");
  document.title = `${heading.textContent} | Breast Cancer Prediction`;
  if (moveFocus) {
    heading.tabIndex = -1;
    heading.focus({ preventScroll: true });
    window.scrollTo(0, 0);
  }
}

function navigate(route) {
  if (window.location.hash !== `#${route}`) {
    window.history.pushState(null, "", `#${route}`);
  }
  renderScreen(true);
}

function startPrediction(values = lastValues, retry = false) {
  if (isPredicting) return;
  lastValues = values;
  navigate("loading");
  pendingPrediction = mock.predict(values, navigate, retry);
}

function resetForm() {
  form.reset();
  showErrors();
  lastValues = null;
  navigate("input");
  inputs[0].focus();
}

document.querySelector("#start-prediction").addEventListener("click", () => {
  navigate("input");
  inputs[0].focus();
});
document.querySelector("#clear-all").addEventListener("click", resetForm);
document.querySelector("#new-prediction").addEventListener("click", resetForm);
document.querySelector("#back-to-input").addEventListener("click", () => navigate("input"));
document.querySelector("#try-again").addEventListener("click", () => startPrediction(lastValues, true));

for (const input of inputs) {
  input.addEventListener("blur", () => setFieldError(input, getInputError(input)));
  input.addEventListener("input", () => {
    if (input.hasAttribute("aria-invalid")) {
      setFieldError(input, getInputError(input));
    }
  });
}

form.addEventListener("submit", (event) => {
  event.preventDefault();
  if (isPredicting) return;
  const { errors, values } = validateForm();
  showErrors(errors);
  if (Object.keys(errors).length) {
    navigate("validation");
    form.querySelector('[aria-invalid="true"]').focus();
    return;
  }
  startPrediction(values);
});

window.addEventListener("hashchange", () => renderScreen(true));
// Seed only a direct mock preview, never a real validation attempt or history visit.
if (window.location.hash === "#validation") mock.validationExample();
renderScreen();
