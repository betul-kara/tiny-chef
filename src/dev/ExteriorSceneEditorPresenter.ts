import '../styles/dev-scene-editor.css';
import { IEventBus } from '../core/interfaces/IEventBus';
import { IPlatformService } from '../core/interfaces/IFeatureServices';
import { WalkwayStyle } from '../data/ExteriorLayoutConfig';
import { DialogHelpers } from '../ui/DialogHelpers';
import {
  EditorSnapStep,
  EXTERIOR_BRUSH_PRESETS,
  ExteriorSceneEditorService,
  ResolvedExteriorEditorItem,
} from './ExteriorSceneEditorService';

const SWATCH_COLORS: readonly string[] = ['#f472b6', '#fbbf24', '#fb7185', '#a855f7', '#38bdf8'];

const WALKWAY_STYLE_LABELS: Record<WalkwayStyle, string> = {
  sidewalk: 'Kaldırım Taşı',
  cobble: 'Arnavut Kaldırımı',
  plaza: 'Meydan Taşı',
  wood_deck: 'Ahşap Zemin',
};

const KIND_LABELS_TR: Record<string, string> = {
  shop: 'Dükkan Binası',
  tree: 'Büyük Ağaç',
  planter_tree: 'Saksılı Ağaç',
  flower_bush: 'Çiçekli Çalı',
  flower_box: 'Çiçek Kasası',
  bench: 'Sokak Bankı',
  lamp: 'Sokak Lambası',
  fountain: 'Meydan Çeşmesi',
  walkway: 'Yaya Yolu / Patika',
  crosswalk: 'Yaya Geçidi',
};

/**
 * Developer-only HTML UI presenter for the Exterior Scene Editor (Unity-style toolbar,
 * categorized brush palette, property inspector, and JSON Export/Import dialog).
 */
export class ExteriorSceneEditorPresenter {
  private readonly editor: ExteriorSceneEditorService;
  private readonly platform: IPlatformService;
  private readonly eventBus: IEventBus;

  private toolbarEl!: HTMLElement;
  private paletteEl!: HTMLElement;
  private inspectorEl!: HTMLElement;
  private jsonDialog!: HTMLDialogElement;
  private jsonTextarea!: HTMLTextAreaElement;
  private jsonStatusEl!: HTMLElement;

  constructor(editor: ExteriorSceneEditorService, platform: IPlatformService, eventBus: IEventBus) {
    this.editor = editor;
    this.platform = platform;
    this.eventBus = eventBus;
  }

  public init(): void {
    this.mountTriggerButton();
    this.mountEditorPanels();
    this.mountJsonDialog();

    this.editor.onChange(() => this.syncAll());
    this.syncAll();
  }

  private mountTriggerButton(): void {
    const btn = document.createElement('button');
    btn.id = 'btn-dev-scene-editor';
    btn.type = 'button';
    btn.className = 'util-btn dev-scene-trigger-btn';
    btn.title = 'Dış Sahne Editörü (F2)';
    btn.textContent = '🗺️ Sahne';
    btn.addEventListener('click', () => this.editor.toggleActive());

    const utilityGroup = document.querySelector('.hud-utility-group');
    if (utilityGroup) {
      utilityGroup.prepend(btn);
    } else {
      document.body.appendChild(btn);
    }
  }

  private mountEditorPanels(): void {
    this.toolbarEl = document.createElement('div');
    this.toolbarEl.id = 'dev-scene-toolbar';
    this.toolbarEl.className = 'dev-scene-toolbar';
    this.toolbarEl.hidden = true;

    this.paletteEl = document.createElement('aside');
    this.paletteEl.id = 'dev-scene-palette';
    this.paletteEl.className = 'dev-scene-palette';
    this.paletteEl.hidden = true;

    this.inspectorEl = document.createElement('aside');
    this.inspectorEl.id = 'dev-scene-inspector';
    this.inspectorEl.className = 'dev-scene-inspector';
    this.inspectorEl.hidden = true;

    for (const panel of [this.toolbarEl, this.paletteEl, this.inspectorEl]) {
      for (const evt of ['pointerdown', 'pointerup', 'mousedown', 'click', 'wheel'] as const) {
        panel.addEventListener(evt, (e) => e.stopPropagation());
      }
      document.body.appendChild(panel);
    }
  }

