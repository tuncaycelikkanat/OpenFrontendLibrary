import React, { useState, lazy, Suspense, useEffect } from 'react';
import registry from './data/registry.json';

// Category List
const CATEGORIES = [
  { id: 'all', name: 'All', icon: '✨' },
  { id: 'panels', name: 'Panels', icon: '🔲' },
  { id: 'animations', name: 'Animations', icon: '🪄' },
  { id: 'buttons', name: 'Buttons', icon: '👆' },
  { id: 'cards', name: 'Cards', icon: '🃏' },
  { id: 'text', name: 'Text Effects', icon: '📝' },
  { id: 'loaders', name: 'Loaders', icon: '⏳' },
  { id: 'navs', name: 'Navbars', icon: '🧭' },
  { id: 'forms', name: 'Forms', icon: '📋' },
];

const rawModules = import.meta.glob('./components/elements/*.tsx', { as: 'raw', eager: true });

function supportsDarkMode(id) {
  const code = rawModules[`./components/elements/${id}.tsx`];
  if (!code) return false;
  return code.includes('dark:') || code.includes('.dark') || code.includes('[data-theme="dark"]');
}
// Dynamic Component Loader — lazily import each component once and cache it so
// the lazy wrapper isn't recreated on every render.
const componentCache = new Map();
function getComponent(id) {
  if (!componentCache.has(id)) {
    componentCache.set(id, lazy(() => import(`./components/elements/${id}.tsx`)));
  }
  return componentCache.get(id);
}

function DynamicComponent({ id }) {
  const Component = getComponent(id);

  return (
    <Suspense fallback={<div className="flex items-center justify-center h-full w-full text-gray-500 animate-pulse">Loading...</div>}>
      <Component className="w-full transition-colors duration-300">
        {/* We pass a generic fallback child. Components that accept children (like BorderBeamPanel) will render this, fixing the empty text issue! Components that ignore children (like LipScroll) won't be affected. */}
        <div className="flex flex-col items-center justify-center p-4 text-center">
          <span className="text-sm font-semibold opacity-90">Example Content</span>
        </div>
      </Component>
    </Suspense>
  );
}

// Grid Item Preview Card
function GridCard({ title, id, onOpen, effectiveTheme, onToggleTheme }) {
  const isDark = effectiveTheme === 'dark';

  return (
    <div className="flex flex-col group relative">
      {/* Thumbnail Area */}
      <div className={`relative w-full aspect-[4/3] rounded-xl overflow-hidden border transition-all duration-300 group-hover:shadow-lg ${isDark ? 'bg-[#0A0A0A] border-gray-800 group-hover:border-gray-600 group-hover:shadow-white/5' : 'bg-gray-100 border-gray-200 group-hover:border-gray-400 group-hover:shadow-black/5'}`}>

        {/* Iframe fills the card; each component is responsible for fitting itself. */}
        <iframe
          src={`/?preview=${id}&theme=${effectiveTheme}`}
          className="absolute inset-0 w-full h-full border-0 bg-transparent z-0"
          title={`${title} preview`}
          loading="lazy"
          allow="autoplay; fullscreen"
        />

        {/* Expand Button */}
        <button 
          onClick={(e) => { e.stopPropagation(); onOpen(id); }}
          className="absolute top-3 right-3 z-10 bg-black/70 hover:bg-black text-white backdrop-blur-md p-2 rounded-lg opacity-70 hover:opacity-100 transition-opacity flex items-center justify-center border border-white/20 shadow-xl"
          title="Full Screen Preview"
        >
          ⛶
        </button>
      </div>

      {/* Title Area */}
      <div className="mt-3 flex items-center justify-between px-1">
        <div 
          className="flex items-center gap-2 cursor-pointer flex-1"
          onClick={() => onOpen(id)}
        >
          <div className="w-5 h-5 rounded-full bg-gradient-to-br from-indigo-500 to-purple-600 shrink-0 shadow-inner"></div>
          <span className={`text-sm font-medium truncate transition-colors ${isDark ? 'text-gray-300 group-hover:text-white' : 'text-gray-700 group-hover:text-black'}`}>
            {title}
          </span>
        </div>
        {supportsDarkMode(id) && (
          <button 
             onClick={(e) => { e.stopPropagation(); onToggleTheme(id); }}
             className={`p-1.5 rounded-md transition-colors flex-shrink-0 ml-2 ${isDark ? 'bg-gray-800 hover:bg-gray-700 text-yellow-400' : 'bg-gray-200 hover:bg-gray-300 text-blue-600'}`}
             title={`Switch ${title} to ${isDark ? 'Light' : 'Dark'} mode`}
          >
             {isDark ? '☀️' : '🌙'}
          </button>
        )}
      </div>
    </div>
  );
}

