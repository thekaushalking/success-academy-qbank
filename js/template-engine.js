// js/template-engine.js — Custom Template Builder, "Send To" Paper Composer & A4 PDF Engine

import { db, STORES } from './store.js';

const DEFAULT_TEMPLATES = [
  {
    id: 'tpl_annual_exam',
    name: 'Annual / Full Term Exam (80 Marks)',
    instituteName: 'THE SUCCESS ACADEMY',
    subHeader: 'Annual Examination — 2026-27',
    duration: '3 Hours',
    defaultMaxMarks: 80,
    instructions: '1. All questions are compulsory. 2. Figures to the right indicate full marks. 3. Draw neat and labeled diagrams wherever necessary.',
    sections: [
      { id: 'sec_a', title: 'Section A — Objective Questions (MCQ)', acceptedTypes: ['MCQ'], note: 'Choose the correct option:' },
      { id: 'sec_b', title: 'Section B — Very Short Answer Questions', acceptedTypes: ['VSA'], note: 'Answer in one word or one sentence:' },
      { id: 'sec_c', title: 'Section C — Short Answer Questions', acceptedTypes: ['SA'], note: 'Answer in 30–50 words:' },
      { id: 'sec_d', title: 'Section D — Long Answer & Case-Based Questions', acceptedTypes: ['LA', 'CASE'], note: 'Answer in detail:' }
    ]
  },
  {
    id: 'tpl_weekly_test',
    name: 'Weekly Coaching Test (25 Marks)',
    instituteName: 'THE SUCCESS ACADEMY',
    subHeader: 'Weekly Assessment Test',
    duration: '1 Hour',
    defaultMaxMarks: 25,
    instructions: 'Attempt all questions neatly. Write step-by-step solutions for numericals.',
    sections: [
      { id: 'sec_obj', title: 'Part I — Objective Questions', acceptedTypes: ['MCQ'], note: '' },
      { id: 'sec_sub', title: 'Part II — Subjective Questions', acceptedTypes: ['VSA', 'SA', 'LA', 'CASE'], note: '' }
    ]
  },
  {
    id: 'tpl_daily_hw',
    name: 'Daily Practice Sheet / Homework',
    instituteName: 'THE SUCCESS ACADEMY',
    subHeader: 'Daily Practice Problem (DPP) Sheet',
    duration: 'Self-Paced',
    defaultMaxMarks: 20,
    instructions: 'Solve all questions in your homework notebook and submit tomorrow.',
    sections: [
      { id: 'sec_all', title: 'Practice Questions', acceptedTypes: ['MCQ', 'VSA', 'SA', 'LA', 'CASE'], note: '' }
    ]
  }
];

export class TemplateComposerEngine {
  constructor() {
    this.templates = [];
    this.papers = [];
    this.activePaperId = null;
    this.cachedQuestions = [];
  }

  async init() {
    let tpls = await db.getAll(STORES.TEMPLATES);
    if (!tpls.length) {
      await db.putMany(STORES.TEMPLATES, DEFAULT_TEMPLATES);
      tpls = await db.getAll(STORES.TEMPLATES);
    }
    this.templates = tpls;
    this.papers = await db.getAll(STORES.PAPERS);
    this.updateDraftBadge();
  }

  updateDraftBadge() {
    const badge = document.getElementById('draftCountBadge');
    if (badge) badge.textContent = this.papers.length;
  }

