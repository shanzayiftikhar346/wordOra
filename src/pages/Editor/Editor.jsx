import { useState, useRef, useEffect, useCallback } from 'react';
import { notify } from '../../utils/notify';
import { useNavigate, useParams } from 'react-router-dom';
import Quill from 'quill';

import 'quill/dist/quill.snow.css';

import {
  Save,
  Undo2,
  Redo2,
  Search,
  Share2,
  Printer,
  Settings,
  Keyboard,
  Minus,
  Plus,
  Square,
  Copy,
  X,
  UserRound,
  LogIn,
  LogOut,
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
import DesignTab from './components/DesignTab';
import MailingsTab from './components/MailingsTab';
import Ribbon from './ribbon/Ribbon';
import FileTab from './components/FileTab';
import SaveStatus from './components/SaveStatus';
import ShortcutsDialog from './components/ShortcutsDialog';

import FileBackstage from './FileBackstage/FileBackstage';
import SignInRequiredDialog from './components/SignInRequiredDialog';
import { isSignedIn, canUseTab } from '../../utils/access';
import { getSession, logoutUser } from '../../services/authService';


import { documentStore } from '../../services/documentStore';

import { cleanQuillHtml } from '../../utils/quillHtml';
import manager from '../../components/spreadsheet/CellReferenceManager';
import { templates } from '../Dashboard/data/templates';

import {
  getSettings,
  applyEditorDefaults
} from '../../services/settingsService';

import Login from '../Login/Login';
import Signup from '../Signup/Signup';
import ForgotPassword from '../ForgotPassword/ForgotPassword';

import {
  DEFAULT_PAGE_SETUP,
  getPageDims,
  loadPageSetup,
  savePageSetup
} from '../../components/tabFeatures/layoutFeatures';
import { setupTabFeatures } from '../../components/tabFeatures/setupTabFeatures';

import '../../components/objectTools/WoImage';
import '../../components/objectTools/tableFormats';
import '../../components/objectTools/objectTools.css';
import { insertPictureFile, IMAGE_TYPES } from '../../utils/imageUtils';
import PageChrome from '../../components/pageDesign/PageChrome';
import {
  pageDesignStore,
  loadDesign,
  embedDesign,
  extractDesign,
  getPageInsets
} from '../../components/pageDesign/pageDesign';
import { applyDesignToEditor, appearanceKey } from '../../components/pageDesign/designTheme';
import { useStore } from '../../components/tabFeatures/featureStore';
import './Editor.css';

// --------------------------------------------------
// QUILL FONT FORMATS
// --------------------------------------------------

const Font = Quill.import('formats/font');

Font.whitelist = [
  'arial',
  'times-new-roman',
  'georgia',
  'verdana'
];

Quill.register(Font, true);

// Font sizes
const Size = Quill.import('attributors/style/size');

Size.whitelist = [
  '8pt',
  '9pt',
  '10pt',
  '11pt',
  '12pt',
  '14pt',
  '16pt',
  '18pt',
  '20pt',
  '24pt',
  '28pt',
  '36pt'
];

Quill.register(Size, true);

// Line spacing
const Parchment = Quill.import('parchment');

const LineHeight = new Parchment.StyleAttributor(
  'lineheight',
  'line-height',
  {
    scope: Parchment.Scope.BLOCK,
    whitelist: ['1', '1.15', '1.5', '2', '2.5', '3']
  }
);

Quill.register(LineHeight, true);

// --------------------------------------------------
// CUSTOM PAGE BREAK
// --------------------------------------------------

const BlockEmbed = Quill.import('blots/block/embed');

class PageBreakBlot extends BlockEmbed {
  static blotName = 'pageBreak';
  static tagName = 'DIV';
  static className = 'wo-page-break';

  static create() {
    const node = super.create();

    node.setAttribute('contenteditable', 'false');
    node.setAttribute('data-wo-page-break', 'true');
    node.setAttribute('aria-label', 'Page Break');

    return node;
  }

  static value() {
    return true;
  }
}

Quill.register(PageBreakBlot, true);

// --------------------------------------------------
// PAGE MEASUREMENTS
// --------------------------------------------------

// The page size and margins can now be changed from Layout > Page Setup, so the real values
// come from getPageDims(pageSetup) inside the component. Only the gap between pages is fixed.
const PAGE_GAP = 24;

const MIN_ZOOM = 30;
const MAX_ZOOM = 200;

// --------------------------------------------------
// EDITOR COMPONENT
// --------------------------------------------------

function Editor() {
  const navigate = useNavigate();
  const { id } = useParams();

  const [documentName, setDocumentName] = useState('Untitled Document');

  const [doc, setDoc] = useState(null);
  const [showBackstage, setShowBackstage] = useState(false);
  const [backstageSection, setBackstageSection] = useState('home');
  const [loadError, setLoadError] = useState(false);
  const [loadErrorText, setLoadErrorText] = useState('');

  // Another tab or device saved this document after we opened it
  const [conflict, setConflict] = useState(false);
  // "Decide later" was chosen: the dialog is closed but the conflict is still unresolved
  const [conflictDeferred, setConflictDeferred] = useState(false);

  // Counts the retries after a failed autosave
  const [retry, setRetry] = useState(0);

  // Feature that a guest tried to use (shows the "Sign in required" dialog)
  const [lockedFeature, setLockedFeature] = useState(null);

  const [activeTab, setActiveTab] = useState('Home');

  // Word / character / page counters
  const [wordCount, setWordCount] = useState(0);
  const [charCount, setCharCount] = useState(0);
  const [pageCount, setPageCount] = useState(1);
  const [currentPage, setCurrentPage] = useState(1);

  // Zoom
  const [zoom, setZoomState] = useState(100);
  // Once the person picks a zoom themselves, we stop fitting the page to the screen for them
  const zoomTouchedRef = useRef(false);
  const setZoom = useCallback((value) => {
    zoomTouchedRef.current = true;
    setZoomState(value);
  }, []);

  // AutoSave and document status
  const [autoSave, setAutoSave] = useState(
    () => getSettings().autoSave
  );

  const [saveStatus, setSaveStatus] = useState('saved');
  // true while a save request is running; text of the last save error (or '')
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState('');
  const [online, setOnline] = useState(() => navigator.onLine);
  const [showShortcuts, setShowShortcuts] = useState(false);
  const [edits, setEdits] = useState(0);

  const [searchText, setSearchText] = useState('');
  const [notFound, setNotFound] = useState(false);

  // Find, Replace and Go To
  const [findDialog, setFindDialog] = useState(null);

  // Navigation pane
  const [showNav, setShowNav] = useState(false);
  const [navFocus] = useState(0);

  // Profile menu and window controls
  const [menuOpen, setMenuOpen] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [isMinimized, setIsMinimized] = useState(false);
  const [showCloseDialog, setShowCloseDialog] = useState(false);

  const profileRef = useRef(null);

  // Authentication popups
  const [authModal, setAuthModal] = useState(null);

  // Quill editor
  const [quill, setQuill] = useState(null);

  const editorRef = useRef(null);
  const quillCreated = useRef(false);
  const zoomRef = useRef(100);
  const areaRef = useRef(null); // the scrolling area around the page
    const editsRef = useRef(0);           // how many edits were made so far
  const nameRef = useRef('');           // the newest document name
  const lastModifiedRef = useRef(null); // "modifiedAt" of the last version we loaded or saved
  const saveChain = useRef(Promise.resolve(true)); // saves run one after another
  const forceNext = useRef(false);      // true after "Keep my version"
  const creatingBlank = useRef(false);  // a new blank document is being made

  // Page setup (Layout tab): size, orientation, margins. Saved per document.
  const [pageSetupState, setPageSetupState] = useState(() => ({
    documentId: id,
    value: id ? loadPageSetup(id) : DEFAULT_PAGE_SETUP
  }));
  const pageSetup = pageSetupState.documentId === id
    ? pageSetupState.value
    : (id ? loadPageSetup(id) : DEFAULT_PAGE_SETUP);
  const pageDims = getPageDims(pageSetup);
  const { width: PAGE_WIDTH, height: PAGE_HEIGHT, margin: PAGE_MARGIN } = pageDims;
  // Page design (header/footer, page numbers, theme, page color, border, watermark)
  const design = useStore(pageDesignStore);
  const insets = getPageInsets(design, PAGE_MARGIN);
  const dimsRef = useRef({ ...pageDims, top: insets.top, bottom: insets.bottom });
  useEffect(() => {
    dimsRef.current = {
      width: PAGE_WIDTH,
      height: PAGE_HEIGHT,
      margin: PAGE_MARGIN,
      top: insets.top,
      bottom: insets.bottom
    };
  }, [PAGE_WIDTH, PAGE_HEIGHT, PAGE_MARGIN, insets.top, insets.bottom]);
  const loadingRef = useRef(false); // true while a document is being loaded
  const layoutRef = useRef(null); // the pagination function created with the editor



  // The signed-in user, or null for a guest
  const session = getSession();

  // Ribbon tabs
  const tabs = [
    'Home',
    'Insert',
    'Design',
    'Layout',
    'References',
    'Mailings',
    'Review',
    'View'
  ];

  // --------------------------------------------------
  // ZOOM
  // --------------------------------------------------

  const changeZoom = (step) => {
    setZoom((current) =>
      Math.min(
        MAX_ZOOM,
        Math.max(MIN_ZOOM, current + step)
      )
    );
  };

  useEffect(() => {
    zoomRef.current = zoom;
  }, [zoom]);

  // On a narrow screen (a phone, a small tablet) the page is wider than the screen, so zoom
  // out to fit its width. This stops as soon as the person chooses a zoom themselves.
  useEffect(() => {
    const area = areaRef.current;
    if (!area) return undefined;

    const fit = () => {
      if (zoomTouchedRef.current) return;
      const style = window.getComputedStyle(area);
      const room =
        area.clientWidth -
        parseFloat(style.paddingLeft || 0) -
        parseFloat(style.paddingRight || 0);
      const wanted = Math.floor(((room / PAGE_WIDTH) * 100) / 10) * 10;
      setZoomState(Math.max(MIN_ZOOM, Math.min(100, wanted)));
    };

    fit();
    if (typeof ResizeObserver === 'undefined') return undefined;
    const observer = new ResizeObserver(fit);
    observer.observe(area);
    return () => observer.disconnect();
  }, [PAGE_WIDTH]);

  useEffect(() => {
    editsRef.current = edits;
  }, [edits]);

  useEffect(() => {
    nameRef.current = documentName;
  }, [documentName]);

  // --------------------------------------------------
  // FILE BACKSTAGE
  // --------------------------------------------------

  // Guests cannot open it. That also locks the printer icon and Ctrl+P.
  const openBackstage = (section = 'home') => {
    if (!isSignedIn()) {
      setLockedFeature(
        section === 'print'
          ? 'Printing'
          : section === 'share'
            ? 'Sharing'
            : 'The File menu'
      );
      return;
    }

    setBackstageSection(section);
    setShowBackstage(true);
  };

  // Ctrl + P opens the Print page
  useEffect(() => {
    const onKey = (e) => {
      if (
        (e.ctrlKey || e.metaKey) &&
        e.key.toLowerCase() === 'p'
      ) {
        e.preventDefault();
        openBackstage('print');
      }
    };

    document.addEventListener('keydown', onKey);

    return () => {
      document.removeEventListener('keydown', onKey);
    };
  }, []);

  // --------------------------------------------------
  // DOCUMENT CONTENT AND SAVING
  // --------------------------------------------------

  const getContent = () => (
    quill
      ? (manager.syncDom(quill.root), cleanQuillHtml(quill.root.innerHTML))
      : ''
  );

// Merges what the server (or this browser) answered into the open document
  const patchDoc = (changes) => {
    setDoc((current) => (current ? { ...current, ...changes } : current));
};

  const performSave = async (options) => {
    if (!quill || !id) return false;

    const autosave = Boolean(options && options.autosave === true);
    const editsAtStart = editsRef.current;

    setSaving(true);

    try {
      const updated = await documentStore.saveContent(id, {
        title: nameRef.current,
        content: embedDesign(getContent(), pageDesignStore.get()),
        autosave,
        baseModifiedAt: lastModifiedRef.current,
        force: forceNext.current
      });

      forceNext.current = false;
      lastModifiedRef.current = updated.modifiedAt;
      patchDoc({ title: updated.title, modifiedAt: updated.modifiedAt });

      setSaveError('');

      // If the person typed more while this was saving, it is still "unsaved"
      if (editsRef.current === editsAtStart) setSaveStatus('saved');

      return true;
    } catch (error) {
      if (error && error.code === 'conflict') {
        setConflict(true);
      } else {
        // Shown next to the title ("Unable to save – Retry"), not as a pop-up
        setSaveError((error && error.message) || 'Could not save the document.');

        if (autosave) {
          // Try again in a few seconds
          window.setTimeout(() => setRetry((count) => count + 1), 8000);
        }
      }

      return false;
    } finally {
      setSaving(false);
    }
  };

  // Saves run one after another, so two saves never overlap.
  // Resolves to true when the save worked.
  const saveDocument = (options) => {
    const run = () => performSave(options);
    saveChain.current = saveChain.current.then(run, run);
    return saveChain.current;
  };

  const saveDocumentRef = useRef(saveDocument);
  useEffect(() => {
    saveDocumentRef.current = saveDocument;
  });

  // Rename: the new name is shown at once and saved in the background
  const renameDocument = (title) => {
    const clean = title.trim() || 'Untitled document';

    if (!id) return false;

    const previous = nameRef.current;
    setDocumentName(clean);

    documentStore
      .rename(id, clean)
      .then((updated) => {
        lastModifiedRef.current = updated.modifiedAt;
        patchDoc({ title: updated.title, modifiedAt: updated.modifiedAt });
      })
      .catch((error) => {
        setDocumentName(previous);
        setSaveError(
          (error && error.message) || 'Could not rename the document.'
        );
      });

    return true;
  };

  // --------------------------------------------------
  // AUTOSAVE
  // --------------------------------------------------

  useEffect(() => {
    if (!autoSave || edits === 0 || conflict) return;

    const timer = setTimeout(
      () => saveDocumentRef.current({ autosave: true }),
      1000
    );

    return () => clearTimeout(timer);
  }, [edits, autoSave, retry, conflict]);

  // --------------------------------------------------
  // PROFILE MENU
  // --------------------------------------------------

  useEffect(() => {
    const closeMenu = (e) => {
      if (
        profileRef.current &&
        !profileRef.current.contains(e.target)
      ) {
        setMenuOpen(false);
      }
    };

    document.addEventListener('mousedown', closeMenu);

    return () => {
      document.removeEventListener('mousedown', closeMenu);
    };
  }, []);

  // Log out: save first, then go to the login page. (The open document
  // belongs to the account, so a guest could not open it again.)
  const handleLogout = async () => {
    setMenuOpen(false);
    setShowBackstage(false);

    if (saveStatus === 'unsaved') await saveDocument({ silent: true });

    await logoutUser();
    navigate('/login');
  };

  // --------------------------------------------------
  // FULLSCREEN
  // --------------------------------------------------

  useEffect(() => {
    const onChange = () => {
      setIsFullscreen(!!document.fullscreenElement);
    };

    document.addEventListener('fullscreenchange', onChange);

    return () => {
      document.removeEventListener('fullscreenchange', onChange);
    };
  }, []);

  const toggleFullscreen = () => {
    if (document.fullscreenElement) {
      document.exitFullscreen();
    } else {
      document.documentElement.requestFullscreen();
    }
  };

  // --------------------------------------------------
  // CLOSE DIALOG ESCAPE
  // --------------------------------------------------

  useEffect(() => {
    if (!showCloseDialog) return;

    const onKey = (e) => {
      if (e.key === 'Escape') {
        setShowCloseDialog(false);
      }
    };

    document.addEventListener('keydown', onKey);

    return () => {
      document.removeEventListener('keydown', onKey);
    };
  }, [showCloseDialog]);

  // --------------------------------------------------
  // AUTH POPUP ESCAPE
  // --------------------------------------------------

  useEffect(() => {
    if (!authModal) return;

    const onKey = (e) => {
      if (e.key === 'Escape') {
        setAuthModal(null);
      }
    };

    document.addEventListener('keydown', onKey);

    return () => {
      document.removeEventListener('keydown', onKey);
    };
  }, [authModal]);

  const switchAuth = (view) => {
    setAuthModal(view);
  };

  // --------------------------------------------------
  // MINIMIZE
  // --------------------------------------------------

  const minimizeDocument = () => {
    if (document.fullscreenElement) {
      document.exitFullscreen();
    }

    setMenuOpen(false);
    setIsMinimized(true);
  };

  // --------------------------------------------------
  // CLOSE DOCUMENT
  // --------------------------------------------------

  const requestClose = () => {
    setMenuOpen(false);

    if (saveStatus === 'unsaved') {
      setIsMinimized(false);
      setShowCloseDialog(true);
    } else {
      navigate('/dashboard');
    }
  };

  const saveAndClose = async () => {
    if (!(await saveDocument({ silent: true }))) {
      notify(
        'Could not save the document. Your changes are still open.'
      );
      return;
    }

    setShowCloseDialog(false);
    navigate('/dashboard');
  };

  const closeWithoutSaving = () => {
    setShowCloseDialog(false);
    navigate('/dashboard');
  };

  // --------------------------------------------------
  // DOCUMENT SEARCH
  // --------------------------------------------------

  const findInDocument = () => {
    if (!quill || searchText === '') return;

    const text = quill.getText().toLowerCase();
    const query = searchText.toLowerCase();

    const cursor = quill.getSelection();

    const start = cursor
      ? cursor.index + cursor.length
      : 0;

    let index = text.indexOf(query, start);

    if (index === -1) {
      index = text.indexOf(query);
    }

    if (index === -1) {
      setNotFound(true);
      return;
    }

    setNotFound(false);

    quill.setSelection(index, query.length);
  };

  // --------------------------------------------------
  // START QUILL EDITOR
  // --------------------------------------------------

  useEffect(() => {
    if (quillCreated.current) return;

    quillCreated.current = true;

    const quillInstance = new Quill(editorRef.current, {
      theme: 'snow',
      placeholder: 'Start writing your document here...',
      modules: {
        toolbar: false,
        // Pasted / dropped picture files: shrink them and give them a sensible size
        // (Quill's default would insert the full-size picture)
        uploader: {
          mimetypes: IMAGE_TYPES,
          handler(range, files) {
            const target = this.quill;
            target.setSelection(range, 'silent');
            Array.from(files).forEach((file) => {
              insertPictureFile(target, file).catch((err) => notify(err.message));
            });
          }
        },
        // Quill 2 table module. Insert > Table (InsertTab.jsx) calls
        // quill.getModule('table').insertTable(rows, cols); without this line that
        // module is not created and the "Tables need the Quill table module" error shows.
        table: true
      }
    });

    // UPDATE WORD AND CHARACTER COUNTS
    const updateCounts = () => {
      const text = quillInstance.getText().trim();

      setWordCount(
        text === ''
          ? 0
          : text.split(/\s+/).length
      );

      setCharCount(
        Math.max(0, quillInstance.getText().length - 1)
      );
    };

    // PAGINATION
    const layoutPages = () => {
      // current page size / margins (they can change from the Layout tab)
      const PAGE_HEIGHT = dimsRef.current.height;
      const PAGE_MARGIN = dimsRef.current.margin;
      // top / bottom insets grow when a header / footer is present
      const TOP = dimsRef.current.top ?? PAGE_MARGIN;
      const BOTTOM = dimsRef.current.bottom ?? PAGE_MARGIN;
      const CONTENT_HEIGHT = PAGE_HEIGHT - TOP - BOTTOM;

      const items = [];

      Array.from(quillInstance.root.children).forEach((child) => {
        if (
          child.tagName === 'OL' ||
          child.tagName === 'UL'
        ) {
          items.push(...child.children);
        } else {
          items.push(child);
        }
      });

      if (items.length === 0) {
        setPageCount(1);
        return;
      }

      let existing = 0;

      const measured = items.map((el) => {
        existing += parseFloat(el.style.marginTop) || 0;

        return {
          el,
          top: el.offsetTop - existing,
          height: el.offsetHeight
        };
      });

      let shift = 0;
      let forceNextPage = false;

      const pageSize = PAGE_HEIGHT + PAGE_GAP;

      const pushes = measured.map(({ el, top, height }) => {
        const y = top + shift;

        if (el.classList.contains('wo-page-break')) {
          forceNextPage = true;
          return 0;
        }

        if (forceNextPage) {
          const nextPageStart =
            (Math.floor(y / pageSize) + 1) * pageSize +
            TOP;

          const push = Math.max(0, nextPageStart - y);

          shift += push;
          forceNextPage = false;

          return push;
        }

        const pageStart =
          Math.floor(y / pageSize) * pageSize;

        const limit =
          pageStart + PAGE_HEIGHT - BOTTOM;

        if (
          height <= CONTENT_HEIGHT &&
          y + height > limit
        ) {
          const nextTextStart =
            pageStart +
            PAGE_HEIGHT +
            PAGE_GAP +
            TOP;

          const push = nextTextStart - y;

          shift += push;

          return push;
        }

        return 0;
      });

      measured.forEach(({ el }, i) => {
        const value =
          pushes[i] > 0
            ? pushes[i] + 'px'
            : '';

        if (el.style.marginTop !== value) {
          el.style.marginTop = value;
        }
      });

      const last = items[items.length - 1];

      const contentBottom =
        last.offsetTop +
        last.offsetHeight +
        BOTTOM;

      setPageCount(
        Math.max(
          1,
          Math.ceil(
            (contentBottom + PAGE_GAP) /
            (PAGE_HEIGHT + PAGE_GAP)
          )
        )
      );
    };

    // CURRENT PAGE
    const updateCurrentPage = () => {
      const range = quillInstance.getSelection();

      if (!range) return;

      const bounds = quillInstance.getBounds(range.index);

      const top =
        bounds.top / (zoomRef.current / 100);

      setCurrentPage(
        Math.floor(
          top / (dimsRef.current.height + PAGE_GAP)
        ) + 1
      );
    };

    // QUILL EVENTS
    quillInstance.on('text-change', () => {
      updateCounts();
      layoutPages();
      updateCurrentPage();

      setSaveStatus('unsaved');

      setEdits((count) => count + 1);
    });

    quillInstance.on(
      'selection-change',
      updateCurrentPage
    );

    updateCounts();
    layoutPages();

    layoutRef.current = layoutPages;

    // Layout / Mailings / Review features that must work on every tab
    // (read-only protection, spell-check language, merge-field preview ...)
    setupTabFeatures(quillInstance);

    setQuill(quillInstance);
  }, []);

  // --------------------------------------------------
  // PAGE SETUP (Layout tab)
  // --------------------------------------------------

  // Page setup is derived from the active document id, so switching documents
  // does not need a synchronous state update inside an effect.
  const changePageSetup = (next) => {
    setPageSetupState({ documentId: id, value: next });
    if (id) savePageSetup(id, next);
  };

  // after the page size / margins / header-footer space change, paginate again
  useEffect(() => {
    if (layoutRef.current) layoutRef.current();
  }, [pageSetup, insets.top, insets.bottom]);

  // Page design changes (Design tab, header/footer, page numbers) mark the document unsaved
  // so autosave stores them. Ignored while a document is loading.
  useEffect(() => {
    return pageDesignStore.subscribe(() => {
      if (loadingRef.current) return;
      setSaveStatus('unsaved');
      setEdits((c) => c + 1);
    });
  }, []);

  // Apply theme colors/fonts/style/spacing to the live editor, then paginate again
  const look = appearanceKey(design);
  useEffect(() => {
    if (!quill) return;
    applyDesignToEditor(quill, design);
    if (layoutRef.current) requestAnimationFrame(() => layoutRef.current && layoutRef.current());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [quill, look]);

  // page number (1-based) of a position in the document (used by the table of contents)
  const pageOfIndex = (index) => {
    if (!quill) return 1;

    const top = quill.getBounds(index).top / (zoomRef.current / 100);

    return Math.max(
      1,
      Math.floor(top / (dimsRef.current.height + PAGE_GAP)) + 1
    );
  };

  // --------------------------------------------------
  // LOAD DOCUMENT
  // --------------------------------------------------

  // Puts a document (from the server or this browser) into the editor
  const showDocument = (found, { keepBackstage = false } = {}) => {
    setLoadError(false);
    setConflict(false);
    if (!keepBackstage) setShowBackstage(false);

    setDoc(found);
    setDocumentName(found.title);
    lastModifiedRef.current = found.modifiedAt;
    forceNext.current = false;

    loadingRef.current = true;

    applyEditorDefaults(quill);
    // the page design (header / footer, page numbers, theme, page color, border, watermark)
    // is saved inside the document HTML; take it out before the text is shown
    const stored = extractDesign(found.content);
    loadDesign(stored.design || found.pageDesign);

    quill.clipboard.dangerouslyPasteHTML(stored.html);

    quill.history.clear();

    setSaveStatus('saved');
    setEdits(0);
    // let the design-change subscription ignore the load, then listen again
    setTimeout(() => {
      loadingRef.current = false;
    }, 0);
  };

  const showDocumentRef = useRef(showDocument);
  useEffect(() => {
    showDocumentRef.current = showDocument;
  });

  // "Keep my version": save my text over the newer one
  const keepMyVersion = () => {
    forceNext.current = true;
    setConflict(false);
    setConflictDeferred(false);
    saveDocument();
  };

  // Settings is a separate page: unsaved text is saved first, and if that
  // fails the person stays here instead of losing it
  const openSettings = async () => {
    if (saveStatus === 'unsaved' && !(await saveDocument({ silent: true }))) return;
    navigate('/settings');
  };

  // Reopens the conflict dialog from the status next to the title
  const reviewConflict = () => {
    setConflictDeferred(false);
    setConflict(true);
  };

  // "Load the latest": drop my changes and show what was saved elsewhere
  const loadLatest = async () => {
    try {
      const latest = await documentStore.get(id);

      if (!latest) {
        throw new Error('This document could not be found.');
      }

      setConflictDeferred(false);
      showDocument(latest);
    } catch (error) {
      setSaveError(
        (error && error.message) || 'Could not load the latest version.'
      );
    }
  };

  // After File > History > Restore
  const restoreFromHistory = (restored) => {
    showDocument(restored, { keepBackstage: true });
  };

  useEffect(() => {
    if (!quill) return;

    let cancelled = false;

    const load = async () => {
      // /editor without an id: make a new blank document and open it
      if (!id) {
        if (creatingBlank.current) return;
        creatingBlank.current = true;

        try {
          const blank = templates.find(
            (t) => t.id === 'blank'
          );
          const created = await documentStore.create(blank);

          navigate(
            `/editor/${created.id}`,
            { replace: true }
          );
        } catch (error) {
          setLoadErrorText(
            (error && error.message) ||
              'Could not create a new document.'
          );
          setLoadError(true);
        } finally {
          creatingBlank.current = false;
        }

        return;
      }

      try {
        const found = await documentStore.get(id);

        if (cancelled) return;

        if (!found) {
          setLoadErrorText(
            'This document could not be found. It may have been deleted.'
          );
          setLoadError(true);
          return;
        }

        showDocumentRef.current(found);
        documentStore.touch(id);
      } catch (error) {
        if (cancelled) return;

        setLoadErrorText(
          (error && error.message) ||
            'This document could not be opened. Please try again.'
        );
        setLoadError(true);
      }
    };

    load();

    return () => {
      cancelled = true;
    };
  }, [quill, id, navigate]);

  // --------------------------------------------------
  // FIND / REPLACE / GO TO
  // --------------------------------------------------

  const openFind = (mode) => {
    setShowNav(false);
    setFindDialog(mode);
  };

  // The browser tab shows the document name
  useEffect(() => {
    document.title = (documentName ? documentName + ' - ' : '') + 'WordOra';
    return () => {
      document.title = 'WordOra';
    };
  }, [documentName]);

  // Online / offline, for the save status next to the title
  useEffect(() => {
    const goOnline = () => {
      setOnline(true);
      // Changes typed while offline are sent as soon as the connection is back
      setRetry((count) => count + 1);
    };
    const goOffline = () => setOnline(false);

    window.addEventListener('online', goOnline);
    window.addEventListener('offline', goOffline);

    return () => {
      window.removeEventListener('online', goOnline);
      window.removeEventListener('offline', goOffline);
    };
  }, []);

  // Ctrl + S saves the document (instead of the browser's "Save page" dialog)
  const saveShortcutRef = useRef(null);
  useEffect(() => {
    saveShortcutRef.current = () => saveDocument({ silent: true });
  });

  useEffect(() => {
    const onKey = (e) => {
      if (!(e.ctrlKey || e.metaKey) || e.altKey) return;

      if (e.key.toLowerCase() === 's') {
        e.preventDefault();
        if (saveShortcutRef.current) saveShortcutRef.current();
      } else if (e.key === '/') {
        e.preventDefault();
        setShowShortcuts((open) => !open);
      }
    };

    document.addEventListener('keydown', onKey);

    return () => {
      document.removeEventListener('keydown', onKey);
    };
  }, []);

  // Keyboard shortcuts
  useEffect(() => {
    const onKey = (e) => {
      if (!(e.ctrlKey || e.metaKey)) return;

      const key = e.key.toLowerCase();

      if (key === 'f') {
        e.preventDefault();
        openFind('find');
      } else if (key === 'h') {
        e.preventDefault();
        openFind('replace');
      } else if (key === 'g') {
        e.preventDefault();
        openFind('goto');
      }
    };

    document.addEventListener('keydown', onKey);

    return () => {
      document.removeEventListener('keydown', onKey);
    };
  }, []);

  // --------------------------------------------------
  // PAGE DISPLAY
  // --------------------------------------------------

  const scale = zoom / 100;

  const totalHeight =
    pageCount * PAGE_HEIGHT +
    (pageCount - 1) * PAGE_GAP;

  const pageBackground = `repeating-linear-gradient(
    to bottom,
    ${design.pageColor} 0,
    ${design.pageColor} ${PAGE_HEIGHT}px,
    #f4f5f9 ${PAGE_HEIGHT}px,
    #f4f5f9 ${PAGE_HEIGHT + PAGE_GAP}px
  )`;

  // --------------------------------------------------
  // RENDER
  // --------------------------------------------------

  return (
    <>
      <div
        className={`editor-container ${
          isMinimized ? 'is-hidden' : ''
        }`}
      >

        {/* TOP NAVBAR */}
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
                title={
                  autoSave
                    ? 'AutoSave is on'
                    : 'AutoSave is off'
                }
                onClick={() => setAutoSave(!autoSave)}
              />

              <span className="autosave-state">
                {autoSave ? 'On' : 'Off'}
              </span>
            </div>

            <button
              className="icon-button"
              title="Save"
              onClick={saveDocument}
            >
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

              <SaveStatus
                state={saving ? 'saving' : saveStatus}
                online={online}
                failed={saveError}
                conflict={conflict || conflictDeferred}
                onRetry={() => saveDocument({ silent: true })}
                onReview={reviewConflict}
              />
            </div>

          </div>

          {/* SEARCH */}
          <div
            className={`navbar-search ${
              notFound ? 'not-found' : ''
            }`}
          >
            <Search size={16} />

            <input
              type="text"
              placeholder={
                notFound
                  ? 'Not found'
                  : 'Search in document'
              }
              value={searchText}
              onChange={(e) => {
                setSearchText(e.target.value);
                setNotFound(false);
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  findInDocument();
                }
              }}
            />
          </div>

          {/* RIGHT NAVBAR ACTIONS */}
          <div className="navbar-actions">

            <button
              className="icon-button"
              title="Print (Ctrl+P)"
              onClick={() => openBackstage('print')}
            >
              <Printer size={18} />
            </button>

            <button
              className="icon-button"
              title="Keyboard shortcuts (Ctrl+/)"
              aria-label="Keyboard shortcuts"
              onClick={() => setShowShortcuts(true)}
            >
              <Keyboard size={18} />
            </button>

            <button
              className="icon-button"
              title="Settings"
              aria-label="Settings"
              onClick={openSettings}
            >
              <Settings size={18} />
            </button>

            {/* PROFILE */}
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
                      <strong>
                        {session
                          ? session.fullName || session.username || 'Account'
                          : 'Guest'}
                      </strong>
                      <span>
                        {session
                          ? session.email || 'Signed in'
                          : 'You are not signed in'}
                      </span>
                    </div>
                  </div>

                  {session ? (
                    <button onClick={handleLogout}>
                      <LogOut size={16} />
                      Log out
                    </button>
                  ) : (
                    <>
                      <button
                        onClick={() => {
                          setMenuOpen(false);
                          setAuthModal('login');
                        }}
                      >
                        <LogIn size={16} />
                        Log in
                      </button>

                      <button
                        onClick={() => {
                          setMenuOpen(false);
                          setAuthModal('signup');
                        }}
                      >
                        <UserPlus size={16} />
                        Sign up
                      </button>
                    </>
                  )}

                </div>
              )}

            </div>

            {/* WINDOW CONTROLS */}
            <div className="window-controls">

              <button
                title="Minimize"
                onClick={minimizeDocument}
              >
                <Minus size={16} />
              </button>

              <button
                title={
                  isFullscreen
                    ? 'Restore'
                    : 'Maximize (full screen)'
                }
                onClick={toggleFullscreen}
              >
                {isFullscreen
                  ? <Copy size={14} />
                  : <Square size={14} />
                }
              </button>

              <button
                className="close-button"
                title="Close document"
                onClick={requestClose}
              >
                <X size={18} />
              </button>

            </div>

          </div>

        </header>

        {/* MAIN EDITOR LAYOUT */}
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

            {/* RIBBON (guests can only use the Home tab) */}
            <Ribbon
              tabs={tabs}
              activeTab={activeTab}
              onSelectTab={setActiveTab}
              onFileClick={() => openBackstage('home')}
              canUseTab={canUseTab}
              onLocked={(tab) => setLockedFeature(`The ${tab} tab`)}
              rightSlot={(
                <button
                  className="share-button"
                  onClick={() => openBackstage('share')}
                >
                  <Share2 size={16} />
                  Share
                </button>
              )}
            >

              {activeTab === 'File' && <FileTab />}

              {activeTab === 'Home' && (
                <HomeTab
                  quill={quill}
                  openFindDialog={openFind}
                />
              )}

              {activeTab === 'Insert' && (
                <InsertTab quill={quill} />
              )}

              {activeTab === 'Design' && <DesignTab quill={quill} />}

              {activeTab === 'Layout' && (
                <LayoutTab
                  quill={quill}
                  pageSetup={pageSetup}
                  setPageSetup={changePageSetup}
                />
              )}

              {activeTab === 'References' && (
                <ReferencesTab quill={quill} pageOf={pageOfIndex} />
              )}

              {activeTab === 'Mailings' && <MailingsTab quill={quill} />}

              {activeTab === 'Review' && (
                <ReviewTab quill={quill} pageCount={pageCount} />
              )}

              {activeTab === 'View' && (
                <ViewTab
                  zoom={zoom}
                  setZoom={setZoom}
                  changeZoom={changeZoom}
                />
              )}

            </Ribbon>

            {/* DOCUMENT CANVAS */}
            <div className="document-area" ref={areaRef}>

              <div
                className="document-zoom"
                style={{
                  width: PAGE_WIDTH * scale,
                  height: totalHeight * scale
                }}
              >

                <div
                  className="document-page"
                  style={{
                    width: PAGE_WIDTH,
                    height: totalHeight,
                    backgroundImage: pageBackground,
                    transform: `scale(${scale})`,
                    '--page-margin': `${PAGE_MARGIN}px`,
                    '--page-top': `${insets.top}px`,
                    '--page-bottom': `${insets.bottom}px`
                  }}
                >
                  <PageChrome layer="back" dims={pageDims} pageCount={pageCount} pageGap={PAGE_GAP} />
                  <div className="wo-editor-layer">
                    <div ref={editorRef}></div>
                  </div>
                  <PageChrome layer="front" dims={pageDims} pageCount={pageCount} pageGap={PAGE_GAP} />
                </div>

              </div>

            </div>

          </main>

        </div>

        {/* STATUS BAR */}
        <footer className="editor-statusbar">

          <span>
            Page {Math.min(currentPage, pageCount)} of {pageCount}
          </span>

          <span>
            Words: {wordCount} &nbsp;|&nbsp; Characters: {charCount}
          </span>

          <div className="zoom-control">

            <button
              title="Zoom Out"
              onClick={() => changeZoom(-10)}
            >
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

            <button
              title="Zoom In"
              onClick={() => changeZoom(10)}
            >
              <Plus size={14} />
            </button>

            <span className="zoom-percent">
              {zoom}%
            </span>

          </div>

        </footer>

      </div>

      {/* MINIMIZED SCREEN */}
      {isMinimized && (
        <div className="minimized-screen">

          <p>
            WordOra is minimized. Click the document below to open it again.
          </p>

          <div className="minimized-bar">

            <button
              className="minimized-open"
              title="Restore document"
              onClick={() => setIsMinimized(false)}
            >
              <span className="minimized-logo">W</span>

              <span className="minimized-name">
                {documentName}
              </span>

              {saveStatus === 'unsaved' && (
                <span
                  className="minimized-dot"
                  title="Unsaved changes"
                />
              )}
            </button>

            <button
              title="Restore"
              onClick={() => setIsMinimized(false)}
            >
              <Square size={13} />
            </button>

            <button
              className="close-button"
              title="Close document"
              onClick={requestClose}
            >
              <X size={15} />
            </button>

          </div>

        </div>
      )}

      {/* SAVE CHANGES DIALOG */}
      {showCloseDialog && (
        <div className="dialog-overlay">

          <div
            className="dialog"
            role="dialog"
            aria-modal="true"
            aria-labelledby="close-dialog-title"
          >
            <h3 id="close-dialog-title">WordOra</h3>

            <p>
              Do you want to save changes to "{documentName}"?
            </p>

            <div className="dialog-buttons">

              <button
                className="dialog-primary"
                onClick={saveAndClose}
              >
                Save
              </button>

              <button onClick={closeWithoutSaving}>
                Don't Save
              </button>

              <button onClick={() => setShowCloseDialog(false)}>
                Cancel
              </button>

            </div>

          </div>

        </div>
      )}

      {/* A GUEST TRIED A FEATURE THAT NEEDS AN ACCOUNT */}
      <SignInRequiredDialog
        feature={lockedFeature}
        onLogin={() => {
          setLockedFeature(null);
          setAuthModal('login');
        }}
        onSignup={() => {
          setLockedFeature(null);
          setAuthModal('signup');
        }}
        onClose={() => setLockedFeature(null)}
      />

      {showShortcuts && <ShortcutsDialog onClose={() => setShowShortcuts(false)} />}

      {/* SAVED SOMEWHERE ELSE: ASK WHAT TO DO */}
      {conflict && (
        <div className="dialog-overlay">

          <div
            className="dialog"
            role="alertdialog"
            aria-modal="true"
          >
            <h3>WordOra</h3>

            <p>
              This document was changed in another tab or on another
              device after you opened it. What do you want to do?
            </p>

            <div className="dialog-buttons">

              <button
                className="dialog-primary"
                onClick={keepMyVersion}
              >
                Keep my version
              </button>

              <button onClick={loadLatest}>
                Load the latest
              </button>

              <button onClick={() => { setConflict(false); setConflictDeferred(true); }}>
                Decide later
              </button>

            </div>

          </div>

        </div>
      )}

      {/* DOCUMENT NOT FOUND */}
      {loadError && (
        <div className="dialog-overlay">

          <div className="dialog" role="alert">

            <h3>WordOra</h3>

            <p>
              {loadErrorText ||
                'This document could not be found. It may have been deleted.'}
            </p>

            <div className="dialog-buttons">
              <button
                className="dialog-primary"
                onClick={() => navigate('/dashboard')}
              >
                Back to dashboard
              </button>
            </div>

          </div>

        </div>
      )}

      {/* FILE BACKSTAGE */}
      {showBackstage && (
        <FileBackstage
          initialSection={backstageSection}
          doc={doc}
          getContent={getContent}
          isDirty={saveStatus === 'unsaved'}
          onSave={saveDocument}
          onRename={renameDocument}
          onRestored={restoreFromHistory}
          onDocUpdate={patchDoc}
          onBack={() => setShowBackstage(false)}
          onMinimize={() => {
            setShowBackstage(false);
            minimizeDocument();
          }}
          onClose={() => {
            setShowBackstage(false);
            requestClose();
          }}
        />
      )}

      {/* FIND AND REPLACE */}
      {findDialog && !isMinimized && (
        <FindReplaceDialog
          quill={quill}
          tab={findDialog}
          onTabChange={setFindDialog}
          onClose={() => setFindDialog(null)}
        />
      )}

      {/* AUTHENTICATION POPUPS */}
      {authModal === 'login' && (
        <Login
          isModal
          onClose={() => setAuthModal(null)}
          onSuccess={() => {
            setAuthModal(null);
            navigate('/dashboard');
          }}
          onSwitch={switchAuth}
        />
      )}

      {authModal === 'signup' && (
        <Signup
          isModal
          onClose={() => setAuthModal(null)}
          onSuccess={() => {
            setAuthModal(null);
            navigate('/dashboard');
          }}
          onSwitch={switchAuth}
        />
      )}

      {authModal === 'forgot' && (
        <ForgotPassword
          isModal
          onClose={() => setAuthModal(null)}
          onSwitch={switchAuth}
        />
      )}

    </>
  );
}

export default Editor;