  private mountJsonDialog(): void {
    const dlg = document.createElement('dialog');
    dlg.id = 'dev-scene-json-dialog';
    dlg.className = 'game-dialog dev-scene-json-dialog';
    dlg.setAttribute('closedby', 'any');
    dlg.innerHTML = `
      <div class="dialog-header">
        <h1>🗺️ Dış Sahne Yerleşim JSON</h1>
        <button id="dev-json-close" type="button" class="dialog-close-btn">Kapat</button>
      </div>
      <p class="dev-scene-hint">Buradaki JSON çıktısını kopyalayıp doğrudan geliştiriciye gönderebilir veya düzenlenmiş JSON yapıştırıp "JSON Yükle" diyebilirsiniz.</p>
      <textarea id="dev-json-textarea" class="dev-scene-json-textarea" spellcheck="false"></textarea>
      <div id="dev-json-status" class="dev-scene-hint" hidden></div>
      <div class="dev-scene-json-actions">
        <button id="dev-json-copy" type="button" class="dev-scene-btn is-primary">📋 Panoya Kopyala</button>
        <button id="dev-json-apply" type="button" class="dev-scene-btn">📥 Yapıştırılan JSON'u Yükle</button>
      </div>
    `;
    for (const evt of ['pointerdown', 'mousedown', 'click', 'wheel'] as const) {
      dlg.addEventListener(evt, (e) => e.stopPropagation());
    }
    document.body.appendChild(dlg);
    DialogHelpers.enhanceModal(dlg, this.platform);

    this.jsonDialog = dlg;
    this.jsonTextarea = dlg.querySelector('#dev-json-textarea') as HTMLTextAreaElement;
    this.jsonStatusEl = dlg.querySelector('#dev-json-status') as HTMLElement;

    dlg.querySelector('#dev-json-close')?.addEventListener('click', () => dlg.close());
    dlg.querySelector('#dev-json-copy')?.addEventListener('click', () => void this.copyJsonToClipboard());
    dlg.querySelector('#dev-json-apply')?.addEventListener('click', () => this.applyJsonFromTextarea());
  }

  private async copyJsonToClipboard(): Promise<void> {
    const text = this.jsonTextarea.value;
    try {
      await navigator.clipboard.writeText(text);
      this.showJsonStatus('✅ JSON panoya kopyalandı!');
    } catch {
      this.jsonTextarea.select();
      document.execCommand?.('copy');
      this.showJsonStatus('✅ JSON seçildi — Ctrl+C ile kopyalayabilirsiniz.');
    }
  }

  private applyJsonFromTextarea(): void {
    const res = this.editor.importJson(this.jsonTextarea.value);
    if (res.ok) {
      this.showJsonStatus('✅ Sahne JSON başarıyla yüklendi!');
      this.jsonDialog.close();
      this.eventBus.emit('ui:toast', { message: 'Dış sahne JSON yüklendi', tone: 'success' });
    } else {
      this.showJsonStatus(`⚠️ Hata: ${res.error ?? 'Geçersiz JSON'}`);
    }
  }

  private showJsonStatus(msg: string): void {
    this.jsonStatusEl.textContent = msg;
    this.jsonStatusEl.hidden = false;
  }

  private openJsonDialog(emptyForImport: boolean): void {
    this.jsonStatusEl.hidden = true;
    this.jsonTextarea.value = emptyForImport ? '' : this.editor.exportJson();
    DialogHelpers.openModal(this.jsonDialog, this.platform);
    if (!emptyForImport) {
      this.jsonTextarea.focus();
      this.jsonTextarea.select();
    } else {
      this.jsonTextarea.focus();
    }
  }

