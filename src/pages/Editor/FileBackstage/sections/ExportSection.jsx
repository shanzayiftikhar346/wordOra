import { useState } from 'react';
import { Download } from 'lucide-react';
import { getSettings } from '../../../../services/settingsService';
import { exportAsWord, exportAsHtml, exportAsText } from '../../../../utils/exportDocument';
import { buildPrintHtml, printHtml } from '../../../../utils/printDocument';

const FORMATS = [
  {
    id: 'pdf',
    title: 'PDF',
    ext: '.pdf',
    text: 'Opens your browser\'s print dialog. Choose "Save as PDF" as the destination. Formatting is kept.',
    button: 'Create PDF',
  },
  {
    id: 'doc',
    title: 'Word document',
    ext: '.doc',
    text: 'Opens in Microsoft Word with headings, lists, bold and alignment kept. A .docx file is not available yet.',
    button: 'Download',
  },
  {
    id: 'html',
    title: 'Web page',
    ext: '.html',
    text: 'A page you can open in any browser.',
    button: 'Download',
  },
  {
    id: 'txt',
    title: 'Plain text',
    ext: '.txt',
    text: 'The words only, without formatting.',
    button: 'Download',
  },
];

function ExportSection({ doc, getContent }) {
  const [message, setMessage] = useState(null);

  if (!doc) {
    return (
      <div className="fb-panel">
        <h1 className="fb-title">Export</h1>
        <p className="fb-muted">No document is open.</p>
      </div>
    );
  }

  const run = (format) => {
    const current = { ...doc, content: getContent ? getContent() : doc.content };
    try {
      if (format.id === 'pdf') {
        const { printPaper, printOrientation } = getSettings();
        printHtml(
          buildPrintHtml(current.content, {
            paper: printPaper,
            orientation: printOrientation,
            title: doc.title,
          })
        );
      } else if (format.id === 'doc') {
        exportAsWord(current);
      } else if (format.id === 'html') {
        exportAsHtml(current);
      } else {
        exportAsText(current);
      }
      setMessage({
        type: 'success',
        text:
          format.id === 'pdf'
            ? 'The print dialog is open. Choose "Save as PDF".'
            : `Your ${format.ext} file was created.`,
      });
    } catch {
      setMessage({ type: 'error', text: 'Could not export the document. Please try again.' });
    }
  };

  return (
    <div className="fb-panel">
      <h1 className="fb-title">Export</h1>

      {message && (
        <p
          className={message.type === 'error' ? 'fb-error' : 'fb-success'}
          role={message.type === 'error' ? 'alert' : undefined}
        >
          {message.text}
        </p>
      )}

      <div className="fb-format-grid">
        {FORMATS.map((format) => (
          <div key={format.id} className="fb-format">
            <div>
              <h3>
                {format.title} <span className="fb-muted">({format.ext})</span>
              </h3>
              <p>{format.text}</p>
            </div>
            <button className="fb-button fb-with-icon" onClick={() => run(format)}>
              <Download size={16} /> {format.button}
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}

export default ExportSection;