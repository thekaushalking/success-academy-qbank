// js/bulk-parser.js — Customizable Multi-Format Gemini Bulk Question Parser

import { db, STORES } from './store.js';
import { diagramPad } from './diagram-pad.js';

const DEFAULT_PROFILES = [
  {
    id: 'fmt_standard_block',
    name: 'Format 1: Standard Block (--- Separator)',
    blockSeparator: '---',
    questionPrefix: 'Q:',
    optionPrefixes: ['A)', 'B)', 'C)', 'D)'],
    answerPrefix: 'ANS:',
    typePrefix: 'TYPE:',
    levelPrefix: 'LEVEL:',
    marksPrefix: 'MARKS:',
    tagsPrefix: 'TAGS:',
    geminiPromptTemplate: `Generate 20 CBSE {CLASS} {SUBJECT} ({CHAPTER}) questions in {LANGUAGE}.
Follow this EXACT format strictly so my app can parse each question automatically. Separate every question block with --- on a new line. Use $...$ for math/chemical formulas.

---
TYPE: MCQ
LEVEL: Medium
MARKS: 1
TAGS: PYQ, VVI
Q: Write question text here...
A) Option 1
B) Option 2
C) Option 3
D) Option 4
ANS: A
---
TYPE: SA
LEVEL: Hard
MARKS: 3
TAGS: NCERT, VVI
Q: Write short/long answer question here...
ANS: Write concise model answer/solution here...
---`
  },
  {
    id: 'fmt_compact_hindi',
    name: 'Format 2: Compact Hindi / Hinglish (प्रश्न: / उत्तर:)',
    blockSeparator: '###',
    questionPrefix: 'प्रश्न:',
    optionPrefixes: ['(क)', '(ख)', '(ग)', '(घ)'],
    answerPrefix: 'उत्तर:',
    typePrefix: 'प्रकार:',
    levelPrefix: 'स्तर:',
    marksPrefix: 'अंक:',
    tagsPrefix: 'टैग:',
    geminiPromptTemplate: `CBSE {CLASS} {SUBJECT} के अध्याय "{CHAPTER}" से 20 महत्वपूर्ण प्रश्न बनाएं।
कृपया नीचे दिए गए फॉर्मेट का सख्ती से पालन करें और हर प्रश्न को ### से अलग करें:

###
प्रकार: MCQ
स्तर: Medium
अंक: 1
टैग: VVI, PYQ
प्रश्न: यहाँ प्रश्न लिखें...
(क) पहला विकल्प
(ख) दूसरा विकल्प
(ग) तीसरा विकल्प
(घ) चौथा विकल्प
उत्तर: क
###`
  }
];

export class BulkParserEngine {
  constructor() {
    this.profiles = [];
    this.activeProfileId = 'fmt_standard_block';
    this.parsedQueue = [];
  }

  async init() {
    const saved = await db.getById(STORES.SETTINGS, 'parser_profiles');
    if (saved && Array.isArray(saved.profiles) && saved.profiles.length) {
      this.profiles = saved.profiles;
      this.activeProfileId = saved.activeProfileId || this.profiles[0].id;
    } else {
      this.profiles = structuredClone(DEFAULT_PROFILES);
      await this.saveProfiles();
    }
    this.renderSettingsPanel();
  }

  async saveProfiles() {
    await db.putOne(STORES.SETTINGS, {
      id: 'parser_profiles',
      profiles: this.profiles,
      activeProfileId: this.activeProfileId
    });
  }

  getActiveProfile() {
    return this.profiles.find(p => p.id === this.activeProfileId) || this.profiles[0];
  }

