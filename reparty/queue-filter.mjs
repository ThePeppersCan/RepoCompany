// Keep a row's search keys for as long as the row is mounted. A playlist or
// room change can drop the whole list without retaining its artwork or actions.
export function createQueueFilter(list, describe) {
  const keys = new WeakMap();
  const empty = document.createElement('li');
  empty.className = 'empty-list';
  empty.innerHTML = '<span>⌕</span><strong>No matches.</strong><p></p>';

  function add(row, item) {
    keys.set(row, [item.title.toLowerCase(), String(item.added_by || '').toLowerCase()]);
  }

  function apply(value) {
    const text = value.trim(), query = text.toLowerCase();
    let total = 0, found = 0;
    for (const row of list.children) {
      const key = keys.get(row);
      if (!key) continue; // Leave the queue-empty message alone.
      total++;
      const match = !query || key[0].includes(query) || key[1].includes(query);
      if (match) found++;
      if (row.hidden === match) {
        if (!match) row.querySelector('details[open]')?.removeAttribute('open');
        row.hidden = !match;
      }
    }
    list.toggleAttribute('data-filtered', !!query);
    if (!total || found) {
      empty.remove();
      return;
    }
    empty.lastElementChild.textContent = describe(text);
    if (empty.parentNode !== list) list.append(empty);
  }

  return {add, apply};
}
