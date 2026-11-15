const KEY = 'wordora_settings_v1';

export const FONT_OPTIONS = [
  { id: 'arial', label: 'Arial', css: 'Arial, sans-serif' },
  { id: 'times-new-roman', label: 'Times New Roman', css: "'Times New Roman', serif" },
  { id: 'georgia', label: 'Georgia', css: 'Georgia, serif' },
  { id: 'verdana', label: 'Verdana', css: 'Verdana, sans-serif' },
];

export const SIZE_OPTIONS = [
  '8pt', '9pt', '10pt', '11pt', '12pt', '14pt',
  '16pt', '18pt', '20pt', '24pt', '28pt', '36pt',
];

export const SORT_OPTIONS = [
  { id: 'modified', label: 'Last modified' },
  { id: 'opened', label: 'Last opened' },
  { id: 'created', label: 'Date created' },
  { id: 'nameAsc', label: 'Name (A–Z)' },
  { id: 'nameDesc', label: 'Name (Z–A)' },
];

// An empty font or size means "use the editor's own default"
export const DEFAULT_SETTINGS = {
  autoSave: true,
  defaultSort: 'modified',
  editorFont: '',
  editorFontSize: '',
  showTips: true,
  printPaper: 'A4',
  printOrientation: 'portrait',
};

export function getSettings() {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY)) || {};
    return { ...DEFAULT_SETTINGS, ...saved };
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

export function saveSettings(changes) {
  const next = { ...getSettings(), ...changes };
  try {
    localStorage.setItem(KEY, JSON.stringify(next));
    return next;
  } catch (error) {
    console.error('Could not save settings', error);
    return null;
  }
}

// Applies the default font and size to the Quill editor
export function applyEditorDefaults(quill) {
  const { editorFont, editorFontSize } = getSettings();
  const font = FONT_OPTIONS.find((f) => f.id === editorFont);
  quill.root.style.fontFamily = font ? font.css : '';
  quill.root.style.fontSize = editorFontSize || '';
}