import { useState, useRef, useEffect } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import Quill from 'quill';
import 'quill/dist/quill.snow.css';

import {
  Save,
  Undo2,
  Redo2,
  Search,
  Cloud,
  CloudOff,
  Share2,
  Printer,
  Settings,
  Minus,
  Plus,
  Square,
  Copy,
  X,
  UserRound,
  LogIn,
  UserPlus
} from 'lucide-react';

import HomeTab from './components/HomeTab';
import FindReplaceDialog from './components/FindReplaceDialog';
import NavigationPane from './components/NavigationPane';
import InsertTab from './components/InsertTab';
import LayoutTab from './components/LayoutTab';
import ReferencesTab from './components/ReferencesTab';
import ReviewTab from './components/ReviewTab';
import ViewTab from './components/ViewTab';
import FileTab from './components/FileTab';
// WordOra File backstage
import FileBackstage from './FileBackstage/FileBackstage';
import { getDoc, createDoc, updateDoc, touchDoc } from '../../services/documentService';
import { cleanQuillHtml } from '../../utils/quillHtml';
import { templates } from '../Dashboard/data/templates';
import { getSettings, applyEditorDefaults } from '../../services/settingsService';

import './Editor.css';

// Allowed fonts (class based, so names with spaces work)
const Font = Quill.import('formats/font');
Font.whitelist = ['arial', 'times-new-roman', 'georgia', 'verdana'];
Quill.register(Font, true);

// Allowed font sizes (must match FONT_SIZES in HomeTab.jsx)
const Size = Quill.import('attributors/style/size');
Size.whitelist = ['8pt', '9pt', '10pt', '11pt', '12pt', '14pt', '16pt', '18pt',
  '20pt', '24pt', '28pt', '36pt'];
Quill.register(Size, true);
// Line spacing (used by the line spacing dropdown and the "No Spacing" style)
const Parchment = Quill.import('parchment');
const LineHeight = new Parchment.StyleAttributor('lineheight', 'line-height', {
  scope: Parchment.Scope.BLOCK,
  whitelist: ['1', '1.15', '1.5', '2', '2.5', '3']
});
Quill.register(LineHeight, true);

// Page measurements in pixels (A4 at 96 dpi)
const PAGE_WIDTH = 794;
const PAGE_HEIGHT = 1123;
const PAGE_GAP = 24;       // grey space between two pages
const PAGE_MARGIN = 96;    // 1 inch margin on every side
const CONTENT_HEIGHT = PAGE_HEIGHT - PAGE_MARGIN * 2;

const MIN_ZOOM = 50;
const MAX_ZOOM = 200;

