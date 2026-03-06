/* ═══════════════════════════════════════════════════════════════
   tailor.js — Groq API Call, Result Renderer, History Page
   ResumeTailor AI
═══════════════════════════════════════════════════════════════ */

'use strict';

var curResult    = null;   // last tailored result
var selectedHist = null;   // selected history item

/* ══════════════════════════════════════════════════════════════
   TAILOR — calls Groq Llama 3.3 via API
══════════════════════════════════════════════════════════════ */
function handleTailor() {
  var resume = getResumeText();
  var jd     = getJDText();
  var key    = getGroqKey();

  /* ── Validate resume ── */
  if (!resume || resume.length < 60) {
    var rMsg = document.getElementById('rt-upload').classList.contains('on')
      ? 'Please upload your resume PDF first.'
      : document.getElementById('rt-url').classList.contains('on')
        ? 'Please fetch your resume URL first (or switch to Paste tab).'
        : 'Please paste your resume text first.';
    toast(rMsg, 'err'); return;
  }

  /* ── Validate JD ── */
  if (!jd || jd.length < 30) {
    var jMsg = document.getElementById('jt-url').classList.contains('on')
      ? 'Please fetch a job URL first (or switch to Paste tab).'
      : 'Please paste the job description.';
    toast(jMsg, 'err'); return;
  }

  /* ── Validate Groq key ── */
  if (!key) { toast('Add your free Groq API key first.', 'warn'); openKeyModal(); return; }

  /* ── Start loading state ── */
  var btn = document.getElementById('tailor-btn');
  btn.disabled  = true;
  btn.innerHTML = '<span class="spin-el">⚙️</span> AI is tailoring…';
  document.getElementById('loading-card').style.display = 'block';
  document.getElementById('result-area').style.display  = 'none';

  var msgs = [
    'Analyzing resume vs job requirements…',
    'Finding missing keywords and skill gaps…',
    'Rewriting Summary and Experience sections…',
    'Polishing the final tailored resume…'
  ];
  var mi = 0;
  var ticker = setInterval(function () {
    if (++mi < msgs.length) document.getElementById('loading-msg').textContent = msgs[mi];
  }, 4500);

  /* ── Build AI prompt ── */
  var prompt =
    'Analyze this resume against the job description.\n' +
    'Return a JSON object with EXACTLY these 5 keys:\n\n' +
    '1. "jobTitle": string — job title extracted from JD\n' +
    '2. "matchScore": number 0-100 — how well ORIGINAL resume matches BEFORE any edits\n' +
    '3. "missingKeywords": string[] — important ATS keywords in JD missing from original resume\n' +
    '4. "tailoredResume": string — FULL rewritten resume in this EXACT plain-text format:\n' +
    '   Line 1: Candidate full name only\n' +
    '   Line 2: Contact info separated by  ⋄  (email ⋄ phone ⋄ LinkedIn ⋄ GitHub — use only what exists)\n' +
    '   Blank line\n' +
    '   Section headings in ALL CAPS: EDUCATION, EXPERIENCE, PROJECTS, TECHNICAL SKILLS, ACHIEVEMENTS\n' +
    '   Only include sections that exist in the original resume.\n' +
    '   Each entry: "Title — Company/Institute  Month Year – Month Year"\n' +
    '   Next line: comma-separated tech stack (for tech entries)\n' +
    '   Bullet points: "– text" (en-dash + space). Quantify achievements.\n' +
    '   TECHNICAL SKILLS: "Category: val1, val2, val3" (one per line)\n' +
    '   Blank line between entries. Incorporate missing keywords naturally. Do NOT fabricate.\n' +
    '5. "improvements": string[] — max 5 items explaining what changed and why\n\n' +
    '---RESUME---\n' + resume + '\n\n---JOB DESCRIPTION---\n' + jd +
    '\n\nReturn ONLY the JSON object. No markdown, no backticks.';

  /* ── Groq API call ── */
  fetch('https://api.groq.com/openai/v1/chat/completions', {
    method:  'POST',
    headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + key },
    body: JSON.stringify({
      model:           'llama-3.3-70b-versatile',
      temperature:     0.3,
      max_tokens:      4096,
      response_format: { type: 'json_object' },
      messages: [
        { role: 'system', content: 'You are an expert resume writer and ATS specialist. Respond ONLY with a valid JSON object — no markdown, no backticks, no preamble.' },
        { role: 'user',   content: prompt }
      ]
    })
  })
  .then(function (resp) {
    if (!resp.ok) {
      return resp.json().catch(function () { return {}; }).then(function (e) {
        if (resp.status === 401) { toast('Invalid Groq key — please re-enter.', 'err'); openKeyModal(); }
        else if (resp.status === 429) toast('Rate limited — wait a moment and retry.', 'warn');
        else toast((e.error && e.error.message) || 'Groq API error ' + resp.status, 'err');
        throw new Error('handled');
      });
    }
    return resp.json();
  })
  .then(function (data) {
    var raw = data.choices[0].message.content.trim()
      .replace(/^```json\n?|^```\n?/, '').replace(/\n?```$/, '').trim();
    var parsed = JSON.parse(raw);

    curResult = parsed;
    renderResult(parsed);
    toast('Done! Your tailored resume is ready. 🎉', 'ok');

    pushHist({
      jobTitle:        parsed.jobTitle,
      matchScore:      parsed.matchScore,
      missingKeywords: parsed.missingKeywords,
      tailoredResume:  parsed.tailoredResume,
      improvements:    parsed.improvements
    });

    setTimeout(function () {
      document.getElementById('result-area').scrollIntoView({ behavior: 'smooth' });
    }, 150);
  })
  .catch(function (e) {
    if (e.message !== 'handled') {
      toast('Could not parse response — please try again.', 'err');
      console.error('Tailor error:', e);
    }
  })
  .finally(function () {
    clearInterval(ticker);
    btn.disabled  = false;
    btn.innerHTML = '⚡ Tailor My Resume';
    document.getElementById('loading-card').style.display = 'none';
  });
}

/* ══════════════════════════════════════════════════════════════
   RESULT RENDERER
══════════════════════════════════════════════════════════════ */
function renderResult(r) {
  var kws   = (r.missingKeywords || []).map(function (k) {
    return '<span class="kw-tag">' + esc(k) + '</span>';
  }).join(' ');

  var imprs = (r.improvements || []).map(function (x) {
    return '<div class="impr-row"><span style="color:var(--g);flex-shrink:0;margin-top:2px;font-size:15px">↑</span><span>' + esc(x) + '</span></div>';
  }).join('');

  document.getElementById('result-area').innerHTML =
    '<div class="afu" style="margin-top:32px">' +

    '<div style="display:flex;align-items:center;gap:10px;margin-bottom:20px">' +
    '<span style="font-size:22px">✅</span>' +
    '<h2 class="sy" style="font-size:22px">Tailored for: <span style="color:var(--g)">' + esc(r.jobTitle) + '</span></h2>' +
    '</div>' +

    '<div class="g2" style="margin-bottom:14px">' +
    '<div class="card" style="display:flex;flex-direction:column;align-items:center;justify-content:center;gap:10px;padding:24px">' +
    gaugeHTML(r.matchScore) +
    '<p style="font-size:12px;color:var(--mu);text-align:center;line-height:1.5">' + scoreTxt(r.matchScore) + '</p>' +
    '</div>' +
    '<div class="card">' +
    '<p class="lbl" style="margin-bottom:10px">🔍 ' + (r.missingKeywords || []).length + ' Keywords Added</p>' +
    '<div style="display:flex;flex-wrap:wrap;gap:6px">' +
    (kws || '<span style="font-size:13px;color:var(--mu)">All key terms already present ✅</span>') +
    '</div></div></div>' +

    (imprs ? '<div class="card" style="margin-bottom:14px"><p class="lbl" style="margin-bottom:10px">💡 What Changed</p>' + imprs + '</div>' : '') +

    '<div class="card">' +
    '<div style="display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:10px;margin-bottom:14px">' +
    '<div><p class="lbl" style="margin-bottom:2px">Your Tailored Resume</p>' +
    '<p class="mn" style="font-size:11px;color:var(--mu)">Copy or download as ATS-safe PDF</p></div>' +
    '<div style="display:flex;gap:8px;flex-wrap:wrap">' +
    '<button id="copy-btn" class="btn btn-g sm" onclick="copyResult()">📋 Copy Text</button>' +
    '<button class="btn btn-b sm" onclick="doPDF(curResult.tailoredResume,curResult.jobTitle)">📄 Download PDF</button>' +
    '</div></div>' +
    '<pre class="resume-out">' + esc(r.tailoredResume) + '</pre>' +
    '</div>' +

    '<div style="background:var(--ink);border-radius:14px;padding:22px;margin-top:14px;position:relative;overflow:hidden">' +
    '<div style="position:absolute;inset:0;background:radial-gradient(ellipse at 20% 50%,rgba(22,163,74,.2),transparent 65%);pointer-events:none"></div>' +
    '<p class="sy" style="color:#F5F0E8;font-size:14px;font-weight:700;margin-bottom:10px;position:relative">🎯 Next Steps</p>' +
    '<ol style="padding-left:18px;color:rgba(245,240,232,.7);font-size:13px;line-height:2.1;position:relative">' +
    '<li>Click <strong style="color:#fff">Download PDF</strong> — formatted, ATS-safe, ready to send.</li>' +
    '<li>Or copy the text and paste into your Word / Google Docs template.</li>' +
    '<li>Review before sending — AI preserves your real experience, no fabrication.</li>' +
    '<li>Apply and land that interview! 🚀</li>' +
    '</ol></div></div>';

  document.getElementById('result-area').style.display = 'block';
}

function copyResult() {
  if (!curResult) return;
  navigator.clipboard.writeText(curResult.tailoredResume);
  var b = document.getElementById('copy-btn');
  b.textContent    = '✓ Copied!';
  b.style.background = 'var(--gd)';
  toast('Copied to clipboard!', 'ok');
  setTimeout(function () { b.textContent = '📋 Copy Text'; b.style.background = ''; }, 2500);
}

/* ══════════════════════════════════════════════════════════════
   HISTORY PAGE
══════════════════════════════════════════════════════════════ */
function renderHistory() {
  var items = getHist();
  document.getElementById('hist-count').textContent =
    items.length + ' saved · stored in your account · PDF available for all';

  if (!items.length) {
    document.getElementById('hist-empty').style.display   = 'block';
    document.getElementById('hist-content').style.display = 'none';
    return;
  }
  document.getElementById('hist-empty').style.display   = 'none';
  document.getElementById('hist-content').style.display = 'grid';

  document.getElementById('hist-list').innerHTML = items.map(function (it) {
    var on = selectedHist && selectedHist.id === it.id ? ' on' : '';
    return '<div class="card hist-item' + on + '" onclick="selectHist(' + it.id + ')">' +
      '<div style="display:flex;justify-content:space-between;align-items:flex-start;gap:8px">' +
      '<div style="min-width:0">' +
      '<p class="sy" style="font-size:13px;font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">' + esc(it.jobTitle) + '</p>' +
      '<div style="display:flex;gap:12px;margin-top:3px">' +
      '<span class="mn" style="font-size:10px;color:var(--mu)">' + new Date(it.at).toLocaleDateString() + '</span>' +
      '<span class="mn ' + scoreCls(it.matchScore) + '" style="font-size:10px;font-weight:500">' + it.matchScore + '% match</span>' +
      '</div></div>' +
      '<button title="Delete" onclick="event.stopPropagation();deleteHist(' + it.id + ')" ' +
      'style="padding:5px;background:none;border:none;cursor:pointer;color:var(--mu);font-size:14px">🗑</button>' +
      '</div></div>';
  }).join('');

  if (selectedHist) {
    var found = items.find(function (x) { return x.id === selectedHist.id; });
    if (found) renderHistDetail(found);
    else { selectedHist = null; renderHistDetail(null); }
  } else {
    renderHistDetail(null);
  }
}

function selectHist(id) {
  selectedHist = getHist().find(function (x) { return x.id === id; }) || null;
  renderHistory();
}

function deleteHist(id) {
  dropHist(id);
  if (selectedHist && selectedHist.id === id) selectedHist = null;
  renderHistory();
  toast('Deleted.', 'warn');
}

function renderHistDetail(it) {
  var det = document.getElementById('hist-detail');
  if (!it) {
    det.innerHTML =
      '<div class="card" style="text-align:center;padding:48px 20px;color:var(--mu)">' +
      '<p style="font-size:32px;margin-bottom:12px">👈</p>' +
      '<p style="font-size:13px">Select a resume from the list to view and download.</p></div>';
    return;
  }
  var kws = (it.missingKeywords || []).map(function (k) {
    return '<span class="kw-tag">' + esc(k) + '</span>';
  }).join(' ');

  det.innerHTML =
    '<div class="card afi">' +
    '<div style="display:flex;justify-content:space-between;align-items:flex-start;margin-bottom:14px">' +
    '<div><h2 class="sy" style="font-size:17px;margin-bottom:3px">' + esc(it.jobTitle) + '</h2>' +
    '<p class="mn" style="font-size:10px;color:var(--mu)">' + new Date(it.at).toLocaleString() + '</p></div>' +
    '<div style="text-align:right">' +
    '<div class="sy ' + scoreCls(it.matchScore) + '" style="font-size:24px;font-weight:700;line-height:1">' + it.matchScore + '%</div>' +
    '<div style="font-size:10px;color:var(--mu)">original match</div>' +
    '</div></div>' +
    (kws ? '<p class="lbl" style="margin-bottom:8px">Keywords Added</p>' +
      '<div style="display:flex;flex-wrap:wrap;gap:5px;margin-bottom:14px">' + kws + '</div>' : '') +
    '<div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:8px;flex-wrap:wrap;gap:8px">' +
    '<p class="lbl" style="margin-bottom:0">Tailored Resume</p>' +
    '<div style="display:flex;gap:7px;flex-wrap:wrap">' +
    '<button id="hcopy-btn" class="btn btn-g sm" onclick="histCopy()">📋 Copy</button>' +
    '<button class="btn btn-b sm" onclick="doPDF(selectedHist.tailoredResume,selectedHist.jobTitle)">📄 Download PDF</button>' +
    '</div></div>' +
    '<pre class="resume-out" style="max-height:360px">' + esc(it.tailoredResume) + '</pre>' +
    '</div>';
}

function histCopy() {
  if (!selectedHist) return;
  navigator.clipboard.writeText(selectedHist.tailoredResume);
  var b = document.getElementById('hcopy-btn');
  b.textContent = '✓ Copied!'; b.style.background = 'var(--gd)';
  toast('Copied!', 'ok');
  setTimeout(function () { b.textContent = '📋 Copy'; b.style.background = ''; }, 2500);
}
