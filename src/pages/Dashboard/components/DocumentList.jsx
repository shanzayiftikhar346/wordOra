import { useState, useEffect } from 'react';
import { FileText, Star, Pencil, Download, Trash2, RotateCcw, FolderOpen } from 'lucide-react';
import Modal from './Modal';
import { formatDate } from '../../../utils/helpers';

const sorters = {
  modified: (a, b) => new Date(b.modifiedAt) - new Date(a.modifiedAt),
  opened: (a, b) => new Date(b.openedAt) - new Date(a.openedAt),
  created: (a, b) => new Date(b.createdAt) - new Date(a.createdAt),
  nameAsc: (a, b) => a.title.localeCompare(b.title),
  nameDesc: (a, b) => b.title.localeCompare(a.title),
};

function DocumentList({
  title,
  docs,
  mode = 'normal',
  defaultSort = 'modified',
  limit,
  emptyText,
  actions,
}) {
  const [sortKey, setSortKey] = useState(defaultSort);
  const [menuId, setMenuId] = useState(null);
  const [renaming, setRenaming] = useState(null);
  const isTrash = mode === 'trash';

  useEffect(() => {
    if (!menuId) return;
    const close = () => setMenuId(null);
    document.addEventListener('click', close);
    return () => document.removeEventListener('click', close);
  }, [menuId]);

  const sorted = [...docs].sort(sorters[sortKey]);
  const shown = limit ? sorted.slice(0, limit) : sorted;

  return (
    <section className="dash-section">
      <div className="dash-section-head">
        <h2>
          {title} <span className="dash-muted">({docs.length})</span>
        </h2>

        <div className="dash-toolbar">
          {isTrash && docs.length > 0 && (
            <button className="dash-danger-btn" onClick={actions.emptyTrash}>
              Empty Trash
            </button>
          )}
          <label className="dash-sort">
            Sort by
            <select value={sortKey} onChange={(e) => setSortKey(e.target.value)}>
              <option value="modified">Last modified</option>
              <option value="opened">Last opened</option>
              <option value="created">Date created</option>
              <option value="nameAsc">Name (A–Z)</option>
              <option value="nameDesc">Name (Z–A)</option>
            </select>
          </label>
        </div>
      </div>

      <div className="dash-list-head">
        <span>Name</span>
        <span>Type</span>
        <span>{isTrash ? 'Deleted' : 'Last modified'}</span>
        <span />
      </div>

      {shown.map((doc) => (
        <div
          key={doc.id}
          className={`dash-row ${isTrash ? 'static' : ''}`}
          onClick={(e) => {
            if (!isTrash && !e.target.closest('.dash-row-actions')) {
              actions.open(doc.id);
            }
          }}
        >
          <div className="dash-row-main">
            <span className="dash-doc-icon">
              <FileText size={18} />
            </span>
            <strong>{doc.title}</strong>
            {doc.starred && !isTrash && (
              <Star size={14} className="dash-star-mark" fill="currentColor" />
            )}
          </div>

          <span className="dash-muted">{doc.type}</span>
          <span className="dash-muted">{formatDate(doc.modifiedAt)}</span>

          <div className="dash-row-actions">
            {isTrash ? (
              <>
                <button
                  className="dash-icon-btn"
                  title="Restore"
                  onClick={() => actions.restore(doc.id)}
                >
                  <RotateCcw size={17} />
                </button>
                <button
                  className="dash-icon-btn danger"
                  title="Delete forever"
                  onClick={() => actions.deleteForever(doc.id)}
                >
                  <Trash2 size={17} />
                </button>
              </>
            ) : (
              <>
                <button
                  className={`dash-icon-btn ${doc.starred ? 'starred' : ''}`}
                  title={doc.starred ? 'Unstar' : 'Star'}
                  onClick={() => actions.star(doc.id)}
                >
                  <Star size={17} fill={doc.starred ? 'currentColor' : 'none'} />
                </button>
                <button
                  className="dash-icon-btn"
                  title="More actions"
                  onClick={(e) => {
                    e.stopPropagation();
                    setMenuId(menuId === doc.id ? null : doc.id);
                  }}
                >
                  ⋯
                </button>

                {menuId === doc.id && (
                  <div className="dash-menu">
                    <button onClick={() => actions.open(doc.id)}>
                      <FolderOpen size={15} /> Open
                    </button>
                    <button onClick={() => setRenaming({ id: doc.id, title: doc.title })}>
                      <Pencil size={15} /> Rename
                    </button>
                    <button onClick={() => actions.exportWord(doc)}>
                      <Download size={15} /> Download (.doc)
                    </button>
                    <button onClick={() => actions.exportText(doc)}>
                      <Download size={15} /> Download (.txt)
                    </button>
                    <button className="danger" onClick={() => actions.trash(doc.id)}>
                      <Trash2 size={15} /> Move to Trash
                    </button>
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      ))}

      {shown.length === 0 && <p className="dash-empty">{emptyText}</p>}

      {renaming && (
        <Modal title="Rename document" onClose={() => setRenaming(null)}>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              actions.rename(renaming.id, renaming.title);
              setRenaming(null);
            }}
          >
            <input
              className="dash-modal-input"
              value={renaming.title}
              onChange={(e) => setRenaming({ ...renaming, title: e.target.value })}
              autoFocus
            />
            <div className="dash-modal-actions">
              <button
                type="button"
                className="dash-secondary"
                onClick={() => setRenaming(null)}
              >
                Cancel
              </button>
              <button type="submit" className="dash-primary">
                Save
              </button>
            </div>
          </form>
        </Modal>
      )}
    </section>
  );
}

export default DocumentList;