  private syncAll(): void {
    const active = this.editor.isActive;
    document.body.classList.toggle('is-scene-editor-active', active);
    this.toolbarEl.hidden = !active;
    this.paletteEl.hidden = !active;
    this.inspectorEl.hidden = !active;

    if (!active) return;
    this.renderToolbar();
    this.renderPalette();
    this.renderInspector();
  }

  private renderToolbar(): void {
    this.toolbarEl.innerHTML = '';

    const badge = document.createElement('span');
    badge.className = 'dev-scene-badge';
    badge.textContent = '🗺️ Dış Sahne Editörü';
    this.toolbarEl.appendChild(badge);

    // Snap selector
    const snapGroup = document.createElement('div');
    snapGroup.className = 'dev-scene-group';
    const snaps: readonly { step: EditorSnapStep; label: string }[] = [
      { step: 0, label: 'Serbest' },
      { step: 0.25, label: '0.25' },
      { step: 0.5, label: '0.50' },
    ];
    for (const s of snaps) {
      const btn = this.makeBtn(`Snap: ${s.label}`, () => this.editor.setSnapStep(s.step), {
        active: this.editor.snapStep === s.step,
      });
      snapGroup.appendChild(btn);
    }
    this.toolbarEl.appendChild(snapGroup);

    // Guides toggles
    const guideGroup = document.createElement('div');
    guideGroup.className = 'dev-scene-group';
    guideGroup.appendChild(
      this.makeBtn('Izgara', () => this.editor.setShowGrid(!this.editor.showGrid), {
        active: this.editor.showGrid,
      }),
    );
    guideGroup.appendChild(
      this.makeBtn('Büyüme Sınırları', () => this.editor.setShowExpansionBounds(!this.editor.showExpansionBounds), {
        active: this.editor.showExpansionBounds,
      }),
    );
    this.toolbarEl.appendChild(guideGroup);

    // Actions
    const actGroup = document.createElement('div');
    actGroup.className = 'dev-scene-group';
    const undoBtn = this.makeBtn('↩ Geri Al', () => this.editor.undo());
    undoBtn.disabled = !this.editor.canUndo;
    actGroup.appendChild(undoBtn);
    actGroup.appendChild(this.makeBtn('📋 JSON Kopyala', () => this.openJsonDialog(false), { primary: true }));
    actGroup.appendChild(this.makeBtn('📥 JSON Yükle', () => this.openJsonDialog(true)));
    actGroup.appendChild(
      this.makeBtn('🔄 Sıfırla', () => this.editor.resetToDefault(), { danger: true }),
    );
    actGroup.appendChild(
      this.makeBtn('✅ Kaydet & Çık (F2)', () => this.editor.setActive(false), { primary: true }),
    );
    this.toolbarEl.appendChild(actGroup);
  }

  private renderPalette(): void {
    this.paletteEl.innerHTML = '';

    const selectBtn = document.createElement('button');
    selectBtn.type = 'button';
    selectBtn.className = `dev-scene-brush-btn${this.editor.toolMode === 'select' ? ' is-active' : ''}`;
    selectBtn.textContent = '🖱️ Seç / Sürükle-Bırak';
    selectBtn.addEventListener('click', () => this.editor.setSelectMode());
    this.paletteEl.appendChild(selectBtn);

    const sections: readonly { key: 'buildings' | 'nature' | 'street' | 'paths'; title: string }[] = [
      { key: 'buildings', title: 'Binalar' },
      { key: 'nature', title: 'Doğa & Süs' },
      { key: 'street', title: 'Sokak Mobilyaları' },
      { key: 'paths', title: 'Yollar & Geçitler' },
    ];

    for (const sec of sections) {
      const heading = document.createElement('div');
      heading.className = 'dev-scene-section-title';
      heading.textContent = sec.title;
      this.paletteEl.appendChild(heading);

      const grid = document.createElement('div');
      grid.className = 'dev-scene-brush-grid';
      for (const preset of EXTERIOR_BRUSH_PRESETS.filter((p) => p.category === sec.key)) {
        const isCurrent = this.editor.toolMode === 'place' && this.editor.activeBrush?.brushId === preset.brushId;
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = `dev-scene-brush-btn${isCurrent ? ' is-active' : ''}`;
        btn.textContent = `${preset.icon} ${preset.labelTr}`;
        btn.addEventListener('click', () => this.editor.selectBrush(preset.brushId));
        grid.appendChild(btn);
      }
      this.paletteEl.appendChild(grid);
    }
  }

