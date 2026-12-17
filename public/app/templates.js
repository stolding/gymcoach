// GymCoach — Eigen trainingen en sjablonen (Mijn trainingen / gedeeld) en een nieuwe training maken.
// Deel van de app in de browser; public/app.js start alles.
import { openEditor } from '../editor.js';
import { t } from '../i18n.js';
import { askConfirm } from '../dialogs.js';
import { $, api, busy, esc, planIso, state, toast } from './core.js';
import { loadWeekList, renderPlan } from './plan.js';

// ---------- eigen trainingen en sjablonen (Mijn trainingen / gedeeld) ----------
// Context voor de editor (zie editor.js).
export const edCtx = (extra = {}) => ({ state, api, esc, toast, weekLabel: (p) => t('app.weekLbl', { w: planIso(p).w, y: planIso(p).y }), onSaved: (plan) => { state.plan = plan; renderPlan(); }, onTemplates: loadTemplates, ...extra });
let tplTab = 'mine', tplData = { mine: [], shared: [] };
// Haalt de sjablonen op en tekent het paneel Trainingen.
export async function loadTemplates() {
  try { tplData = await api('GET', '/api/templates'); } catch { tplData = { mine: [], shared: [] }; }
  renderTemplates();
}
// Paneel met eigen en gedeelde sjablonen onder het plan.
function renderTemplates() {
  const box = $('#tplCard'); if (!box) return;
  const list = tplTab === 'mine' ? tplData.mine : tplData.shared;
  const item = (x) => `<div class="tpl-item" data-id="${esc(x.id)}">
    <div class="row between wrap gap"><b>${esc(x.name)}</b><span class="muted small">${x.mine ? (x.shared ? `<span class="badge custom">${t('tp.sharedBadge')}</span>` : '') : esc(t('nt.by', { name: x.owner }))}</span></div>
    <div class="muted small">${esc(t('tp.sum', { n: x.count, sets: x.sets, min: x.estMinutes ? t('app.min7', { estMinutes: x.estMinutes }) : '' }))}</div>
    <div class="muted small tpl-ex">${x.exercises.slice(0, 6).map(esc).join(' · ')}${x.exercises.length > 6 ? ' …' : ''}</div>
    <div class="row gap wrap">
      <button class="btn accent small" data-tpl="use">${t('tp.inPlan')}</button>
      ${x.mine ? `<button class="btn ghost small" data-tpl="edit">${t('tp.edit')}</button>
        <button class="btn ghost small" data-tpl="share">${x.shared ? t('tp.unshare') : t('tp.share')}</button>
        <button class="btn ghost small danger-text" data-tpl="del">${t('tp.delete')}</button>` : `<button class="btn ghost small" data-tpl="copy">${t('tp.copyMine')}</button>`}
    </div></div>`;
  box.innerHTML = `<div class="row between wrap gap"><h2 style="margin:0">${t('tp.title')}</h2>
      <div class="row gap"><button class="chip ${tplTab === 'mine' ? 'on' : ''}" data-tpltab="mine">${t('tp.mine', { n: tplData.mine.length })}</button><button class="chip ${tplTab === 'shared' ? 'on' : ''}" data-tpltab="shared">${t('tp.shared', { n: tplData.shared.length })}</button></div></div>
    ${list.length ? `<div class="tpl-grid">${list.map(item).join('')}</div>` : `<p class="muted small">${tplTab === 'mine' ? t('tp.emptyMine') : t('tp.emptyShared')}</p>`}
    ${tplTab === 'shared' && list.length ? `<p class="muted small">${t('tp.weightsNote')}</p>` : ''}`;
}
$('#tplCard').addEventListener('click', async (ev) => {
  const tb = ev.target.closest('[data-tpltab]'); if (tb) { tplTab = tb.dataset.tpltab; renderTemplates(); return; }
  const b = ev.target.closest('[data-tpl]'); if (!b) return;
  const id = b.closest('.tpl-item').dataset.id, act = b.dataset.tpl;
  const x = [...tplData.mine, ...tplData.shared].find((y) => y.id === id); if (!x) return;
  try {
    if (act === 'use') {
      const r = await api('POST', '/api/plan/session', { mode: 'template', from: id });
      state.plan = r.plan; renderPlan(); toast(t('tp.added', { name: x.name }));
    } else if (act === 'edit') {
      const r = await api('GET', '/api/template?id=' + encodeURIComponent(id));
      openEditor(null, edCtx({ template: { session: { ...r.template, key: '__tpl' }, onSave: async (draft) => { await api('POST', '/api/templates', { id, name: draft.name, session: draft }); await loadTemplates(); } } }));
    } else if (act === 'share') {
      await api('PUT', '/api/templates/share', { id, shared: !x.shared }); toast(x.shared ? t('tp.sharedOff') : t('tp.sharedOn')); await loadTemplates();
    } else if (act === 'del') {
      if (!await askConfirm(t('tp.deleteConfirm', { name: x.name }), { danger: true, okText: t('tp.delete') })) return;
      await api('DELETE', '/api/templates?id=' + encodeURIComponent(id)); await loadTemplates();
    } else if (act === 'copy') {
      const r = await api('GET', '/api/template?id=' + encodeURIComponent(id));
      await api('POST', '/api/templates', { name: r.template.name, session: r.template }); tplTab = 'mine'; await loadTemplates();
    }
  } catch (e) { toast(e.message, true); }
});
document.querySelectorAll('.tab').forEach((b) => b.addEventListener('click', () => { if (b.dataset.tab === 'plan') { loadTemplates(); loadWeekList(); } }));

