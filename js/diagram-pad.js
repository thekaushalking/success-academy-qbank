// js/diagram-pad.js — Independent Diagram Sketchpad & Auto-Transparent Exporter
// भविष्य में नए ड्रॉइंग टूल्स (जैसे Triangle, Protractor, Graph Grid) इसी फ़ाइल में जोड़े जाएंगे।

export class DiagramStudioModal {
  constructor() {
    this.canvas = null;
    this.ctx = null;
    this.tool = 'line'; // pen | line | arrow | circle | rect | text | eraser
    this.color = '#0f172a';
    this.lineWidth = 2.5;
    this.isDrawing = false;
    this.startX = 0;
    this.startY = 0;
    this.snapshot = null;
    this.history = [];
    this.onSaveCallback = null;
  }

  open(onSave, existingDataUrl = null) {
    this.onSaveCallback = onSave;
    this.history = [];
    const modalRoot = document.getElementById('modalRoot');
    modalRoot.classList.remove('hidden');

    modalRoot.innerHTML = `
      <div class="modal-box" style="max-width: 820px;">
        <div class="modal-header">
          <h3>🎨 Diagram Studio (Draw or Paste Screenshot Ctrl+V)</h3>
          <button class="icon-btn" id="closeDiagramModal">✕</button>
        </div>
        <div class="modal-body" style="gap:10px;">
          <!-- Toolbar -->
          <div id="diagramToolbar" style="display:flex; flex-wrap:wrap; gap:6px; align-items:center; background:#f8fafc; padding:8px 10px; border-radius:8px; border:1px solid #e2e8f0;">
            <button class="btn btn-sm tool-btn active" data-tool="line">📏 Line</button>
            <button class="btn btn-sm tool-btn" data-tool="arrow">➔ Arrow</button>
            <button class="btn btn-sm tool-btn" data-tool="pen">✏️ Pencil</button>
            <button class="btn btn-sm tool-btn" data-tool="circle">⭕ Circle</button>
            <button class="btn btn-sm tool-btn" data-tool="rect">▭ Box</button>
            <button class="btn btn-sm tool-btn" data-tool="text">🔤 Label (A,B)</button>
            <button class="btn btn-sm tool-btn" data-tool="eraser">🧹 Eraser</button>

            <span style="border-left:1px solid #cbd5e1; height:22px; margin:0 4px;"></span>

            <input type="color" id="diagColorPicker" value="#0f172a" title="Stroke Color" style="width:30px; height:28px; border:none; cursor:pointer;" />
            <select id="diagStrokeWidth" class="select" style="padding:4px 8px; font-size:0.8rem;">
              <option value="1.8">Thin</option>
              <option value="2.5" selected>Medium</option>
              <option value="4">Bold</option>
            </select>

            <span style="border-left:1px solid #cbd5e1; height:22px; margin:0 4px;"></span>

            <button class="btn btn-outline btn-sm" id="diagUndoBtn">↩ Undo</button>
            <button class="btn btn-outline btn-sm" id="diagClearBtn">🗑 Clear</button>
            <label class="btn btn-outline btn-sm" style="cursor:pointer;">
              📁 Upload Img
              <input type="file" id="diagUploadInput" accept="image/*" hidden />
            </label>
          </div>

          <div style="font-size:0.78rem; color:#64748b; display:flex; justify-content:space-between; flex-wrap:wrap;">
            <span>💡 टिप: कहीं से भी स्क्रीनशॉट कॉपी करें और सीधे यहाँ <b>Ctrl + V</b> दबाएं।</span>
            <label style="display:flex; align-items:center; gap:5px; font-weight:600; color:#0f172a; cursor:pointer;">
              <input type="checkbox" id="removeBgCheckbox" checked /> Auto-Remove White Background (Signature Style)
            </label>
          </div>

          <!-- Drawing Canvas -->
          <div style="border:1px solid #cbd5e1; border-radius:8px; overflow:hidden; background:#ffffff; display:flex; justify-content:center;">
            <canvas id="diagramCanvas" width="760" height="360" style="touch-action:none; cursor:crosshair; max-width:100%; background:#ffffff;"></canvas>
          </div>
        </div>
        <div class="modal-footer">
          <button class="btn btn-outline" id="cancelDiagramBtn">Cancel</button>
          <button class="btn btn-primary" id="saveDiagramBtn">✓ Attach Transparent Diagram</button>
        </div>
      </div>
    `;

    this.initCanvas(existingDataUrl);
  }