function App() {
  const urlParams = new URLSearchParams(window.location.search);
  const previewId = urlParams.get('preview');
  const iframeTheme = urlParams.get('theme') || 'dark';

  // All hooks are declared unconditionally at the top so their call order is
  // stable across every render (fixes the previous rules-of-hooks error).
  const [activeCategory, setActiveCategory] = useState('all');
  const [fullScreenId, setFullScreenId] = useState(null);
  const [copied, setCopied] = useState(false);
  const [theme, setTheme] = useState('dark');
  const [localThemes, setLocalThemes] = useState({});

  // Close the full-screen modal with the Escape key.
  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'Escape') setFullScreenId(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const getEffectiveTheme = (id) => localThemes[id] || theme;
  const toggleLocalTheme = (id) => {
    setLocalThemes(prev => ({
      ...prev,
      [id]: getEffectiveTheme(id) === 'dark' ? 'light' : 'dark'
    }));
  };

  const handleCopy = async () => {
    if (!fullScreenId) return;
    const activeElement = registry.find(el => el.id === fullScreenId);
    if (!activeElement) return;
    try {
      const modulePath = `./components/elements/${activeElement.id}.tsx`;
      if (rawModules[modulePath]) {
          const rawCode = await rawModules[modulePath]();
          await navigator.clipboard.writeText(rawCode);
          setCopied(true);
          setTimeout(() => setCopied(false), 2000);
      } else {
          alert('Code not found!');
      }
    } catch(e) {
      console.error(e);
      alert('Failed to copy');
    }
  };

  // IF WE ARE INSIDE AN IFRAME, ONLY RENDER THE COMPONENT
  if (previewId) {
    const isDark = iframeTheme === 'dark';
    const compData = registry.find(el => el.id === previewId);
    // If the component belongs to these primitive categories, we center it and limit its width.
    // Otherwise (like templates or full-page animations), we let it span 100% naturally.
    const isPrimitive = compData?.categories?.some(c =>
      ['panels', 'cards', 'text', 'buttons', 'loaders', 'forms', 'navs'].includes(c)
    ) || previewId === 'FlipDiskMatrix';

    // Scroll-triggered components (e.g. scroll-driven animations) keep a scrollable
    // page so their effect works; everything else is locked to a fixed, centered
    // frame so the preview never scrolls.
    const scrollable = compData?.scroll === true;

    return (
      <div className={`w-full bg-transparent ${isDark ? 'dark text-white' : 'text-black'} ${
        scrollable
          ? 'min-h-screen'
          : isPrimitive
            ? 'min-h-screen'
            : 'h-[100dvh] overflow-hidden'
      } ${
        isPrimitive
          ? 'flex flex-col items-center justify-center p-4 sm:p-8 md:p-12 lg:p-24'
          : ''
      }`}>
        <div className={`${isPrimitive ? 'w-full max-w-4xl mx-auto flex items-center justify-center' : 'w-full h-full'}`}>
          <DynamicComponent id={previewId} />
        </div>
      </div>
    );
  }

  const filteredElements = registry.filter(el =>
    activeCategory === 'all' ? true : el.categories.includes(activeCategory)
  );

  const activeElement = fullScreenId ? registry.find(el => el.id === fullScreenId) : null;
  const isDark = theme === 'dark';

  // FULL SCREEN DETAIL MODAL
  if (activeElement) {
    const activeTheme = getEffectiveTheme(activeElement.id);
    const isModalDark = activeTheme === 'dark';

    return (
      <div className={`fixed inset-0 z-50 w-full min-h-screen flex flex-col ${isModalDark ? 'bg-[#050505] text-white' : 'bg-gray-50 text-black'}`}>
        {/* Top Navbar for Modal */}
        <div className={`h-16 border-b backdrop-blur-lg flex items-center justify-between px-6 shrink-0 z-[60] ${isModalDark ? 'border-gray-800 bg-[#0A0A0A]/80' : 'border-gray-200 bg-white/80'}`}>
          <div className="flex items-center gap-4">
            <h2 className="text-lg font-bold">{activeElement.title}</h2>
            <p className={`text-xs hidden md:block max-w-md truncate ${isModalDark ? 'text-gray-500' : 'text-gray-500'}`}>{activeElement.description}</p>
          </div>
          <div className="flex items-center gap-3">
            {/* Modal Local Theme Toggle */}
            {supportsDarkMode(activeElement.id) && (
              <>
                <button
                  onClick={() => toggleLocalTheme(activeElement.id)}
                  className={`p-2 rounded-md transition-colors ${isModalDark ? 'bg-gray-800 hover:bg-gray-700 text-yellow-400' : 'bg-gray-200 hover:bg-gray-300 text-blue-600'}`}
                  title="Toggle Component Theme"
                >
                  {isModalDark ? '☀️' : '🌙'}
                </button>
                <div className={`w-px h-6 mx-1 ${isModalDark ? 'bg-gray-800' : 'bg-gray-300'}`}></div>
              </>
            )}

            <button
              onClick={handleCopy}
              className={`text-xs font-medium px-4 py-2 rounded-md transition-all flex items-center gap-2 ${copied ? 'bg-green-600 text-white' : (isModalDark ? 'bg-white text-black hover:bg-gray-200' : 'bg-black text-white hover:bg-gray-800')}`}
            >
              <span>{copied ? '✓' : '📋'}</span>
              {copied ? 'Copied!' : 'Copy Code'}
            </button>
            <div className={`w-px h-6 mx-1 ${isModalDark ? 'bg-gray-800' : 'bg-gray-300'}`}></div>
            <button
              onClick={() => {
                setFullScreenId(null);
                window.scrollTo(0, 0);
              }}
              className={`p-2 rounded-md transition-colors ${isModalDark ? 'text-gray-400 hover:text-white hover:bg-gray-800' : 'text-gray-600 hover:text-black hover:bg-gray-200'}`}
              title="Close (Esc)"
            >
              ✕ Close
            </button>
          </div>
        </div>

        {/* Live Component Area - Uses full scrollable space */}
        <div className={`flex-1 w-full relative bg-transparent ${isModalDark ? 'dark' : ''}`}>
           <iframe
             src={`/?preview=${activeElement.id}&theme=${activeTheme}`}
             className="absolute inset-0 w-full h-full border-0 bg-transparent"
             title={`${activeElement.title} full screen preview`}
             loading="lazy"
             allow="autoplay; fullscreen"
           />
        </div>
      </div>
    );
  }

  // MAIN GRID GALLERY LAYOUT
  return (
    <div className={`min-h-screen font-sans flex flex-col md:flex-row transition-colors duration-300 ${isDark ? 'bg-[#000000] text-gray-200' : 'bg-white text-gray-800'}`}>
      
      {/* LEFT SIDEBAR */}
      <aside className={`w-64 border-r h-screen sticky top-0 flex flex-col hidden md:flex shrink-0 ${isDark ? 'bg-[#0A0A0A] border-gray-800' : 'bg-gray-50 border-gray-200'}`}>
        <div className={`p-6 border-b flex flex-col justify-center h-20 ${isDark ? 'border-gray-800' : 'border-gray-200'}`}>
          <h1 className={`text-xl font-bold tracking-tight flex items-center gap-2 ${isDark ? 'text-white' : 'text-black'}`}>
            <span className="w-6 h-6 rounded bg-gradient-to-br from-indigo-500 to-purple-600 flex items-center justify-center text-[10px] text-white shadow-md">✨</span>
            UI Showcase
          </h1>
        </div>
        
        <div className="p-4 flex-1 overflow-y-auto scrollbar-hide">
          <h3 className={`text-[10px] font-bold uppercase tracking-widest mb-4 px-2 ${isDark ? 'text-gray-500' : 'text-gray-400'}`}>Categories</h3>
          <ul className="space-y-1">
            {CATEGORIES.map(cat => {
              const count = cat.id === 'all' 
                ? registry.length 
                : registry.filter(e => e.categories.includes(cat.id)).length;
                
              return (
                <li key={cat.id}>
                  <button
                    onClick={() => setActiveCategory(cat.id)}
                    className={`w-full text-left px-3 py-2.5 rounded-lg text-sm transition-all flex items-center gap-3 cursor-pointer ${
                      activeCategory === cat.id 
                        ? (isDark ? 'bg-gray-800/80 text-white font-medium' : 'bg-gray-200 text-black font-medium')
                        : (isDark ? 'text-gray-400 hover:bg-gray-900 hover:text-gray-200' : 'text-gray-600 hover:bg-gray-100 hover:text-black')
                    }`}
                  >
                    <span className="text-lg opacity-80">{cat.icon}</span>
                    {cat.name}
                    <span className={`ml-auto text-[10px] px-2 py-0.5 rounded-full ${
                      activeCategory === cat.id 
                        ? (isDark ? 'bg-gray-700 text-gray-300' : 'bg-gray-300 text-gray-700')
                        : (isDark ? 'bg-gray-900 text-gray-600' : 'bg-gray-100 text-gray-400')
                    }`}>
                      {count}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        </div>
        
        {/* Theme Toggle Button at Bottom of Sidebar */}
        <div className={`p-4 border-t flex items-center justify-between ${isDark ? 'border-gray-800' : 'border-gray-200'}`}>
           <span className="text-sm font-medium opacity-80">Theme</span>
           <button 
             onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
             className={`p-2 rounded-md transition-colors ${isDark ? 'bg-gray-800 hover:bg-gray-700 text-yellow-400' : 'bg-gray-200 hover:bg-gray-300 text-blue-600'}`}
             title="Toggle Theme"
           >
             {isDark ? '☀️' : '🌙'}
           </button>
        </div>
      </aside>

      {/* RIGHT CONTENT AREA */}
      <main className="flex-1 p-6 md:p-10 h-screen overflow-y-auto">
        <div className="max-w-[1400px] mx-auto">
          
          <header className={`mb-10 flex items-end justify-between border-b pb-6 ${isDark ? 'border-gray-800' : 'border-gray-200'}`}>
            <div>
              <h2 className={`text-3xl font-bold ${isDark ? 'text-white' : 'text-black'}`}>
                {CATEGORIES.find(c => c.id === activeCategory)?.name}
              </h2>
              <p className={`text-sm mt-2 ${isDark ? 'text-gray-500' : 'text-gray-500'}`}>
                Explore {filteredElements.length} {filteredElements.length === 1 ? 'component' : 'components'}.
              </p>
            </div>
            {/* Mobile theme toggle */}
            <button 
              onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
              className={`md:hidden p-2 rounded-md transition-colors ${isDark ? 'bg-gray-800 text-yellow-400' : 'bg-gray-200 text-blue-600'}`}
            >
              {isDark ? '☀️' : '🌙'}
            </button>
          </header>

          {/* GRID LAYOUT */}
          {filteredElements.length > 0 ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-x-6 gap-y-10">
              {filteredElements.map(element => (
                <GridCard 
                  key={element.id}
                  id={element.id}
                  title={element.title} 
                  onOpen={setFullScreenId}
                  effectiveTheme={getEffectiveTheme(element.id)}
                  onToggleTheme={toggleLocalTheme}
                />
              ))}
            </div>
          ) : (
            <div className={`text-center py-32 rounded-2xl border border-dashed ${isDark ? 'bg-[#0A0A0A] border-gray-800' : 'bg-gray-50 border-gray-300'}`}>
              <span className="text-4xl mb-4 block">📭</span>
              <p className={`text-lg ${isDark ? 'text-gray-400' : 'text-gray-600'}`}>No components found here.</p>
              <p className={`text-sm mt-2 ${isDark ? 'text-gray-600' : 'text-gray-400'}`}>More components coming soon.</p>
            </div>
          )}
          
        </div>
      </main>
      
    </div>
  );
}

export default App;
