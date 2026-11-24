import { notify } from '../../../../utils/notify';
import { useState } from 'react';
import { ArrowRight } from 'lucide-react';
import { templates } from '../../../Dashboard/data/templates';
import { documentStore } from '../../../../services/documentStore';
import { TemplateCard, DocRow } from '../parts';
import { useDocumentList } from '../useDocumentList';

const HOME_IDS = ['blank', 'welcome', 'single-spaced', 'calendar', 'toc'];

function HomeSection({ leaveTo, onMoreTemplates }) {
  const [tab, setTab] = useState('recent');

  const { docs: allDocs, status, error: loadError, reload } = useDocumentList();

  const docs = allDocs.filter((d) => !d.trashed);
  const lastActive = (d) => Math.max(new Date(d.openedAt), new Date(d.modifiedAt));
  const recent = [...docs].sort((a, b) => lastActive(b) - lastActive(a)).slice(0, 10);
  const favorites = docs.filter((d) => d.starred);
  const shown = tab === 'recent' ? recent : favorites;

  const homeTemplates = HOME_IDS.map((id) => templates.find((t) => t.id === id)).filter(Boolean);

  const create = async (template) => {
    try {
      const created = await documentStore.create(template);
      leaveTo(() => `/editor/${created.id}`);
    } catch (error) {
      notify((error && error.message) || 'Could not create the document.');
    }
  };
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
        {status === 'error' && (
          <div className="fb-banner error" role="alert">
            <span>{loadError}</span>
            <button className="fb-button" onClick={reload}>
              Retry
            </button>
          </div>
        )}
        {shown.length === 0 && status === 'loading' && (
          <p className="fb-empty" role="status">Loading your documents…</p>
        )}
        {shown.length === 0 && status === 'ready' && (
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