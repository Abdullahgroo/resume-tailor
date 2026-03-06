/* ═══════════════════════════════════════════════════════════════
   fetch.js — PDF Extraction (PDF.js) + URL Fetching (CORS proxies)
   ResumeTailor AI
═══════════════════════════════════════════════════════════════ */

'use strict';

/* ── PDF.js worker ── */
pdfjsLib.GlobalWorkerOptions.workerSrc =
  'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';

/* Holds extracted / fetched text for each source */
var resumeFromUpload = '';
var resumeFromURL    = '';
var jdFromURL        = '';

/* ══════════════════════════════════════════════════════════════
   GET ACTIVE INPUT TEXT
══════════════════════════════════════════════════════════════ */
function getResumeText() {
  if (document.getElementById('rt-upload').classList.contains('on')) return resumeFromUpload;
  if (document.getElementById('rt-url').classList.contains('on'))
    return resumeFromURL || document.getElementById('resume-url-text').value.trim();
  return document.getElementById('resume-paste-text').value.trim();
}

function getJDText() {
  if (document.getElementById('jt-url').classList.contains('on'))
    return jdFromURL || document.getElementById('jd-url-text').value.trim();
  return document.getElementById('jd-paste-text').value.trim();
}

/* ══════════════════════════════════════════════════════════════
   PDF UPLOAD — drag & drop / click
══════════════════════════════════════════════════════════════ */
function handleDrop(e) {
  e.preventDefault();
  document.getElementById('drop-zone').classList.remove('drag');
  var f = e.dataTransfer.files[0];
  if (f && f.type === 'application/pdf') handleFile(f);
  else toast('Please drop a PDF file.', 'err');
}

function handleFile(file) {
  if (!file) return;
  if (file.type !== 'application/pdf') { toast('Only PDF files are supported.', 'err'); return; }

  var pbar = document.getElementById('upload-pbar');
  var fill = document.getElementById('upload-fill');
  var stat = document.getElementById('upload-stat');
  var chip = document.getElementById('file-chip');

  pbar.style.display = 'block';
  chip.style.display = 'none';
  stat.textContent   = 'Extracting text from PDF…';
  fill.style.width   = '8%';

  var reader   = new FileReader();
  var allText  = '';

  reader.onload = function (e) {
    fill.style.width = '30%';

    pdfjsLib.getDocument({ data: e.target.result }).promise
      .then(function (pdf) {
        fill.style.width = '50%';
        var pages = pdf.numPages;
        var done  = 0;

        function doPage(n) {
          pdf.getPage(n).then(function (page) {
            page.getTextContent().then(function (tc) {
              /* Sort items top→bottom, left→right to preserve reading order */
              var items = tc.items.slice().sort(function (a, b) {
                var dy = Math.round(b.transform[5]) - Math.round(a.transform[5]);
                return dy !== 0 ? dy : a.transform[4] - b.transform[4];
              });
              var lastY    = null;
              var lineText = '';
              items.forEach(function (it) {
                var y = Math.round(it.transform[5]);
                if (lastY !== null && Math.abs(y - lastY) > 3) {
                  allText += lineText.trim() + '\n';
                  lineText = '';
                }
                lineText += it.str + ' ';
                lastY = y;
              });
              if (lineText.trim()) allText += lineText.trim() + '\n';
              allText += '\n';
              done++;
              fill.style.width = (50 + (done / pages) * 48) + '%';
              if (done < pages) doPage(n + 1);
              else finishUpload(file.name);
            });
          });
        }
        doPage(1);
      })
      .catch(function (err) {
        pbar.style.display = 'none';
        stat.textContent   = 'Error reading PDF — try Paste tab.';
        toast('Could not parse PDF. Use the Paste tab instead.', 'err');
        console.error('PDF.js error:', err);
      });
  };

  reader.readAsArrayBuffer(file);

  function finishUpload(fname) {
    resumeFromUpload = allText.replace(/ {3,}/g, ' ').replace(/\n{4,}/g, '\n\n').trim();
    setTimeout(function () {
      pbar.style.display = 'none';
      fill.style.width   = '0%';
      document.getElementById('drop-zone').classList.add('done');
      chip.style.display = 'flex';
      document.getElementById('file-name').textContent = fname;
      stat.textContent = resumeFromUpload.length + ' chars extracted';
      toast('Resume PDF extracted! ✅', 'ok');
    }, 250);
  }
}

function clearFile() {
  resumeFromUpload = '';
  document.getElementById('file-input').value = '';
  document.getElementById('file-chip').style.display = 'none';
  document.getElementById('drop-zone').classList.remove('done');
  document.getElementById('upload-stat').textContent = 'No file selected';
}