  initCanvas(existingDataUrl) {
    this.canvas = document.getElementById('diagramCanvas');
    this.ctx = this.canvas.getContext('2d', { willReadFrequently: true });
    this.fillWhiteBackground();
    this.saveHistory();

    if (existingDataUrl) {
      const img = new Image();
      img.onload = () => {
        const scale = Math.min(this.canvas.width / img.width, this.canvas.height / img.height, 1);
        const w = img.width * scale;
        const h = img.height * scale;
        this.ctx.drawImage(img, (this.canvas.width - w) / 2, (this.canvas.height - h) / 2, w, h);
        this.saveHistory();
      };
      img.src = existingDataUrl;
    }

    // Tool Selection
    document.querySelectorAll('.tool-btn').forEach(btn => {
      btn.onclick = () => {
        document.querySelectorAll('.tool-btn').forEach(b => b.classList.remove('active', 'btn-primary'));
        btn.classList.add('active', 'btn-primary');
        this.tool = btn.dataset.tool;
      };
    });
    document.querySelector('.tool-btn[data-tool="line"]').classList.add('btn-primary');

    document.getElementById('diagColorPicker').onchange = (e) => { this.color = e.target.value; };
    document.getElementById('diagStrokeWidth').onchange = (e) => { this.lineWidth = parseFloat(e.target.value); };

    // Pointer Events (Mouse + Tablet Stylus/Touch)
    this.canvas.onpointerdown = (e) => this.onPointerDown(e);
    this.canvas.onpointermove = (e) => this.onPointerMove(e);
    this.canvas.onpointerup = (e) => this.onPointerUp(e);

    // Paste Image directly via Ctrl+V
    this.pasteHandler = (e) => {
      const items = e.clipboardData?.items || [];
      for (const item of items) {
        if (item.type.startsWith('image/')) {
          const blob = item.getAsFile();
          this.loadImageBlob(blob);
          break;
        }
      }
    };
    window.addEventListener('paste', this.pasteHandler);

    document.getElementById('diagUploadInput').onchange = (e) => {
      if (e.target.files?.[0]) this.loadImageBlob(e.target.files[0]);
    };

    document.getElementById('diagUndoBtn').onclick = () => this.undo();
    document.getElementById('diagClearBtn').onclick = () => {
      this.fillWhiteBackground();
      this.saveHistory();
    };

    document.getElementById('closeDiagramModal').onclick = () => this.close();
    document.getElementById('cancelDiagramBtn').onclick = () => this.close();
    document.getElementById('saveDiagramBtn').onclick = () => this.exportAndSave();
  }