function Editor() {

  const navigate = useNavigate();

  const [documentName, setDocumentName] = useState('Untitled Document');

  // WordOra File backstage: which document is open
  const { id } = useParams();
  const [doc, setDoc] = useState(null);
  const [showBackstage, setShowBackstage] = useState(false);
  const [loadError, setLoadError] = useState(false);

  const [activeTab, setActiveTab] = useState('Home');

  // Word / character / page counters
  const [wordCount, setWordCount] = useState(0);
  const [charCount, setCharCount] = useState(0);
  const [pageCount, setPageCount] = useState(1);
  const [currentPage, setCurrentPage] = useState(1);

  // Zoom in percent (100 = normal size)
  const [zoom, setZoom] = useState(100);

  // Top bar: AutoSave switch, save status and search box
  // (AutoSave starts with the value chosen in Options > Settings)
  const [autoSave, setAutoSave] = useState(() => getSettings().autoSave);
  const [saveStatus, setSaveStatus] = useState('saved');
  const [edits, setEdits] = useState(0);
  const [searchText, setSearchText] = useState('');
  const [notFound, setNotFound] = useState(false);

  // Find, Replace and Go To dialog
  const [findDialog, setFindDialog] = useState(null);
    // Navigation pane (the Find panel on the left)
  const [showNav, setShowNav] = useState(false);
  const [navFocus, setNavFocus] = useState(0);

  // Profile menu and window buttons
  const [menuOpen, setMenuOpen] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [isMinimized, setIsMinimized] = useState(false);
  const [showCloseDialog, setShowCloseDialog] = useState(false);
  const profileRef = useRef(null);

  // The Quill editor object, shared with the ribbon tabs
  const [quill, setQuill] = useState(null);
  const editorRef = useRef(null);
  const quillCreated = useRef(false);
  const zoomRef = useRef(100);

  const tabs = ['File', 'Home', 'Insert', 'Layout', 'References', 'Review', 'View'];

  const changeZoom = (step) => {
    setZoom((current) => Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, current + step)));
  };

  useEffect(() => {
    zoomRef.current = zoom;
  }, [zoom]);

  // Saving: stores the title and content of the open document
  const getContent = () => (quill ? cleanQuillHtml(quill.root.innerHTML) : '');

  const saveDocument = () => {
    if (!quill || !id) return false;
    const updated = updateDoc(id, { title: documentName, content: getContent() });
    if (!updated) return false;
    setDoc(updated);
    setSaveStatus('saved');
    return true;
  };

  // Renames the open document and saves it (used by File > Save As)
  const renameDocument = (title) => {
    const clean = title.trim() || 'Untitled Document';
    setDocumentName(clean);
    if (!quill || !id) return false;
    const updated = updateDoc(id, { title: clean, content: getContent() });
    if (!updated) return false;
    setDoc(updated);
    setSaveStatus('saved');
    return true;
  };

  // AutoSave: one second after the last edit
  useEffect(() => {
    if (!autoSave || edits === 0) return;
    const timer = setTimeout(saveDocument, 1000);
    return () => clearTimeout(timer);
  }, [edits, autoSave]);

  // Close the profile menu when the user clicks outside it
  useEffect(() => {
    const closeMenu = (e) => {
      if (profileRef.current && !profileRef.current.contains(e.target)) {
        setMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', closeMenu);
    return () => document.removeEventListener('mousedown', closeMenu);
  }, []);

  // Keep isFullscreen correct, also when the user presses Esc
  useEffect(() => {
    const onChange = () => setIsFullscreen(!!document.fullscreenElement);
    document.addEventListener('fullscreenchange', onChange);
    return () => document.removeEventListener('fullscreenchange', onChange);
  }, []);

  // Esc closes the "save changes?" dialog (same as Cancel)
  useEffect(() => {
    if (!showCloseDialog) return;
    const onKey = (e) => {
      if (e.key === 'Escape') setShowCloseDialog(false);
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [showCloseDialog]);

  const toggleFullscreen = () => {
    if (document.fullscreenElement) document.exitFullscreen();
    else document.documentElement.requestFullscreen();
  };

  // Minimize: hide the whole editor and leave a small bar at the bottom
  const minimizeDocument = () => {
    if (document.fullscreenElement) document.exitFullscreen();
    setMenuOpen(false);
    setIsMinimized(true);
  };

  // Close (X): ask first if there are unsaved changes, like Word
  const requestClose = () => {
    setMenuOpen(false);
    if (saveStatus === 'unsaved') {
      setIsMinimized(false);
      setShowCloseDialog(true);
    } else {
      navigate('/dashboard');
    }
  };

  const saveAndClose = () => {
    if (!saveDocument()) {
      window.alert('Could not save the document. Your changes are still open.');
      return;
    }
    setShowCloseDialog(false);
    navigate('/dashboard');
  };

  const closeWithoutSaving = () => {
    setShowCloseDialog(false);
    navigate('/dashboard');
  };

  // Search: select the next match after the cursor (wraps to the start)
  const findInDocument = () => {
    if (!quill || searchText === '') return;

    const text = quill.getText().toLowerCase();
    const query = searchText.toLowerCase();

    const cursor = quill.getSelection();
    const start = cursor ? cursor.index + cursor.length : 0;

    let index = text.indexOf(query, start);
    if (index === -1) index = text.indexOf(query);

    if (index === -1) {
      setNotFound(true);
      return;
    }

    setNotFound(false);
    quill.setSelection(index, query.length);
  };

  // Runs once when the page appears: start Quill
  useEffect(() => {
    if (quillCreated.current) return;
    quillCreated.current = true;

    const quillInstance = new Quill(editorRef.current, {
      theme: 'snow',
      placeholder: 'Start writing your document here...',
      modules: {
        toolbar: false
      }
    });

    const updateCounts = () => {
      const text = quillInstance.getText().trim();
      setWordCount(text === '' ? 0 : text.split(/\s+/).length);
      setCharCount(Math.max(0, quillInstance.getText().length - 1));
    };

    // PAGINATION: push paragraphs that would cross a page edge to the next page
    const layoutPages = () => {
      // 1. Collect paragraphs; lists are split into their items
      const items = [];
      Array.from(quillInstance.root.children).forEach((child) => {
        if (child.tagName === 'OL' || child.tagName === 'UL') {
          items.push(...child.children);
        } else {
          items.push(child);
        }
      });
      if (items.length === 0) return;

      // 2. Measure (read only). Subtract spacing we added earlier
      //    to get each item's natural position.
      let existing = 0;
      const measured = items.map((el) => {
        existing += parseFloat(el.style.marginTop) || 0;
        return {
          el,
          top: el.offsetTop - existing,
          height: el.offsetHeight
        };
      });

      // 3. Decide the push for each item
      let shift = 0;
      const pushes = measured.map(({ top, height }) => {
        const y = top + shift;
        const pageStart = Math.floor(y / (PAGE_HEIGHT + PAGE_GAP)) * (PAGE_HEIGHT + PAGE_GAP);
        const limit = pageStart + PAGE_HEIGHT - PAGE_MARGIN;

        if (height <= CONTENT_HEIGHT && y + height > limit) {
          const nextTextStart = pageStart + PAGE_HEIGHT + PAGE_GAP + PAGE_MARGIN;
          const push = nextTextStart - y;
          shift += push;
          return push;
        }
        return 0;
      });

      // 4. Write (only when a value changed)
      measured.forEach(({ el }, i) => {
        const value = pushes[i] > 0 ? pushes[i] + 'px' : '';
        if (el.style.marginTop !== value) el.style.marginTop = value;
      });

      // 5. Page count from the bottom of the last item
      const last = items[items.length - 1];
      const contentBottom = last.offsetTop + last.offsetHeight + PAGE_MARGIN;
      setPageCount(
        Math.max(1, Math.ceil((contentBottom + PAGE_GAP) / (PAGE_HEIGHT + PAGE_GAP)))
      );
    };

    const updateCurrentPage = () => {
      const range = quillInstance.getSelection();
      if (!range) return;

      const bounds = quillInstance.getBounds(range.index);
      const top = bounds.top / (zoomRef.current / 100);
      setCurrentPage(Math.floor(top / (PAGE_HEIGHT + PAGE_GAP)) + 1);
    };

    quillInstance.on('text-change', () => {
      updateCounts();
      layoutPages();
      updateCurrentPage();
      setSaveStatus('unsaved');
      setEdits((count) => count + 1);
    });

    quillInstance.on('selection-change', updateCurrentPage);

    updateCounts();
    layoutPages();

    setQuill(quillInstance);
  }, []);

  // WordOra: load the document named in the address into Quill
  useEffect(() => {
    if (!quill) return;

    // /editor with no id: start a new blank document
    if (!id) {
      const blank = templates.find((t) => t.id === 'blank');
      navigate(`/editor/${createDoc(blank).id}`, { replace: true });
      return;
    }

    const found = getDoc(id);
    if (!found) {
      setLoadError(true);
      return;
    }

    setLoadError(false);
    setShowBackstage(false);
    setDoc(found);
    setDocumentName(found.title);
    // Default font and size chosen in Options > Settings
    applyEditorDefaults(quill);
    quill.clipboard.dangerouslyPasteHTML(found.content);
    quill.history.clear();
    setSaveStatus('saved');
    setEdits(0);
    touchDoc(id);
  }, [quill, id]);

    // Find opens the Navigation pane. Replace and Go To open the dialog window.
  const openFind = (mode) => {
  setShowNav(false);
  setFindDialog(mode);
   };

  // Shortcuts: Ctrl+F find, Ctrl+H replace, Ctrl+G go to
  useEffect(() => {
    const onKey = (e) => {
      if (!(e.ctrlKey || e.metaKey)) return;
      const key = e.key.toLowerCase();
      if (key === 'f') { e.preventDefault(); openFind('find'); }
      else if (key === 'h') { e.preventDefault(); openFind('replace'); }
      else if (key === 'g') { e.preventDefault(); openFind('goto'); }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, []);
  const scale = zoom / 100;
  const totalHeight = pageCount * PAGE_HEIGHT + (pageCount - 1) * PAGE_GAP;

  const pageBackground = `repeating-linear-gradient(
    to bottom,
    #ffffff 0,
    #ffffff ${PAGE_HEIGHT}px,
    #f4f5f9 ${PAGE_HEIGHT}px,
    #f4f5f9 ${PAGE_HEIGHT + PAGE_GAP}px
  )`;

  return (
    <>
      {/* The editor. Hidden (not removed) while minimized, so Quill keeps your text */}
      <div className={`editor-container ${isMinimized ? 'is-hidden' : ''}`}>

        {/* Top Title Bar (Word style) */}
        <header className="editor-navbar">

          <div className="navbar-left">

            <div className="editor-brand">
              <div className="brand-logo">W</div>
              <h2>WordOra</h2>
            </div>

            <div className="autosave">
              <span>AutoSave</span>
              <button
                className={`switch ${autoSave ? 'on' : ''}`}
                role="switch"
                aria-checked={autoSave}
                title={autoSave ? 'AutoSave is on' : 'AutoSave is off'}
                onClick={() => setAutoSave(!autoSave)}
              ></button>
              <span className="autosave-state">{autoSave ? 'On' : 'Off'}</span>
            </div>

            <button className="icon-button" title="Save" onClick={saveDocument}>
              <Save size={18} />
            </button>

            <button
              className="icon-button"
              title="Undo"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => quill && quill.history.undo()}
            >
              <Undo2 size={18} />
            </button>

            <button
              className="icon-button"
              title="Redo"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => quill && quill.history.redo()}
            >
              <Redo2 size={18} />
            </button>

            <div className="document-title">
              <input
                type="text"
                value={documentName}
                onChange={(e) => {
                     setDocumentName(e.target.value);
                     setSaveStatus('unsaved');
                      setEdits((count) => count + 1);
                    }}
              />
              <span className={`save-status ${saveStatus}`}>
                {saveStatus === 'saved' ? <Cloud size={15} /> : <CloudOff size={15} />}
                {saveStatus === 'saved' ? 'Saved' : 'Unsaved changes'}
              </span>
            </div>

          </div>

          {/* Center: search box */}
          <div className={`navbar-search ${notFound ? 'not-found' : ''}`}>
            <Search size={16} />
            <input
              type="text"
              placeholder={notFound ? 'Not found' : 'Search in document'}
              value={searchText}
              onChange={(e) => {
                setSearchText(e.target.value);
                setNotFound(false);
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter') findInDocument();
              }}
            />
          </div>

          {/* Right: print, settings, profile, window buttons */}
          <div className="navbar-actions">
            <button className="icon-button" title="Print">
              <Printer size={18} />
            </button>
            <button className="icon-button" title="Settings">
              <Settings size={18} />
            </button>

            <div className="profile-menu" ref={profileRef}>
              <button
                className="profile-icon"
                title="Account"
                onClick={() => setMenuOpen(!menuOpen)}
              >
                <UserRound size={19} />
              </button>

              {menuOpen && (
                <div className="profile-dropdown">
                  <div className="profile-info">
                    <div className="profile-avatar">
                      <UserRound size={22} />
                    </div>
                    <div>
                      <strong>Guest</strong>
                      <span>You are not signed in</span>
                    </div>
                  </div>

                  <button onClick={() => navigate('/login')}>
                    <LogIn size={16} />
                    Log in
                  </button>
                  <button onClick={() => navigate('/signup')}>
                    <UserPlus size={16} />
                    Sign up
                  </button>
                </div>
              )}
            </div>

            <div className="window-controls">
              <button title="Minimize" onClick={minimizeDocument}>
                <Minus size={16} />
              </button>
              <button
                title={isFullscreen ? 'Restore' : 'Maximize (full screen)'}
                onClick={toggleFullscreen}
              >
                {isFullscreen ? <Copy size={14} /> : <Square size={14} />}
              </button>
              <button className="close-button" title="Close document" onClick={requestClose}>
                <X size={18} />
              </button>
            </div>
          </div>

        </header>


        {/* Main Editor Layout */}
        <div className="editor-workspace">

          {showNav && (
            <NavigationPane
              quill={quill}
              pageCount={pageCount}
              focusKey={navFocus}
              onClose={() => setShowNav(false)}
            />
          )}
          <main className="editor-main">


            {/* Ribbon Tabs, with Share at the right end like Word */}
            <div className="ribbon-tabs">
              {tabs.map((tab) => (
                <button
                  key={tab}
                  className={`ribbon-tab ${activeTab === tab ? 'active' : ''}`}
                  onClick={() => (tab === 'File' ? setShowBackstage(true) : setActiveTab(tab))}
                >
                  {tab}
                </button>
              ))}

              <button className="share-button">
                <Share2 size={16} />
                Share
              </button>
            </div>

            {/* Ribbon Content */}
            <div className="ribbon-content">
              {activeTab === 'File' && <FileTab />}
              {activeTab === 'Home' && <HomeTab quill={quill} openFindDialog={openFind} />}
              {activeTab === 'Insert' && <InsertTab />}
              {activeTab === 'Layout' && <LayoutTab />}
              {activeTab === 'References' && <ReferencesTab />}
              {activeTab === 'Review' && <ReviewTab />}
              {activeTab === 'View' && (
                <ViewTab zoom={zoom} setZoom={setZoom} changeZoom={changeZoom} />
              )}
            </div>

            {/* Document Canvas */}
            <div className="document-area">
              <div
                className="document-zoom"
                style={{ width: PAGE_WIDTH * scale, height: totalHeight * scale }}
              >
                <div
                  className="document-page"
                  style={{
                    height: totalHeight,
                    backgroundImage: pageBackground,
                    transform: `scale(${scale})`,
                    '--page-margin': `${PAGE_MARGIN}px`
                  }}
                >
                  <div ref={editorRef}></div>
                </div>
              </div>
            </div>

          </main>

        </div>


        {/* Bottom Status Bar */}
        <footer className="editor-statusbar">
          <span>Page {Math.min(currentPage, pageCount)} of {pageCount}</span>
          <span>Words: {wordCount} &nbsp;|&nbsp; Characters: {charCount}</span>

          <div className="zoom-control">
            <button title="Zoom Out" onClick={() => changeZoom(-10)}>
              <Minus size={14} />
            </button>
            <input
              type="range"
              min={MIN_ZOOM}
              max={MAX_ZOOM}
              step="10"
              value={zoom}
              onChange={(e) => setZoom(Number(e.target.value))}
            />
            <button title="Zoom In" onClick={() => changeZoom(10)}>
              <Plus size={14} />
            </button>
            <span className="zoom-percent">{zoom}%</span>
          </div>
        </footer>

      </div>


      {/* Minimized: only a small bar at the bottom-left */}
      {isMinimized && (
        <div className="minimized-screen">
          <p>WordOra is minimized. Click the document below to open it again.</p>

          <div className="minimized-bar">
            <button
              className="minimized-open"
              title="Restore document"
              onClick={() => setIsMinimized(false)}
            >
              <span className="minimized-logo">W</span>
              <span className="minimized-name">{documentName}</span>
              {saveStatus === 'unsaved' && <span className="minimized-dot" title="Unsaved changes"></span>}
            </button>
            <button title="Restore" onClick={() => setIsMinimized(false)}>
              <Square size={13} />
            </button>
            <button className="close-button" title="Close document" onClick={requestClose}>
              <X size={15} />
            </button>
          </div>
        </div>
      )}


      {/* "Do you want to save changes?" dialog, like Word */}
      {showCloseDialog && (
        <div className="dialog-overlay">
          <div className="dialog" role="dialog" aria-modal="true" aria-labelledby="close-dialog-title">
            <h3 id="close-dialog-title">WordOra</h3>
            <p>Do you want to save changes to "{documentName}"?</p>

            <div className="dialog-buttons">
              <button className="dialog-primary" onClick={saveAndClose}>Save</button>
              <button onClick={closeWithoutSaving}>Don't Save</button>
              <button onClick={() => setShowCloseDialog(false)}>Cancel</button>
            </div>
          </div>
        </div>
      )}

      {/* WordOra: document not found */}
      {loadError && (
        <div className="dialog-overlay">
          <div className="dialog" role="alert">
            <h3>WordOra</h3>
            <p>This document could not be found. It may have been deleted.</p>
            <div className="dialog-buttons">
              <button className="dialog-primary" onClick={() => navigate('/dashboard')}>
                Back to dashboard
              </button>
            </div>
          </div>
        </div>
      )}

      {/* WordOra: File backstage */}
      {showBackstage && (
        <FileBackstage
          doc={doc}
          getContent={getContent}
          isDirty={saveStatus === 'unsaved'}
          onSave={saveDocument}
          onRename={renameDocument}
          onBack={() => setShowBackstage(false)}
          onClose={() => {
            setShowBackstage(false);
            requestClose();
          }}
        />
      )}
            {/* Find and Replace window */}
       {findDialog && !isMinimized && (
        <FindReplaceDialog
          quill={quill}
          tab={findDialog}
          onTabChange={setFindDialog}
          onClose={() => setFindDialog(null)}
        />
      )}
    </>
  );
}
export default Editor;