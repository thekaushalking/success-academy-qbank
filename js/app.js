// js/app.js — Main Interactive Application Controller

import { db, STORES } from './store.js';
import { SyllabusManager } from './syllabus-tree.js';
import { formulaPad } from './formula-pad.js';
import { diagramPad } from './diagram-pad.js';
import { bulkParser } from './bulk-parser.js';
import { templateEngine } from './template-engine.js';

class QuestionBankApp {
  constructor() {
    this.allQuestions = [];
    this.selectedIds = new Set();
    this.syllabus = new SyllabusManager((ctx) => this.onSyllabusChange(ctx));
  }

  async init() {
    await db.init();
    await this.syllabus.init();
    await bulkParser.init();
    await templateEngine.init();
    await this.loadQuestions();

    this.bindNavigation();
    this.bindBankControls();
    this.bindBackupControls();
    this.onSyllabusChange(this.syllabus.getSelectionContext());
  }

  async loadQuestions() {
    this.allQuestions = await db.getAll(STORES.QUESTIONS);
    this.updateDbStats();
  }

  bindNavigation() {
    document.querySelectorAll('.tab-btn').forEach(btn => {
      btn.onclick = () => {
        document.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
        document.querySelectorAll('.view-section').forEach(v => v.classList.remove('active'));
        btn.classList.add('active');
        document.getElementById(btn.dataset.view).classList.add('active');

        if (btn.dataset.view === 'papersView') templateEngine.renderPapersView(this.allQuestions);
        if (btn.dataset.view === 'templatesView') templateEngine.renderTemplatesView();
        if (btn.dataset.view === 'settingsView') this.updateDbStats();
      };
    });

    document.getElementById('toggleSidebarBtn').onclick = () => {
      document.getElementById('syllabusSidebar').classList.toggle('open');
    };

    document.getElementById('addSyllabusNodeBtn').onclick = () => this.syllabus.promptAddClass();
  }

  bindBankControls() {
    document.getElementById('openAddQuestionBtn').onclick = () => this.openQuestionEditorModal();
    document.getElementById('openBulkImportBtn').onclick = () => {
      bulkParser.openModal(this.syllabus.getSelectionContext(), async () => {
        await this.loadQuestions();
        this.renderQuestions();
      });
    };

    ['searchInput', 'filterType', 'filterDifficulty', 'filterTag'].forEach(id => {
      document.getElementById(id).oninput = () => this.renderQuestions();
    });

    document.getElementById('selectAllCheckbox').onchange = (e) => {
      const visible = this.getFilteredQuestions();
      if (e.target.checked) {
        visible.forEach(q => this.selectedIds.add(q.id));
      } else {
        visible.forEach(q => this.selectedIds.delete(q.id));
      }
      this.renderQuestions();
      this.updateSelectionDock();
    };

    document.getElementById('clearSelectionBtn').onclick = () => {
      this.selectedIds.clear();
      document.getElementById('selectAllCheckbox').checked = false;
      this.renderQuestions();
      this.updateSelectionDock();
    };

    document.getElementById('sendToPaperBtn').onclick = () => {
      const chosen = this.allQuestions.filter(q => this.selectedIds.has(q.id));
      templateEngine.openSendToModal(chosen, () => {
        this.selectedIds.clear();
        document.getElementById('selectAllCheckbox').checked = false;
        this.renderQuestions();
        this.updateSelectionDock();
      });
    };
  }