  private renderInspector(): void {
    this.inspectorEl.innerHTML = '';
    const resolved = this.editor.getResolvedSelectedItem();
    if (!resolved) {
      const title = document.createElement('h3');
      title.textContent = '🎛️ Özellik Denetçisi';
      const hint = document.createElement('p');
      hint.className = 'dev-scene-hint';
      hint.innerHTML =
        'Düzenlemek için haritadaki herhangi bir öğeye tıklayın veya sürükleyin.<br><br>• Boş alanı sürükle / Orta tuş: Kamera gezdir<br>• Tekerlek: Yakınlaştır / Uzaklaştır<br>• Sol menüden öğe seçip tıkla: Yeni ekle<br>• Shift: Hizalama (Snap) geçici kapalı';
      this.inspectorEl.append(title, hint);
      return;
    }

    const { item } = resolved;
    const title = document.createElement('h3');
    title.textContent = `🎛️ ${KIND_LABELS_TR[item.kind] ?? item.kind}`;
    const sub = document.createElement('div');
    sub.style.color = '#9a5b32';
    sub.textContent = `ID: ${item.id}`;
    this.inspectorEl.append(title, sub);

    // Coordinates row
    const coordRow = document.createElement('div');
    coordRow.className = 'dev-scene-field-row';
    coordRow.appendChild(
      this.makeNumberField('Sütun (col)', resolved.col, 0.25, (v) => this.editor.updateSelectedPatch({ col: v })),
    );
    coordRow.appendChild(
      this.makeNumberField('Satır (row)', resolved.row, 0.25, (v) => this.editor.updateSelectedPatch({ row: v })),
    );
    this.inspectorEl.appendChild(coordRow);

    this.inspectorEl.appendChild(
      this.makeCheckbox('Sabit Koordinat (Dükkan Büyüyünce Kaymasın)', Boolean(item.lockFixedCoords), (checked) =>
        this.editor.updateSelectedPatch({ lockFixedCoords: checked }),
      ),
    );

    this.appendTypeSpecificInspectorControls(resolved);

    // Footer action buttons
    const actions = document.createElement('div');
    actions.className = 'dev-scene-group';
    actions.style.flexWrap = 'wrap';
    actions.style.marginTop = '4px';
    actions.appendChild(this.makeBtn('↻ Döndür / Çevir (R)', () => this.editor.rotateOrFlipSelected()));
    actions.appendChild(this.makeBtn('📄 Çoğalt (D)', () => this.editor.duplicateSelected()));
    actions.appendChild(this.makeBtn('🗑️ Sil (Del)', () => this.editor.deleteSelected(), { danger: true }));
    this.inspectorEl.appendChild(actions);
  }

