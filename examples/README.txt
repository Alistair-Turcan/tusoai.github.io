TusoAI API example

This example develops a classifier on synthetic data with a fixed validation split.

Files
  benchmark.py   Starting method and evaluator.
  run_tusoai.py   Task construction and optimization.

Use the TusoAI repository environment with its requirements and scikit-learn
installed. Set OPENAI_API_KEY and, optionally, SEMANTIC_SCHOLAR_API_KEY.
Place both Python files in the TusoAI checkout, then run:

  python benchmark.py
  python run_tusoai.py

The run uses GPT-5.4-nano, a 24-hour optimization limit (TIME_LIMIT=1440,
in minutes), and a $10 estimated optimization API budget. Set these values
for your own experiment in run_tusoai.py.
