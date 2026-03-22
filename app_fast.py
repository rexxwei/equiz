# pip install fastapi uvicorn python-multipart

from fastapi import FastAPI, Request, HTTPException
from fastapi.responses import JSONResponse
from fastapi.middleware.cors import CORSMiddleware
import json
from datetime import datetime
import os
from pydantic import BaseModel
from starlette.responses import FileResponse
from starlette.status import HTTP_400_BAD_REQUEST, HTTP_404_NOT_FOUND
from starlette.background import BackgroundTasks
from typing import Optional
from fastapi import UploadFile, File
from fastapi import Path
from fastapi.encoders import jsonable_encoder
from fastapi import Body
from fastapi import status
from fastapi import Response
from fastapi import Query
from fastapi import Depends
from fastapi import Form
from fastapi import APIRouter
from fastapi import Header
from fastapi import Cookie
from fastapi import HTTPException
from fastapi import File, UploadFile
from fastapi import BackgroundTasks
from fastapi import Depends
from fastapi import Form
from fastapi import Query
from fastapi import Request
from fastapi import Response
from fastapi import status
from fastapi.responses import JSONResponse
from fastapi.responses import FileResponse
from fastapi.middleware.cors import CORSMiddleware
from starlette.responses import FileResponse
from starlette.status import HTTP_400_BAD_REQUEST, HTTP_404_NOT_FOUND
from starlette.background import BackgroundTasks
from typing import Optional
from pydantic import BaseModel
from fastapi.encoders import jsonable_encoder
from fastapi import Body
from fastapi import Path
from fastapi import Query
from fastapi import Depends
from fastapi import Form
from fastapi import APIRouter
from fastapi import Header
from fastapi import Cookie
from fastapi import HTTPException
from fastapi import File, UploadFile
from fastapi import BackgroundTasks
from fastapi import Depends
from fastapi import Form
from fastapi import Query
from fastapi import Request
from fastapi import Response
from fastapi import status
from fastapi.responses import JSONResponse
from fastapi.responses import FileResponse
from fastapi.middleware.cors import CORSMiddleware
from starlette.responses import FileResponse
from starlette.status import HTTP_400_BAD_REQUEST, HTTP_404_NOT_FOUND
from starlette.background import BackgroundTasks
from typing import Optional
from pydantic import BaseModel
from fastapi.encoders import jsonable_encoder
from fastapi import Body
from fastapi import Path
from fastapi import Query
from fastapi import Depends
from fastapi import Form
from fastapi import APIRouter
from fastapi import Header
from fastapi import Cookie
from fastapi import HTTPException
from fastapi import File, UploadFile
from fastapi import BackgroundTasks
from fastapi import Depends
from fastapi import Form
from fastapi import Query
from fastapi import Request
from fastapi import Response
from fastapi import status
from fastapi.responses import JSONResponse
from fastapi.responses import FileResponse
from fastapi.middleware.cors import CORSMiddleware
import re
from pathlib import Path as SysPath

app = FastAPI()

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

SUBMISSIONS_FOLDER = os.path.join(os.path.dirname(__file__), 'submissions')

@app.post("/submit-quiz")
@app.get("/submit-quiz")
async def submit_quiz(request: Request):
    data = await request.json()
    student_name = data.get('studentName', 'Unknown')
    student_email = data.get('studentEmail', 'unknown@email.com')
    answer_summary = data.get('answers', '')
    score = data.get('score', 'N/A')

    print(f"\n{'='*60}")
    print(f"Student Name: {student_name}")
    print(f"Email: {student_email}")
    print(f"Submitted At: {data.get('submitted_at', 'N/A')}")
    print(f"{'='*60}\n")

    if not os.path.exists(SUBMISSIONS_FOLDER):
        os.makedirs(SUBMISSIONS_FOLDER)

    filename = os.path.join(
        SUBMISSIONS_FOLDER,
        f"quiz_{student_name.replace(' ', '_')}_{datetime.now().strftime('%Y%m%d_%H%M%S')}.json"
    )
    with open(filename, 'w', encoding='utf-8') as f:
        json.dump(data, f, indent=2)

    print(f"✓ Saved to: {filename}\n")
    return JSONResponse({'status': 'success', 'message': 'Quiz submitted successfully'})


def _safe_submission_path(filename: str) -> str:
    safe_name = re.sub(r'[^\w\-.]', '_', filename)
    path = os.path.abspath(os.path.join(SUBMISSIONS_FOLDER, safe_name))
    if not path.startswith(os.path.abspath(SUBMISSIONS_FOLDER) + os.sep):
        raise HTTPException(status_code=HTTP_400_BAD_REQUEST, detail='Invalid submission file name')
    return path

@app.get("/submissions")
@app.post("/submissions")
async def list_submissions():
    if not os.path.exists(SUBMISSIONS_FOLDER):
        return JSONResponse([])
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
    return JSONResponse(submissions)

@app.get("/submissions/{filename:path}")
@app.post("/submissions/{filename:path}")
async def get_submission(filename: str):
    path = _safe_submission_path(filename)
    if not os.path.exists(path):
        raise HTTPException(status_code=HTTP_404_NOT_FOUND, detail='Submission not found')
    with open(path, 'r', encoding='utf-8') as f:
        data = json.load(f)
    return JSONResponse(data)

@app.get("/health")
@app.post("/health")
async def health():
    return JSONResponse({'status': 'Server is running'})

if __name__ == "__main__":
    import uvicorn
    print("Starting FastAPI server on http://localhost:5000")
    print("Make sure your quiz HTML is pointing to http://localhost:5000/submit-quiz")
    uvicorn.run("app:app", host="0.0.0.0", port=5000, reload=True)