  // =========================================================================
  // 1. "SEND TO PAPER" MODAL (Step-by-Step Section Routing)
  // =========================================================================
  async openSendToModal(selectedQuestions, onComplete) {
    this.templates = await db.getAll(STORES.TEMPLATES);
    this.papers = await db.getAll(STORES.PAPERS);

    const modalRoot = document.getElementById('modalRoot');
    modalRoot.classList.remove('hidden');

    modalRoot.innerHTML = `
      <div class="modal-box" style="max-width: 620px;">
        <div class="modal-header">
          <h3>📤 Send ${selectedQuestions.length} Selected Questions To...</h3>
          <button class="icon-btn" id="closeSendToModal">✕</button>
        </div>
        <div class="modal-body">
          <div style="display:flex; gap:10px;">
            <label style="flex:1; border:1px solid #cbd5e1; padding:10px; border-radius:8px; cursor:pointer; background:#f8fafc;">
              <input type="radio" name="sendTargetMode" value="new" checked />
              <b>Create New Paper from Template</b>
              <div style="font-size:0.78rem; color:#64748b; margin-top:2px;">नया टेस्ट पेपर शुरू करें</div>
            </label>
            <label style="flex:1; border:1px solid #cbd5e1; padding:10px; border-radius:8px; cursor:pointer; background:#f8fafc;">
              <input type="radio" name="sendTargetMode" value="existing" ${this.papers.length === 0 ? 'disabled' : ''} />
              <b>Add to Existing Saved Paper (${this.papers.length})</b>
              <div style="font-size:0.78rem; color:#64748b; margin-top:2px;">पहले से बने ड्राफ़्ट में जोड़ें</div>
            </label>
          </div>

          <!-- Mode A: New Paper from Template -->
          <div id="newPaperOptionsBox" style="display:flex; flex-direction:column; gap:10px;">
            <div>
              <label style="font-size:0.8rem; font-weight:600;">Choose Paper Template:</label>
              <select id="sendTemplateSelect" class="select" style="width:100%;">
                ${this.templates.map(t => `<option value="${t.id}">${t.name}</option>`).join('')}
              </select>
            </div>
            <div style="display:grid; grid-template-columns:1fr 1fr; gap:8px;">
              <div>
                <label style="font-size:0.8rem; font-weight:600;">Paper Title (Draft Name):</label>
                <input id="newPaperTitleInput" class="input" style="width:100%;" value="Test Paper — ${new Date().toLocaleDateString('en-IN')}" />
              </div>
              <div>
                <label style="font-size:0.8rem; font-weight:600;">Class &amp; Subject Label:</label>
                <input id="newPaperClassSubInput" class="input" style="width:100%;" placeholder="e.g. Class 10 — Science" value="Class 10 — Science" />
              </div>
            </div>
          </div>

          <!-- Mode B: Existing Saved Paper -->
          <div id="existingPaperOptionsBox" class="hidden">
            <label style="font-size:0.8rem; font-weight:600;">Select Saved Paper Draft:</label>
            <select id="sendExistingPaperSelect" class="select" style="width:100%;">
              ${this.papers.map(p => `<option value="${p.id}">${p.title} (${p.classSubject || ''})</option>`).join('')}
            </select>
          </div>

          <!-- Section Placement Rule -->
          <div style="background:#eff6ff; border:1px solid #bfdbfe; padding:10px; border-radius:8px;">
            <label style="font-size:0.8rem; font-weight:600; color:#1e40af; display:block; margin-bottom:4px;">
              Section Placement (प्रश्न किस सेक्शन में जाएं?):
            </label>
            <select id="sectionPlacementMode" class="select" style="width:100%;">
              <option value="AUTO">✨ Smart Auto-Route (MCQ ➔ Objective Section, SA ➔ Short Section, LA ➔ Long Section)</option>
              <option value="MANUAL">📌 Force all selected questions into a specific section...</option>
            </select>
            <select id="manualTargetSectionSelect" class="select hidden" style="width:100%; margin-top:8px;"></select>
          </div>
        </div>
        <div class="modal-footer">
          <button class="btn btn-outline" id="cancelSendToBtn">Cancel</button>
          <button class="btn btn-accent" id="confirmSendToBtn">✓ Send Questions Now</button>
        </div>
      </div>
    `;

    const refreshManualSections = () => {
      const mode = document.querySelector('input[name="sendTargetMode"]:checked').value;
      let sections = [];
      if (mode === 'new') {
        const tpl = this.templates.find(t => t.id === document.getElementById('sendTemplateSelect').value);
        sections = tpl?.sections || [];
      } else {
        const paper = this.papers.find(p => p.id === document.getElementById('sendExistingPaperSelect').value);
        sections = paper?.sections || [];
      }
      const secSelect = document.getElementById('manualTargetSectionSelect');
      secSelect.innerHTML = sections.map(s => `<option value="${s.id}">${s.title}</option>`).join('');
    };

    document.querySelectorAll('input[name="sendTargetMode"]').forEach(radio => {
      radio.onchange = () => {
        const isNew = radio.value === 'new';
        document.getElementById('newPaperOptionsBox').classList.toggle('hidden', !isNew);
        document.getElementById('existingPaperOptionsBox').classList.toggle('hidden', isNew);
        refreshManualSections();
      };
    });

    document.getElementById('sendTemplateSelect').onchange = refreshManualSections;
    const exSel = document.getElementById('sendExistingPaperSelect');
    if (exSel) exSel.onchange = refreshManualSections;

    document.getElementById('sectionPlacementMode').onchange = (e) => {
      document.getElementById('manualTargetSectionSelect').classList.toggle('hidden', e.target.value !== 'MANUAL');
      refreshManualSections();
    };

    refreshManualSections();

    document.getElementById('closeSendToModal').onclick = () => this.closeModal();
    document.getElementById('cancelSendToBtn').onclick = () => this.closeModal();

    document.getElementById('confirmSendToBtn').onclick = async () => {
      const mode = document.querySelector('input[name="sendTargetMode"]:checked').value;
      const placement = document.getElementById('sectionPlacementMode').value;
      const manualSecId = document.getElementById('manualTargetSectionSelect').value;

      let targetPaper;
      if (mode === 'new') {
        const tpl = this.templates.find(t => t.id === document.getElementById('sendTemplateSelect').value) || this.templates[0];
        targetPaper = {
          id: `paper_${Date.now()}`,
          title: document.getElementById('newPaperTitleInput').value.trim() || 'Untitled Paper',
          instituteName: tpl.instituteName,
          subHeader: tpl.subHeader,
          classSubject: document.getElementById('newPaperClassSubInput').value.trim(),
          duration: tpl.duration,
          instructions: tpl.instructions,
          sections: tpl.sections.map(s => ({
            id: s.id,
            title: s.title,
            acceptedTypes: [...s.acceptedTypes],
            note: s.note || '',
            items: [] // { questionId, customMarks }
          }))
        };
      } else {
        targetPaper = this.papers.find(p => p.id === document.getElementById('sendExistingPaperSelect').value);
      }

      if (!targetPaper) return;

      // Route each selected question into its matching section without duplicating existing IDs
      for (const q of selectedQuestions) {
        let destSection = null;
        if (placement === 'MANUAL') {
          destSection = targetPaper.sections.find(s => s.id === manualSecId);
        } else {
          destSection = targetPaper.sections.find(s => s.acceptedTypes.includes(q.type));
        }
        if (!destSection) destSection = targetPaper.sections[targetPaper.sections.length - 1];

        const alreadyExists = targetPaper.sections.some(sec => sec.items.some(it => it.questionId === q.id));
        if (!alreadyExists) {
          destSection.items.push({
            questionId: q.id,
            customMarks: Number(q.marks) || 1
          });
        }
      }

      await db.putOne(STORES.PAPERS, targetPaper);
      this.papers = await db.getAll(STORES.PAPERS);
      this.activePaperId = targetPaper.id;
      this.updateDraftBadge();
      this.closeModal();
      if (onComplete) onComplete();
      alert(`✓ ${selectedQuestions.length} प्रश्न "${targetPaper.title}" के सही सेक्शन में जोड़ दिए गए हैं!`);
    };
  }