  // Settings Tab UI: Manage & Create Custom Import Formats
  renderSettingsPanel() {
    const mount = document.getElementById('formatSettingsMount');
    if (!mount) return;
    const active = this.getActiveProfile();

    mount.innerHTML = `
      <div class="card">
        <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px; margin-bottom:8px;">
          <h3>⚡ Bulk Import Format Profiles</h3>
          <button id="addNewFormatProfileBtn" class="btn btn-outline btn-sm">+ Create New Format</button>
        </div>
        <p class="muted">आप यहाँ अपने 2-3 अलग-अलग इम्पोर्ट फ़ॉर्मेट सेट और अपडेट कर सकते हैं।</p>

        <div style="display:flex; gap:8px; margin-bottom:12px; flex-wrap:wrap;">
          <select id="settingsProfileSelect" class="select" style="flex:1;">
            ${this.profiles.map(p => `<option value="${p.id}" ${p.id === active.id ? 'selected' : ''}>${p.name}</option>`).join('')}
          </select>
        </div>

        <div style="display:grid; grid-template-columns:repeat(auto-fit, minmax(170px, 1fr)); gap:10px; margin-bottom:12px;">
          <div>
            <label style="font-size:0.75rem; font-weight:600;">Profile Name</label>
            <input id="fmtName" class="input" style="width:100%;" value="${active.name}" />
          </div>
          <div>
            <label style="font-size:0.75rem; font-weight:600;">Block Separator</label>
            <input id="fmtSep" class="input" style="width:100%;" value="${active.blockSeparator}" />
          </div>
          <div>
            <label style="font-size:0.75rem; font-weight:600;">Question Prefix</label>
            <input id="fmtQPrefix" class="input" style="width:100%;" value="${active.questionPrefix}" />
          </div>
          <div>
            <label style="font-size:0.75rem; font-weight:600;">Option Prefixes (comma)</label>
            <input id="fmtOptPrefixes" class="input" style="width:100%;" value="${active.optionPrefixes.join(', ')}" />
          </div>
          <div>
            <label style="font-size:0.75rem; font-weight:600;">Answer Prefix</label>
            <input id="fmtAnsPrefix" class="input" style="width:100%;" value="${active.answerPrefix}" />
          </div>
          <div>
            <label style="font-size:0.75rem; font-weight:600;">Tags Prefix</label>
            <input id="fmtTagsPrefix" class="input" style="width:100%;" value="${active.tagsPrefix}" />
          </div>
        </div>

        <div style="margin-bottom:12px;">
          <label style="font-size:0.75rem; font-weight:600;">Gemini Prompt Template (One-Click Copy के लिए)</label>
          <textarea id="fmtPromptTpl" class="textarea" rows="5" style="width:100%; font-family:monospace; font-size:0.82rem;">${active.geminiPromptTemplate}</textarea>
        </div>

        <div class="btn-row">
          <button id="saveFormatProfileBtn" class="btn btn-primary btn-sm">✓ Save Format Changes</button>
          ${this.profiles.length > 1 ? `<button id="deleteFormatProfileBtn" class="btn btn-danger btn-sm">Delete Format</button>` : ''}
        </div>
      </div>
    `;

    document.getElementById('settingsProfileSelect').onchange = (e) => {
      this.activeProfileId = e.target.value;
      this.renderSettingsPanel();
    };

    document.getElementById('addNewFormatProfileBtn').onclick = async () => {
      const newProf = {
        ...structuredClone(active),
        id: `fmt_${Date.now()}`,
        name: `Custom Format ${this.profiles.length + 1}`
      };
      this.profiles.push(newProf);
      this.activeProfileId = newProf.id;
      await this.saveProfiles();
      this.renderSettingsPanel();
    };

    document.getElementById('saveFormatProfileBtn').onclick = async () => {
      active.name = document.getElementById('fmtName').value.trim() || active.name;
      active.blockSeparator = document.getElementById('fmtSep').value.trim() || '---';
      active.questionPrefix = document.getElementById('fmtQPrefix').value.trim() || 'Q:';
      active.optionPrefixes = document.getElementById('fmtOptPrefixes').value.split(',').map(s => s.trim()).filter(Boolean);
      active.answerPrefix = document.getElementById('fmtAnsPrefix').value.trim() || 'ANS:';
      active.tagsPrefix = document.getElementById('fmtTagsPrefix').value.trim() || 'TAGS:';
      active.geminiPromptTemplate = document.getElementById('fmtPromptTpl').value;
      await this.saveProfiles();
      alert('Format profile saved successfully!');
      this.renderSettingsPanel();
    };

    const delBtn = document.getElementById('deleteFormatProfileBtn');
    if (delBtn) {
      delBtn.onclick = async () => {
        this.profiles = this.profiles.filter(p => p.id !== active.id);
        this.activeProfileId = this.profiles[0].id;
        await this.saveProfiles();
        this.renderSettingsPanel();
      };
    }
  }

