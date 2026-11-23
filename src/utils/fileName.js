// Characters Windows/macOS do not allow in file names, plus control characters
const FORBIDDEN_CHARS = /[\\/:*?"<>|]/;
const hasControlChar = (text) => [...text].some((ch) => ch.charCodeAt(0) < 32);
const INVALID = { test: (text) => FORBIDDEN_CHARS.test(text) || hasControlChar(text) };
const RESERVED = /^(con|prn|aux|nul|com[1-9]|lpt[1-9])$/i;
const KNOWN_EXTENSION = /\.(docx|doc|pdf)$/i;

// The user does not have to type an extension, and one that is typed is ignored
export function cleanFileName(name) {
  return name.trim().replace(KNOWN_EXTENSION, '').trim();
}

// Returns an error message, or an empty string if the name is fine
export function validateFileName(name) {
  const clean = cleanFileName(name);
  if (!clean) return 'Please enter a file name.';
  if (clean.length > 100) return 'The file name can be at most 100 characters.';
  if (INVALID.test(clean)) return 'The file name cannot contain \\ / : * ? " < > |';
  if (/^\.+$/.test(clean) || /[. ]$/.test(clean)) {
    return 'The file name cannot end with a dot or a space.';
  }
  if (RESERVED.test(clean)) {
    return 'That name is reserved by your operating system. Please choose another.';
  }
  return '';
}