  private appendTypeSpecificInspectorControls(resolved: ResolvedExteriorEditorItem): void {
    const { item } = resolved;

    if (item.kind === 'shop') {
      const spriteWrap = document.createElement('div');
      spriteWrap.className = 'dev-scene-field';
      const lbl = document.createElement('label');
      lbl.textContent = 'Bina Görünümü';
      const sel = document.createElement('select');
      for (const opt of [
        { value: 'ext_shop_bakery', text: '🥐 Fırın' },
        { value: 'ext_shop_florist', text: '💐 Çiçekçi' },
        { value: 'ext_shop_bookshop', text: '📚 Kitapçı' },
      ]) {
        const o = document.createElement('option');
        o.value = opt.value;
        o.textContent = opt.text;
        o.selected = (item.spriteId ?? 'ext_shop_bakery') === opt.value;
        sel.appendChild(o);
      }
      sel.addEventListener('change', () => this.editor.updateSelectedPatch({ spriteId: sel.value }));
      spriteWrap.append(lbl, sel);
      this.inspectorEl.appendChild(spriteWrap);

      this.inspectorEl.appendChild(
        this.makeRangeField('Bina Genişliği', item.width ?? 268, 140, 400, 4, 'px', (v) =>
          this.editor.updateSelectedPatch({ width: v }),
        ),
      );
      this.inspectorEl.appendChild(
        this.makeCheckbox('Dükkana Girip Çıkan Yaya Olsun', Boolean(item.hasVisitor), (checked) =>
          this.editor.updateSelectedPatch({ hasVisitor: checked }),
        ),
      );
      return;
    }

    if (item.kind === 'walkway') {
      const dimRow = document.createElement('div');
      dimRow.className = 'dev-scene-field-row';
      dimRow.appendChild(
        this.makeNumberField('Genişlik (col)', item.widthCols ?? 3.5, 0.25, (v) =>
          this.editor.updateSelectedPatch({ widthCols: v }),
        ),
      );
      dimRow.appendChild(
        this.makeNumberField('Uzunluk (row)', item.lengthRows ?? 1.2, 0.25, (v) =>
          this.editor.updateSelectedPatch({ lengthRows: v }),
        ),
      );
      this.inspectorEl.appendChild(dimRow);

      const styleWrap = document.createElement('div');
      styleWrap.className = 'dev-scene-field';
      const lbl = document.createElement('label');
      lbl.textContent = 'Zemin Stili';
      const sel = document.createElement('select');
      (Object.keys(WALKWAY_STYLE_LABELS) as WalkwayStyle[]).forEach((styleKey) => {
        const o = document.createElement('option');
        o.value = styleKey;
        o.textContent = WALKWAY_STYLE_LABELS[styleKey];
        o.selected = (item.walkwayStyle ?? 'sidewalk') === styleKey;
        sel.appendChild(o);
      });
      sel.addEventListener('change', () =>
        this.editor.updateSelectedPatch({ walkwayStyle: sel.value as WalkwayStyle }),
      );
      styleWrap.append(lbl, sel);
      this.inspectorEl.appendChild(styleWrap);

      this.inspectorEl.appendChild(
        this.makeCheckbox('Yayalar Bu Yolda Yürüsün', Boolean(item.hasPedestrians), (checked) =>
          this.editor.updateSelectedPatch({ hasPedestrians: checked }),
        ),
      );
      return;
    }

    if (item.kind === 'crosswalk') {
      const wrap = document.createElement('div');
      wrap.className = 'dev-scene-field';
      const lbl = document.createElement('label');
      lbl.textContent = 'Yol Ekseni';
      const sel = document.createElement('select');
      for (const opt of [
        { value: 'topRightRoad', text: 'Üst Sağ Yol' },
        { value: 'topLeftRoad', text: 'Üst Sol Yol' },
      ]) {
        const o = document.createElement('option');
        o.value = opt.value;
        o.textContent = opt.text;
        o.selected = (item.crosswalkAxis ?? 'topRightRoad') === opt.value;
        sel.appendChild(o);
      }
      sel.addEventListener('change', () =>
        this.editor.updateSelectedPatch({ crosswalkAxis: sel.value as 'topRightRoad' | 'topLeftRoad' }),
      );
      wrap.append(lbl, sel);
      this.inspectorEl.appendChild(wrap);
      return;
    }

    if (item.kind === 'bench') {
      const wrap = document.createElement('div');
      wrap.className = 'dev-scene-field';
      const lbl = document.createElement('label');
      lbl.textContent = 'Yönelim';
      const sel = document.createElement('select');
      for (const opt of ['frontLeft', 'frontRight', 'backLeft'] as const) {
        const o = document.createElement('option');
        o.value = opt;
        o.textContent = opt;
        o.selected = (item.orientation ?? 'frontLeft') === opt;
        sel.appendChild(o);
      }
      sel.addEventListener('change', () =>
        this.editor.updateSelectedPatch({
          orientation: sel.value as 'frontLeft' | 'frontRight' | 'backLeft',
        }),
      );
      wrap.append(lbl, sel);
      this.inspectorEl.appendChild(wrap);
    }

    if (item.kind === 'flower_bush' || item.kind === 'flower_box') {
      const wrap = document.createElement('div');
      wrap.className = 'dev-scene-field';
      const lbl = document.createElement('label');
      lbl.textContent = 'Çiçek Rengi';
      const swatches = document.createElement('div');
      swatches.className = 'dev-scene-swatches';
      for (const hex of SWATCH_COLORS) {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = `dev-scene-swatch${(item.color ?? '#f472b6') === hex ? ' is-active' : ''}`;
        btn.style.background = hex;
        btn.addEventListener('click', () => this.editor.updateSelectedPatch({ color: hex }));
        swatches.appendChild(btn);
      }
      wrap.append(lbl, swatches);
      this.inspectorEl.appendChild(wrap);
    }

    this.inspectorEl.appendChild(
      this.makeRangeField('Ölçek (Scale)', item.scale ?? 1, 0.5, 2.0, 0.05, 'x', (v) =>
        this.editor.updateSelectedPatch({ scale: v }),
      ),
    );
  }

