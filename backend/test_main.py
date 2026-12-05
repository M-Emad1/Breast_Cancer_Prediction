"""Run from the project root: backend/.venv/bin/python -m unittest backend.test_main -v."""

import json
import math
import os
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

import joblib
import numpy as np
import pandas as pd
from fastapi.testclient import TestClient

from backend.main import CLASS_NAMES, FEATURE_NAMES, FRONTEND_PATH, MODEL_PATH, app

SAMPLE = {
    "radius_worst": 17.2,
    "texture_worst": 24.5,
    "smoothness_worst": 0.14,
    "concave_points_worst": 0.12,
    "symmetry_worst": 0.31,
}


class PredictionTests(unittest.TestCase):
    def setUp(self):
        self.client = self.enterContext(TestClient(app))

    def assert_invalid(self, payload, field=None):
        # Raw JSON also exercises non-standard NaN and Infinity tokens.
        response = self.client.post(
            "/api/predict",
            content=json.dumps(payload),
            headers={"Content-Type": "application/json"},
        )
        self.assertEqual(response.status_code, 422, response.text)
        errors = response.json()["detail"]
        self.assertTrue(errors)
        if field is not None:
            self.assertIn(["body", field], [error["loc"] for error in errors])
        for error in errors:
            self.assertEqual(set(error), {"loc", "msg", "type"})

    def test_health(self):
        response = self.client.get("/api/health")
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json(), {"status": "ok"})

    def test_frontend_and_static_assets(self):
        for url, filename, content_type in (
            ("/", "index.html", "text/html"),
            ("/static/style.css", "style.css", "text/css"),
            ("/static/script.js", "script.js", "javascript"),
        ):
            with self.subTest(url=url):
                response = self.client.get(url)
                self.assertEqual(response.status_code, 200)
                self.assertIn(content_type, response.headers["content-type"])
                self.assertEqual(response.content, (FRONTEND_PATH / filename).read_bytes())

    def test_predictions_match_artifact(self):
        pipeline = joblib.load(MODEL_PATH)
        malignant = dict(SAMPLE, radius_worst=25, concave_points_worst=0.25)
        observed_labels = set()
        for payload in (SAMPLE, malignant):
            with self.subTest(payload=payload):
                # Use an independent, explicit mapping to catch feature order mistakes.
                features = pd.DataFrame([{
                    "radius_worst": payload["radius_worst"],
                    "texture_worst": payload["texture_worst"],
                    "smoothness_worst": payload["smoothness_worst"],
                    "concave points_worst": payload["concave_points_worst"],
                    "symmetry_worst": payload["symmetry_worst"],
                }], columns=pipeline.feature_names_in_)
                response = self.client.post("/api/predict", json=payload)
                self.assertEqual(response.status_code, 200, response.text)
                result = response.json()
                self.assertEqual(set(result), {"prediction", "probabilities"})
                self.assertEqual(
                    result["prediction"], CLASS_NAMES[int(pipeline.predict(features)[0])]
                )
                expected = dict(zip(pipeline.classes_, pipeline.predict_proba(features)[0]))
                self.assertEqual(set(result["probabilities"]), {"benign", "malignant"})
                for class_id, label in CLASS_NAMES.items():
                    probability = result["probabilities"][label.lower()]
                    self.assertTrue(math.isfinite(probability))
                    self.assertGreaterEqual(probability, 0)
                    self.assertLessEqual(probability, 1)
                    self.assertAlmostEqual(probability, expected[class_id], places=14)
                self.assertAlmostEqual(sum(result["probabilities"].values()), 1.0)
                observed_labels.add(result["prediction"])
        self.assertEqual(observed_labels, {"Benign", "Malignant"})

    def test_probability_columns_follow_model_classes(self):
        pipeline = app.state.pipeline
        # Reverse the advertised columns together, so a hardcoded order would fail.
        with (
            patch.object(
                pipeline.named_steps["logistic_regression"], "classes_", np.array([1, 0])
            ),
            patch.object(pipeline, "predict", return_value=np.array([1])),
            patch.object(pipeline, "predict_proba", return_value=np.array([[0.9, 0.1]])),
        ):
            response = self.client.post("/api/predict", json=SAMPLE)
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json(), {
            "prediction": "Malignant",
            "probabilities": {"benign": 0.1, "malignant": 0.9},
        })

    def test_request_key_order_does_not_change_prediction(self):
        expected = self.client.post("/api/predict", json=SAMPLE).json()
        reversed_payload = dict(reversed(list(SAMPLE.items())))
        response = self.client.post("/api/predict", json=reversed_payload)
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json(), expected)

    def test_missing_fields(self):
        for field in SAMPLE:
            with self.subTest(field=field):
                payload = {key: value for key, value in SAMPLE.items() if key != field}
                self.assert_invalid(payload, field)

    def test_invalid_values(self):
        invalid_values = (
            "invalid", "17.2", -0.1, None, True, False, [], {},
            math.nan, math.inf, -math.inf,
        )
        for field in SAMPLE:
            for value in invalid_values:
                with self.subTest(field=field, value=value):
                    self.assert_invalid(dict(SAMPLE, **{field: value}), field)

    def test_overflowing_json_number(self):
        body = json.dumps(SAMPLE).replace('17.2', '1e10000')
        response = self.client.post(
            "/api/predict", content=body, headers={"Content-Type": "application/json"}
        )
        self.assertEqual(response.status_code, 422, response.text)
        self.assertEqual(response.json()["detail"][0]["loc"], ["body", "radius_worst"])

    def test_zero_and_integer_inputs(self):
        response = self.client.post("/api/predict", json=dict.fromkeys(SAMPLE, 0))
        self.assertEqual(response.status_code, 200, response.text)

    def test_extra_field_and_dataset_spelling_rejected(self):
        self.assert_invalid(dict(SAMPLE, extra=1), "extra")
        payload = SAMPLE.copy()
        payload["concave points_worst"] = payload.pop("concave_points_worst")
        self.assert_invalid(payload, "concave_points_worst")

    def test_empty_or_non_object_body(self):
        for body in ({}, [], None, "invalid", 1):
            with self.subTest(body=body):
                self.assert_invalid(body)

    def test_missing_body(self):
        response = self.client.post("/api/predict")
        self.assertEqual(response.status_code, 422)

    def test_malformed_json(self):
        response = self.client.post(
            "/api/predict", content="{", headers={"Content-Type": "application/json"}
        )
        self.assertEqual(response.status_code, 422)
        self.assertEqual(response.json()["detail"][0]["type"], "json_invalid")

    def test_inference_failure_returns_clean_error(self):
        with (
            patch.object(
                app.state.pipeline, "predict", side_effect=RuntimeError("private details")
            ),
            self.assertLogs("backend.main", level="ERROR"),
        ):
            response = self.client.post("/api/predict", json=SAMPLE)
        self.assertEqual(response.status_code, 500)
        self.assertEqual(response.json(), {"detail": "Prediction failed."})

    def test_swagger_and_openapi(self):
        self.assertEqual(self.client.get("/docs").status_code, 200)
        response = self.client.get("/openapi.json")
        self.assertEqual(response.status_code, 200)
        schema = response.json()
        self.assertEqual(set(schema["paths"]), {"/api/health", "/api/predict"})
        fields = schema["components"]["schemas"]["PredictionRequest"]
        self.assertEqual(set(fields["required"]), set(SAMPLE))
        self.assertFalse(fields["additionalProperties"])