  // =========================================================================
  // 2. SAVED PAPERS & STEP-BY-STEP COMPOSER VIEW
  // =========================================================================
  async renderPapersView(allQuestions) {
    this.cachedQuestions = allQuestions;
    this.papers = await db.getAll(STORES.PAPERS);
    this.templates = await db.getAll(STORES.TEMPLATES);
    this.updateDraftBadge();

    const workspace = document.getElementById('papersWorkspace');
    if (!workspace) return;

    if (!this.papers.length) {
      workspace.innerHTML = `
        <div class="empty-state">
          <h3>अभी कोई टेस्ट पेपर ड्राफ़्ट नहीं बना है</h3>
          <p style="margin:8px 0 14px;">Question Bank में जाकर प्रश्नों को टिक करें और <b>"Send To Paper ➔"</b> दबाएं, या नीचे से खाली पेपर शुरू करें।</p>
          <button id="createBlankPaperBtn" class="btn btn-primary">+ Start New Blank Paper from Template</button>
        </div>
      `;
      document.getElementById('createBlankPaperBtn').onclick = () => this.openSendToModal([], () => this.renderPapersView(allQuestions));
      return;
    }

    if (!this.activePaperId || !this.papers.some(p => p.id === this.activePaperId)) {
      this.activePaperId = this.papers[0].id;
    }

    const paper = this.papers.find(p => p.id === this.activePaperId);
    const totalMarks = paper.sections.reduce((acc, sec) => {
      return acc + sec.items.reduce((s, it) => s + (Number(it.customMarks) || 0), 0);
    }, 0);

    workspace.innerHTML = `
      <div class="context-bar">
        <div style="display:flex; gap:10px; align-items:center; flex-wrap:wrap;">
          <select id="activePaperDropdown" class="select" style="font-weight:700; min-width:240px;">
            ${this.papers.map(p => `<option value="${p.id}" ${p.id === paper.id ? 'selected' : ''}>📄 ${p.title}</option>`).join('')}
          </select>
          <span class="pill type" style="font-size:0.85rem; padding:5px 12px;">Total Marks: ${totalMarks}</span>
        </div>
        <div class="action-cluster">
          <button id="printQuestionPaperBtn" class="btn btn-primary">🖨️ Print / Save Question Paper PDF</button>
          <button id="printAnswerKeyBtn" class="btn btn-secondary">🔑 Print Answer Key PDF</button>
          <button id="deletePaperBtn" class="btn btn-danger btn-sm">🗑 Delete Draft</button>
        </div>
      </div>

      <!-- Editable Paper Header Preset -->
      <div class="card" style="margin-bottom:16px;">
        <h3 style="margin-bottom:10px;">🏛️ Paper Header &amp; Instructions (PDF में ऊपर छपेगा)</h3>
        <div style="display:grid; grid-template-columns:repeat(auto-fit, minmax(200px, 1fr)); gap:10px; margin-bottom:10px;">
          <div>
            <label style="font-size:0.75rem; font-weight:600;">Coaching / Institute Name</label>
            <input id="editPaperInst" class="input" style="width:100%;" value="${paper.instituteName}" />
          </div>
          <div>
            <label style="font-size:0.75rem; font-weight:600;">Exam Subtitle</label>
            <input id="editPaperSub" class="input" style="width:100%;" value="${paper.subHeader}" />
          </div>
          <div>
            <label style="font-size:0.75rem; font-weight:600;">Class &amp; Subject</label>
            <input id="editPaperClassSub" class="input" style="width:100%;" value="${paper.classSubject || ''}" />
          </div>
          <div>
            <label style="font-size:0.75rem; font-weight:600;">Time Duration</label>
            <input id="editPaperDuration" class="input" style="width:100%;" value="${paper.duration}" />
          </div>
        </div>
        <div style="margin-bottom:10px;">
          <label style="font-size:0.75rem; font-weight:600;">General Instructions</label>
          <textarea id="editPaperInstr" class="textarea" rows="2" style="width:100%;">${paper.instructions || ''}</textarea>
        </div>
        <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px;">
          <button id="savePaperMetaBtn" class="btn btn-outline btn-sm">✓ Save Header Changes</button>
          <button id="addSectionToPaperBtn" class="btn btn-outline btn-sm">+ Add New Section to This Paper</button>
        </div>
      </div>

      <!-- Sections & Assigned Questions -->
      <div style="display:flex; flex-direction:column; gap:16px;">
        ${paper.sections.map((sec, sIdx) => `
          <div class="card">
            <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px; border-bottom:1px solid #e2e8f0; padding-bottom:8px; margin-bottom:10px;">
              <div>
                <h3 style="color:#1e40af;">${sec.title}</h3>
                <span style="font-size:0.78rem; color:#64748b;">Accepted Types: ${sec.acceptedTypes.join(', ')} • ${sec.items.length} Questions</span>
              </div>
              <button class="btn btn-danger btn-xs remove-paper-sec" data-sidx="${sIdx}">Remove Section</button>
            </div>

            ${sec.items.length === 0 ? `<p class="muted">इस सेक्शन में अभी कोई प्रश्न नहीं भेजा गया है।</p>` : ''}

            <div style="display:flex; flex-direction:column; gap:8px;">
              ${sec.items.map((item, qIdx) => {
                const q = allQuestions.find(aq => aq.id === item.questionId);
                if (!q) return `<div class="muted">[Deleted Question]</div>`;
                return `
                  <div style="display:flex; justify-content:space-between; align-items:flex-start; gap:10px; padding:10px; background:#f8fafc; border-radius:8px; border:1px solid #e2e8f0;">
                    <div style="flex:1;">
                      <div style="font-size:0.92rem;">
                        <b>Q${qIdx + 1}.</b> ${q.questionText}
                        ${(q.tags || []).map(t => `<span class="pill tag">[${t}]</span>`).join(' ')}
                      </div>
                      ${q.diagramData ? `<img src="${q.diagramData}" style="max-height:70px; margin-top:4px;" />` : ''}
                    </div>
                    <div style="display:flex; align-items:center; gap:6px; flex-shrink:0;">
                      <input type="number" class="input item-marks-input" data-sidx="${sIdx}" data-qidx="${qIdx}" value="${item.customMarks}" style="width:65px; padding:4px 6px;" title="Marks" />
                      <button class="icon-btn move-q-up" data-sidx="${sIdx}" data-qidx="${qIdx}" title="Move Up">↑</button>
                      <button class="icon-btn move-q-down" data-sidx="${sIdx}" data-qidx="${qIdx}" title="Move Down">↓</button>
                      <button class="btn btn-danger btn-xs remove-q-from-paper" data-sidx="${sIdx}" data-qidx="${qIdx}">✕</button>
                    </div>
                  </div>
                `;
              }).join('')}
            </div>
          </div>
        `).join('')}
      </div>
    `;

    // Render KaTeX inside composer
    if (window.renderMathInElement) {
      window.renderMathInElement(workspace, {
        delimiters: [{ left: '$$', right: '$$', display: true }, { left: '$', right: '$', display: false }],
        throwOnError: false
      });
    }

    // Event Bindings
    document.getElementById('activePaperDropdown').onchange = (e) => {
      this.activePaperId = e.target.value;
      this.renderPapersView(allQuestions);
    };

    document.getElementById('savePaperMetaBtn').onclick = async () => {
      paper.instituteName = document.getElementById('editPaperInst').value;
      paper.subHeader = document.getElementById('editPaperSub').value;
      paper.classSubject = document.getElementById('editPaperClassSub').value;
      paper.duration = document.getElementById('editPaperDuration').value;
      paper.instructions = document.getElementById('editPaperInstr').value;
      await db.putOne(STORES.PAPERS, paper);
      alert('✓ Paper header updated!');
    };

    document.getElementById('addSectionToPaperBtn').onclick = async () => {
      const title = prompt('नए सेक्शन का नाम लिखें (जैसे Section E — Case Study):');
      if (!title) return;
      paper.sections.push({
        id: `sec_${Date.now()}`,
        title: title.trim(),
        acceptedTypes: ['MCQ', 'VSA', 'SA', 'LA', 'CASE'],
        note: '',
        items: []
      });
      await db.putOne(STORES.PAPERS, paper);
      this.renderPapersView(allQuestions);
    };

    workspace.querySelectorAll('.item-marks-input').forEach(inp => {
      inp.onchange = async () => {
        const sIdx = Number(inp.dataset.sidx);
        const qIdx = Number(inp.dataset.qidx);
        paper.sections[sIdx].items[qIdx].customMarks = parseFloat(inp.value) || 1;
        await db.putOne(STORES.PAPERS, paper);
        this.renderPapersView(allQuestions);
      };
    });

    workspace.querySelectorAll('.move-q-up').forEach(btn => {
      btn.onclick = async () => {
        const sIdx = Number(btn.dataset.sidx);
        const qIdx = Number(btn.dataset.qidx);
        if (qIdx === 0) return;
        const arr = paper.sections[sIdx].items;
        [arr[qIdx - 1], arr[qIdx]] = [arr[qIdx], arr[qIdx - 1]];
        await db.putOne(STORES.PAPERS, paper);
        this.renderPapersView(allQuestions);
      };
    });

    workspace.querySelectorAll('.move-q-down').forEach(btn => {
      btn.onclick = async () => {
        const sIdx = Number(btn.dataset.sidx);
        const qIdx = Number(btn.dataset.qidx);
        const arr = paper.sections[sIdx].items;
        if (qIdx >= arr.length - 1) return;
        [arr[qIdx], arr[qIdx + 1]] = [arr[qIdx + 1], arr[qIdx]];
        await db.putOne(STORES.PAPERS, paper);
        this.renderPapersView(allQuestions);
      };
    });

    workspace.querySelectorAll('.remove-q-from-paper').forEach(btn => {
      btn.onclick = async () => {
        const sIdx = Number(btn.dataset.sidx);
        const qIdx = Number(btn.dataset.qidx);
        paper.sections[sIdx].items.splice(qIdx, 1);
        await db.putOne(STORES.PAPERS, paper);
        this.renderPapersView(allQuestions);
      };
    });

    workspace.querySelectorAll('.remove-paper-sec').forEach(btn => {
      btn.onclick = async () => {
        if (!confirm('क्या इस पूरे सेक्शन को हटाना चाहते हैं?')) return;
        paper.sections.splice(Number(btn.dataset.sidx), 1);
        await db.putOne(STORES.PAPERS, paper);
        this.renderPapersView(allQuestions);
      };
    });

    document.getElementById('deletePaperBtn').onclick = async () => {
      if (!confirm('क्या इस टेस्ट पेपर ड्राफ़्ट को डिलीट करना चाहते हैं? (आपके मुख्य प्रश्न बैंक के प्रश्न सुरक्षित रहेंगे)')) return;
      await db.deleteOne(STORES.PAPERS, paper.id);
      this.activePaperId = null;
      this.renderPapersView(allQuestions);
    };

    document.getElementById('printQuestionPaperBtn').onclick = () => this.printPaper(paper, false);
    document.getElementById('printAnswerKeyBtn').onclick = () => this.printPaper(paper, true);
  }