  fillWhiteBackground() {
    this.ctx.fillStyle = '#ffffff';
    this.ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);
  }

  getCoords(e) {
    const rect = this.canvas.getBoundingClientRect();
    const scaleX = this.canvas.width / rect.width;
    const scaleY = this.canvas.height / rect.height;
    return {
      x: (e.clientX - rect.left) * scaleX,
      y: (e.clientY - rect.top) * scaleY
    };
  }

  onPointerDown(e) {
    const { x, y } = this.getCoords(e);
    if (this.tool === 'text') {
      const label = prompt('डायग्राम लेबल लिखें (जैसे A, B, 90°, f, 5 cm):');
      if (label && label.trim()) {
        this.ctx.font = 'bold 16px Inter, Noto Sans Devanagari, sans-serif';
        this.ctx.fillStyle = this.color;
        this.ctx.fillText(label.trim(), x, y);
        this.saveHistory();
      }
      return;
    }

    this.isDrawing = true;
    this.startX = x;
    this.startY = y;
    this.snapshot = this.ctx.getImageData(0, 0, this.canvas.width, this.canvas.height);

    if (this.tool === 'pen' || this.tool === 'eraser') {
      this.ctx.beginPath();
      this.ctx.moveTo(x, y);
    }
  }

  onPointerMove(e) {
    if (!this.isDrawing) return;
    const { x, y } = this.getCoords(e);

    if (this.tool === 'pen' || this.tool === 'eraser') {
      this.ctx.lineWidth = this.tool === 'eraser' ? 18 : this.lineWidth;
      this.ctx.lineCap = 'round';
      this.ctx.strokeStyle = this.tool === 'eraser' ? '#ffffff' : this.color;
      this.ctx.lineTo(x, y);
      this.ctx.stroke();
      return;
    }

    this.ctx.putImageData(this.snapshot, 0, 0);
    this.ctx.strokeStyle = this.color;
    this.ctx.fillStyle = this.color;
    this.ctx.lineWidth = this.lineWidth;
    this.ctx.lineCap = 'round';

    if (this.tool === 'line') {
      this.ctx.beginPath();
      this.ctx.moveTo(this.startX, this.startY);
      this.ctx.lineTo(x, y);
      this.ctx.stroke();
    } else if (this.tool === 'arrow') {
      this.drawArrow(this.startX, this.startY, x, y);
    } else if (this.tool === 'rect') {
      this.ctx.strokeRect(this.startX, this.startY, x - this.startX, y - this.startY);
    } else if (this.tool === 'circle') {
      const r = Math.hypot(x - this.startX, y - this.startY);
      this.ctx.beginPath();
      this.ctx.arc(this.startX, this.startY, r, 0, Math.PI * 2);
      this.ctx.stroke();
    }
  }

  onPointerUp() {
    if (!this.isDrawing) return;
    this.isDrawing = false;
    this.saveHistory();
  }

  drawArrow(fromX, fromY, toX, toY) {
    const headLen = 11;
    const angle = Math.atan2(toY - fromY, toX - fromX);
    this.ctx.beginPath();
    this.ctx.moveTo(fromX, fromY);
    this.ctx.lineTo(toX, toY);
    this.ctx.stroke();

    this.ctx.beginPath();
    this.ctx.moveTo(toX, toY);
    this.ctx.lineTo(toX - headLen * Math.cos(angle - Math.PI / 6), toY - headLen * Math.sin(angle - Math.PI / 6));
    this.ctx.lineTo(toX - headLen * Math.cos(angle + Math.PI / 6), toY - headLen * Math.sin(angle + Math.PI / 6));
    this.ctx.closePath();
    this.ctx.fill();
  }

  loadImageBlob(blob) {
    const url = URL.createObjectURL(blob);
    const img = new Image();
    img.onload = () => {
      const scale = Math.min((this.canvas.width - 40) / img.width, (this.canvas.height - 40) / img.height, 1);
      const w = img.width * scale;
      const h = img.height * scale;
      this.ctx.drawImage(img, (this.canvas.width - w) / 2, (this.canvas.height - h) / 2, w, h);
      URL.revokeObjectURL(url);
      this.saveHistory();
    };
    img.src = url;
  }

  saveHistory() {
    if (this.history.length > 20) this.history.shift();
    this.history.push(this.ctx.getImageData(0, 0, this.canvas.width, this.canvas.height));
  }

  undo() {
    if (this.history.length <= 1) return;
    this.history.pop();
    const prev = this.history[this.history.length - 1];
    this.ctx.putImageData(prev, 0, 0);
  }

  // Auto-crops empty margins & converts white pixels to transparent alpha (Signature Style)
  exportAndSave() {
    const removeBg = document.getElementById('removeBgCheckbox').checked;
    const w = this.canvas.width;
    const h = this.canvas.height;
    const imgData = this.ctx.getImageData(0, 0, w, h);
    const data = imgData.data;

    let minX = w, minY = h, maxX = 0, maxY = 0;
    let hasInk = false;

    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const i = (y * w + x) * 4;
        const r = data[i], g = data[i + 1], b = data[i + 2];
        const isNearWhite = r > 238 && g > 238 && b > 238;

        if (!isNearWhite) {
          hasInk = true;
          if (x < minX) minX = x;
          if (x > maxX) maxX = x;
          if (y < minY) minY = y;
          if (y > maxY) maxY = y;
        } else if (removeBg) {
          data[i + 3] = 0; // Transparent alpha
        }
      }
    }

    if (!hasInk) {
      alert('कैनवास खाली है! कृपया डायग्राम बनाएं या स्क्रीनशॉट पेस्ट करें।');
      return;
    }

    // Put processed pixels on an offscreen trimmed canvas
    const pad = 10;
    minX = Math.max(0, minX - pad);
    minY = Math.max(0, minY - pad);
    maxX = Math.min(w - 1, maxX + pad);
    maxY = Math.min(h - 1, maxY + pad);

    const trimW = maxX - minX + 1;
    const trimH = maxY - minY + 1;

    const tempCanvas = document.createElement('canvas');
    tempCanvas.width = w;
    tempCanvas.height = h;
    tempCanvas.getContext('2d').putImageData(imgData, 0, 0);

    const outCanvas = document.createElement('canvas');
    outCanvas.width = trimW;
    outCanvas.height = trimH;
    outCanvas.getContext('2d').drawImage(tempCanvas, minX, minY, trimW, trimH, 0, 0, trimW, trimH);

    const dataUrl = outCanvas.toDataURL('image/png');
    if (this.onSaveCallback) this.onSaveCallback(dataUrl);
    this.close();
  }

  close() {
    window.removeEventListener('paste', this.pasteHandler);
    document.getElementById('modalRoot').classList.add('hidden');
    document.getElementById('modalRoot').innerHTML = '';
  }
}

export const diagramPad = new DiagramStudioModal();