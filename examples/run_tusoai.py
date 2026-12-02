import os
from tusoai import Tusoai


def main():
    # Explicit low-cost profile used in this guide.
    ai = Tusoai.from_api_key(
        api_key=os.environ["OPENAI_API_KEY"],
        provider="openai",
        model_settings={
            stage: {"model": "gpt-5.4-nano"}
            for stage in ("pdf", "construction", "optimization")
        },
    )
    objective = "Improve ROC AUC on the fixed synthetic classification benchmark."
    method_task, setup_cost = ai.create_method_subtask(
        function_name="fit_predict",
        task_description=objective,
        data_available="Training features and labels; validation features.",
        cache_dir="tusoai_run",
        hints=[
            "Preserve the function signature and one probability per row.",
            "Do not access validation labels or change the evaluation.",
        ],
    )
    best_model, history = ai.optimize(
        method_tasks=[method_task],
        data_tasks=[],
        reference_filename="benchmark.py",
        task_description=objective,
        output_dir="tusoai_run",
        TIME_LIMIT=1440,     # 24 hours, in minutes; includes seeding
        COST_LIMIT=10,       # estimated optimization LLM cost, USD
        timeout=300,        # seconds per evaluation
        n_jobs=1,
    )
    print("Evaluation score:", best_model.accuracy)
    print(best_model.code)


if __name__ == "__main__":
    main()
