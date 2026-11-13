import { FileText, Star } from 'lucide-react';
import { formatDate } from '../../../utils/helpers';

export function TemplateCard({ template, onSelect }) {
  return (
    <button className="fb-template" onClick={() => onSelect(template)}>
      <div className="fb-preview">
        <div
          className="fb-preview-page"
          dangerouslySetInnerHTML={{ __html: template.content }}
        />
      </div>
      <span>{template.name}</span>
    </button>
  );
}

export function DocRow({ doc, onOpen }) {
  return (
    <button className="fb-row" onClick={() => onOpen(doc.id)}>
      <span className="fb-row-icon">
        <FileText size={20} />
      </span>
      <span className="fb-row-text">
        <strong>{doc.title}</strong>
        <small>My Documents</small>
      </span>
      {doc.starred ? (
        <Star size={14} className="fb-star" fill="currentColor" />
      ) : (
        <span />
      )}
      <span className="fb-row-date">{formatDate(doc.modifiedAt)}</span>
    </button>
  );
}