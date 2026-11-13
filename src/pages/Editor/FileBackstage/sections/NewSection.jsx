import { templates } from '../../../Dashboard/data/templates';
import { createDoc } from '../../../../services/documentService';
import { TemplateCard } from '../parts';

function NewSection({ leaveTo }) {
  const create = (template) => leaveTo(() => `/editor/${createDoc(template).id}`);
  const blank = templates.find((t) => t.id === 'blank');
  const others = templates.filter((t) => t.id !== 'blank');

  return (
    <div className="fb-panel">
      <h1 className="fb-title">New</h1>

      <div className="fb-template-grid">
        {[blank, ...others].map((t) => (
          <TemplateCard key={t.id} template={t} onSelect={create} />
        ))}
      </div>
    </div>
  );
}

export default NewSection;