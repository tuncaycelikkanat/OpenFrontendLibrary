import React, { lazy, Suspense } from 'react';
import { isPrimitiveComponent } from '../../utils/registry.js';

const componentCache = new Map();

function getComponent(id) {
  if (!componentCache.has(id)) {
    componentCache.set(id, lazy(() => import(`../elements/${id}.tsx`)));
  }
  return componentCache.get(id);
}

function DynamicComponent({ id }) {
  const Component = getComponent(id);

  return (
    <Suspense
      fallback={
        <div className="flex items-center justify-center h-full w-full text-gray-500 animate-pulse">
          Loading...
        </div>
      }
    >
      <Component className="w-full transition-colors duration-300">
        <div className="flex flex-col items-center justify-center p-4 text-center">
          <span className="text-sm font-semibold opacity-90">Example Content</span>
        </div>
      </Component>
    </Suspense>
  );
}

export function PreviewFrame({ previewId, iframeTheme, registry }) {
  const isDark = iframeTheme === 'dark';
  const compData = registry.find((el) => el.id === previewId);
  const isPrimitive = isPrimitiveComponent(compData, previewId);
  const scrollable = compData?.scroll === true;

  return (
    <div
      className={`w-full bg-transparent ${isDark ? 'dark text-white' : 'text-black'} ${
        scrollable ? 'min-h-screen' : isPrimitive ? 'min-h-screen' : 'h-[100dvh] overflow-hidden'
      } ${
        isPrimitive ? 'flex flex-col items-center justify-center p-4 sm:p-8 md:p-12 lg:p-24' : ''
      }`}
    >
      <div
        className={
          isPrimitive
            ? 'w-full max-w-4xl mx-auto flex items-center justify-center'
            : 'w-full h-full'
        }
      >
        <DynamicComponent id={previewId} />
      </div>
    </div>
  );
}
