import { useState } from 'react';
import Modal from './Modal';

function TemplatePreview({ html }) {
  return (
    <div className="dash-preview">
      <div
        className="dash-preview-page"
        dangerouslySetInnerHTML={{ __html: html }}
      />
    </div>
  );
}

function TemplateGallery({ templates, spreadsheetTemplates = [], onSelect }) {
  const [browsing, setBrowsing] = useState(null); // null, 'documents' or 'spreadsheets'
  const [filter, setFilter] = useState('');

  const list = browsing === 'spreadsheets' ? spreadsheetTemplates : templates;
  const featured = templates.filter((t) => t.featured);
  const featuredSheets = spreadsheetTemplates.filter((t) => t.featured);
  const matches = list.filter((t) =>
    t.name.toLowerCase().includes(filter.trim().toLowerCase())
  );

  const open = (kind) => {
    setFilter('');
    setBrowsing(kind);
  };

  const pick = (template) => {
    setBrowsing(null);
    onSelect(template);
  };

  const renderCard = (t) => (
    <button key={t.id} className="dash-template" onClick={() => pick(t)}>
      <TemplatePreview html={t.content} />
      <span>{t.name}</span>
    </button>
  );

  return (
    <>
      <section className="dash-section">
        <div className="dash-section-head">
          <h2>Start a new document</h2>
          <button className="dash-link" onClick={() => open('documents')}>
            Browse Templates
          </button>
        </div>

        <div className="dash-templates">{featured.map(renderCard)}</div>
      </section>

      {spreadsheetTemplates.length > 0 && (
        <section className="dash-section">
          <div className="dash-section-head">
            <h2>Start a new spreadsheet</h2>
            <button className="dash-link" onClick={() => open('spreadsheets')}>
              Browse Spreadsheet Templates
            </button>
          </div>

          <div className="dash-templates">{featuredSheets.map(renderCard)}</div>
        </section>
      )}

      {browsing && (
        <Modal
          title={browsing === 'spreadsheets' ? 'Spreadsheet templates' : 'All templates'}
          onClose={() => setBrowsing(null)}
          wide
        >
          <input
            className="dash-modal-input"
            placeholder="Search templates"
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
            autoFocus
          />
          <div className="dash-template-grid">{matches.map(renderCard)}</div>
          {matches.length === 0 && <p className="dash-empty">No templates match.</p>}
        </Modal>
      )}
    </>
  );
}

export default TemplateGallery;
