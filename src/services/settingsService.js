import { apiRequest } from './apiClient';
import { getSession } from './sessionStore';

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

// Settings of the signed-in user. They live on the server and are loaded once
// after login (loadSettings), so getSettings() can stay instant.
// Guests keep their settings in this browser, as before.
let accountSettings = null;

function readGuestSettings() {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY)) || {};
    return { ...DEFAULT_SETTINGS, ...saved };
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

export function getSettings() {
  if (getSession()) return { ...DEFAULT_SETTINGS, ...(accountSettings || {}) };
  return readGuestSettings();
}

// Loads the settings of the signed-in user from the server.
// If that fails, the defaults are used until the next try.
export async function loadSettings() {
  if (!getSession()) {
    accountSettings = null;
    return getSettings();
  }

  try {
    const { settings } = await apiRequest('/settings');
    accountSettings = settings;
  } catch (error) {
    console.error('Could not load settings', error);
  }
  return getSettings();
}

// Called when someone logs out, so the next person never sees these settings
export function resetSettings() {
  accountSettings = null;
}

// Saves some settings. Resolves to all settings, or null if saving failed.
export async function saveSettings(changes) {
  if (getSession()) {
    const previous = accountSettings;
    accountSettings = { ...getSettings(), ...changes };

    try {
      const { settings } = await apiRequest('/settings', { method: 'PATCH', body: changes });
      accountSettings = settings;
      return getSettings();
    } catch (error) {
      console.error('Could not save settings', error);
      accountSettings = previous;
      return null;
    }
  }

  const next = { ...readGuestSettings(), ...changes };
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