  // =========================================================================
  // 3. CUSTOM TEMPLATE BUILDER VIEW (Create & Edit Reusable Templates)
  // =========================================================================
  async renderTemplatesView() {
    this.templates = await db.getAll(STORES.TEMPLATES);
    const workspace = document.getElementById('templatesWorkspace');
    if (!workspace) return;

    workspace.innerHTML = `
      <div class="context-bar">
        <div>
          <h2>🧩 Custom Paper Template Builder</h2>
          <p class="muted">यहाँ अपने पेपर टेम्पलेट (Annual Exam, Weekly Test, Daily Homework) बनाएं और हर सेक्शन की जगह तय करें।</p>
        </div>
        <button id="createNewTemplateBtn" class="btn btn-primary">+ Create New Template</button>
      </div>

      <div style="display:grid; grid-template-columns:repeat(auto-fit, minmax(320px, 1fr)); gap:16px;">
        ${this.templates.map(tpl => `
          <div class="card">
            <div style="display:flex; justify-content:space-between; align-items:flex-start; gap:8px; margin-bottom:8px;">
              <div>
                <h3>${tpl.name}</h3>
                <span style="font-size:0.78rem; color:#64748b;">${tpl.instituteName} • ${tpl.duration}</span>
              </div>
              <button class="btn btn-outline btn-xs edit-tpl-btn" data-tid="${tpl.id}">✎ Edit</button>
            </div>
            <div style="font-size:0.82rem; background:#f8fafc; padding:8px; border-radius:6px; margin-bottom:8px;">
              <b>Pre-defined Section Slots:</b>
              <ul style="padding-left:18px; margin-top:4px;">
                ${tpl.sections.map(s => `<li><b>${s.title}</b> <span style="color:#64748b;">(${s.acceptedTypes.join(', ')})</span></li>`).join('')}
              </ul>
            </div>
          </div>
        `).join('')}
      </div>
    `;

    document.getElementById('createNewTemplateBtn').onclick = () => this.openTemplateEditorModal(null);
    workspace.querySelectorAll('.edit-tpl-btn').forEach(btn => {
      btn.onclick = () => {
        const tpl = this.templates.find(t => t.id === btn.dataset.tid);
        if (tpl) this.openTemplateEditorModal(tpl);
      };
    });
  }