/* ══════════════════════════════════════════════════════════════
   CORS PROXY FETCH
   Tries 3 public proxies in sequence — returns text or null
══════════════════════════════════════════════════════════════ */
var PROXIES = [
  function (u) { return 'https://api.allorigins.win/get?url=' + encodeURIComponent(u); },
  function (u) { return 'https://corsproxy.io/?' + encodeURIComponent(u); },
  function (u) { return 'https://api.codetabs.com/v1/proxy?quest=' + encodeURIComponent(u); }
];

function htmlToText(html) {
  var d = document.createElement('div');
  d.innerHTML = html;
  ['script','style','nav','header','footer','aside','noscript','iframe'].forEach(function (t) {
    d.querySelectorAll(t).forEach(function (el) { el.remove(); });
  });
  return (d.innerText || d.textContent || '')
    .replace(/\t/g, ' ')
    .replace(/ {3,}/g, ' ')
    .replace(/\n{4,}/g, '\n\n')
    .trim();
}

/**
 * proxyFetch(url, maxLen, callback)
 * callback(text | null)
 */
function proxyFetch(url, maxLen, callback) {
  maxLen = maxLen || 10000;
  var i  = 0;

  function tryNext() {
    if (i >= PROXIES.length) { callback(null); return; }
    var proxyUrl = PROXIES[i++](url);

    fetch(proxyUrl, { signal: AbortSignal.timeout(14000) })
      .then(function (r) {
        return r.json().catch(function () {
          return r.text().then(function (t) { return { contents: t }; });
        });
      })
      .then(function (data) {
        var html = (data && data.contents) ? data.contents
          : (typeof data === 'string' ? data : JSON.stringify(data));
        var txt = htmlToText(html);
        if (txt.length >= 120) callback(txt.slice(0, maxLen));
        else tryNext();
      })
      .catch(function () { tryNext(); });
  }
  tryNext();
}

/* ── Resume URL fetch ── */
function fetchResumeURL() {
  var url = document.getElementById('resume-url-input').value.trim();
  if (!url) { toast('Enter a resume URL first.', 'warn'); return; }
  if (!url.startsWith('http')) url = 'https://' + url;

  var btn = document.getElementById('resume-url-btn');
  var st  = document.getElementById('resume-url-status');
  btn.disabled  = true; btn.textContent = '⏳';
  st.className  = 'url-status loading';
  st.textContent = '⏳ Fetching your resume…';

  proxyFetch(url, 10000, function (txt) {
    if (txt) {
      resumeFromURL = txt;
      document.getElementById('resume-url-text').value = txt;
      document.getElementById('resume-url-ct').textContent = txt.length + ' chars fetched';
      st.className   = 'url-status ok';
      st.textContent = '✅ Fetched! Review above, then click Tailor My Resume.';
      toast('Resume fetched from URL!', 'ok');
    } else {
      st.className   = 'url-status fail';
      st.textContent = '⚠ Could not fetch this URL. Switch to the Paste tab and paste manually.';
      toast('Fetch failed — use Paste tab.', 'warn');
    }
    btn.disabled  = false; btn.textContent = 'Fetch →';
  });
}

/* ── Job Description URL fetch ── */
function fetchJD() {
  var url = document.getElementById('jd-url-input').value.trim();
  if (!url) { toast('Enter a job URL first.', 'warn'); return; }
  if (!url.startsWith('http')) url = 'https://' + url;

  var btn = document.getElementById('jd-url-btn');
  var st  = document.getElementById('jd-url-status');
  btn.disabled  = true; btn.textContent = '⏳';
  st.className  = 'url-status loading';
  st.textContent = '⏳ Fetching job description…';

  proxyFetch(url, 9000, function (txt) {
    if (txt) {
      jdFromURL = txt;
      document.getElementById('jd-url-text').value    = txt;
      document.getElementById('jd-url-ct').textContent = txt.length + ' chars fetched';
      st.className   = 'url-status ok';
      st.textContent = '✅ Fetched! Review above, then click Tailor My Resume.';
      toast('Job description fetched!', 'ok');
    } else {
      st.className   = 'url-status fail';
      st.textContent = '⚠ Could not fetch. Some sites block scraping — use Paste tab.';
      toast('Fetch failed — use Paste tab.', 'warn');
    }
    btn.disabled  = false; btn.textContent = 'Fetch →';
  });
}

/* ── Wire Enter key on URL inputs ── */
document.addEventListener('DOMContentLoaded', function () {
  var ri = document.getElementById('resume-url-input');
  if (ri) ri.addEventListener('keydown', function (e) { if (e.key === 'Enter') fetchResumeURL(); });
  var ji = document.getElementById('jd-url-input');
  if (ji) ji.addEventListener('keydown', function (e) { if (e.key === 'Enter') fetchJD(); });
});
