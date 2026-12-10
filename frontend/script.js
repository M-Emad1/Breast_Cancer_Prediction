"use strict";

const form = document.querySelector("#prediction-form");
const inputs = [...form.querySelectorAll('input[type="text"]')];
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
let lastResult = null;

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

function updateSliderFill(slider) {
  const progress = (Number(slider.value) - Number(slider.min))
    / (Number(slider.max) - Number(slider.min)) * 100;
  slider.style.setProperty("--range-progress", `${progress}%`);
}

function syncSlider(input) {
  const info = document.getElementById(`${input.id}-info`);
  info.textContent = "";
  // Invalid or incomplete text leaves the thumb at its last valid position.
  if (getInputError(input)) return;
  const slider = document.getElementById(`${input.id}-slider`);
  const value = Number(input.value.trim());
  // Only the thumb is constrained to the observed range; preserve the exact text.
  slider.value = Math.min(Number(slider.max), Math.max(Number(slider.min), value));
  updateSliderFill(slider);
  if (value < Number(slider.min) || value > Number(slider.max)) {
    info.textContent = "Outside dataset range; prediction is still available.";
  }
}

function renderResult(result) {
  document.querySelector("#class-banner").className = `class-banner ${result.prediction.toLowerCase()}`;
  document.querySelector("#predicted-class").textContent = result.prediction;
  for (const name of ["benign", "malignant"]) {
    const percentage = result.probabilities[name] * 100;
    document.getElementById(`${name}-percentage`).textContent = `${percentage.toFixed(2)}%`;
    const bar = document.getElementById(`${name}-bar`);
    bar.setAttribute("aria-valuenow", percentage);
    bar.firstElementChild.style.width = `${percentage}%`;
  }
}

function renderScreen(moveFocus = false) {
  let route = window.location.hash.slice(1) || "welcome";
  let isResult = route === "benign" || route === "malignant";
  if ((!Object.hasOwn(screens, route) || route === "result") && route !== "validation" && !isResult) {
    route = "welcome";
  }
  // History and direct links cannot invent a result or an in-flight request.
  if ((isResult && lastResult?.prediction.toLowerCase() !== route)
      || (route === "loading" && !pendingPrediction)
      || (route === "request-error" && !lastValues)) {
    route = "input";
    isResult = false;
    window.history.replaceState(null, "", "#input");
  }
  const active = isResult ? "result" : route === "validation" ? "input" : route;
  for (const [name, screen] of Object.entries(screens)) {
    screen.hidden = name !== active;
  }
  isPredicting = active === "loading";
  form.querySelector('[type="submit"]').disabled = isPredicting;
  document.querySelector("#try-again").disabled = isPredicting;
  if (!isPredicting) {
    pendingPrediction?.abort();
    pendingPrediction = undefined;
  }
  if (isResult) renderResult(lastResult);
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

async function startPrediction(values = lastValues) {
  if (isPredicting || !values) return;
  lastValues = values;
  lastResult = null;
  const request = new AbortController();
  pendingPrediction = request;
  navigate("loading");
  try {
    const response = await fetch("/api/predict", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(values),
      signal: request.signal,
    });
    if (response.status === 422) {
      const body = await response.json();
      if (pendingPrediction !== request) return;
      const errors = {};
      if (Array.isArray(body?.detail)) {
        for (const error of body.detail) {
          const field = Array.isArray(error?.loc) ? error.loc[1] : null;
          if (Object.hasOwn(values, field) && typeof error.msg === "string") {
            errors[field] = error.msg;
          }
        }
      }
      if (!Object.keys(errors).length) throw new Error("Unexpected validation response.");
      showErrors(errors);
      pendingPrediction = undefined;
      navigate("validation");
      form.querySelector('[aria-invalid="true"]').focus();
      return;
    }
    if (!response.ok) throw new Error("Prediction request failed.");
    const result = await response.json();
    if (pendingPrediction !== request) return;
    const probabilities = result?.probabilities;
    if (!["Benign", "Malignant"].includes(result?.prediction)
        || !probabilities
        || ![probabilities.benign, probabilities.malignant].every(
          (value) => Number.isFinite(value) && value >= 0 && value <= 1
        )
        || Math.abs(probabilities.benign + probabilities.malignant - 1) > 1e-6) {
      throw new Error("Unexpected prediction response.");
    }
    lastResult = result;
    pendingPrediction = undefined;
    navigate(result.prediction.toLowerCase());
  } catch {
    if (pendingPrediction === request && !request.signal.aborted) {
      pendingPrediction = undefined;
      navigate("request-error");
    }
  }
}

function resetForm() {
  form.reset();
  inputs.forEach(syncSlider);
  showErrors();
  lastValues = null;
  lastResult = null;
  navigate("input");
}

document.querySelector("#start-prediction").addEventListener("click", () => {
  navigate("input");
});
document.querySelector("#reset-inputs").addEventListener("click", resetForm);
document.querySelector("#new-prediction").addEventListener("click", resetForm);
document.querySelectorAll("#result-back-to-input, #back-to-input").forEach((button) => {
  button.addEventListener("click", () => navigate("input"));
});
document.querySelector("#try-again").addEventListener("click", () => startPrediction());

for (const input of inputs) {
  const slider = document.getElementById(`${input.id}-slider`);
  syncSlider(input);
  slider.addEventListener("input", () => {
    input.value = slider.value;
    syncSlider(input);
    setFieldError(input);
  });
  input.addEventListener("blur", () => setFieldError(input, getInputError(input)));
  input.addEventListener("input", () => {
    syncSlider(input);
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
renderScreen();
