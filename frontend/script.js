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

  // Only basic feedback for the mock flow. Full validation is Phase 3.2.
  errors() {
    const errors = {};
    for (const input of inputs) {
      const value = input.value.trim();
      if (value === "" || !Number.isFinite(Number(value))) {
        errors[input.name] = "Enter a valid number";
      } else if (Number(value) < 0) {
        errors[input.name] = "Enter a non-negative number";
      }
    }
    return errors;
  },

  predict(onComplete, retry) {
    const selected = new URLSearchParams(window.location.search).get("mock");
    const outcome = selected === "malignant" ? "malignant"
      : selected === "request-error" && !retry ? "request-error" : "benign";
    // A retry succeeds with the benign fixture after a simulated request error.
    return window.setTimeout(() => onComplete(outcome), 1600);
  },
};
// END PHASE 3.1 MOCKS

function showErrors(errors = {}) {
  for (const input of inputs) {
    const message = document.getElementById(`${input.id}-error`);
    message.textContent = errors[input.name] || "";
    message.hidden = !errors[input.name];
    if (errors[input.name]) {
      input.setAttribute("aria-invalid", "true");
    } else {
      input.removeAttribute("aria-invalid");
    }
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

function renderScreen() {
  window.clearTimeout(pendingPrediction);
  let route = window.location.hash.slice(1) || "welcome";
  const isResult = route === "benign" || route === "malignant";
  if ((!Object.hasOwn(screens, route) || route === "result") && route !== "validation" && !isResult) {
    route = "welcome";
  }
  const active = isResult ? "result" : route === "validation" ? "input" : route;
  for (const [name, screen] of Object.entries(screens)) {
    screen.hidden = name !== active;
  }
  if (route === "validation" && !form.querySelector('[aria-invalid="true"]')) {
    mock.validationExample();
  } else if (route === "input") {
    showErrors();
  }
  if (isResult) renderResult(route);
  document.title = `${screens[active].querySelector("h1").textContent} | Breast Cancer Prediction`;
}

function navigate(route) {
  if (window.location.hash !== `#${route}`) {
    window.history.pushState(null, "", `#${route}`);
  }
  renderScreen();
}

function startPrediction(retry = false) {
  navigate("loading");
  pendingPrediction = mock.predict(navigate, retry);
}

function resetForm() {
  form.reset();
  showErrors();
  navigate("input");
}

document.querySelector("#start-prediction").addEventListener("click", () => navigate("input"));
document.querySelector("#clear-all").addEventListener("click", resetForm);
document.querySelector("#new-prediction").addEventListener("click", resetForm);
document.querySelector("#back-to-input").addEventListener("click", () => navigate("input"));
document.querySelector("#try-again").addEventListener("click", () => startPrediction(true));

form.addEventListener("submit", (event) => {
  event.preventDefault();
  const errors = mock.errors();
  showErrors(errors);
  if (Object.keys(errors).length) {
    navigate("validation");
    return;
  }
  startPrediction();
});

window.addEventListener("hashchange", renderScreen);
renderScreen();
