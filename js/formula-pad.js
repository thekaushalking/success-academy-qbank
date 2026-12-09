// js/formula-pad.js — Independent Visual Math & Chemistry Formula Studio
// भविष्य में नए सिंबल जोड़ने के लिए केवल नीचे दिए गए FORMULA_TABS ऑब्जेक्ट में बटन जोड़ें।

const FORMULA_TABS = {
  'Basic & Algebra': [
    { label: 'a/b (Fraction)', latex: '\\frac{a}{b}', cursorOffset: 6 },
    { label: 'xⁿ (Power)', latex: 'x^{2}', cursorOffset: 3 },
    { label: 'xₙ (Subscript)', latex: 'x_{1}', cursorOffset: 3 },
    { label: '√x (Root)', latex: '\\sqrt{x}', cursorOffset: 6 },
    { label: 'ⁿ√x', latex: '\\sqrt[3]{x}', cursorOffset: 6 },
    { label: '±', latex: '\\pm ' },
    { label: '×', latex: '\\times ' },
    { label: '÷', latex: '\\div ' },
    { label: '≠', latex: '\\neq ' },
    { label: '≤', latex: '\\leq ' },
    { label: '≥', latex: '\\geq ' },
    { label: '≈', latex: '\\approx ' },
    { label: '∞', latex: '\\infty ' },
    { label: '∑', latex: '\\sum_{i=1}^{n} ' },
    { label: 'Quadratic Formula', latex: 'x = \\frac{-b \\pm \\sqrt{b^2 - 4ac}}{2a}' }
  ],
  'Geometry & Trig': [
    { label: '∠ (Angle)', latex: '\\angle ' },
    { label: '△ (Triangle)', latex: '\\triangle ' },
    { label: '° (Degree)', latex: '^{\\circ}' },
    { label: '⊥ (Perp)', latex: '\\perp ' },
    { label: '∥ (Parallel)', latex: '\\parallel ' },
    { label: '≅ (Congruent)', latex: '\\cong ' },
    { label: '∼ (Similar)', latex: '\\sim ' },
    { label: 'π (Pi)', latex: '\\pi ' },
    { label: 'θ (Theta)', latex: '\\theta ' },
    { label: 'sin θ', latex: '\\sin\\theta ' },
    { label: 'cos θ', latex: '\\cos\\theta ' },
    { label: 'tan θ', latex: '\\tan\\theta ' },
    { label: 'πr²', latex: '\\pi r^2' },
    { label: 'AB̅ (Segment)', latex: '\\overline{AB}' }
  ],
  'Chemistry': [
    { label: '→ (Yields)', latex: '\\rightarrow ' },
    { label: '⇌ (Reversible)', latex: '\\rightleftharpoons ' },
    { label: '→Δ (Heat)', latex: '\\xrightarrow{\\Delta} ' },
    { label: '→Sunlight', latex: '\\xrightarrow{\\text{Sunlight}} ' },
    { label: '↑ (Gas)', latex: '\\uparrow ' },
    { label: '↓ (Precipitate)', latex: '\\downarrow ' },
    { label: 'H₂O', latex: 'H_2O' },
    { label: 'CO₂', latex: 'CO_2' },
    { label: 'H₂SO₄', latex: 'H_2SO_4' },
    { label: 'SO₄²⁻ (Ion)', latex: 'SO_4^{2-}' },
    { label: 'Fe³⁺', latex: 'Fe^{3+}' },
    { label: '(aq)', latex: '\\text{(aq)}' },
    { label: '(s)', latex: '\\text{(s)}' },
    { label: '(g)', latex: '\\text{(g)}' }
  ],
  'Physics': [
    { label: 'Ω (Ohm)', latex: '\\Omega ' },
    { label: 'μ (Mu)', latex: '\\mu ' },
    { label: 'λ (Lambda)', latex: '\\lambda ' },
    { label: 'Δ (Delta)', latex: '\\Delta ' },
    { label: 'ρ (Rho)', latex: '\\rho ' },
    { label: '→F (Vector)', latex: '\\vec{F}' },
    { label: 'm/s²', latex: '\\text{ m/s}^2' },
    { label: '1/f = 1/v + 1/u', latex: '\\frac{1}{f} = \\frac{1}{v} + \\frac{1}{u}' },
    { label: '1/f = 1/v - 1/u', latex: '\\frac{1}{f} = \\frac{1}{v} - \\frac{1}{u}' },
    { label: 'V = IR', latex: 'V = IR' }
  ]
};

export class FormulaPadModal {
  constructor() {
    this.activeTab = Object.keys(FORMULA_TABS)[0];
    this.onInsertCallback = null;
  }

