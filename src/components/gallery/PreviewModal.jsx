import React from 'react';

export function PreviewModal({
  activeElement,
  activeTheme,
  darkModeSupported,
  copied,
  onToggleTheme,
  onCopy,
  onClose,
}) {
  const isModalDark = activeTheme === 'dark';

  return (
    <div
      className={`fixed inset-0 z-50 w-full min-h-screen flex flex-col ${
        isModalDark ? 'bg-[#050505] text-white' : 'bg-gray-50 text-black'
      }`}
    >
      <div
        className={`h-16 border-b backdrop-blur-lg flex items-center justify-between px-6 shrink-0 z-[60] ${
          isModalDark ? 'border-gray-800 bg-[#0A0A0A]/80' : 'border-gray-200 bg-white/80'
        }`}
      >
        <div className="flex items-center gap-4">
          <h2 className="text-lg font-bold">{activeElement.title}</h2>
          <p className="text-xs hidden md:block max-w-md truncate text-gray-500">
            {activeElement.description}
          </p>
        </div>

        <div className="flex items-center gap-3">
          {darkModeSupported && (
            <>
              <button
                onClick={() => onToggleTheme(activeElement.id)}
                className={`p-2 rounded-md transition-colors ${
                  isModalDark
                    ? 'bg-gray-800 hover:bg-gray-700 text-yellow-400'
                    : 'bg-gray-200 hover:bg-gray-300 text-blue-600'
                }`}
                title="Toggle Component Theme"
              >
                {isModalDark ? '☀️' : '🌙'}
              </button>
              <div
                className={`w-px h-6 mx-1 ${isModalDark ? 'bg-gray-800' : 'bg-gray-300'}`}
              />
            </>
          )}

          <button
            onClick={onCopy}
            className={`text-xs font-medium px-4 py-2 rounded-md transition-all flex items-center gap-2 ${
              copied
                ? 'bg-green-600 text-white'
                : isModalDark
                  ? 'bg-white text-black hover:bg-gray-200'
                  : 'bg-black text-white hover:bg-gray-800'
            }`}
          >
            <span>{copied ? '✓' : '📋'}</span>
            {copied ? 'Copied!' : 'Copy Code'}
          </button>

          <div className={`w-px h-6 mx-1 ${isModalDark ? 'bg-gray-800' : 'bg-gray-300'}`} />

          <button
            onClick={onClose}
            className={`p-2 rounded-md transition-colors ${
              isModalDark
                ? 'text-gray-400 hover:text-white hover:bg-gray-800'
                : 'text-gray-600 hover:text-black hover:bg-gray-200'
            }`}
            title="Close (Esc)"
          >
            ✕ Close
          </button>
        </div>
      </div>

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
