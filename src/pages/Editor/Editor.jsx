import { useEffect } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { getDoc, touchDoc } from '../../services/documentService';

function Editor() {
  const { id } = useParams();
  const navigate = useNavigate();
  const doc = getDoc(id);

  useEffect(() => {
    touchDoc(id);
  }, [id]);

  if (!doc) {
    return (
      <div style={{ padding: 32 }}>
        <p>Document not found.</p>
        <button onClick={() => navigate('/dashboard')}>Back to dashboard</button>
      </div>
    );
  }

  return (
    <div style={{ padding: 24 }}>
      <button onClick={() => navigate('/dashboard')}>← Back to dashboard</button>
      <h2>{doc.title}</h2>
      <p>The editor will be built here. This is a preview of the document:</p>
      <div
        style={{ background: '#fff', border: '1px solid #ddd', padding: 40, maxWidth: 700 }}
        dangerouslySetInnerHTML={{ __html: doc.content }}
      />
    </div>
  );
}

export default Editor;