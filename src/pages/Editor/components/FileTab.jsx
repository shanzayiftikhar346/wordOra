import { FolderOpen, Save, Download } from 'lucide-react';

function FileTab() {
  return (
    <div className="ribbon-group">
      <div className="ribbon-controls">
        <button><FolderOpen size={19} /><span>Open</span></button>
        <button><Save size={19} /><span>Save</span></button>
        <button><Download size={19} /><span>Download</span></button>
      </div>
      <span className="ribbon-group-label">Document</span>
    </div>
  );
}

export default FileTab;