
// ── Student Info ─────────────────────────────────────────────
let studentName  = '';
let studentEmail = '';

// ── Questions Data ──────────────────────────────────────────
// By default, this will load from questions.json. If the file cannot be loaded,
// it will fall back to a hardcoded copy.
const defaultQuestions = [
  {
    type: 'mc',
    text: 'Which planet is known as the Red Planet?',
    options: ['Venus', 'Mars', 'Jupiter', 'Saturn'],
    answer: "Mars"
  },
  {
    type: 'mc',
    text: 'What is the chemical symbol for water?',
    options: ['CO₂', 'NaCl', 'H₂O', 'O₂'],
    answer: "H₂O"
  },
  {
    type: 'sa',
    text: 'In your own words, explain what photosynthesis is and why it is important for life on Earth.',
    minWords: 10
  },
  {
    type: 'mc',
    text: 'Who wrote the play "Romeo and Juliet"?',
    options: ['Charles Dickens', 'William Shakespeare', 'Jane Austen', 'Mark Twain'],
    answer: "William Shakespeare"
  }

];

let questions = [];
let questionsLoaded = false;

// ── State ───────────────────────────────────────────────────
let current = 0;
let answers = [];
let startTime = null;
let timerInterval = null;
let elapsed = 0;
let timeWarned = false;

