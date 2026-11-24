import { notify } from '../../../../utils/notify';
import { templates } from '../../../Dashboard/data/templates';
import { spreadsheetTemplates } from '../../../Dashboard/data/spreadsheetTemplates';
import { documentStore } from '../../../../services/documentStore';
import { TemplateCard } from '../parts';

function NewSection({ leaveTo }) {
  const create = async (template) => {
    try {
      const created = await documentStore.create(template);
      leaveTo(() => `/editor/${created.id}`);
    } catch (error) {
      notify((error && error.message) || 'Could not create the document.');
    }
  };
  const blank = templates.find((t) => t.id === 'blank');
  const others = templates.filter((t) => t.id !== 'blank');

  return (
    <div className="fb-panel">
      <h1 className="fb-title">New</h1>

      <h2 className="fb-subtitle">Documents</h2>
      <div className="fb-template-grid">
        {[blank, ...others].map((t) => (
          <TemplateCard key={t.id} template={t} onSelect={create} />
        ))}
      </div>

      <h2 className="fb-subtitle">Spreadsheets</h2>
      <div className="fb-template-grid">
        {spreadsheetTemplates.map((t) => (
          <TemplateCard key={t.id} template={t} onSelect={create} />
        ))}
      </div>
    </div>
  );
}

export default NewSection;