  openTemplateEditorModal(existingTpl) {
    const tpl = existingTpl ? structuredClone(existingTpl) : {
      id: `tpl_${Date.now()}`,
      name: 'New Custom Test Template',
      instituteName: 'THE SUCCESS ACADEMY',
      subHeader: 'Class Test',
      duration: '1 Hour',
      instructions: 'All questions are compulsory.',
      sections: [
        { id: `sec_${Date.now()}_1`, title: 'Section A — Objective', acceptedTypes: ['MCQ'], note: '' },
        { id: `sec_${Date.now()}_2`, title: 'Section B — Short Answer', acceptedTypes: ['SA'], note: '' }
      ]
    };

    const modalRoot = document.getElementById('modalRoot');
    modalRoot.classList.remove('hidden');

    const renderTplForm = () => {
      modalRoot.innerHTML = `
        <div class="modal-box" style="max-width: 760px;">
          <div class="modal-header">
            <h3>🧩 ${existingTpl ? 'Edit Template' : 'Create Custom Paper Template'}</h3>
            <button class="icon-btn" id="closeTplModal">✕</button>
          </div>
          <div class="modal-body">
            <div style="display:grid; grid-template-columns:1fr 1fr; gap:10px;">
              <div>
                <label style="font-size:0.75rem; font-weight:600;">Template Name</label>
                <input id="tplName" class="input" style="width:100%;" value="${tpl.name}" />
              </div>
              <div>
                <label style="font-size:0.75rem; font-weight:600;">Institute Header</label>
                <input id="tplInst" class="input" style="width:100%;" value="${tpl.instituteName}" />
              </div>
              <div>
                <label style="font-size:0.75rem; font-weight:600;">Default Sub-Header</label>
                <input id="tplSub" class="input" style="width:100%;" value="${tpl.subHeader}" />
              </div>
              <div>
                <label style="font-size:0.75rem; font-weight:600;">Default Duration</label>
                <input id="tplDur" class="input" style="width:100%;" value="${tpl.duration}" />
              </div>
            </div>
            <div>
              <label style="font-size:0.75rem; font-weight:600;">Default Instructions</label>
              <textarea id="tplInstr" class="textarea" rows="2" style="width:100%;">${tpl.instructions}</textarea>
            </div>

            <div style="display:flex; justify-content:space-between; align-items:center;">
              <h4>Section Slots (तय करें कौन-सा प्रश्न कहाँ जुड़ेगा):</h4>
              <button type="button" id="addTplSlotBtn" class="btn btn-secondary btn-xs">+ Add Section Slot</button>
            </div>

            <div style="display:flex; flex-direction:column; gap:8px;">
              ${tpl.sections.map((sec, idx) => `
                <div style="border:1px solid #cbd5e1; padding:10px; border-radius:8px; background:#f8fafc;">
                  <div style="display:flex; gap:8px; margin-bottom:6px;">
                    <input class="input tpl-sec-title" data-idx="${idx}" style="flex:1;" value="${sec.title}" placeholder="Section Heading" />
                    <button type="button" class="btn btn-danger btn-xs del-tpl-sec" data-idx="${idx}">✕</button>
                  </div>
                  <div style="font-size:0.78rem; display:flex; gap:10px; flex-wrap:wrap;">
                    <span>Auto-receive types:</span>
                    ${['MCQ', 'VSA', 'SA', 'LA', 'CASE'].map(t => `
                      <label style="cursor:pointer;">
                        <input type="checkbox" class="tpl-sec-type" data-idx="${idx}" value="${t}" ${sec.acceptedTypes.includes(t) ? 'checked' : ''} /> ${t}
                      </label>
                    `).join('')}
                  </div>
                </div>
              `).join('')}
            </div>
          </div>
          <div class="modal-footer">
            <button class="btn btn-outline" id="cancelTplModal">Cancel</button>
            <button class="btn btn-primary" id="saveTplBtn">✓ Save Template</button>
          </div>
        </div>
      `;

      const syncFormToObj = () => {
        tpl.name = document.getElementById('tplName').value;
        tpl.instituteName = document.getElementById('tplInst').value;
        tpl.subHeader = document.getElementById('tplSub').value;
        tpl.duration = document.getElementById('tplDur').value;
        tpl.instructions = document.getElementById('tplInstr').value;

        document.querySelectorAll('.tpl-sec-title').forEach(inp => {
          tpl.sections[Number(inp.dataset.idx)].title = inp.value;
        });

        tpl.sections.forEach((sec, idx) => {
          const checked = [...document.querySelectorAll(`.tpl-sec-type[data-idx="${idx}"]:checked`)].map(c => c.value);
          sec.acceptedTypes = checked.length ? checked : ['SA'];
        });
      };

      document.getElementById('addTplSlotBtn').onclick = () => {
        syncFormToObj();
        tpl.sections.push({
          id: `sec_${Date.now()}`,
          title: `Section ${String.fromCharCode(65 + tpl.sections.length)}`,
          acceptedTypes: ['SA'],
          note: ''
        });
        renderTplForm();
      };

      document.querySelectorAll('.del-tpl-sec').forEach(btn => {
        btn.onclick = () => {
          syncFormToObj();
          tpl.sections.splice(Number(btn.dataset.idx), 1);
          renderTplForm();
        };
      });

      document.getElementById('closeTplModal').onclick = () => this.closeModal();
      document.getElementById('cancelTplModal').onclick = () => this.closeModal();
      document.getElementById('saveTplBtn').onclick = async () => {
        syncFormToObj();
        await db.putOne(STORES.TEMPLATES, tpl);
        this.closeModal();
        this.renderTemplatesView();
      };
    };

    renderTplForm();
  }

