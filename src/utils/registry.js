import { PRIMITIVE_CATEGORIES } from '../constants/categories.js';

/**
 * Filter registry entries by active category ID.
 * @param {Array} registry
 * @param {string} categoryId
 */
export function filterRegistryByCategory(registry, categoryId) {
  if (!Array.isArray(registry)) return [];
  if (!categoryId || categoryId === 'all') return registry;
  return registry.filter((item) => Array.isArray(item.categories) && item.categories.includes(categoryId));
}

/**
 * Count how many components belong to a given category.
 * @param {Array} registry
 * @param {string} categoryId
 */
export function countRegistryByCategory(registry, categoryId) {
  return filterRegistryByCategory(registry, categoryId).length;
}

/**
 * Determine if a component should be centered inside a primitive container.
 * @param {object|undefined} componentData
 * @param {string} previewId
 */
export function isPrimitiveComponent(componentData, previewId) {
  if (previewId === 'FlipDiskMatrix') return true;
  return Boolean(componentData?.categories?.some((c) => PRIMITIVE_CATEGORIES.includes(c)));
}

/**
 * Check whether component source code contains dark-mode styles.
 * @param {string|undefined} sourceCode
 */
export function hasDarkModeSupport(sourceCode) {
  if (!sourceCode) return false;
  return (
    sourceCode.includes('dark:') ||
    sourceCode.includes('.dark') ||
    sourceCode.includes('[data-theme="dark"]')
  );
}
