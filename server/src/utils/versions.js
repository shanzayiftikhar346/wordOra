import DocumentVersion from '../models/DocumentVersion.js';

const MAX_VERSIONS = 50;                  // newest versions kept per document
const AUTOSAVE_GAP_MS = 10 * 60 * 1000;   // autosave makes a version at most every 10 minutes

// Keeps only the newest MAX_VERSIONS versions of a document
export async function pruneVersions(documentId) {
  const extra = await DocumentVersion.find({ document: documentId })
    .sort({ createdAt: -1 })
    .skip(MAX_VERSIONS)
    .select('_id')
    .lean();

  if (extra.length > 0) {
    await DocumentVersion.deleteMany({ _id: { $in: extra.map((v) => v._id) } });
  }
}

// Saves the current state of a document as a version.
//  - nothing is saved if the content did not change since the last version
//  - autosave versions are limited to one every 10 minutes
//    (otherwise every pause in typing would create one)
export async function snapshotDocument(doc, source) {
  const last = await DocumentVersion.findOne({ document: doc._id })
    .sort({ createdAt: -1 })
    .select('content createdAt');

  if (last && last.content === doc.content) return null;

  if (source === 'autosave' && last && Date.now() - last.createdAt.getTime() < AUTOSAVE_GAP_MS) {
    return null;
  }

  const version = await DocumentVersion.create({
    document: doc._id,
    owner: doc.owner,
    title: doc.title,
    content: doc.content,
    source,
    size: doc.content.length,
  });

  await pruneVersions(doc._id);
  return version;
}
