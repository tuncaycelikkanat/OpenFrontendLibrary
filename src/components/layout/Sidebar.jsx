import React from 'react';
import { CATEGORIES } from '../../constants/categories.js';
import { countRegistryByCategory } from '../../utils/registry.js';

export function Sidebar({
  registry,
  activeCategory,
  onSelectCategory,
  theme,
  onToggleTheme,
}) {
  const isDark = theme === 'dark';

  return (
    <aside
      className={`w-full md:w-64 border-b md:border-b-0 md:border-r flex-shrink-0 flex flex-col justify-between transition-colors duration-300 ${
        isDark ? 'bg-[#0A0A0A] border-gray-800' : 'bg-gray-50 border-gray-200'
      }`}
    >
      <div className="p-6">
        <h1 className="text-xl font-bold tracking-wider uppercase mb-2 bg-gradient-to-r from-blue-500 to-purple-500 bg-clip-text text-transparent">
          UI Showcase
        </h1>
        <p className={`text-xs mb-6 ${isDark ? 'text-gray-500' : 'text-gray-500'}`}>
          Interactive Component Library
        </p>

        <ul className="space-y-1">
          {CATEGORIES.map((cat) => {
            const count = countRegistryByCategory(registry, cat.id);
            const active = activeCategory === cat.id;

            return (
              <li key={cat.id}>
                <button
                  onClick={() => onSelectCategory(cat.id)}
                  className={`w-full flex items-center gap-3 px-4 py-2.5 rounded-lg text-sm font-medium transition-all ${
                    active
                      ? isDark
                        ? 'bg-gray-800 text-white shadow-sm'
                        : 'bg-gray-200 text-black shadow-sm'
                      : isDark
                        ? 'text-gray-400 hover:bg-gray-900 hover:text-gray-200'
                        : 'text-gray-600 hover:bg-gray-100 hover:text-gray-900'
                  }`}
                >
                  <span>{cat.icon}</span>
                  <span>{cat.name}</span>
                  <span
                    className={`ml-auto text-[10px] px-2 py-0.5 rounded-full ${
                      active
                        ? isDark
                          ? 'bg-gray-700 text-gray-300'
                          : 'bg-gray-300 text-gray-700'
                        : isDark
                          ? 'bg-gray-900 text-gray-600'
                          : 'bg-gray-100 text-gray-400'
                    }`}
                  >
                    {count}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      </div>

      <div
        className={`p-4 border-t flex items-center justify-between ${
          isDark ? 'border-gray-800' : 'border-gray-200'
        }`}
      >
        <span className="text-sm font-medium opacity-80">Theme</span>
        <button
          onClick={onToggleTheme}
          className={`p-2 rounded-md transition-colors ${
            isDark
              ? 'bg-gray-800 hover:bg-gray-700 text-yellow-400'
              : 'bg-gray-200 hover:bg-gray-300 text-blue-600'
          }`}
          title="Toggle Theme"
        >
          {isDark ? '☀️' : '🌙'}
        </button>
      </div>
    </aside>
  );
}
