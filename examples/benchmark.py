from sklearn.datasets import make_classification
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import roc_auc_score
from sklearn.model_selection import train_test_split
from sklearn.pipeline import make_pipeline
from sklearn.preprocessing import StandardScaler


def fit_predict(X_train, y_train, X_valid):
    model = make_pipeline(
        StandardScaler(),
        LogisticRegression(max_iter=1000),
    )
    model.fit(X_train, y_train)
    return model.predict_proba(X_valid)[:, 1]


if __name__ == "__main__":
    X, y = make_classification(
        n_samples=800, n_features=20,
        n_informative=10, random_state=42,
    )
    X_train, X_valid, y_train, y_valid = train_test_split(
        X, y, test_size=0.25, stratify=y, random_state=42,
    )
    prediction = fit_predict(X_train, y_train, X_valid)
    score = roc_auc_score(y_valid, prediction)
    print(f"tuso_evaluate: {float(score):.17f}")
