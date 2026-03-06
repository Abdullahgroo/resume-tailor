/* ═══════════════════════════════════════════════════════════════
   pdf.js — Professional Resume PDF Generator
   ResumeTailor AI

   Format matches Kartikey Tiwari's resume style:
   • Centered name (22pt bold)
   • Contact row centered with ⋄ separators (grey)
   • ALL CAPS section headings with full-width underline rule
   • Entry title left-aligned | Date right-aligned on same line
   • Tech stack line in italic grey
   • Bullets with en-dash (–) + indent
   • TECHNICAL SKILLS as "Category: val1, val2, val3"
   • Page footers "Page X of Y"

   KEY: All setTextColor calls use explicit if/else.
        NO spread operator inside a ternary — that crashes the JS engine.
═══════════════════════════════════════════════════════════════ */

'use strict';

function doPDF(text, jobTitle) {
  document.getElementById('pdf-overlay').style.display = 'flex';
  setTimeout(function () {
    try   { buildPDF(text, jobTitle); toast('PDF downloaded! ✓', 'ok'); }
    catch (e) { toast('PDF error — please try again.', 'err'); console.error('PDF error:', e); }
    finally { document.getElementById('pdf-overlay').style.display = 'none'; }
  }, 80);
}

function buildPDF(text, jobTitle) {
  var jsPDF = window.jspdf.jsPDF;
  var doc   = new jsPDF({ unit: 'mm', format: 'a4' });

  /* Page constants */
  var PW = 210, PH = 297, ML = 15, MR = 15, MT = 18, MB = 22;
  var CW = PW - ML - MR;
  var y  = MT;

  /* Colours */
  var INK  = [15,  15,  15 ];
  var DARK = [40,  40,  40 ];
  var GREY = [110, 110, 110];
  var LITE = [190, 190, 190];

  /* Font sizes */
  var FS = {
    name:    22,
    contact: 8.5,
    sh:      10,
    etitle:  10.5,
    emeta:   9,
    bullet:  9.5,
    body:    9.5,
    skill:   9.5
  };

  /* Helpers */
  function setC(arr) { doc.setTextColor(arr[0], arr[1], arr[2]); }
  function setD(arr) { doc.setDrawColor(arr[0], arr[1], arr[2]); }
  function chk(n)    { if (y + (n || 6) > PH - MB) { doc.addPage(); y = MT; } }
  function tw(t, fs, w) { doc.setFontSize(fs); return doc.splitTextToSize(String(t), w); }
  function txw(t, fs)   { doc.setFontSize(fs); return doc.getTextWidth(String(t)); }

  /* Regex patterns */
  var SEC  = /^(SUMMARY|PROFESSIONAL SUMMARY|PROFILE|OBJECTIVE|EXPERIENCE|WORK EXPERIENCE|INTERNSHIP|INTERNSHIPS|EDUCATION|SKILLS|TECHNICAL SKILLS|CERTIFICATIONS?|PROJECTS?|AWARDS?|ACHIEVEMENTS?|POSITIONS? OF RESPONSIBILITY|CODING PROFILE|PUBLICATIONS?|RESEARCH|LANGUAGES?|VOLUNTEER|EXTRACURRICULAR)\b/i;
  var BULL = /^[\u2022\u2023\u25e6\-\u2013\*]\s+/;
  var DATE = /(\u2014|\u2013|\|).*\d{4}|\d{4}\s*[\-\u2013]\s*(present|\d{4})/i;
  var SKL  = /^([A-Za-z][A-Za-z \/&()]+):\s*(.+)$/;
  var TECH = /^([A-Za-z0-9\.#\+\/ ]+,\s*){1,}[A-Za-z0-9\.#\+\/ ]+$/;

  var lines = text.split('\n');
  var i = 0;

  /* ── Name ── */
  while (i < lines.length && !lines[i].trim()) i++;
  if (i < lines.length) {
    var name = lines[i++].trim();
    doc.setFont('helvetica', 'bold'); doc.setFontSize(FS.name); setC(INK);
    doc.text(name, PW / 2, y, { align: 'center' });
    y += 7;
  }

  /* ── Contact line(s) ── */
  var contacts = [];
  while (i < lines.length) {
    var cl = lines[i].trim();
    if (!cl) { i++; break; }
    if (SEC.test(cl)) break;
    contacts.push(cl); i++;
  }
  if (contacts.length) {
    var cs = contacts.join('  \u22c4  ');
    doc.setFont('helvetica', 'normal'); doc.setFontSize(FS.contact); setC(GREY);
    var cLines = tw(cs, FS.contact, CW);
    for (var ci = 0; ci < cLines.length; ci++) {
      doc.text(cLines[ci], PW / 2, y, { align: 'center' });
      y += 4.5;
    }
    y += 1;
    setD(LITE); doc.setLineWidth(0.3);
    doc.line(ML, y, ML + CW, y);
    y += 5;
  }

  /* ── Body ── */
  while (i < lines.length) {
    var line = lines[i++].trim();
    if (!line) { y += 1.5; continue; }

    /* Section heading */
    if (SEC.test(line)) {
      y += 3; chk(12);
      doc.setFont('helvetica', 'bold'); doc.setFontSize(FS.sh); setC(INK);
      doc.text(line.toUpperCase(), ML, y);
      y += 1.5;
      setD(DARK); doc.setLineWidth(0.4);
      doc.line(ML, y, ML + CW, y);
      y += 4.5;
      continue;
    }

    /* Skill line  "Category: val1, val2" */
    var skm = line.match(SKL);
    if (skm) {
      chk(6); doc.setFontSize(FS.skill); setC(INK);
      doc.setFont('helvetica', 'bold');
      var catLabel = skm[1].trim() + ': ';
      var catW     = txw(catLabel, FS.skill);
      doc.text(catLabel, ML, y);
      doc.setFont('helvetica', 'normal');
      var valLines = tw(skm[2].trim(), FS.skill, CW - catW);
      for (var vi = 0; vi < valLines.length; vi++) {
        chk(5);
        doc.text(valLines[vi], ML + (vi === 0 ? catW : 4), y);
        if (vi < valLines.length - 1) y += 5;
      }
      y += 5.5;
      continue;
    }

    /* Entry with date — "Title — Company  Month Year – Month Year" */
    if (DATE.test(line) && !BULL.test(line)) {
      chk(8);
      var sp = line.match(/^(.+?)\s*[\u2014\u2013|]\s*(.+)$/) ||
               line.match(/^(.+?)\s{3,}(\S.*)$/);
      if (sp) {
        doc.setFont('helvetica', 'bold'); doc.setFontSize(FS.etitle); setC(INK);
        doc.text(sp[1].trim(), ML, y);
        doc.setFont('helvetica', 'normal'); doc.setFontSize(FS.emeta); setC(GREY);
        var dw = txw(sp[2].trim(), FS.emeta);
        doc.text(sp[2].trim(), ML + CW - dw, y);
      } else {
        doc.setFont('helvetica', 'bold'); doc.setFontSize(FS.etitle); setC(INK);
        doc.text(line, ML, y);
      }
      y += 6;
      continue;
    }

    /* Tech stack line — italic grey */
    if (TECH.test(line) && line.length < 130 && !BULL.test(line)) {
      chk(5);
      doc.setFont('helvetica', 'italic'); doc.setFontSize(FS.emeta); setC(GREY);
      var techLines = tw(line, FS.emeta, CW);
      for (var ti = 0; ti < techLines.length; ti++) {
        chk(5); doc.text(techLines[ti], ML, y); y += 4.5;
      }
      y += 1;
      continue;
    }

    /* Bullet */
    if (BULL.test(line)) {
      var content = line.replace(BULL, '').trim();
      chk(6);
      doc.setFont('helvetica', 'bold'); doc.setFontSize(FS.bullet); setC(INK);
      doc.text('\u2013', ML + 0.5, y);
      doc.setFont('helvetica', 'normal');
      var bLines = tw(content, FS.bullet, CW - 5);
      for (var bi = 0; bi < bLines.length; bi++) {
        chk(5.5); doc.text(bLines[bi], ML + 5, y); y += 5.2;
      }
      y += 0.5;
      continue;
    }

    /* Generic body text
       IMPORTANT: use if/else for setC — do NOT use spread inside a ternary.
       "setC(isSub ? ...DARK : ...INK)" causes a silent JS syntax error. */
    chk(6);
    var isSub = line.length < 72 && line.length > 3 &&
      (line === line.toUpperCase() || /^([A-Z][a-z]+\s*)+$/.test(line));

    doc.setFont('helvetica', isSub ? 'bolditalic' : 'normal');
    doc.setFontSize(isSub ? FS.emeta + 0.5 : FS.body);
    if (isSub) { setC(DARK); } else { setC(INK); }   /* ← KEY FIX */

    var bodyLines = tw(line, isSub ? FS.emeta + 0.5 : FS.body, CW);
    for (var li2 = 0; li2 < bodyLines.length; li2++) {
      chk(5.5); doc.text(bodyLines[li2], ML, y); y += 5.2;
    }
    y += 0.5;
  }

  /* ── Page footers ── */
  var totalPages = doc.getNumberOfPages();
  for (var pg = 1; pg <= totalPages; pg++) {
    doc.setPage(pg);
    doc.setFont('helvetica', 'normal'); doc.setFontSize(7.5); setC(GREY);
    doc.text('Page ' + pg + ' of ' + totalPages, PW / 2, PH - 12, { align: 'center' });
  }

  var safe = (jobTitle || 'Resume').replace(/[^a-z0-9]/gi, '_').slice(0, 40);
  doc.save(safe + '_Tailored.pdf');
}
