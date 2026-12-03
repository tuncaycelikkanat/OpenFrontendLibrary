import React, { useState, useEffect } from 'react';
import registry from './data/registry.json';
import { CATEGORIES } from './constants/categories.js';
import { filterRegistryByCategory, hasDarkModeSupport } from './utils/registry.js';
import { Sidebar } from './components/layout/Sidebar.jsx';
import { GridCard } from './components/gallery/GridCard.jsx';
import { PreviewFrame } from './components/gallery/PreviewFrame.jsx';
import { PreviewModal } from './components/gallery/PreviewModal.jsx';

const rawModules = import.meta.glob('./components/elements/*.tsx', {
  query: '?raw',
  import: 'default',
  eager: true,
});

function supportsDarkMode(id) {
  return hasDarkModeSupport(rawModules[`./components/elements/${id}.tsx`]);
}

function App() {
  const urlParams = new URLSearchParams(window.location.search);
  const previewId = urlParams.get('preview');
  const iframeTheme = urlParams.get('theme') || 'dark';

  const [activeCategory, setActiveCategory] = useState('all');
  const [fullScreenId, setFullScreenId] = useState(null);
  const [copied, setCopied] = useState(false);
  const [theme, setTheme] = useState('dark');
  const [localThemes, setLocalThemes] = useState({});

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'Escape') setFullScreenId(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const getEffectiveTheme = (id) => localThemes[id] || theme;
  const toggleLocalTheme = (id) => {
    setLocalThemes((prev) => ({
      ...prev,
      [id]: getEffectiveTheme(id) === 'dark' ? 'light' : 'dark',
    }));
  };
  const toggleGlobalTheme = () => setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'));

  const handleCopy = async () => {
    if (!fullScreenId) return;
    const activeElement = registry.find((el) => el.id === fullScreenId);
    if (!activeElement) return;
    try {
      const modulePath = `./components/elements/${activeElement.id}.tsx`;
      const rawCode = rawModules[modulePath];
      if (rawCode) {
        await navigator.clipboard.writeText(rawCode);
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
      } else {
        alert('Code not found!');
      }
    } catch (e) {
      console.error(e);
      alert('Failed to copy');
    }
  };

  if (previewId) {
    return <PreviewFrame previewId={previewId} iframeTheme={iframeTheme} registry={registry} />;
  }

  const filteredElements = filterRegistryByCategory(registry, activeCategory);
  const activeElement = fullScreenId ? registry.find((el) => el.id === fullScreenId) : null;
  const isDark = theme === 'dark';

  if (activeElement) {
    return (
      <PreviewModal
        activeElement={activeElement}
        activeTheme={getEffectiveTheme(activeElement.id)}
        darkModeSupported={supportsDarkMode(activeElement.id)}
        copied={copied}
        onToggleTheme={toggleLocalTheme}
        onCopy={handleCopy}
        onClose={() => {
          setFullScreenId(null);
          window.scrollTo(0, 0);
        }}
      />
    );
  }

  return (
    <div
      className={`min-h-screen flex flex-col md:flex-row font-sans transition-colors duration-300 ${
        isDark ? 'bg-[#050505] text-white' : 'bg-white text-black'
      }`}
    >
      <Sidebar
        registry={registry}
        activeCategory={activeCategory}
        onSelectCategory={setActiveCategory}
        theme={theme}
        onToggleTheme={toggleGlobalTheme}
      />

      <main className="flex-1 p-6 md:p-10 h-screen overflow-y-auto">
        <div className="max-w-[1400px] mx-auto">
          <header
            className={`mb-10 flex items-end justify-between border-b pb-6 ${
              isDark ? 'border-gray-800' : 'border-gray-200'
            }`}
          >
            <div>
              <h2 className={`text-3xl font-bold ${isDark ? 'text-white' : 'text-black'}`}>
                {CATEGORIES.find((c) => c.id === activeCategory)?.name}
              </h2>
              <p className="text-sm mt-2 text-gray-500">
                Explore {filteredElements.length}{' '}
                {filteredElements.length === 1 ? 'component' : 'components'}.
              </p>
            </div>
            <button
              onClick={toggleGlobalTheme}
              className={`md:hidden p-2 rounded-md transition-colors ${
                isDark ? 'bg-gray-800 text-yellow-400' : 'bg-gray-200 text-blue-600'
              }`}
            >
              {isDark ? '☀️' : '🌙'}
            </button>
          </header>

          {filteredElements.length > 0 ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-x-6 gap-y-10">
              {filteredElements.map((element) => (
                <GridCard
                  key={element.id}
                  id={element.id}
                  title={element.title}
                  onOpen={setFullScreenId}
                  effectiveTheme={getEffectiveTheme(element.id)}
                  onToggleTheme={toggleLocalTheme}
                  darkModeSupported={supportsDarkMode(element.id)}
                />
              ))}
            </div>
          ) : (
            <div
              className={`text-center py-32 rounded-2xl border border-dashed ${
                isDark ? 'bg-[#0A0A0A] border-gray-800' : 'bg-gray-50 border-gray-300'
              }`}
            >
              <span className="text-4xl mb-4 block">📭</span>
              <p className={`text-lg ${isDark ? 'text-gray-400' : 'text-gray-600'}`}>
                No components found here.
              </p>
              <p className={`text-sm mt-2 ${isDark ? 'text-gray-600' : 'text-gray-400'}`}>
                More components coming soon.
              </p>
            </div>
          )}
        </div>
      </main>
    </div>
  );
}

export default App;
