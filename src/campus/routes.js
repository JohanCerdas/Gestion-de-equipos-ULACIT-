import { CATEGORY_LABELS } from './rules.js';
export function resolveRoute(hash, allowed) {
  const [requested, category] = String(hash).replace(/^#/, '').split('/');
  const page = allowed.includes(requested) ? requested : 'home';
  const selected = page === 'catalog' && Object.hasOwn(CATEGORY_LABELS, category) ? category : '';
  return { page, category: selected, hash: `#${page}${selected ? '/' + selected : ''}` };
}
