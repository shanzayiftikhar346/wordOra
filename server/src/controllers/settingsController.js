import Settings from '../models/Settings.js';

// Every user has one settings record. It is created the first time it is needed.
async function getOrCreate(userId) {
  const existing = await Settings.findOne({ user: userId });
  if (existing) return existing;

  try {
    return await Settings.create({ user: userId });
  } catch (error) {
    // Two requests created it at the same moment: use the one that exists
    if (error.code === 11000) return Settings.findOne({ user: userId });
    throw error;
  }
}

// GET /api/settings
export async function getSettings(req, res) {
  const settings = await getOrCreate(req.user._id);
  res.json({ settings });
}

// PATCH /api/settings  (send only the settings that changed)
export async function updateSettings(req, res) {
  const settings = await getOrCreate(req.user._id);

  settings.set(req.body);
  await settings.save();

  res.json({ settings });
}
