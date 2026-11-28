#!/usr/bin/env bash
# ears: a listening report on rendered clips (see src/ears.py). First run builds the private
# environment (.ears-venv, git-ignored) and downloads the models into ~/.cache/youcoded-ears.
# WHY a wrapper: the analysis libraries need Python 3.12 and their own versions; keeping them in
# one folder-local environment means nothing is installed system-wide.
set -euo pipefail
here="$(cd "$(dirname "$0")" && pwd)"
venv="$here/.ears-venv"
if [ ! -x "$venv/bin/python" ]; then
  uv venv --python 3.12 "$venv"
  uv pip install --python "$venv/bin/python" --index-strategy unsafe-best-match \
    --extra-index-url https://download.pytorch.org/whl/cpu -r "$here/requirements-ears.txt"
  # WHY --no-deps: Basic Pitch pins TensorFlow, which has no Python 3.12 build; it runs its
  # bundled ONNX model through onnxruntime instead (installed above).
  uv pip install --python "$venv/bin/python" --no-deps basic-pitch==0.4.0
fi
export PYTHONWARNINGS=ignore TF_CPP_MIN_LOG_LEVEL=3
exec "$venv/bin/python" "$here/src/ears.py" "$@" 2> >(grep -v -E 'WARNING:root|Coremltools|tflite|Tensorflow is not' >&2)
