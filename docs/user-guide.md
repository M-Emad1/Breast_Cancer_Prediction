# User Guide

## Make a prediction

1. Open the [live application](https://breast-cancer-prediction-gold-rho.vercel.app/) in a browser, or follow the [local setup instructions](../README.md).
2. Select **Start Prediction** on the welcome screen.
3. Enter all five measurements. Drag each slider or type an exact value in its input box. Moving a slider updates its input box.
4. Select **Predict**. A loading screen appears while the request is processed, followed by the prediction result.

| Measurement | Slider range | Default value |
| --- | --- | --- |
| Radius Worst | 7.93–36.04 | 14.97 |
| Texture Worst | 12.02–49.54 | 25.41 |
| Smoothness Worst | 0.07117–0.2226 | 0.1313 |
| Concave Points Worst | 0–0.291 | 0.09993 |
| Symmetry Worst | 0.1565–0.6638 | 0.2822 |

Manual input accepts finite numbers of zero or greater. Values outside the displayed dataset range show an information message and can still be submitted; the slider stays within its range while the exact typed value is preserved.

## Understand the result

The result shows the model's predicted class: **Benign** or **Malignant**. Both class probabilities appear as bars and percentages rounded to two decimal places. They total approximately 100%, allowing for rounding.

These values are model predictions, not confirmed medical diagnoses. A high probability does not guarantee that the prediction is correct.

## Return or start again

- **Back to Input** returns to the form and keeps the entered measurements.
- **New Prediction** returns to the form, restores the default measurements, and clears previous errors and prediction state.
- **Reset** on the input form also restores the defaults and clears previous errors and prediction state. It does not leave the fields empty.

## Handle errors

If a field is empty, negative, or not a finite number, the form shows a message beneath that field. Correct the highlighted values and select **Predict** again. Field validation errors returned by the backend are also shown on the input form.

If the request fails, the application shows **Prediction Failed**. Check your connection, then select **Try Again** to resend the same measurements, or **Back to Input** to edit them. If the failure continues, try again later; for a local installation, check that the backend is running.
