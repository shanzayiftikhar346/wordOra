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

function TemplateGallery({ templates, onSelect }) {
  const [browsing, setBrowsing] = useState(false);
  const [filter, setFilter] = useState('');

  const featured = templates.filter((t) => t.featured);
  const matches = templates.filter((t) =>
    t.name.toLowerCase().includes(filter.trim().toLowerCase())
  );

  const pick = (template) => {
    setBrowsing(false);
    onSelect(template);
  };

  const renderCard = (t) => (
    <button key={t.id} className="dash-template" onClick={() => pick(t)}>
      <TemplatePreview html={t.content} />
      <span>{t.name}</span>
    </button>
  );

  return (
    <section className="dash-section">
      <div className="dash-section-head">
        <h2>Start a new document</h2>
        <button className="dash-link" onClick={() => setBrowsing(true)}>
          Browse Templates
        </button>
      </div>

      <div className="dash-templates">{featured.map(renderCard)}</div>

      {browsing && (
        <Modal title="All templates" onClose={() => setBrowsing(false)} wide>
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
    </section>
  );
}

export default TemplateGallery;