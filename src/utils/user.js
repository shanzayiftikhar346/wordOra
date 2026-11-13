// Temporary: reads the local display name until real login exists
export function getCurrentUser() {
  try {
    return JSON.parse(localStorage.getItem('wordora_user')) || { name: 'Shanzay' };
  } catch {
    return { name: 'Shanzay' };
  }
}