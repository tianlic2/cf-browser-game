// Only the public edition renderer installs these styles. The inventory and
// B panel can rebuild their cards freely without a DOM observer or frame hook.
export function installEditionCards() {
  if (document.getElementById('edition-card-styles')) return;
  const link = document.createElement('link');
  link.id = 'edition-card-styles';
  link.rel = 'stylesheet';
  link.href = new URL('../../styles/edition_cards.css?v=1', import.meta.url).href;
  document.head.append(link);
}
