# Breast Cancer Prediction

A university project that uses five cell nucleus measurements to predict whether a breast mass is benign or malignant. The application displays the predicted class and both model probabilities. It is an academic prototype, not a medical diagnosis.

Live demo: [Breast Cancer Prediction](https://breast-cancer-prediction-gold-rho.vercel.app/)

## Installation

Install Python 3.14, as specified in `.python-version`. From the project root, create and activate a virtual environment, then install the pinned runtime dependencies:

```bash
python3.14 -m venv .venv
source .venv/bin/activate
python -m pip install -r requirements.txt
```

On Windows, use `py -3.14 -m venv .venv` and activate it in PowerShell with `.venv\Scripts\Activate.ps1`.

The trained model is included at `ml/pipeline.joblib`; retraining is not required to run the application.

## Run locally

With the virtual environment active, run this command from the project root:

```bash
python -m uvicorn app:app --reload
```

Open [http://127.0.0.1:8000/](http://127.0.0.1:8000/) in a browser. Local API documentation is available at [http://127.0.0.1:8000/docs](http://127.0.0.1:8000/docs). Stop the server with `Ctrl+C`.

## Demo screenshots

These application screenshots were copied from `UI/UI_Refined/`.

### Welcome screen

![Welcome screen with Start Prediction button](docs/screenshots/00_Welcome.png)

### Input form

![Five measurements with sliders and manual input fields](docs/screenshots/01_Input_Form.png)

### Benign result

![Benign prediction with both class probabilities](docs/screenshots/04_Result_Benign.png)

### Malignant result

![Malignant prediction with both class probabilities](docs/screenshots/05_Result_Malignant.png)

## Documentation

- [Architecture](docs/architecture.md)
- [User guide](docs/user-guide.md)
- [API documentation](docs/api.md)
- [Market Readiness](docs/market-readiness.md)