  bindBackupControls() {
    const doExport = async () => {
      const json = await db.exportFullJSON();
      const blob = new Blob([json], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `SuccessAcademy_QBank_Backup_${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      URL.revokeObjectURL(url);
    };

    document.getElementById('exportBackupBtn').onclick = doExport;
    document.getElementById('settingsExportBtn').onclick = doExport;

    document.getElementById('importBackupInput').onchange = async (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      try {
        const text = await file.text();
        const count = await db.importMergeJSON(text);
        await this.syllabus.init();
        await this.loadQuestions();
        this.renderQuestions();
        alert(`✓ ${count} records safely merged without overwriting existing data!`);
      } catch (err) {
        alert('Backup import error: ' + err.message);
      }
    };
  }

  onSyllabusChange(ctx) {
    const crumbs = [ctx.cls?.name, ctx.sub?.name, ctx.ch?.name].filter(Boolean);
    document.getElementById('breadcrumbText').textContent = crumbs.join(' ▸ ') || 'All Classes';
    document.getElementById('currentChapterTitle').textContent = ctx.ch?.name || ctx.sub?.name || `${ctx.cls?.name || 'All'} Questions`;
    document.getElementById('syllabusSidebar').classList.remove('open');
    this.renderQuestions();
  }

  getFilteredQuestions() {
    const ctx = this.syllabus.getSelectionContext();
    const search = document.getElementById('searchInput').value.trim().toLowerCase();
    const type = document.getElementById('filterType').value;
    const diff = document.getElementById('filterDifficulty').value;
    const tag = document.getElementById('filterTag').value.trim().toLowerCase();

    return this.allQuestions.filter(q => {
      if (ctx.cls && q.classId !== ctx.cls.id) return false;
      if (ctx.sub && q.subjectId !== ctx.sub.id) return false;
      if (ctx.ch && q.chapterId !== ctx.ch.id) return false;
      if (type !== 'ALL' && q.type !== type) return false;
      if (diff !== 'ALL' && q.difficulty !== diff) return false;
      if (tag && !(q.tags || []).some(t => t.toLowerCase().includes(tag))) return false;
      if (search && !q.questionText.toLowerCase().includes(search)) return false;
      return true;
    }).sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
  }

  renderQuestions() {
    const container = document.getElementById('questionsListContainer');
    const items = this.getFilteredQuestions();

    if (!items.length) {
      container.innerHTML = `
        <div class="empty-state">
          <h3>इस सेक्शन में अभी कोई प्रश्न नहीं है</h3>
          <p style="margin:6px 0 14px;">नया प्रश्न जोड़ने के लिए <b>"+ Add Question"</b> दबाएं या Gemini से एक साथ 50 प्रश्न इम्पोर्ट करें।</p>
        </div>
      `;
      return;
    }

    container.innerHTML = items.map((q, idx) => {
      const isSelected = this.selectedIds.has(q.id);
      const tagsHTML = (q.tags || []).map(t => `<span class="pill tag">[${t}]</span>`).join('');
      const optionsHTML = q.type === 'MCQ' && q.options?.length ? `
        <div class="q-options-grid">
          ${q.options.map((opt, i) => {
            const letter = ['A', 'B', 'C', 'D'][i] || i + 1;
            const isAns = (q.answerText || '').toUpperCase() === letter;
            return `<div class="q-opt ${isAns ? 'correct' : ''}"><b>${letter})</b> ${opt}</div>`;
          }).join('')}
        </div>
      ` : '';

      return `
        <div class="q-card ${isSelected ? 'selected' : ''}" data-qid="${q.id}">
          <div class="q-select-col">
            <input type="checkbox" class="q-check" data-qid="${q.id}" ${isSelected ? 'checked' : ''} />
          </div>
          <div class="q-body-col">
            <div class="q-meta-row">
              <div class="pill-group">
                <span style="font-weight:700; color:#64748b;">Q${idx + 1}.</span>
                <span class="pill type">${q.type}</span>
                <span class="pill ${q.difficulty}">${q.difficulty}</span>
                <span class="pill">${q.marks} Marks</span>
                ${tagsHTML}
              </div>
              <div style="display:flex; gap:6px;">
                <button class="btn btn-outline btn-xs edit-q-btn" data-qid="${q.id}">✎ Edit</button>
                <button class="btn btn-danger btn-xs del-q-btn" data-qid="${q.id}">🗑</button>
              </div>
            </div>
            <div class="q-text">${q.questionText}</div>
            ${q.diagramData ? `<img src="${q.diagramData}" class="q-diagram-preview" alt="Diagram" />` : ''}
            ${optionsHTML}
          </div>
        </div>
      `;
    }).join('');

    // Render KaTeX formulas cleanly
    if (window.renderMathInElement) {
      window.renderMathInElement(container, {
        delimiters: [
          { left: '$$', right: '$$', display: true },
          { left: '$', right: '$', display: false }
        ],
        throwOnError: false
      });
    }

    container.querySelectorAll('.q-check').forEach(chk => {
      chk.onchange = () => {
        if (chk.checked) this.selectedIds.add(chk.dataset.qid);
        else this.selectedIds.delete(chk.dataset.qid);
        chk.closest('.q-card').classList.toggle('selected', chk.checked);
        this.updateSelectionDock();
      };
    });

    container.querySelectorAll('.edit-q-btn').forEach(btn => {
      btn.onclick = () => {
        const q = this.allQuestions.find(item => item.id === btn.dataset.qid);
        if (q) this.openQuestionEditorModal(q);
      };
    });

    container.querySelectorAll('.del-q-btn').forEach(btn => {
      btn.onclick = async () => {
        if (!confirm('क्या आप वाकई इस प्रश्न को हटाना चाहते हैं?')) return;
        await db.deleteOne(STORES.QUESTIONS, btn.dataset.qid);
        this.selectedIds.delete(btn.dataset.qid);
        await this.loadQuestions();
        this.renderQuestions();
        this.updateSelectionDock();
      };
    });
  }

  updateSelectionDock() {
    const dock = document.getElementById('selectionDock');
    const selectedItems = this.allQuestions.filter(q => this.selectedIds.has(q.id));
    if (!selectedItems.length) {
      dock.classList.add('hidden');
      return;
    }
    const totalMarks = selectedItems.reduce((sum, q) => sum + (Number(q.marks) || 1), 0);
    document.getElementById('selectedCountText').textContent = `${selectedItems.length} Questions Selected`;
    document.getElementById('selectedMarksText').textContent = `(${totalMarks} Marks)`;
    dock.classList.remove('hidden');
  }

  openQuestionEditorModal(existingQ = null) {
    const ctx = this.syllabus.getSelectionContext();
    if (!existingQ && !ctx.ch) {
      alert('कृपया पहले बाईं तरफ़ से कोई Chapter चुनें।');
      return;
    }

    let currentDiagram = existingQ?.diagramData || null;
    const modalRoot = document.getElementById('modalRoot');
    modalRoot.classList.remove('hidden');

    const renderForm = () => {
      modalRoot.innerHTML = `
        <div class="modal-box" style="max-width: 780px;">
          <div class="modal-header">
            <h3>${existingQ ? '✎ Edit Question' : '+ Add New Independent Question'}</h3>
            <button class="icon-btn" id="closeQEditor">✕</button>
          </div>
          <div class="modal-body">
            <div style="display:grid; grid-template-columns:repeat(auto-fit, minmax(150px, 1fr)); gap:10px;">
              <div>
                <label style="font-size:0.75rem; font-weight:600;">Question Type</label>
                <select id="qTypeField" class="select" style="width:100%;">
                  <option value="MCQ" ${existingQ?.type === 'MCQ' ? 'selected' : ''}>Objective (MCQ)</option>
                  <option value="VSA" ${existingQ?.type === 'VSA' ? 'selected' : ''}>Very Short (VSA)</option>
                  <option value="SA" ${(!existingQ || existingQ?.type === 'SA') ? 'selected' : ''}>Short Answer (SA)</option>
                  <option value="LA" ${existingQ?.type === 'LA' ? 'selected' : ''}>Long Answer (LA)</option>
                  <option value="CASE" ${existingQ?.type === 'CASE' ? 'selected' : ''}>Case-Based</option>
                </select>
              </div>
              <div>
                <label style="font-size:0.75rem; font-weight:600;">Difficulty Level</label>
                <select id="qDiffField" class="select" style="width:100%;">
                  <option value="Easy" ${existingQ?.difficulty === 'Easy' ? 'selected' : ''}>Easy</option>
                  <option value="Medium" ${(!existingQ || existingQ?.difficulty === 'Medium') ? 'selected' : ''}>Medium</option>
                  <option value="Hard" ${existingQ?.difficulty === 'Hard' ? 'selected' : ''}>Hard</option>
                </select>
              </div>
              <div>
                <label style="font-size:0.75rem; font-weight:600;">Default Marks</label>
                <input type="number" id="qMarksField" class="input" style="width:100%;" value="${existingQ?.marks || 1}" min="0.5" step="0.5" />
              </div>
              <div>
                <label style="font-size:0.75rem; font-weight:600;">End Tags (comma separated)</label>
                <input type="text" id="qTagsField" class="input" style="width:100%;" placeholder="PYQ 2023, VVI" value="${(existingQ?.tags || []).join(', ')}" />
              </div>
            </div>

            <!-- Action Toolbar for Formula & Diagram -->
            <div style="display:flex; gap:8px; flex-wrap:wrap; align-items:center;">
              <button type="button" id="openFormulaPadBtn" class="btn btn-secondary btn-sm">🧮 Insert Formula (fx)</button>
              <button type="button" id="openDiagramPadBtn" class="btn btn-outline btn-sm">
                🎨 ${currentDiagram ? 'Edit / Replace Diagram' : 'Draw or Paste Diagram'}
              </button>
              ${currentDiagram ? `<button type="button" id="removeDiagBtn" class="btn btn-danger btn-xs">✕ Remove Diagram</button>` : ''}
            </div>

            <div>
              <label style="font-size:0.78rem; font-weight:600; display:block; margin-bottom:4px;">Question Text (Hindi / English / LaTeX):</label>
              <textarea id="qTextField" class="textarea" rows="4" style="width:100%;" placeholder="प्रश्न लिखें...">${existingQ?.questionText || ''}</textarea>
            </div>

            ${currentDiagram ? `
              <div style="background:#f8fafc; padding:8px; border-radius:8px; border:1px dashed #cbd5e1; text-align:center;">
                <img src="${currentDiagram}" style="max-height:130px;" />
              </div>
            ` : ''}

            <div id="mcqOptionsBox" class="${(existingQ?.type || 'SA') === 'MCQ' ? '' : 'hidden'}">
              <label style="font-size:0.78rem; font-weight:600; display:block; margin-bottom:4px;">MCQ Options (A, B, C, D):</label>
              <div style="display:grid; grid-template-columns:1fr 1fr; gap:8px;">
                <input id="optA" class="input" placeholder="Option A" value="${existingQ?.options?.[0] || ''}" />
                <input id="optB" class="input" placeholder="Option B" value="${existingQ?.options?.[1] || ''}" />
                <input id="optC" class="input" placeholder="Option C" value="${existingQ?.options?.[2] || ''}" />
                <input id="optD" class="input" placeholder="Option D" value="${existingQ?.options?.[3] || ''}" />
              </div>
            </div>

            <div>
              <label style="font-size:0.78rem; font-weight:600; display:block; margin-bottom:4px;">Answer / Solution (MCQ के लिए A/B/C/D या हल लिखें):</label>
              <textarea id="qAnsField" class="textarea" rows="2" style="width:100%;">${existingQ?.answerText || ''}</textarea>
            </div>
          </div>
          <div class="modal-footer">
            <button class="btn btn-outline" id="cancelQEditor">Cancel</button>
            <button class="btn btn-primary" id="saveQuestionBtn">✓ Save Question</button>
          </div>
        </div>
      `;

      document.getElementById('qTypeField').onchange = (e) => {
        document.getElementById('mcqOptionsBox').classList.toggle('hidden', e.target.value !== 'MCQ');
      };

      document.getElementById('openFormulaPadBtn').onclick = () => {
        const snapshotState = captureFormDraft();
        formulaPad.open((latexSnippet) => {
          snapshotState.questionText += ` ${latexSnippet}`;
          existingQ = snapshotState;
          modalRoot.classList.remove('hidden');
          renderForm();
        });
      };

      document.getElementById('openDiagramPadBtn').onclick = () => {
        const snapshotState = captureFormDraft();
        diagramPad.open((dataUrl) => {
          currentDiagram = dataUrl;
          existingQ = snapshotState;
          modalRoot.classList.remove('hidden');
          renderForm();
        }, currentDiagram);
      };

      const remDiag = document.getElementById('removeDiagBtn');
      if (remDiag) {
        remDiag.onclick = () => {
          currentDiagram = null;
          existingQ = captureFormDraft();
          renderForm();
        };
      }

      document.getElementById('closeQEditor').onclick = () => closeModal();
      document.getElementById('cancelQEditor').onclick = () => closeModal();
      document.getElementById('saveQuestionBtn').onclick = async () => {
        const data = captureFormDraft();
        if (!data.questionText.trim()) {
          alert('कृपया प्रश्न का टेक्स्ट लिखें।');
          return;
        }
        await db.putOne(STORES.QUESTIONS, data);
        closeModal();
        await this.loadQuestions();
        this.renderQuestions();
      };
    };

    const captureFormDraft = () => {
      const type = document.getElementById('qTypeField').value;
      return {
        id: existingQ?.id,
        classId: existingQ?.classId || ctx.cls.id,
        subjectId: existingQ?.subjectId || ctx.sub.id,
        chapterId: existingQ?.chapterId || ctx.ch.id,
        type,
        difficulty: document.getElementById('qDiffField').value,
        marks: parseFloat(document.getElementById('qMarksField').value) || 1,
        tags: document.getElementById('qTagsField').value.split(',').map(t => t.trim()).filter(Boolean),
        questionText: document.getElementById('qTextField').value,
        options: type === 'MCQ' ? [
          document.getElementById('optA').value,
          document.getElementById('optB').value,
          document.getElementById('optC').value,
          document.getElementById('optD').value
        ] : [],
        answerText: document.getElementById('qAnsField').value,
        diagramData: currentDiagram
      };
    };

    const closeModal = () => {
      modalRoot.classList.add('hidden');
      modalRoot.innerHTML = '';
    };

    renderForm();
  }

  updateDbStats() {
    const box = document.getElementById('dbStatsBox');
    if (box) {
      box.innerHTML = `Total Saved Questions: <b>${this.allQuestions.length}</b> | Storage Engine: <b>IndexedDB (Zero-Overwrite Active)</b>`;
    }
  }
}

const app = new QuestionBankApp();
window.addEventListener('DOMContentLoaded', () => app.init());