  // Core Parsing Logic using selected profile rules
  parseText(rawText, profile) {
    const sep = profile.blockSeparator || '---';
    const blocks = rawText
      .split(sep)
      .map(b => b.trim())
      .filter(b => b.length > 0);

    const results = [];

    for (const block of blocks) {
      const lines = block.split('\n');
      let type = '';
      let difficulty = 'Medium';
      let marks = 1;
      let tags = [];
      let questionLines = [];
      let options = [];
      let answerLines = [];
      let mode = 'NONE'; // Q | OPT | ANS

      for (const rawLine of lines) {
        const line = rawLine.trim();
        if (!line) {
          if (mode === 'Q') questionLines.push('');
          if (mode === 'ANS') answerLines.push('');
          continue;
        }

        if (line.startsWith(profile.typePrefix)) {
          type = line.slice(profile.typePrefix.length).trim().toUpperCase();
        } else if (line.startsWith(profile.levelPrefix)) {
          const lvl = line.slice(profile.levelPrefix.length).trim().toLowerCase();
          difficulty = lvl.startsWith('e') ? 'Easy' : lvl.startsWith('h') ? 'Hard' : 'Medium';
        } else if (line.startsWith(profile.marksPrefix)) {
          marks = parseFloat(line.slice(profile.marksPrefix.length).trim()) || 1;
        } else if (line.startsWith(profile.tagsPrefix)) {
          tags = line.slice(profile.tagsPrefix.length)
            .split(',')
            .map(t => t.trim())
            .filter(Boolean);
        } else if (line.startsWith(profile.questionPrefix)) {
          mode = 'Q';
          questionLines.push(line.slice(profile.questionPrefix.length).trim());
        } else if (line.startsWith(profile.answerPrefix)) {
          mode = 'ANS';
          answerLines.push(line.slice(profile.answerPrefix.length).trim());
        } else {
          // Check if line starts with any configured option prefix (A), B), (क), etc.)
          const matchedOpt = profile.optionPrefixes.find(pref => line.startsWith(pref));
          if (matchedOpt) {
            mode = 'OPT';
            options.push(line.slice(matchedOpt.length).trim());
          } else if (mode === 'Q') {
            questionLines.push(line);
          } else if (mode === 'ANS') {
            answerLines.push(line);
          }
        }
      }

      const questionText = questionLines.join('\n').trim();
      if (!questionText) continue;

      if (!type) {
        type = options.length >= 2 ? 'MCQ' : 'SA';
      }
      if (!['MCQ', 'VSA', 'SA', 'LA', 'CASE'].includes(type)) {
        type = options.length >= 2 ? 'MCQ' : 'SA';
      }

      results.push({
        type,
        difficulty,
        marks,
        tags,
        questionText,
        options: type === 'MCQ' ? options : [],
        answerText: answerLines.join('\n').trim(),
        diagramData: null
      });
    }

    return results;
  }

