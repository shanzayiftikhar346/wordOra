import { useState } from 'react';
import { ArrowRight } from 'lucide-react';
import { templates } from '../../../Dashboard/data/templates';
import { listDocs, createDoc } from '../../../../services/documentService';
import { TemplateCard, DocRow } from '../parts';

const HOME_IDS = ['blank', 'welcome', 'single-spaced', 'calendar', 'toc'];

function HomeSection({ leaveTo, onMoreTemplates }) {
  const [tab, setTab] = useState('recent');

  const docs = listDocs().filter((d) => !d.trashed);
  const lastActive = (d) => Math.max(new Date(d.openedAt), new Date(d.modifiedAt));
  const recent = [...docs].sort((a, b) => lastActive(b) - lastActive(a)).slice(0, 10);
  const favorites = docs.filter((d) => d.starred);
  const shown = tab === 'recent' ? recent : favorites;

  const homeTemplates = HOME_IDS.map((id) => templates.find((t) => t.id === id)).filter(Boolean);

  const create = (template) => leaveTo(() => `/editor/${createDoc(template).id}`);
  const open = (id) => leaveTo(() => `/editor/${id}`);

  return (
    <div className="fb-panel">
      <h1 className="fb-title">New</h1>

      <div className="fb-templates">
        {homeTemplates.map((t) => (
          <TemplateCard key={t.id} template={t} onSelect={create} />
        ))}
      </div>

      <div className="fb-more-row">
        <button className="fb-more" onClick={onMoreTemplates}>
          More templates <ArrowRight size={16} />
        </button>
      </div>

      <div className="fb-tabs">
        <button
          className={`fb-tab ${tab === 'recent' ? 'active' : ''}`}
          onClick={() => setTab('recent')}
        >
          Recent
        </button>
        <button
          className={`fb-tab ${tab === 'favorites' ? 'active' : ''}`}
          onClick={() => setTab('favorites')}
        >
          Favorites
        </button>
      </div>

      <div className="fb-list-head">
        <span />
        <span>Name</span>
        <span />
        <span>Date modified</span>
      </div>

      <div className="fb-list">
        {shown.map((doc) => (
          <DocRow key={doc.id} doc={doc} onOpen={open} />
        ))}
        {shown.length === 0 && (
          <p className="fb-empty">
            {tab === 'recent'
              ? 'No recent documents yet. Pick a template above to create one.'
              : 'No favorites yet. Star a document on the dashboard to see it here.'}
          </p>
        )}
      </div>
    </div>
  );
}

export default HomeSection;