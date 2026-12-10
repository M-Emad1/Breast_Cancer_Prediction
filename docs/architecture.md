# Architecture

## Main parts

- **Frontend:** `frontend/index.html`, `style.css`, and `script.js` use HTML, CSS, and Vanilla JavaScript. The browser handles screen navigation, sliders, input checks, and result display.
- **Backend:** `backend/main.py` defines the FastAPI application, request validation, and API endpoints. It also serves the welcome page at `/` and frontend assets under `/static`.
- **Machine learning:** `ml/pipeline.joblib` contains the fitted scikit-learn pipeline: StandardScaler followed by Logistic Regression. The training and evaluation notebook is `ml/cancer_main.ipynb`, using `ml/data.csv`.

## Prediction flow

The browser sends the five measurements as JSON to `POST /api/predict` on the same host. FastAPI validates the values and creates a one-row pandas DataFrame in the model's expected feature order. It maps the API field `concave_points_worst` to the model column `concave points_worst`.

The pipeline scales the measurements and runs `predict()` and `predict_proba()`. FastAPI maps class `0` to Benign and class `1` to Malignant, then returns the class and probabilities as JSON. JavaScript displays the probabilities as percentages.

The backend loads the saved pipeline once per worker during startup and checks its feature names and class labels. It does not retrain the model during requests.

```mermaid
%%{init: {"flowchart": {"nodeSpacing": 50, "rankSpacing": 90}}}%%
flowchart TB
    accTitle: Breast Cancer Prediction Architecture
    accDescr: The frontend exchanges JSON with the backend, which sends input features to the ML pipeline and receives prediction and probabilities.

    Frontend["Frontend<br/>HTML, CSS, Vanilla JavaScript"]
    Backend["Backend<br/>FastAPI, Pydantic"]
    ML["ML Pipeline<br/>pipeline.joblib<br/>StandardScaler → Logistic Regression"]

    Frontend -->|"JSON Request (POST /api/predict)"| Backend
    Backend -->|"JSON Response"| Frontend
    Backend -->|"Input Features"| ML
    ML -->|"Prediction and Probabilities"| Backend
```

## Vercel deployment

The root `app.py` exposes the FastAPI application by importing it from `backend.main`. Vercel runs this Python entry point using Python 3.14 from `.python-version` and dependencies from `requirements.txt`.

The frontend and saved model are included with the application. `vercel.json` excludes the UI reference folder, virtual environments, Python caches, notebook checkpoints, training notebook, dataset, and backend test file from the function bundle. The same deployment serves the web interface, API, and Swagger UI at `/docs`.
