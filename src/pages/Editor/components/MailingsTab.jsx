import { notify } from '../../../utils/notify';
import { useState, useEffect, useRef } from 'react';
import RibbonButton from '../ribbon/RibbonButton';
import { RibbonGroup, RibbonCol } from '../ribbon/RibbonLayout';

import FieldDialog from '../../../components/insertFeatures/FieldDialog';
import Modal, { MenuList, MenuItem, MenuSeparator } from '../../../components/tabFeatures/Modal';
import { useStore } from '../../../components/tabFeatures/featureStore';
import { download, readFileText } from '../../../components/tabFeatures/editorUtils';
import {
  mailStore,
  MERGE_TYPES,
  SAMPLE_COLUMNS,
  SAMPLE_ROWS,
  activeRecords,
  currentRecord,
  moveRecord,
  setRecipients,
  csvToRecipients,
  recipientsToCsv,
  insertTemplate,
  insertMergeFieldAtCursor,
  findColumn,
  setupMailingFeatures,
  buildMergedDelta,
  mergedPlainText,
  mailtoFor
} from '../../../components/tabFeatures/mailingFeatures';

import '../../../components/tabFeatures/tabFeatures.css';

/* ---------- Edit Recipient List ---------- */
function RecipientsDialog({ onClose }) {
  const { columns, rows } = useStore(mailStore);
  const [newCol, setNewCol] = useState('');
  const fileRef = useRef(null);

  const edit = (r, col, value) => {
    const next = rows.map((row, i) => (i === r ? { ...row, [col]: value } : row));
    setRecipients(columns, next);
  };

  const addRow = () => {
    const blank = {};
    columns.forEach((c) => { blank[c] = ''; });
    setRecipients(columns, [...rows, blank]);
  };

  const addColumn = (e) => {
    e.preventDefault();
    const name = newCol.trim();
    if (!name || columns.includes(name)) return;
    setRecipients([...columns, name], rows.map((r) => ({ ...r, [name]: '' })));
    setNewCol('');
  };

  const importCsv = async (e) => {
    const file = e.target.files[0];
    e.target.value = '';
    if (!file) return;
    try {
      const parsed = csvToRecipients(await readFileText(file));
      if (!parsed) {
        notify('The file needs a header row and at least one record.');
        return;
      }
      setRecipients(parsed.columns, parsed.rows);
    } catch (err) {
      notify(err.message);
    }
  };

  return (
    <Modal
      title="Edit Recipient List"
      width={760}
      onClose={onClose}
      buttons={(
        <>
          <button type="button" onClick={() => fileRef.current.click()}>Import CSV…</button>
          <button
            type="button"
            disabled={!rows.length}
            onClick={() => download('recipients.csv', recipientsToCsv(columns, rows), 'text/csv')}
          >
            Export CSV
          </button>
          <button type="button" className="dialog-primary" onClick={onClose}>OK</button>
        </>
      )}
    >
      <input ref={fileRef} type="file" accept=".csv,text/csv" style={{ display: 'none' }} onChange={importCsv} />

      <div className="wo-table-scroll">
        <table className="wo-data-table">
          <thead>
            <tr>
              <th>#</th>
              {columns.map((c) => <th key={c}>{c}</th>)}
              <th />
            </tr>
          </thead>
          <tbody>
            {rows.length === 0 && (
              <tr><td colSpan={columns.length + 2} className="wo-empty">No recipients yet. Add a row or import a CSV file.</td></tr>
            )}
            {rows.map((row, r) => (
              <tr key={r}>
                <td>{r + 1}</td>
                {columns.map((c) => (
                  <td key={c}>
                    <input value={row[c] ?? ''} onChange={(e) => edit(r, c, e.target.value)} />
                  </td>
                ))}
                <td>
                  <button
                    type="button"
                    className="wo-link-btn"
                    onClick={() => setRecipients(columns, rows.filter((_, i) => i !== r))}
                  >
                    Delete
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="wo-research-actions">
        <button type="button" className="wo-small-primary" onClick={addRow}>Add Row</button>
        <form className="wo-inline-form" onSubmit={addColumn}>
          <input value={newCol} onChange={(e) => setNewCol(e.target.value)} placeholder="New column name" />
          <button type="submit" className="wo-small-primary">Add Column</button>
        </form>
      </div>
    </Modal>
  );
}

/* ---------- Rules ---------- */
function RulesDialog({ onClose }) {
  const { columns, rule } = useStore(mailStore);
  const [field, setField] = useState(rule.field);
  const [cond, setCond] = useState(rule.cond);
  const [value, setValue] = useState(rule.value);

  return (
    <Modal
      title="Rules: Skip Records"
      width={480}
      onClose={onClose}
      buttons={(
        <>
          <button
            type="button"
            className="dialog-primary"
            onClick={() => {
              mailStore.set({ rule: { field, cond, value }, index: 0 });
              onClose();
            }}
          >
            OK
          </button>
          <button type="button" onClick={onClose}>Cancel</button>
        </>
      )}
    >
      <label className="link-field">
        <span>Skip a record when this field…</span>
        <select value={field} onChange={(e) => setField(e.target.value)}>
          <option value="">(no rule)</option>
          {columns.map((c) => <option key={c} value={c}>{c}</option>)}
        </select>
      </label>
      <label className="link-field">
        <span>…is</span>
        <select value={cond} onChange={(e) => setCond(e.target.value)} disabled={!field}>
          <option value="empty">Empty</option>
          <option value="equals">Equal to</option>
        </select>
      </label>
      {cond === 'equals' && (
        <label className="link-field">
          <span>Value</span>
          <input value={value} onChange={(e) => setValue(e.target.value)} disabled={!field} />
        </label>
      )}
    </Modal>
  );
}

function MailingsTab({ quill }) {
  const state = useStore(mailStore);
  const [dialog, setDialog] = useState(null);
  const csvRef = useRef(null);

  useEffect(() => {
    if (quill) setupMailingFeatures(quill);
  }, [quill]);

  const hold = () => { if (quill) quill.getSelection(true); };

  const records = activeRecords(state);
  const position = records.length ? Math.min(state.index, records.length - 1) + 1 : 0;

  /* ----- Create: envelope / labels ----- */

  const addEnvelope = ({ returnAddress, delivery }) => {
    setDialog(null);
    if (!quill) return;
    let idx = 0;
    if (returnAddress.trim()) {
      const end = insertTemplate(quill, idx, returnAddress.trim() + '\n');
      quill.formatText(idx, end - idx, { size: '10pt' }, 'user');
      idx = end;
    }
    idx = insertTemplate(quill, idx, '\n\n\n\n');
    const start = idx;
    idx = insertTemplate(quill, idx, delivery.trim() + '\n');
    quill.formatLine(start, idx - start, 'indent', 5, 'user');
    quill.insertEmbed(idx, 'pageBreak', true, 'user');
    quill.setSelection(0, 0, 'silent');
    quill.focus();
  };

  const addLabels = ({ address, count }) => {
    setDialog(null);
    if (!quill) return;
    const r = quill.getSelection(true);
    let idx = r.index;
    const n = Number(count);
    for (let i = 0; i < n; i++) {
      idx = insertTemplate(quill, idx, address.trim() + '\n\n');
    }
    quill.focus();
  };

  /* ----- Start mail merge / recipients ----- */

  const chooseType = (type) => {
    mailStore.set({ mergeType: type });
    if (type === 'envelopes') { hold(); setDialog('envelope'); }
    else if (type === 'labels') { hold(); setDialog('labels'); }
    else if (type === 'normal') mailStore.set({ preview: false });
  };

  const importList = async (e) => {
    const file = e.target.files[0];
    e.target.value = '';
    if (!file) return;
    try {
      const parsed = csvToRecipients(await readFileText(file));
      if (!parsed) {
        notify('The file needs a header row and at least one record.');
        return;
      }
      setRecipients(parsed.columns, parsed.rows);
    } catch (err) {
      notify(err.message);
    }
  };

  /* ----- Write & insert fields ----- */

  const insertAddressBlock = () => {
    if (!quill) return;
    const cols = state.columns;
    const first = findColumn(cols, 'firstname', 'first', 'givenname');
    const last = findColumn(cols, 'lastname', 'last', 'surname', 'familyname');
    const address = findColumn(cols, 'address', 'street', 'address1');
    const city = findColumn(cols, 'city', 'town');
    const lines = [
      [first, last].filter(Boolean).map((c) => `«${c}»`).join(' '),
      address ? `«${address}»` : '',
      city ? `«${city}»` : ''
    ].filter(Boolean);
    if (!lines.length) {
      notify('The recipient list has no name or address columns. Use Insert Merge Field instead.');
      return;
    }
    const r = quill.getSelection(true);
    insertTemplate(quill, r.index, lines.join('\n') + '\n');
    quill.focus();
  };

  const insertGreeting = (salutation) => {
    if (!quill) return;
    const first = findColumn(state.columns, 'firstname', 'first', 'givenname') || state.columns[0];
    const r = quill.getSelection(true);
    insertTemplate(quill, r.index, `${salutation} «${first}»,\n`);
    quill.focus();
  };

  /* ----- Finish ----- */

  const noRecords = () => {
    notify('There are no recipients to merge. Choose Select Recipients first.');
  };

  const finishInDocument = () => {
    if (!quill) return;
    if (!records.length) return noRecords();
    if (!quill.root.querySelector('.wo-mergefield')) {
      notify('The document has no merge fields. Use Insert Merge Field first.');
      return;
    }
    const { delta, count } = buildMergedDelta(quill, state.mergeType);
    if (!window.confirm(
      `Replace this document with ${count} merged ${count === 1 ? 'copy' : 'copies'}? You can undo this with Ctrl+Z.`
    )) return;
    mailStore.set({ preview: false });
    quill.setContents(delta, 'user');
  };

  const finishDownload = () => {
    if (!quill) return;
    if (!records.length) return noRecords();
    download('merged-document.txt', mergedPlainText(quill, state.mergeType));
  };

  const finishEmail = () => {
    if (!quill) return;
    const rec = currentRecord(state);
    if (!rec) return noRecords();
    window.location.href = mailtoFor(quill, rec, state.columns);
  };

  return (
    <>
      <RibbonGroup title="Create">
        <RibbonButton
          size="big"
          icon="envelope"
          label="Envelopes"
          tip="Add an envelope page at the start of the document"
          onClick={() => { hold(); setDialog('envelope'); }}
        />
        <RibbonButton
          size="big"
          icon="labels"
          label="Labels"
          tip="Add address labels"
          onClick={() => { hold(); setDialog('labels'); }}
        />
      </RibbonGroup>

      <RibbonGroup title="Start Mail Merge">
        <RibbonButton
          size="big"
          icon="mailmerge"
          label="Start Mail Merge"
          tip={`Document type: ${MERGE_TYPES[state.mergeType]}`}
          popup={(close) => (
            <MenuList>
              {Object.entries(MERGE_TYPES).map(([id, label]) => (
                <MenuItem
                  key={id}
                  active={state.mergeType === id}
                  onClick={() => { chooseType(id); close(); }}
                >
                  {label}
                </MenuItem>
              ))}
            </MenuList>
          )}
        />
        <RibbonCol>
          <RibbonButton
            showLabel
            wide
            icon="users"
            label="Select Recipients"
            tip="Choose who the merge is for"
            popup={(close) => (
              <MenuList>
                <MenuItem onClick={() => { close(); setDialog('recipients'); }}>Type a New List…</MenuItem>
                <MenuItem onClick={() => { close(); csvRef.current.click(); }}>Use an Existing List (CSV)…</MenuItem>
                <MenuItem
                  onClick={() => { setRecipients(SAMPLE_COLUMNS, SAMPLE_ROWS); close(); }}
                >
                  Use a Sample List
                </MenuItem>
              </MenuList>
            )}
          />
          <RibbonButton
            showLabel
            wide
            icon="editlist"
            label="Edit Recipient List"
            tip="Add, change or remove recipients"
            onClick={() => setDialog('recipients')}
          />
        </RibbonCol>
      </RibbonGroup>

      <RibbonGroup title="Write & Insert Fields">
        <RibbonButton
          size="big"
          icon="mergefield"
          label="Insert Merge Field"
          tip="Insert a field from the recipient list"
          popup={(close) => (
            <MenuList>
              {state.columns.map((c) => (
                <MenuItem
                  key={c}
                  onClick={() => { if (quill) insertMergeFieldAtCursor(quill, c); close(); }}
                >
                  {c}
                </MenuItem>
              ))}
            </MenuList>
          )}
        />
        <RibbonCol>
          <RibbonButton
            showLabel
            wide
            icon="addressblock"
            label="Address Block"
            tip="Insert name and address fields"
            onClick={insertAddressBlock}
          />
          <RibbonButton
            showLabel
            wide
            icon="greeting"
            label="Greeting Line"
            tip="Insert a greeting with the first name"
            popup={(close) => (
              <MenuList>
                {['Dear', 'Hello', 'Hi', 'To'].map((s) => (
                  <MenuItem key={s} onClick={() => { insertGreeting(s); close(); }}>{s} «First Name»,</MenuItem>
                ))}
              </MenuList>
            )}
          />
          <RibbonButton
            showLabel
            wide
            icon="rules"
            label="Rules"
            tip="Skip some records"
            onClick={() => setDialog('rules')}
          />
        </RibbonCol>
      </RibbonGroup>

      <RibbonGroup title="Preview Results">
        <RibbonButton
          size="big"
          icon="eye"
          label="Preview Results"
          tip="Show the recipient's data in place of the fields"
          active={state.preview}
          onClick={() => {
            if (!state.preview && !records.length) return noRecords();
            mailStore.set({ preview: !state.preview });
          }}
        />
        <RibbonCol>
          <RibbonButton
            showLabel
            wide
            icon="chevleft"
            label="Previous Record"
            onClick={() => { if (!moveRecord(-1)) noRecords(); }}
          />
          <RibbonButton
            showLabel
            wide
            icon="chevright"
            label="Next Record"
            onClick={() => { if (!moveRecord(1)) noRecords(); }}
          />
          <RibbonButton
            showLabel
            wide
            icon="search"
            label="Find Recipient"
            onClick={() => setDialog('find')}
          />
        </RibbonCol>
        <div className="wo-record-info" title="Current record">
          {records.length ? `Record ${position} of ${records.length}` : 'No recipients'}
        </div>
      </RibbonGroup>

      <RibbonGroup title="Finish">
        <RibbonButton
          size="big"
          icon="finish"
          label="Finish & Merge"
          tip="Create the merged documents"
          popup={(close) => (
            <MenuList>
              <MenuItem onClick={() => { close(); finishInDocument(); }}>Merge into this document…</MenuItem>
              <MenuItem onClick={() => { close(); finishDownload(); }}>Download as text file</MenuItem>
              <MenuSeparator />
              <MenuItem onClick={() => { close(); finishEmail(); }}>E-mail current record…</MenuItem>
            </MenuList>
          )}
        />
      </RibbonGroup>

      <input ref={csvRef} type="file" accept=".csv,text/csv" style={{ display: 'none' }} onChange={importList} />

      {/* ---------------- dialogs ---------------- */}

      {dialog === 'recipients' && <RecipientsDialog onClose={() => setDialog(null)} />}
      {dialog === 'rules' && <RulesDialog onClose={() => setDialog(null)} />}

      {dialog === 'find' && (
        <FieldDialog
          title="Find Recipient"
          fields={[{ name: 'text', label: 'Find text in any field', placeholder: 'e.g. Khan' }]}
          validate={({ text }) => {
            if (!text.trim()) return 'Type some text first.';
            const q = text.trim().toLowerCase();
            const hit = records.some((rec) => Object.values(rec).some((v) => String(v).toLowerCase().includes(q)));
            return hit ? '' : 'No recipient matches.';
          }}
          submitLabel="Find"
          onSubmit={({ text }) => {
            const q = text.trim().toLowerCase();
            const matches = (rec) => Object.values(rec).some((v) => String(v).toLowerCase().includes(q));
            // look after the current record first, then from the start
            let i = records.findIndex((rec, n) => n > state.index && matches(rec));
            if (i === -1) i = records.findIndex(matches);
            if (i !== -1) mailStore.set({ index: i, preview: true });
            setDialog(null);
          }}
          onClose={() => setDialog(null)}
        />
      )}

      {dialog === 'envelope' && (
        <FieldDialog
          title="Envelope"
          fields={[
            { name: 'delivery', label: 'Delivery address (you can use «First Name» style fields)', type: 'textarea', value: '' },
            { name: 'returnAddress', label: 'Return address', type: 'textarea', value: '' }
          ]}
          validate={({ delivery }) => (delivery.trim() ? '' : 'Type the delivery address first.')}
          submitLabel="Add to Document"
          onSubmit={addEnvelope}
          onClose={() => setDialog(null)}
        />
      )}

      {dialog === 'labels' && (
        <FieldDialog
          title="Labels"
          fields={[
            { name: 'address', label: 'Address (you can use «First Name» style fields)', type: 'textarea', value: '' },
            { name: 'count', label: 'Number of labels (1 to 60)', value: '1' }
          ]}
          validate={({ address, count }) => {
            if (!address.trim()) return 'Type the address first.';
            const n = Number(count);
            return Number.isInteger(n) && n >= 1 && n <= 60 ? '' : 'The number of labels must be from 1 to 60.';
          }}
          submitLabel="Add to Document"
          onSubmit={addLabels}
          onClose={() => setDialog(null)}
        />
      )}
    </>
  );
}

export default MailingsTab;