// Utility helpers
function shuffleArray(arr) {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function getCorrectAnswer(q) {
  if (q.type !== 'mc') return null;
  if (typeof q.answer === 'string') return q.answer;
  if (typeof q.answer === 'number' && Array.isArray(q.options)) {
    return q.options[q.answer] ?? null;
  }
  return null;
}

// Quiz time limit (seconds)
const QUIZ_TIME_LIMIT_SEC = 25 * 60; // x minutes

// ── Paste Blocker ───────────────────────────────────────────
document.addEventListener('paste', e => {
  const tag = document.activeElement.tagName;
  if (tag === 'TEXTAREA' || tag === 'INPUT') {
    e.preventDefault();
    showPasteToast();
  }
});

function showPasteToast() {
  const t = document.getElementById('paste-toast');
  t.classList.add('show');
  setTimeout(() => t.classList.remove('show'), 2500);
}

function showTimerToast(message) {
  const t = document.getElementById('timer-toast');
  if (!t) return;
  t.textContent = message;
  t.classList.add('show');
  setTimeout(() => t.classList.remove('show'), 2500);
}

// ── Start ───────────────────────────────────────────────────
async function startQuiz() {
  // Ensure questions are loaded before starting
  await loadQuestions();

  // Validate inputs
  const nameInput  = document.getElementById('student-name');
  const emailInput = document.getElementById('student-email');
  const nameErr    = document.getElementById('name-error');
  const emailErr   = document.getElementById('email-error');
  let valid = true;

  nameErr.textContent  = '';
  emailErr.textContent = '';
  nameInput.classList.remove('error');
  emailInput.classList.remove('error');

  if (!nameInput.value.trim()) {
    nameErr.textContent = '⚠ Name is required';
    nameInput.classList.add('error');
    valid = false;
  }

  const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (!emailInput.value.trim()) {
    emailErr.textContent = '⚠ Email is required';
    emailInput.classList.add('error');
    valid = false;
  } else if (!emailPattern.test(emailInput.value.trim())) {
    emailErr.textContent = '⚠ Enter a valid email';
    emailInput.classList.add('error');
    valid = false;
  }

  if (!valid) return;

  if (!questions.length) {
    alert('Unable to load quiz questions. Please restart the page.');
    return;
  }

  studentName  = nameInput.value.trim();
  studentEmail = emailInput.value.trim();

  document.getElementById('intro-screen').style.display = 'none';
  document.getElementById('quiz-screen').style.display = 'block';
  document.getElementById('timer-wrap').style.display = 'flex';
  startTime = Date.now();
  timerInterval = setInterval(updateTimer, 1000);
  timeWarned = false;
  buildDotNav();
  renderQuestion(0);
}

// ── Timer ───────────────────────────────────────────────────
async function loadQuestions() {
  if (questionsLoaded) return;

  try {
    const res = await fetch('questions.json');
    if (!res.ok) throw new Error(`Failed to fetch questions.json (HTTP ${res.status})`);

    const data = await res.json();
    if (!Array.isArray(data) || data.length === 0) {
      throw new Error('questions.json must contain a non-empty array');
    }

    questions = data;
  } catch (err) {
    console.warn('Unable to load questions.json, falling back to embedded defaults.', err);
    questions = defaultQuestions;
  }

  questions.forEach(q => {
    if (q.type === 'mc' && Array.isArray(q.options)) {
      // Keep consistent order per session by shuffling once.
      q._shuffledOptions = shuffleArray(q.options);
    }
  });

  answers = new Array(questions.length).fill(null);
  questionsLoaded = true;
  updateMetaCount();
}

function updateMetaCount() {
  const qCountEl = document.getElementById('meta-questions');
  if (qCountEl) qCountEl.textContent = `${questions.length}`;

  const minutesEl = document.getElementById('meta-minutes');
  if (minutesEl) minutesEl.textContent = `${Math.floor(QUIZ_TIME_LIMIT_SEC / 60)}`;
}

function updateTimer() {
  elapsed = Math.floor((Date.now() - startTime) / 1000);
  const remaining = Math.max(0, QUIZ_TIME_LIMIT_SEC - elapsed);
  const m = String(Math.floor(remaining / 60)).padStart(2,'0');
  const s = String(remaining % 60).padStart(2,'0');
  document.getElementById('timer-display').textContent = `${m}:${s}`;

  if (!timeWarned && remaining <= 30) {
    timeWarned = true;
    showTimerToast('⏳ 30 seconds remaining');
  }

  if (remaining <= 0) {
    clearInterval(timerInterval);
    timeUp();
  }
}

function timeUp() {
  // Force final elapsed time to match the limit
  elapsed = QUIZ_TIME_LIMIT_SEC;

  // Give the user a brief notice, then auto-submit
  const overlay = document.getElementById('sending-overlay');
  overlay.style.display = 'flex';
  setTimeout(() => {
    submitQuiz(true);
  }, 300);
}

// ── Dot Nav ─────────────────────────────────────────────────
function buildDotNav() {
  const nav = document.getElementById('dot-nav');
  nav.innerHTML = '';
  questions.forEach((_, i) => {
    const btn = document.createElement('button');
    btn.className = 'dot-btn';
    btn.textContent = i + 1;
    btn.onclick = () => goTo(i);
    nav.appendChild(btn);
  });
  updateDots();
}

function updateDots() {
  const btns = document.querySelectorAll('.dot-btn');
  btns.forEach((btn, i) => {
    btn.className = 'dot-btn';
    if (i === current) btn.classList.add('active');
    if (answers[i] !== null && answers[i] !== '') btn.classList.add('answered');
  });
}

// ── Render Question ─────────────────────────────────────────
function renderQuestion(idx) {
  current = idx;
  const q = questions[idx];

  // Header
  document.getElementById('q-num-label').textContent = `${idx+1} / ${questions.length}`;
  const badge = document.getElementById('q-type-badge');
  badge.textContent = q.type === 'mc' ? 'Multiple Choice' : 'Short Answer';
  badge.className = 'q-type-badge ' + q.type;

  // Question text
  document.getElementById('q-text').textContent = q.text;

  // Body
  const body = document.getElementById('q-body');
  body.innerHTML = '';

  if (q.type === 'mc') {
    const options = q._shuffledOptions || q.options;
    const grid = document.createElement('div');
    grid.className = 'options-grid';
    options.forEach((opt, oi) => {
      const key = String.fromCharCode(65 + oi);
      const selected = answers[idx] === opt;
      const label = document.createElement('label');
      label.className = 'option-label' + (selected ? ' selected' : '');
      label.innerHTML = `
        <input type="radio" name="q${idx}" value="${opt}" ${selected ? 'checked' : ''}>
        <span class="option-key">${key}</span>
        <span class="option-text">${opt}</span>
      `;
      label.addEventListener('click', () => {
        answers[idx] = opt;
        document.querySelectorAll('.option-label').forEach(l => l.classList.remove('selected'));
        label.classList.add('selected');
        updateDots();
        updateProgress();
        updateSubmitSection();
      });
      grid.appendChild(label);
    });
    body.appendChild(grid);
  } else {
    const wrap = document.createElement('div');
    wrap.className = 'short-answer-wrap';
    const ta = document.createElement('textarea');
    ta.placeholder = 'Type your answer here…';
    ta.value = answers[idx] || '';
    ta.maxLength = 600;
    const cc = document.createElement('div');
    cc.className = 'char-count';
    cc.textContent = `${(answers[idx]||'').length}/600`;

    ta.addEventListener('input', () => {
      answers[idx] = ta.value;
      cc.textContent = `${ta.value.length}/600`;
      updateDots();
      updateProgress();
      updateSubmitSection();
    });

    // Allow inserting tabs into textarea (useful for multi-line answers)
    ta.addEventListener('keydown', e => {
      if (e.key === 'Tab') {
        e.preventDefault();
        const start = ta.selectionStart;
        const end = ta.selectionEnd;
        const before = ta.value.substring(0, start);
        const after = ta.value.substring(end);
        ta.value = `${before}\t${after}`;
        ta.selectionStart = ta.selectionEnd = start + 1;

        // Keep state in sync
        answers[idx] = ta.value;
        cc.textContent = `${ta.value.length}/600`;
        updateDots();
        updateProgress();
        updateSubmitSection();
      }
    });

    // Block paste on textarea specifically
    ta.addEventListener('paste', e => {
      e.preventDefault();
      showPasteToast();
    });

    wrap.appendChild(ta);
    wrap.appendChild(cc);
    body.appendChild(wrap);
  }

  // Prev/Next buttons
  document.getElementById('btn-prev').style.visibility = idx === 0 ? 'hidden' : 'visible';
  document.getElementById('btn-next').style.visibility = idx === questions.length-1 ? 'hidden' : 'visible';

  // Show submit section on last question
  const ss = document.getElementById('submit-section');
  ss.style.display = idx === questions.length-1 ? 'block' : 'none';
  updateSubmitSection();
  updateDots();
  updateProgress();
}

function updateProgress() {
  const answered = answers.filter(a => a !== null && a !== '').length;
  document.getElementById('progress-bar').style.width = `${(answered / questions.length) * 100}%`;
}

function updateSubmitSection() {
  const unanswered = answers.filter(a => a === null || a === '').length;
  const warn = document.getElementById('unanswered-warn');
  if (unanswered > 0) {
    warn.style.display = 'inline-flex';
    document.getElementById('unanswered-count').textContent = unanswered;
  } else {
    warn.style.display = 'none';
  }
}

// ── Navigation ───────────────────────────────────────────────
function navigate(dir) {
  const next = current + dir;
  if (next >= 0 && next < questions.length) goTo(next);
}

function goTo(idx) {
  // Animate out
  const card = document.getElementById('q-card');
  card.style.opacity = '0';
  card.style.transform = 'translateY(10px)';
  setTimeout(() => {
    renderQuestion(idx);
    card.style.transition = 'none';
    card.style.opacity = '0';
    card.style.transform = 'translateY(10px)';
    requestAnimationFrame(() => {
      card.style.transition = 'opacity .3s ease, transform .3s ease';
      card.style.opacity = '1';
      card.style.transform = 'translateY(0)';
    });
  }, 150);
}

// ── Submit ───────────────────────────────────────────────────
async function submitQuiz(autoSubmitted = false) {
  clearInterval(timerInterval);
  const totalSec = elapsed;

  // Score MC questions
  let correct = 0;
  let total_mc = 0;
  questions.forEach((q, i) => {
    if (q.type === 'mc') {
      total_mc++;
      const correctAnswer = getCorrectAnswer(q);
      if (correctAnswer != null && answers[i] === correctAnswer) correct++;
    }
  });

  const mcPct = total_mc > 0 ? Math.round((correct / total_mc) * 100) : 0;
  const m = String(Math.floor(totalSec/60)).padStart(2,'0');
  const s = String(totalSec%60).padStart(2,'0');
  const timeStr = `${m}:${s}`;

  // Build answer summary for email
  const answerSummary = questions.map((q, i) => {
    if (q.type === 'mc') {
      const options = q._shuffledOptions || q.options;
      const keys = ['A','B','C','D'];
      const correctAnswer = getCorrectAnswer(q);
      const selectedIndex = options.indexOf(answers[i]);
      const correctIndex = options.indexOf(correctAnswer);
      const yourAns = answers[i] !== null
        ? `${keys[selectedIndex] || '?'}: ${answers[i]}`
        : 'Not answered';
      const corrAns = `${keys[correctIndex] || '?'}: ${correctAnswer}`;
      const status  = answers[i] === correctAnswer ? '✅ Correct' : '❌ Incorrect';
      return `Q${i+1} [Multiple Choice]: ${q.text}\nYour Answer: ${yourAns}\nCorrect Answer: ${corrAns}\nResult: ${status}`;
    } else {
      const ans = answers[i] || 'Not answered';
      return `Q${i+1} [Short Answer]: ${q.text}\nYour Answer: ${ans}`;
    }
  }).join('\n\n---\n\n');


  // Send results to Python backend
  const jsonData = {
    studentName: studentName,
    studentEmail: studentEmail,
    score: `${mcPct}%`,
    correct: correct,
    total_mc: total_mc,
    time_taken: timeStr,
    submitted_at: new Date().toLocaleString(),
    answers: answerSummary
  };

  const overlay = document.getElementById('sending-overlay');
  overlay.style.display = 'flex';

  try {
    const response = await fetch('http://192.168.8.195:5000/submit-quiz', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(jsonData)
    });
    
    if (response.ok) {
      console.log('✓ Quiz data sent to server successfully');
    } else {
      console.warn('Server response error:', response.status);
    }
  } catch (err) {
    console.warn('Error sending to Python server:', err);
    console.log('Make sure Python Flask server is running on http://192.168.8.195:5000');
  } finally {
    overlay.style.display = 'none';
  }

  // Show results
  document.getElementById('quiz-screen').style.display = 'none';
  document.getElementById('timer-wrap').style.display = 'none';
  const rs = document.getElementById('result-screen');
  rs.style.display = 'block';

  document.getElementById('score-pct').textContent = `${mcPct}%`;
  document.getElementById('stat-correct').textContent = correct;
  document.getElementById('stat-incorrect').textContent = total_mc - correct;
  document.getElementById('stat-time').textContent = timeStr;

  // Student info in results
  document.getElementById('result-student-info').textContent = `${studentName} · ${studentEmail}`;

  // Title
  const titles = ['Keep Studying!','Good Effort!','Well Done!','Excellent!','Perfect Score!'];
  const ti = mcPct < 40 ? 0 : mcPct < 60 ? 1 : mcPct < 75 ? 2 : mcPct < 100 ? 3 : 4;
  document.getElementById('result-title').textContent = autoSubmitted ? 'Time’s Up!' : titles[ti];
  document.getElementById('result-sub').textContent = autoSubmitted ?
    'Your answers were submitted automatically when the time ran out.' :
    `You scored ${correct} out of ${total_mc} multiple choice correctly.`;

  // Animate ring
  const circumference = 2 * Math.PI * 65;
  const offset = circumference - (mcPct / 100) * circumference;
  setTimeout(() => {
    document.getElementById('score-ring-fill').style.strokeDashoffset = offset;
  }, 300);

  // Review list
  const rl = document.getElementById('review-list');
  rl.innerHTML = '<h3 style="font-size:1.1rem;font-weight:700;margin-bottom:1rem;letter-spacing:-.3px">Review Your Answers</h3>';

  questions.forEach((q, i) => {
    const item = document.createElement('div');
    let cls = 'review-item partial';
    let icon = '📝';
    let answerDisplay = '';

    if (q.type === 'mc') {
      const correctAnswer = getCorrectAnswer(q);
      const isCorrect = answers[i] === correctAnswer;
      cls = `review-item ${isCorrect ? 'correct' : 'incorrect'}`;
      icon = isCorrect ? '✅' : '❌';
      const keys = ['A','B','C','D'];
      const options = q._shuffledOptions || q.options;
      const selectedIndex = options.indexOf(answers[i]);
      const correctIndex = options.indexOf(correctAnswer);
      const yourAns = answers[i] !== null
        ? `${keys[selectedIndex] || '?'}: ${answers[i]}`
        : 'Not answered';
      const corrAns = `${keys[correctIndex] || '?'}: ${correctAnswer}`;
      answerDisplay = `
        <div class="answer-row" style="margin-bottom:4px">
          <span class="answer-label">Your answer:</span>
          <span class="answer-val ${isCorrect?'correct-val':'incorrect-val'}">${yourAns}</span>
        </div>
        ${!isCorrect ? `<div class="answer-row">
          <span class="answer-label">Correct answer:</span>
          <span class="answer-val correct-val">${corrAns}</span>
        </div>` : ''}
      `;
    } else {
      const ans = answers[i] || '';
      answerDisplay = `
        <div class="answer-row">
          <span class="answer-label">Your answer:</span>
          <span class="answer-val">${ans || '<em style="color:var(--muted)">Not answered</em>'}</span>
        </div>
        <div style="margin-top:6px;font-family:'DM Mono',monospace;font-size:.73rem;color:var(--muted)">Short answers are reviewed by your instructor.</div>
      `;
    }

    item.className = cls;
    item.innerHTML = `
      <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:8px">
        <div class="q-text">Q${i+1}: ${q.text}</div>
        <span class="status-icon">${icon}</span>
      </div>
      ${answerDisplay}
    `;
    rl.appendChild(item);
  });
}

// ── Reset ────────────────────────────────────────────────────
function resetQuiz() {
  answers = new Array(questions.length).fill(null);
  elapsed = 0;
  timeWarned = false;
  studentName = '';
  studentEmail = '';
  document.getElementById('student-name').value = '';
  document.getElementById('student-email').value = '';
  document.getElementById('result-screen').style.display = 'none';
  document.getElementById('progress-bar').style.width = '0%';
  document.getElementById('score-ring-fill').style.strokeDashoffset = '408';
  document.getElementById('intro-screen').style.display = 'block';

  const timerToast = document.getElementById('timer-toast');
  if (timerToast) timerToast.classList.remove('show');
}

// Preload questions so the UI can show the correct question count immediately
loadQuestions();