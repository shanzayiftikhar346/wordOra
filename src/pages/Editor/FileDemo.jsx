import { useState } from 'react';
import { listDocs } from '../../services/documentService';
import FileBackstage from './FileBackstage/FileBackstage';

function FileDemo() {
  const [open, setOpen] = useState(true);
  const [text, setText] = useState('Type here. This box pretends to be the editor.');
  const [dirty, setDirty] = useState(false);
  const doc = listDocs().find((d) => !d.trashed) || null;

  return (
    <div style={{ padding: 24 }}>
      <button onClick={() => setOpen(true)}>File</button>
      <p>Demo page: the real editor will replace this box.</p>
      <textarea
        rows={8}
        style={{ width: '100%' }}
        value={text}
        onChange={(e) => {
          setText(e.target.value);
          setDirty(true);
        }}
      />

      {open && (
        <FileBackstage
          doc={doc}
          getContent={() => `<p>${text.replace(/</g, '&lt;')}</p>`}
          isDirty={dirty}
          onBack={() => setOpen(false)}
        />
      )}
    </div>
  );
}

export default FileDemo;