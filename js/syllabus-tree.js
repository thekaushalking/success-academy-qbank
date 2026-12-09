// js/syllabus-tree.js — Interactive Class -> Subject -> Chapter Tree

import { db, STORES } from './store.js';

const DEFAULT_SYLLABUS = [
  {
    id: 'class_8',
    name: 'Class 8',
    subjects: [
      { id: 'c8_math', name: 'Mathematics', chapters: [{ id: 'c8_m_1', name: 'Rational Numbers' }] },
      { id: 'c8_sci', name: 'Science', chapters: [{ id: 'c8_s_1', name: 'Crop Production & Management' }] }
    ]
  },
  {
    id: 'class_9',
    name: 'Class 9',
    subjects: [
      { id: 'c9_math', name: 'Mathematics', chapters: [{ id: 'c9_m_1', name: 'Number Systems' }, { id: 'c9_m_2', name: 'Polynomials' }] },
      { id: 'c9_sci', name: 'Science', chapters: [{ id: 'c9_s_1', name: 'Matter in Our Surroundings' }, { id: 'c9_s_2', name: 'Motion' }] },
      { id: 'c9_sst', name: 'Social Science', chapters: [{ id: 'c9_sst_1', name: 'The French Revolution' }] }
    ]
  },
  {
    id: 'class_10',
    name: 'Class 10',
    subjects: [
      { id: 'c10_math', name: 'Mathematics', chapters: [{ id: 'c10_m_1', name: 'Real Numbers' }, { id: 'c10_m_2', name: 'Quadratic Equations' }] },
      { id: 'c10_sci', name: 'Science', chapters: [{ id: 'c10_s_1', name: 'Chemical Reactions & Equations' }, { id: 'c10_s_2', name: 'Light - Reflection & Refraction' }] },
      { id: 'c10_sst', name: 'Social Science', chapters: [{ id: 'c10_sst_1', name: 'Rise of Nationalism in Europe' }] },
      { id: 'c10_hin', name: 'Hindi', chapters: [{ id: 'c10_h_1', name: 'सूरदास के पद' }] },
      { id: 'c10_eng', name: 'English', chapters: [{ id: 'c10_e_1', name: 'A Letter to God' }] }
    ]
  }
];

export class SyllabusManager {
  constructor(onSelectionChange) {
    this.classes = [];
    this.activeClassId = 'class_10';
    this.activeSubjectId = null;
    this.activeChapterId = null;
    this.onSelectionChange = onSelectionChange;
  }

  async init() {
    let existing = await db.getAll(STORES.SYLLABUS);
    if (!existing.length) {
      await db.putMany(STORES.SYLLABUS, DEFAULT_SYLLABUS);
      existing = await db.getAll(STORES.SYLLABUS);
    }
    this.classes = existing;
    this.render();
  }

  getSelectionContext() {
    const cls = this.classes.find(c => c.id === this.activeClassId) || null;
    const sub = cls?.subjects.find(s => s.id === this.activeSubjectId) || null;
    const ch = sub?.chapters.find(c => c.id === this.activeChapterId) || null;
    return { cls, sub, ch };
  }