  // =========================================================================
  // 4. A4 PRINT / SAVE PDF & ANSWER KEY GENERATOR
  // =========================================================================
  printPaper(paper, isAnswerKey = false) {
    const printArea = document.getElementById('printArea');
    const totalMarks = paper.sections.reduce((acc, sec) => {
      return acc + sec.items.reduce((s, it) => s + (Number(it.customMarks) || 0), 0);
    }, 0);

    let globalQNum = 1;

    const sectionsHTML = paper.sections
      .filter(sec => sec.items.length > 0)
      .map(sec => {
        const qItemsHTML = sec.items.map(item => {
          const q = this.cachedQuestions.find(aq => aq.id === item.questionId);
          if (!q) return '';
          const num = globalQNum++;
          const tagsStr = (q.tags || []).map(t => `[${t}]`).join(' ');

          if (isAnswerKey) {
            return `
              <div class="print-q-item">
                <div><b>Q${num}.</b> ${q.answerText || '<i>(No answer saved)</i>'}</div>
              </div>
            `;
          }

          const optionsHTML = q.type === 'MCQ' && q.options?.length ? `
            <div class="print-options">
              ${q.options.map((opt, i) => `<div><b>(${['A', 'B', 'C', 'D'][i] || i + 1})</b> ${opt}</div>`).join('')}
            </div>
          ` : '';

          return `
            <div class="print-q-item">
              <div class="print-q-row">
                <div class="print-q-text">
                  <b>Q${num}.</b> ${q.questionText}
                  ${tagsStr ? `<span class="print-q-tag">${tagsStr}</span>` : ''}
                </div>
                <div class="print-q-marks">[${item.customMarks}]</div>
              </div>
              ${q.diagramData ? `<img src="${q.diagramData}" class="print-q-diagram" />` : ''}
              ${optionsHTML}
            </div>
          `;
        }).join('');

        return `
          <div class="paper-section-title">${sec.title}</div>
          ${qItemsHTML}
        `;
      }).join('');

    printArea.innerHTML = `
      <div class="paper-header">
        <h1>${paper.instituteName}</h1>
        <div>${paper.subHeader} ${isAnswerKey ? '— ANSWER KEY' : ''}</div>
        <div class="paper-meta-grid">
          <span>${paper.classSubject || ''}</span>
          <span>Time: ${paper.duration}</span>
          <span>Max Marks: ${totalMarks}</span>
        </div>
      </div>
      ${!isAnswerKey && paper.instructions ? `<div class="paper-instructions"><b>General Instructions:</b> ${paper.instructions}</div>` : ''}
      ${sectionsHTML}
    `;

    if (window.renderMathInElement) {
      window.renderMathInElement(printArea, {
        delimiters: [{ left: '$$', right: '$$', display: true }, { left: '$', right: '$', display: false }],
        throwOnError: false
      });
    }

    setTimeout(() => window.print(), 250);
  }

  closeModal() {
    document.getElementById('modalRoot').classList.add('hidden');
    document.getElementById('modalRoot').innerHTML = '';
  }
}

export const templateEngine = new TemplateComposerEngine();