  open(onInsert, initialLatex = '') {
    this.onInsertCallback = onInsert;
    const modalRoot = document.getElementById('modalRoot');
    modalRoot.classList.remove('hidden');

    modalRoot.innerHTML = `
      <div class="modal-box" style="max-width: 720px;">
        <div class="modal-header">
          <h3>🧮 Visual Math &amp; Chemistry Formula Studio</h3>
          <button class="icon-btn" id="closeFormulaModal">✕</button>
        </div>
        <div class="modal-body">
          <!-- Category Tabs -->
          <div id="formulaTabsBar" style="display:flex; gap:6px; flex-wrap:wrap;"></div>

          <!-- Symbol Buttons Grid -->
          <div id="formulaButtonsGrid" style="display:grid; grid-template-columns:repeat(auto-fill, minmax(115px, 1fr)); gap:6px; background:#f8fafc; padding:10px; border-radius:8px; border:1px solid #e2e8f0; max-height:175px; overflow-y:auto;"></div>

          <!-- Raw Equation Input -->
          <div>
            <label style="font-size:0.8rem; font-weight:600; color:#475569; display:block; margin-bottom:4px;">
              Formula Editor (ऊपर के बटन दबाएं या सीधे एडिट करें):
            </label>
            <textarea id="formulaLatexInput" class="textarea" rows="2" style="width:100%; font-family:monospace; font-size:0.95rem;" placeholder="उदाहरण: \frac{-b \pm \sqrt{b^2-4ac}}{2a}">${initialLatex}</textarea>
          </div>

          <!-- Live KaTeX Preview -->
          <div>
            <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:4px;">
              <span style="font-size:0.8rem; font-weight:600; color:#475569;">Live Paper Preview:</span>
              <label style="font-size:0.8rem; display:flex; align-items:center; gap:5px; cursor:pointer;">
                <input type="checkbox" id="blockModeCheck" /> Center Block Equation ($$ ... $$)
              </label>
            </div>
            <div id="formulaLivePreview" style="min-height:64px; background:#fff; border:1px dashed #94a3b8; border-radius:8px; padding:14px; display:grid; place-items:center; font-size:1.25rem;"></div>
          </div>
        </div>
        <div class="modal-footer">
          <button class="btn btn-outline" id="cancelFormulaBtn">Cancel</button>
          <button class="btn btn-primary" id="insertFormulaBtn">✓ Insert into Question</button>
        </div>
      </div>
    `;

    this.renderTabs();
    this.renderButtons();
    this.updatePreview();

    const inputEl = document.getElementById('formulaLatexInput');
    inputEl.focus();
    inputEl.oninput = () => this.updatePreview();
    document.getElementById('blockModeCheck').onchange = () => this.updatePreview();

    document.getElementById('closeFormulaModal').onclick = () => this.close();
    document.getElementById('cancelFormulaBtn').onclick = () => this.close();
    document.getElementById('insertFormulaBtn').onclick = () => {
      const raw = inputEl.value.trim();
      if (!raw) return;
      const isBlock = document.getElementById('blockModeCheck').checked;
      const wrapped = isBlock ? `\n$$${raw}$$\n` : `$${raw}$`;
      if (this.onInsertCallback) this.onInsertCallback(wrapped);
      this.close();
    };
  }

  renderTabs() {
    const bar = document.getElementById('formulaTabsBar');
    bar.innerHTML = Object.keys(FORMULA_TABS).map(tab => `
      <button class="btn btn-sm ${tab === this.activeTab ? 'btn-primary' : 'btn-outline'}" data-tab="${tab}">
        ${tab}
      </button>
    `).join('');

    bar.querySelectorAll('button').forEach(btn => {
      btn.onclick = () => {
        this.activeTab = btn.dataset.tab;
        this.renderTabs();
        this.renderButtons();
      };
    });
  }

  renderButtons() {
    const grid = document.getElementById('formulaButtonsGrid');
    const items = FORMULA_TABS[this.activeTab] || [];
    grid.innerHTML = items.map((item, idx) => `
      <button type="button" class="btn btn-outline btn-sm" style="justify-content:center; background:#fff;" data-idx="${idx}">
        ${item.label}
      </button>
    `).join('');

    grid.querySelectorAll('button').forEach(btn => {
      btn.onclick = () => {
        const item = items[Number(btn.dataset.idx)];
        this.insertAtCursor(item.latex, item.cursorOffset);
      };
    });
  }

  insertAtCursor(snippet, cursorOffset) {
    const input = document.getElementById('formulaLatexInput');
    const start = input.selectionStart;
    const end = input.selectionEnd;
    const before = input.value.substring(0, start);
    const after = input.value.substring(end);

    input.value = before + snippet + after;
    const newPos = typeof cursorOffset === 'number' ? start + cursorOffset : start + snippet.length;
    input.focus();
    input.setSelectionRange(newPos, newPos);
    this.updatePreview();
  }

  updatePreview() {
    const raw = document.getElementById('formulaLatexInput').value.trim();
    const preview = document.getElementById('formulaLivePreview');
    const isBlock = document.getElementById('blockModeCheck').checked;

    if (!raw) {
      preview.innerHTML = '<span style="color:#94a3b8; font-size:0.85rem;">यहाँ आपका फ़ॉर्मूला किताब जैसा साफ़ दिखेगा...</span>';
      return;
    }

    if (window.katex) {
      try {
        window.katex.render(raw, preview, {
          throwOnError: false,
          displayMode: isBlock
        });
      } catch (err) {
        preview.textContent = raw;
      }
    } else {
      preview.textContent = `$${raw}$`;
    }
  }

  close() {
    document.getElementById('modalRoot').classList.add('hidden');
    document.getElementById('modalRoot').innerHTML = '';
  }
}

export const formulaPad = new FormulaPadModal();