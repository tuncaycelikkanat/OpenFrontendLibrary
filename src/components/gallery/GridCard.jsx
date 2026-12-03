import React from 'react';

export function GridCard({
  title,
  id,
  onOpen,
  effectiveTheme,
  onToggleTheme,
  darkModeSupported,
}) {
  const isDark = effectiveTheme === 'dark';

  return (
    <div className="flex flex-col group relative">
      <div
        className={`relative w-full aspect-[4/3] rounded-xl overflow-hidden border transition-all duration-300 group-hover:shadow-lg ${
          isDark
            ? 'bg-[#0A0A0A] border-gray-800 group-hover:border-gray-600 group-hover:shadow-white/5'
            : 'bg-gray-100 border-gray-200 group-hover:border-gray-400 group-hover:shadow-black/5'
        }`}
      >
        <iframe
          src={`/?preview=${id}&theme=${effectiveTheme}`}
          className="absolute inset-0 w-full h-full border-0 bg-transparent z-0"
          title={`${title} preview`}
          loading="lazy"
          allow="autoplay; fullscreen"
        />

        <button
          onClick={(e) => {
            e.stopPropagation();
            onOpen(id);
          }}
          className="absolute top-3 right-3 z-10 bg-black/70 hover:bg-black text-white backdrop-blur-md p-2 rounded-lg opacity-70 hover:opacity-100 transition-opacity flex items-center justify-center border border-white/20 shadow-xl"
          title="Full Screen Preview"
        >
          ⛶
        </button>
      </div>

      <div className="mt-3 flex items-center justify-between px-1">
        <div className="flex items-center gap-2 cursor-pointer flex-1" onClick={() => onOpen(id)}>
          <h3 className="text-sm font-medium opacity-80 group-hover:opacity-100 transition-opacity truncate">
            {title}
          </h3>
          <span className="text-xs opacity-0 group-hover:opacity-60 transition-opacity flex-shrink-0">
            →
          </span>
        </div>

        {darkModeSupported && (
          <button
            onClick={(e) => {
              e.stopPropagation();
              onToggleTheme(id);
            }}
            className={`p-1.5 rounded-md transition-colors flex-shrink-0 ml-2 ${
              isDark
                ? 'bg-gray-800 hover:bg-gray-700 text-yellow-400'
                : 'bg-gray-200 hover:bg-gray-300 text-blue-600'
            }`}
            title={`Switch ${title} to ${isDark ? 'Light' : 'Dark'} mode`}
          >
            {isDark ? '☀️' : '🌙'}
          </button>
        )}
      </div>
    </div>
  );
}
