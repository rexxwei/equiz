from flask import Flask, request, jsonify, send_from_directory, abort
from flask_cors import cross_origin
import json
from datetime import datetime
import os
from werkzeug.utils import secure_filename

app = Flask(__name__)

SUBMISSIONS_FOLDER = os.path.join(os.path.dirname(__file__), 'submissions')

@app.route('/submit-quiz', methods=['POST'])
@cross_origin()
def submit_quiz():
    data = request.json
    
    # Extract the data
    student_name = data.get('studentName', 'Unknown')
    student_email = data.get('studentEmail', 'unknown@email.com')
    answer_summary = data.get('answers', '')
    score = data.get('score', 'N/A')
    
    # Print to console
    print(f"\n{'='*60}")
    print(f"Student Name: {student_name}")
    print(f"Email: {student_email}")
    # print(f"Score: {score}")
    print(f"Submitted At: {data.get('submitted_at', 'N/A')}")
    # print(f"{'='*60}")
    # print(f"Answers:\n{answer_summary}")
    print(f"{'='*60}\n")
    
    # Create submissions folder if it doesn't exist
    if not os.path.exists(SUBMISSIONS_FOLDER):
        os.makedirs(SUBMISSIONS_FOLDER)
    
    # Save to JSON file
    filename = os.path.join(
        SUBMISSIONS_FOLDER,
        f"quiz_{student_name.replace(' ', '_')}_{datetime.now().strftime('%Y%m%d_%H%M%S')}.json"
    )
    with open(filename, 'w', encoding='utf-8') as f:
        json.dump(data, f, indent=2)
    
    print(f"✓ Saved to: {filename}\n")
    
    return jsonify({'status': 'success', 'message': 'Quiz submitted successfully'})


def _safe_submission_path(filename: str) -> str:
    """Return a safe absolute path for a given submission file name."""
    safe_name = secure_filename(filename)
    path = os.path.abspath(os.path.join(SUBMISSIONS_FOLDER, safe_name))
    if not path.startswith(os.path.abspath(SUBMISSIONS_FOLDER) + os.sep):
        abort(400, description='Invalid submission file name')
    return path


@app.route('/submissions', methods=['GET'])
@cross_origin()
def list_submissions():
    """Return a list of all submission metadata."""
    if not os.path.exists(SUBMISSIONS_FOLDER):
        return jsonify([])

    files = [f for f in os.listdir(SUBMISSIONS_FOLDER) if f.lower().endswith('.json')]
    submissions = []

    for fn in sorted(files, reverse=True):
        try:
            with open(os.path.join(SUBMISSIONS_FOLDER, fn), 'r', encoding='utf-8') as f:
                data = json.load(f)
        except Exception:
            continue

        submissions.append({
            'filename': fn,
            'studentName': data.get('studentName'),
            'studentEmail': data.get('studentEmail'),
            'score': data.get('score'),
            'submitted_at': data.get('submitted_at'),
        })

    return jsonify(submissions)


@app.route('/submissions/<path:filename>', methods=['GET'])
@cross_origin()
def get_submission(filename):
    """Return the full JSON content of a single submission."""
    path = _safe_submission_path(filename)
    if not os.path.exists(path):
        abort(404, description='Submission not found')

    with open(path, 'r', encoding='utf-8') as f:
        data = json.load(f)

    return jsonify(data)


@app.route('/health', methods=['GET'])
def health():
    return jsonify({'status': 'Server is running'})

if __name__ == '__main__':
    print("Starting Flask server on http://localhost:5000")
    print("Make sure your quiz HTML is pointing to http://localhost:5000/submit-quiz")
    app.run(debug=True, port=5000)
