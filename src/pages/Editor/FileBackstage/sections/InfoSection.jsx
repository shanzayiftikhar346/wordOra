import { htmlToText, countWords } from '../../../../utils/helpers';
import { getSession } from '../../../../services/authService';

const fmt = (iso) => new Date(iso).toLocaleString();

function InfoSection({ doc, getContent }) {
  if (!doc) {
    return (
      <div className="fb-panel">
        <h1 className="fb-title">Info</h1>
        <p className="fb-muted">No document is open.</p>
      </div>
    );
  }

  const html = getContent ? getContent() : doc.content;
  const text = htmlToText(html);
  const sizeKb = (new Blob([html]).size / 1024).toFixed(1);

  const session = getSession();
  const owner = session
    ? session.fullName || session.username || 'Signed-in user'
    : 'Not signed in';

  const rows = [
    ['Document name', doc.title],
    ['File type', 'WordOra document'],
    ['Category', doc.type],
    ['Created', fmt(doc.createdAt)],
    ['Last modified', fmt(doc.modifiedAt)],
    ['Last opened', fmt(doc.openedAt)],
    ['Owner', owner],
    ['Document ID', doc.id],
    ['Words', countWords(text)],
    ['Characters', text.length],
    ['Size', `${sizeKb} KB`],
  ];

  return (
    <div className="fb-panel">
      <h1 className="fb-title">Info</h1>
      <dl className="fb-info">
        {rows.map(([label, value]) => (
          <div key={label} className="fb-info-row">
            <dt>{label}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

export default InfoSection;