// Venster "Nieuwe training": leeg, sportschool (zonder oefeningen), activiteit, kopie van een training uit het plan, of uit een sjabloon.
export async function openSessionMaker({ replaceKey = null } = {}) {
  if (!state.plan) { toast(t('app.maakEerstEenPlan'), true); return; }
  await loadTemplates();
  let dlg = $('#newSessDlg');
  if (!dlg) { dlg = document.createElement('dialog'); dlg.id = 'newSessDlg'; dlg.className = 'wide-dlg'; document.body.appendChild(dlg); }
  const copies = state.plan.sessions.filter((x) => !x.outdoor && !x.gym && x.key !== replaceKey);
  const opt = (v, label, sub = '') => `<label class="ns-opt"><input type="radio" name="ns" value="${esc(v)}"> <span><b>${esc(label)}</b>${sub ? `<br><span class="muted small">${esc(sub)}</span>` : ''}</span></label>`;
  const title = replaceKey ? t('nt.replaceTitle') : t('nt.title');
  const acts = [['wandelen', t('app.act.wandelen')], ['fietsen', t('app.act.fietsen')], ['hardlopen', t('app.act.hardlopen')], ['zwemmen', t('app.act.zwemmen')], ['padel', t('nt.act.padel')]];
  dlg.innerHTML = `<form method="dialog" class="exd">
    <div class="exd-head"><div><div class="eyebrow">${title}</div><h2>${title}</h2></div><button value="close" class="btn ghost small" aria-label="${t('pk.close')}">✕</button></div>
    <label>${t('nt.name')} <input name="name" maxlength="40" placeholder="${esc(t('nt.namePh'))}"></label>
    <div class="eyebrow" style="margin:0">${t('nt.start')}</div>
    <div class="ns-list">
      ${opt('empty:', t('nt.empty'), t('nt.emptySub'))}
      ${opt('gym:', t('nt.gym'), t('nt.gymSub'))}
      <div class="row gap wrap ns-gym">
        <label>${t('nt.gymMinutes')} <select name="gymMin">${[30, 45, 60, 75, 90].map((m) => `<option value="${m}"${m === 60 ? ' selected' : ''}>${m} min</option>`).join('')}</select></label>
        <label>${t('nt.gymFocus')} <select name="gymFocus"><option value="">${t('gym.noFocus')}</option>${['heel', 'boven', 'benen', 'cardio'].map((f) => `<option value="${f}">${esc(t('gym.focus.' + f))}</option>`).join('')}</select></label>
        <label class="chip-check"><input type="checkbox" name="gymEx" checked><span>${t('nt.gymExercises')}</span></label>
      </div>
      <div class="muted small">${t('nt.activity')} · ${t('nt.activitySub')}</div>
      ${acts.map(([id, label]) => opt('act:' + id, label)).join('')}
      ${opt('act:other', t('nt.actOther'))}
      <input name="actOther" class="ns-other" maxlength="40" placeholder="${esc(t('nt.actOtherPh'))}">
      ${copies.length ? `<div class="muted small">${t('nt.copy')}</div>${copies.map((x) => opt('copy:' + x.key, x.name, t('app.oefeningen', { count: x.exercises.length }))).join('')}` : ''}
      <div class="muted small">${t('nt.mine')}</div>${tplData.mine.length ? tplData.mine.map((x) => opt('template:' + x.id, x.name, t('tp.sum', { n: x.count, sets: x.sets, min: '' }))).join('') : `<div class="muted small">${t('nt.noTpl')}</div>`}
      ${tplData.shared.length ? `<div class="muted small">${t('nt.shared')}</div>${tplData.shared.map((x) => opt('template:' + x.id, x.name, t('nt.by', { name: x.owner }))).join('')}` : ''}
    </div>
    <div class="row gap end"><button value="close" class="btn ghost">${t('ed.cancel')}</button><button type="button" class="btn accent" id="nsMake">${replaceKey ? t('ed.replace') : t('nt.make')}</button></div>
  </form>`;
  dlg.querySelector('input[value="empty:"]').checked = true;
  const makeBtn = dlg.querySelector('#nsMake');
  const syncMake = () => {
    const v = dlg.querySelector('input[name=ns]:checked')?.value || '';
    const act = v.startsWith('act:') || v === 'gym:';
    makeBtn.textContent = replaceKey ? t('ed.replace') : (act ? t('nt.makeAct') : t('nt.make'));
  };
  dlg.querySelectorAll('input[name=ns]').forEach((el) => el.addEventListener('change', () => {
    syncMake();
    if (el.value === 'act:other') dlg.querySelector('input[name=actOther]')?.focus();
  }));
  dlg.querySelector('#nsMake').addEventListener('click', () => busy(dlg.querySelector('#nsMake'), async () => {
    const picked = dlg.querySelector('input[name=ns]:checked').value;
    let mode, from;
    if (picked === 'act:other') {
      mode = 'activity';
      from = dlg.querySelector('input[name=actOther]').value.trim();
      if (!from) { toast(t('nt.actNeed'), true); return; }
    } else if (picked.startsWith('act:')) { mode = 'activity'; from = picked.slice(4); }
    else [mode, from] = picked.split(/:(.*)/s);
    const gymOpts = mode === 'gym' ? { minutes: Number(dlg.querySelector('select[name=gymMin]').value), focus: dlg.querySelector('select[name=gymFocus]').value || undefined, exercises: !!dlg.querySelector('input[name=gymEx]')?.checked } : {};
    try {
      const r = await api('POST', '/api/plan/session', { mode, from, ...gymOpts, name: dlg.querySelector('input[name=name]').value.trim() || undefined, ...(replaceKey ? { replace: replaceKey } : {}) });
      state.plan = r.plan; renderPlan(); dlg.close();
      const made = state.plan.sessions.find((s) => s.key === r.key);
      if (replaceKey) toast(t('ed.replaced', { name: made?.name || '' }));
      if (mode !== 'activity' && mode !== 'gym' && (!replaceKey || mode === 'empty')) openEditor(r.key, edCtx());
    } catch (e) { toast(e.message, true); }
  }));
  dlg.showModal();
}
$('#newSessBtn').addEventListener('click', () => openSessionMaker());