  render() {
    const switcher = document.getElementById('classSwitcher');
    const tree = document.getElementById('syllabusTreeContainer');
    if (!switcher || !tree) return;

    switcher.innerHTML = this.classes.map(c => `
      <button class="class-pill ${c.id === this.activeClassId ? 'active' : ''}" data-cid="${c.id}">
        ${c.name}
      </button>
    `).join('');

    switcher.querySelectorAll('.class-pill').forEach(btn => {
      btn.onclick = () => {
        this.activeClassId = btn.dataset.cid;
        this.activeSubjectId = null;
        this.activeChapterId = null;
        this.render();
        this.onSelectionChange(this.getSelectionContext());
      };
    });

    const currentClass = this.classes.find(c => c.id === this.activeClassId);
    if (!currentClass) return;

    tree.innerHTML = `
      <div class="chapter-item ${!this.activeSubjectId ? 'active' : ''}" id="allInClassBtn">
        <span>📂 All ${currentClass.name} Questions</span>
      </div>
      ${currentClass.subjects.map(sub => `
        <div class="subject-group">
          <div class="subject-header">
            <span class="sub-select" data-sid="${sub.id}">📘 ${sub.name}</span>
            <button class="icon-btn add-ch-btn" data-sid="${sub.id}" title="Add Chapter">+ Ch</button>
          </div>
          <div class="chapter-list">
            ${sub.chapters.map(ch => `
              <div class="chapter-item ${ch.id === this.activeChapterId ? 'active' : ''}" data-sid="${sub.id}" data-chid="${ch.id}">
                <span>• ${ch.name}</span>
                <span class="chapter-actions">
                  <button class="icon-btn rename-ch" data-sid="${sub.id}" data-chid="${ch.id}" title="Rename">✎</button>
                </span>
              </div>
            `).join('')}
          </div>
        </div>
      `).join('')}
      <button id="addSubjectBtn" class="btn btn-outline btn-sm" style="width:100%; margin-top:8px;">+ Add Subject to ${currentClass.name}</button>
    `;

    document.getElementById('allInClassBtn').onclick = () => {
      this.activeSubjectId = null;
      this.activeChapterId = null;
      this.render();
      this.onSelectionChange(this.getSelectionContext());
    };

    tree.querySelectorAll('.sub-select').forEach(el => {
      el.onclick = () => {
        this.activeSubjectId = el.dataset.sid;
        this.activeChapterId = null;
        this.render();
        this.onSelectionChange(this.getSelectionContext());
      };
    });

    tree.querySelectorAll('.chapter-item[data-chid]').forEach(el => {
      el.onclick = (e) => {
        if (e.target.classList.contains('rename-ch')) return;
        this.activeSubjectId = el.dataset.sid;
        this.activeChapterId = el.dataset.chid;
        this.render();
        this.onSelectionChange(this.getSelectionContext());
      };
    });

    tree.querySelectorAll('.add-ch-btn').forEach(btn => {
      btn.onclick = () => this.promptAddChapter(btn.dataset.sid);
    });

    tree.querySelectorAll('.rename-ch').forEach(btn => {
      btn.onclick = (e) => {
        e.stopPropagation();
        this.promptRenameChapter(btn.dataset.sid, btn.dataset.chid);
      };
    });

    document.getElementById('addSubjectBtn').onclick = () => this.promptAddSubject();
  }

  async promptAddSubject() {
    const name = prompt('नए Subject का नाम लिखें (जैसे Computer / Sanskrit):');
    if (!name || !name.trim()) return;
    const cls = this.classes.find(c => c.id === this.activeClassId);
    cls.subjects.push({
      id: `sub_${Date.now()}`,
      name: name.trim(),
      chapters: [{ id: `ch_${Date.now()}_1`, name: 'Chapter 1' }]
    });
    await db.putOne(STORES.SYLLABUS, cls);
    this.render();
  }

  async promptAddChapter(subjectId) {
    const name = prompt('नए Chapter का नाम लिखें:');
    if (!name || !name.trim()) return;
    const cls = this.classes.find(c => c.id === this.activeClassId);
    const sub = cls.subjects.find(s => s.id === subjectId);
    const newCh = { id: `ch_${Date.now()}`, name: name.trim() };
    sub.chapters.push(newCh);
    await db.putOne(STORES.SYLLABUS, cls);
    this.activeSubjectId = subjectId;
    this.activeChapterId = newCh.id;
    this.render();
    this.onSelectionChange(this.getSelectionContext());
  }

  async promptRenameChapter(subjectId, chapterId) {
    const cls = this.classes.find(c => c.id === this.activeClassId);
    const sub = cls.subjects.find(s => s.id === subjectId);
    const ch = sub.chapters.find(c => c.id === chapterId);
    const updated = prompt('Chapter का नया नाम:', ch.name);
    if (!updated || !updated.trim()) return;
    ch.name = updated.trim();
    await db.putOne(STORES.SYLLABUS, cls);
    this.render();
    this.onSelectionChange(this.getSelectionContext());
  }

  async promptAddClass() {
    const name = prompt('नई Class का नाम लिखें (जैसे Class 7 या Class 11):');
    if (!name || !name.trim()) return;
    const newClass = {
      id: `class_${Date.now()}`,
      name: name.trim(),
      subjects: [{ id: `sub_${Date.now()}`, name: 'General', chapters: [{ id: `ch_${Date.now()}`, name: 'Unit 1' }] }]
    };
    await db.putOne(STORES.SYLLABUS, newClass);
    this.classes.push(newClass);
    this.activeClassId = newClass.id;
    this.activeSubjectId = null;
    this.activeChapterId = null;
    this.render();
    this.onSelectionChange(this.getSelectionContext());
  }
}