  openModal(context, onBatchSaved) {
    if (!context.ch) {
      alert('कृपया पहले बाईं तरफ़ से कोई Chapter चुनें जिसमें ये प्रश्न सेव करने हैं।');
      return;
    }

    this.parsedQueue = [];
    const active = this.getActiveProfile();
    const modalRoot = document.getElementById('modalRoot');
    modalRoot.classList.remove('hidden');

    modalRoot.innerHTML = `
      <div class="modal-box" style="max-width: 900px;">
        <div class="modal-header">
          <div>
            <h3>⚡ Gemini Bulk Importer</h3>
            <span style="font-size:0.78rem; color:#64748b;">Target: <b>${context.cls.name} ▸ ${context.sub.name} ▸ ${context.ch.name}</b></span>
          </div>
          <button class="icon-btn" id="closeBulkModal">✕</button>
        </div>

        <div class="modal-body">
          <div style="display:flex; gap:8px; flex-wrap:wrap; align-items:center; justify-content:space-between; background:#f8fafc; padding:10px; border-radius:8px; border:1px solid #e2e8f0;">
            <div style="display:flex; gap:8px; align-items:center; flex-wrap:wrap;">
              <select id="bulkFormatSelector" class="select">
                ${this.profiles.map(p => `<option value="${p.id}" ${p.id === active.id ? 'selected' : ''}>${p.name}</option>`).join('')}
              </select>
              <select id="bulkLangSelect" class="select">
                <option value="Hindi">Language: Hindi</option>
                <option value="English">Language: English</option>
                <option value="Hinglish">Language: Hinglish</option>
              </select>
            </div>
            <button id="copyGeminiPromptBtn" class="btn btn-secondary btn-sm">📋 Copy Gemini Prompt</button>
          </div>

          <div>
            <label style="font-size:0.82rem; font-weight:600; display:block; margin-bottom:4px;">
              Gemini से जनरेट किए गए 20–50 प्रश्नों को यहाँ पेस्ट करें:
            </label>
            <textarea id="bulkRawInput" class="textarea" rows="7" style="width:100%; font-family:monospace; font-size:0.86rem;" placeholder="Paste Gemini output here..."></textarea>
          </div>

          <div style="display:flex; justify-content:space-between; align-items:center;">
            <button id="runParseBtn" class="btn btn-primary">🔍 Parse &amp; Preview Questions</button>
            <span id="parseSummaryText" style="font-size:0.85rem; font-weight:600; color:#0f766e;"></span>
          </div>

          <!-- Parsed Preview List where user can attach Diagrams before saving -->
          <div id="bulkPreviewList" style="display:flex; flex-direction:column; gap:10px; max-height:300px; overflow-y:auto;"></div>
        </div>

        <div class="modal-footer">
          <button class="btn btn-outline" id="cancelBulkBtn">Cancel</button>
          <button class="btn btn-primary" id="saveBulkQuestionsBtn" disabled>✓ Save All Questions to Chapter</button>
        </div>
      </div>
    `;

    document.getElementById('copyGeminiPromptBtn').onclick = () => {
      const prof = this.profiles.find(p => p.id === document.getElementById('bulkFormatSelector').value) || active;
      const lang = document.getElementById('bulkLangSelect').value;
      const promptText = prof.geminiPromptTemplate
        .replaceAll('{CLASS}', context.cls.name)
        .replaceAll('{SUBJECT}', context.sub.name)
        .replaceAll('{CHAPTER}', context.ch.name)
        .replaceAll('{LANGUAGE}', lang);

      navigator.clipboard.writeText(promptText);
      const btn = document.getElementById('copyGeminiPromptBtn');
      btn.textContent = '✓ Copied! Paste in Gemini';
      setTimeout(() => { btn.textContent = '📋 Copy Gemini Prompt'; }, 2200);
    };

    document.getElementById('runParseBtn').onclick = () => {
      const prof = this.profiles.find(p => p.id === document.getElementById('bulkFormatSelector').value) || active;
      const raw = document.getElementById('bulkRawInput').value;
      this.parsedQueue = this.parseText(raw, prof);
      document.getElementById('parseSummaryText').textContent = `${this.parsedQueue.length} Questions Detected`;
      document.getElementById('saveBulkQuestionsBtn').disabled = this.parsedQueue.length === 0;
      this.renderPreviewList();
    };

    document.getElementById('saveBulkQuestionsBtn').onclick = async () => {
      if (!this.parsedQueue.length) return;
      const records = this.parsedQueue.map(q => ({
        ...q,
        classId: context.cls.id,
        subjectId: context.sub.id,
        chapterId: context.ch.id
      }));
      await db.putMany(STORES.QUESTIONS, records);
      this.close();
      if (onBatchSaved) onBatchSaved(records.length);
    };

    document.getElementById('closeBulkModal').onclick = () => this.close();
    document.getElementById('cancelBulkBtn').onclick = () => this.close();
  }

