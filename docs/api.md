# API Documentation

Base URL: `https://breast-cancer-prediction-gold-rho.vercel.app`

Interactive documentation: [Live Swagger UI](https://breast-cancer-prediction-gold-rho.vercel.app/docs).

## GET /api/health

Checks that the application is responding. It takes no request fields or body and returns HTTP `200` with the following JSON. It does not run a prediction.

Request:

```bash
curl https://breast-cancer-prediction-gold-rho.vercel.app/api/health
```

Response:

```json
{
  "status": "ok"
}
```

## POST /api/predict

Validates five measurements and returns the saved model's predicted class and class probabilities. Send a JSON object with `Content-Type: application/json`.

| Request field | Type | Required | Validation |
| --- | --- | --- | --- |
| `radius_worst` | number | Yes | Finite and at least 0 |
| `texture_worst` | number | Yes | Finite and at least 0 |
| `smoothness_worst` | number | Yes | Finite and at least 0 |
| `concave_points_worst` | number | Yes | Finite and at least 0 |
| `symmetry_worst` | number | Yes | Finite and at least 0 |

Integer and decimal JSON numbers are accepted. Numeric strings, booleans, nulls, arrays, objects, negative values, NaN, and Infinity are rejected as field values. All five fields are required, and extra fields are forbidden. The API sets no upper bounds and does not enforce the frontend slider ranges. Use `concave_points_worst` with underscores in requests.

Request:

```bash
curl -X POST https://breast-cancer-prediction-gold-rho.vercel.app/api/predict \
  -H 'Content-Type: application/json' \
  -d '{
    "radius_worst": 17.2,
    "texture_worst": 24.5,
    "smoothness_worst": 0.14,
    "concave_points_worst": 0.12,
    "symmetry_worst": 0.31
  }'
```

HTTP `200` response for this request using the included model:

```json
{
  "prediction": "Benign",
  "probabilities": {
    "benign": 0.5289902800113705,
    "malignant": 0.4710097199886295
  }
}
```

`prediction` is either `Benign` or `Malignant`. Each probability is a number between 0 and 1, and the two probabilities sum to approximately 1. The frontend multiplies these values by 100 for display.

### Errors and status codes

| HTTP status | Meaning |
| --- | --- |
| `200` | Prediction completed successfully. |
| `422` | Request validation failed, including missing or invalid fields, extra fields, an invalid body, or malformed JSON. |
| `500` | Model inference failed. |

For example, submitting the request above with `radius_worst` changed to `-1` returns HTTP `422`:

```json
{
  "detail": [
    {
      "loc": ["body", "radius_worst"],
      "msg": "Input should be greater than or equal to 0",
      "type": "greater_than_equal"
    }
  ]
}
```

Validation errors include only `loc`, `msg`, and `type`; raw input values are omitted. Multiple invalid fields can produce multiple entries in `detail`.

A model inference failure returns HTTP `500`:

```json
{
  "detail": "Prediction failed."
}
```
