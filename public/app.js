const $ = s => document.querySelector(s);
let status = '';
const api = (url, opts = {}) => fetch(url, { headers: { 'Content-Type': 'application/json' }, ...opts });
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;' }[c]));

async function refresh() {
  const q = new URLSearchParams({ status, q: $('#search').value });
  const [todos, stats] = await Promise.all([api('/api/todos?' + q).then(r => r.json()), api('/api/stats').then(r => r.json())]);
  $('#stats').innerHTML = [['total','Total'],['active','Active'],['done','Done'],['overdue','Overdue']]
    .map(([k, l]) => `<div class="stat"><b>${stats[k]}</b><small>${l}</small></div>`).join('');
  $('#bar').style.width = stats.completion + '%';
  $('#empty').hidden = todos.length > 0;
  $('#list').innerHTML = todos.map(t => {
    const od = !t.done && t.due && new Date(t.due) < new Date(new Date().toDateString());
    return `<li class="${esc(t.priority)} ${t.done ? 'done' : ''}" data-id="${esc(t.id)}">
      <input type="checkbox" ${t.done ? 'checked' : ''}>
      <div class="t">${esc(t.title)}<div class="meta"><span class="tag">${esc(t.category)}</span>${t.due ? `<span class="${od ? 'od' : ''}">${od ? 'Overdue · ' : 'Due '}${esc(t.due)}</span>` : ''}</div></div>
      <button title="Delete">✕</button></li>`;
  }).join('');
}

$('#add').addEventListener('submit', async e => {
  e.preventDefault();
  await api('/api/todos', { method: 'POST', body: JSON.stringify({
    title: $('#title').value, priority: $('#priority').value, category: $('#category').value, due: $('#due').value }) });
  e.target.reset(); $('#title').focus(); refresh();
});
$('#list').addEventListener('click', async e => {
  const id = e.target.closest('li')?.dataset.id; if (!id) return;
  if (e.target.type === 'checkbox') await api('/api/todos/' + id, { method: 'PUT', body: JSON.stringify({ done: e.target.checked }) });
  else if (e.target.tagName === 'BUTTON') await api('/api/todos/' + id, { method: 'DELETE' });
  else return;
  refresh();
});
$('#tabs').addEventListener('click', e => {
  if (e.target.tagName !== 'BUTTON') return; status = e.target.dataset.s;
  document.querySelectorAll('#tabs button').forEach(b => b.classList.toggle('on', b === e.target)); refresh();
});
$('#search').addEventListener('input', refresh);
$('#clear').addEventListener('click', async () => { await api('/api/todos?completed=true', { method: 'DELETE' }); refresh(); });
$('#theme').addEventListener('click', () => {
  const d = document.documentElement; d.dataset.theme = d.dataset.theme === 'dark' ? '' : 'dark';
});
refresh();