  private makeBtn(
    label: string,
    onClick: () => void,
    opts?: { active?: boolean; primary?: boolean; danger?: boolean },
  ): HTMLButtonElement {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'dev-scene-btn';
    if (opts?.active) btn.classList.add('is-active');
    if (opts?.primary) btn.classList.add('is-primary');
    if (opts?.danger) btn.classList.add('is-danger');
    btn.textContent = label;
    btn.addEventListener('click', onClick);
    return btn;
  }

  private makeNumberField(
    label: string,
    value: number,
    step: number,
    onCommit: (val: number) => void,
  ): HTMLElement {
    const wrap = document.createElement('div');
    wrap.className = 'dev-scene-field';
    const lbl = document.createElement('label');
    lbl.textContent = label;
    const input = document.createElement('input');
    input.type = 'number';
    input.step = String(step);
    input.value = String(value);
    input.addEventListener('change', () => {
      const n = Number(input.value);
      if (Number.isFinite(n)) onCommit(n);
    });
    wrap.append(lbl, input);
    return wrap;
  }

  private makeRangeField(
    label: string,
    value: number,
    min: number,
    max: number,
    step: number,
    unit: string,
    onCommit: (val: number) => void,
  ): HTMLElement {
    const wrap = document.createElement('div');
    wrap.className = 'dev-scene-field';
    const lbl = document.createElement('label');
    lbl.textContent = `${label}: ${value}${unit}`;
    const input = document.createElement('input');
    input.type = 'range';
    input.min = String(min);
    input.max = String(max);
    input.step = String(step);
    input.value = String(value);
    input.addEventListener('input', () => {
      lbl.textContent = `${label}: ${input.value}${unit}`;
    });
    input.addEventListener('change', () => {
      const n = Number(input.value);
      if (Number.isFinite(n)) onCommit(n);
    });
    wrap.append(lbl, input);
    return wrap;
  }

  private makeCheckbox(label: string, checked: boolean, onChange: (val: boolean) => void): HTMLElement {
    const lbl = document.createElement('label');
    lbl.className = 'dev-scene-checkbox';
    const cb = document.createElement('input');
    cb.type = 'checkbox';
    cb.checked = checked;
    cb.addEventListener('change', () => onChange(cb.checked));
    const span = document.createElement('span');
    span.textContent = label;
    lbl.append(cb, span);
    return lbl;
  }
}