class StartupTests(unittest.TestCase):
    def test_model_is_loaded_once_for_multiple_requests(self):
        with patch("backend.main.joblib.load", wraps=joblib.load) as load:
            with TestClient(app) as client:
                for _ in range(3):
                    self.assertEqual(client.get("/api/health").status_code, 200)
                    self.assertEqual(client.post("/api/predict", json=SAMPLE).status_code, 200)
            load.assert_called_once_with(MODEL_PATH)

    def test_model_and_frontend_paths_are_independent_of_working_directory(self):
        original_directory = Path.cwd()
        with tempfile.TemporaryDirectory(dir=Path(__file__).parent) as directory:
            try:
                os.chdir(directory)
                with TestClient(app) as client:
                    response = client.post("/api/predict", json=SAMPLE)
                    self.assertEqual(response.status_code, 200, response.text)
                    for url in ("/", "/static/style.css", "/static/script.js"):
                        self.assertEqual(client.get(url).status_code, 200, url)
            finally:
                os.chdir(original_directory)

    def test_missing_model_prevents_startup(self):
        with patch(
            "backend.main.joblib.load", side_effect=FileNotFoundError("missing model")
        ):
            with self.assertRaises(FileNotFoundError):
                with TestClient(app):
                    self.fail("Startup should fail without a model")

    def test_incompatible_model_prevents_startup(self):
        pipeline = joblib.load(MODEL_PATH)
        for estimator, attribute, value in (
            (
                pipeline.named_steps["scaler"],
                "feature_names_in_",
                np.array(list(reversed(FEATURE_NAMES))),
            ),
            (pipeline.named_steps["logistic_regression"], "classes_", np.array([0, 2])),
        ):
            with self.subTest(attribute=attribute):
                with (
                    patch.object(estimator, attribute, value),
                    patch("backend.main.joblib.load", return_value=pipeline),
                    self.assertRaises(RuntimeError),
                ):
                    with TestClient(app):
                        self.fail("Startup should fail with an incompatible model")


if __name__ == "__main__":
    unittest.main()