  renderPreviewList() {
    const list = document.getElementById('bulkPreviewList');
    if (!this.parsedQueue.length) {
      list.innerHTML = '<div class="empty-state">कोई प्रश्न नहीं मिला। कृपया फॉर्मेट सेपरेटर (---) जांचें।</div>';
      return;
    }

    list.innerHTML = this.parsedQueue.map((q, idx) => `
      <div style="border:1px solid #cbd5e1; border-radius:8px; padding:10px; background:#fff;">
        <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; margin-bottom:6px;">
          <div class="pill-group">
            <strong>#${idx + 1}</strong>
            <span class="pill type">${q.type}</span>
            <span class="pill ${q.difficulty}">${q.difficulty}</span>
            <span class="pill">${q.marks} Marks</span>
            ${q.tags.map(t => `<span class="pill tag">[${t}]</span>`).join('')}
          </div>
          <div style="display:flex; gap:6px;">
            <button class="btn btn-outline btn-xs bulk-diag-btn" data-idx="${idx}">
              ${q.diagramData ? '🎨 Edit Diagram' : '+ Add Diagram'}
            </button>
            <button class="btn btn-danger btn-xs bulk-del-btn" data-idx="${idx}">✕</button>
          </div>
        </div>
        <div style="font-size:0.9rem; white-space:pre-wrap;">${q.questionText}</div>
        ${q.diagramData ? `<img src="${q.diagramData}" style="max-height:90px; margin-top:6px; border:1px dashed #cbd5e1;" />` : ''}
      </div>
    `).join('');

    list.querySelectorAll('.bulk-del-btn').forEach(btn => {
      btn.onclick = () => {
        this.parsedQueue.splice(Number(btn.dataset.idx), 1);
        document.getElementById('parseSummaryText').textContent = `${this.parsedQueue.length} Questions Detected`;
        document.getElementById('saveBulkQuestionsBtn').disabled = this.parsedQueue.length === 0;
        this.renderPreviewList();
      };
    });

    list.querySelectorAll('.bulk-diag-btn').forEach(btn => {
      btn.onclick = () => {
        const idx = Number(btn.dataset.idx);
        // Temporarily stash bulk modal HTML and reopen after diagram save
        const savedModalHTML = document.getElementById('modalRoot').innerHTML;
        const rawVal = document.getElementById('bulkRawInput').value;
        diagramPad.open((dataUrl) => {
          this.parsedQueue[idx].diagramData = dataUrl;
          document.getElementById('modalRoot').classList.remove('hidden');
          document.getElementById('modalRoot').innerHTML = savedModalHTML;
          document.getElementById('bulkRawInput').value = rawVal;
          this.rebindBulkModalAfterDiagram();
        }, this.parsedQueue[idx].diagramData);
      };
    });
  }

  rebindBulkModalAfterDiagram() {
    this.renderPreviewList();
    document.getElementById('closeBulkModal').onclick = () => this.close();
    document.getElementById('cancelBulkBtn').onclick = () => this.close();
  }

  close() {
    document.getElementById('modalRoot').classList.add('hidden');
    document.getElementById('modalRoot').innerHTML = '';
  }
}

export const bulkParser = new BulkParserEngine();