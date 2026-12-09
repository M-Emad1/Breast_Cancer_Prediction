# Market Readiness

## 1. Value Proposition

Our Breast Cancer Prediction application uses machine learning to classify breast masses as benign or malignant based on five cell measurements.

Unlike approaches that require all 30 features from the original dataset, our application requires only five, making data entry simpler and faster.

The application provides:

- A simple and responsive web interface.
- Fast predictions using Logistic Regression.
- Prediction probabilities for both benign and malignant classes.
- Easy access through a web browser without installation.

The current model achieved 96.49% accuracy on the test dataset.

## 2. Competitor Comparison

| Feature        | Our Application                    | CytoLens                       | Lunit INSIGHT MMG                  |
| -------------- | ---------------------------------- | ------------------------------ | ---------------------------------- |
| Input          | 5 cell measurements                | 30 cell measurements           | Mammography images                 |
| Technology     | Logistic Regression                | Logistic Regression            | AI-based image analysis            |
| Purpose        | Benign or malignant classification | Breast cancer classification   | Supporting breast cancer detection |
| Target Users   | Students and researchers           | Educational and research users | Healthcare professionals           |
| Product Status | Academic prototype                 | Web-based ML demonstration     | Commercial medical software        |

Our main advantage is the reduced number of required inputs and the simple web interface.

Lunit addresses a related healthcare problem using a different type of input and is not a direct equivalent to our application.

Competitor websites:

- [CytoLens](https://cytolens.spencerjireh.com/)
- [Lunit INSIGHT MMG](https://www.lunit.io/en/breast-cancer-ecosystem/insight-mmg/)

## 3. Business or Sustainability Idea

The application can remain free for educational and research purposes.

Using free hosting services such as Vercel within their usage limits helps reduce operational costs.

In the future, the project could be developed through collaboration with universities and research institutions. After further development, clinical validation, and regulatory approval where required, a professional version could be offered to healthcare institutions through a subscription model.

## 4. Limitations

- The model was trained using a relatively small dataset of 569 samples.
- The model requires five specific cell measurements that must already be available.
- Using only five features may exclude other useful information.
- The model achieved 90.48% recall for malignant cases and missed four malignant samples in the test set.
- The model has not been validated using independent hospital datasets.
- Prediction probabilities do not guarantee diagnostic certainty.
- The application is an academic prototype and cannot replace professional medical diagnosis.
