import { createPlan } from '../../core/store';
import { removePlan } from '../../core/stats';
import type { Repeat } from '../../core/types';
import { appData } from '../state';
import { openModal } from '../components/modal';
import { showToast } from '../components/toast';
import { esc } from '../dom';
import type { AppContext, PlanFormParams } from './types';

const EMOJIS = [
  '📖', '💧', '🏃', '🧘', '✍️', '🌙',
  '🥗', '😴', '🎯', '🎸', '🏋️', '🚴',
  '💻', '🎨', '🧹', '💰', '🐶', '☀️',
];

const COLORS = ['#23C580', '#35A7F0', '#8B7BF5', '#FF9F45', '#F0657A'];

const DAY_LABELS = ['一', '二', '三', '四', '五', '六', '日'];
const ALL_DAYS = [1, 2, 3, 4, 5, 6, 7];

type RepeatType = 'daily' | 'workdays' | 'custom';

export function mountPlanForm(root: HTMLElement, ctx: AppContext, params: PlanFormParams): void {
  const editing = params.mode === 'edit';
  const existing = editing && params.id ? appData.plans.find((p) => p.id === params.id) : undefined;
  if (editing && !existing) {
    ctx.navigate('#/plans');
    return;
  }

  let name = existing?.name ?? '';
  let emoji = existing?.emoji ?? EMOJIS[0];
  let color = existing?.color ?? COLORS[0];
  let repeatType: RepeatType = existing ? existing.repeat.type : 'daily';
  let customDays: number[] =
    existing?.repeat.type === 'custom' && existing.repeat.days.length > 0
      ? [...existing.repeat.days]
      : [...ALL_DAYS];

  const backTarget = existing ? `#/plan/${encodeURIComponent(existing.id)}` : '#/plans';

  root.innerHTML = `
  <div class="sheet-page">
    <div class="sheet">
      <div class="grabber"></div>
      <button class="sheet-close" type="button" data-action="cancel" aria-label="取消">✕</button>
      <div class="sheet-title">${editing ? '编辑计划' : '新建计划'}</div>

      <div class="field-label">计划名称</div>
      <div class="input-box">
        <input id="planName" type="text" maxlength="30" placeholder="例如：每天阅读 20 分钟"
          value="${esc(name)}" autocomplete="off" enterkeyhint="done" />
      </div>

      <div class="field-label">选个图标<small>点一下更换</small></div>
      <div class="emoji-row" id="emojiRow">
        ${EMOJIS.map(
          (e) =>
            `<button class="emoji-opt${e === emoji ? ' sel' : ''}" type="button" data-emoji="${e}" aria-label="图标 ${e}">${e}</button>`,
        ).join('')}
      </div>

      <div class="field-label">重复频率</div>
      <div class="seg" id="repeatSeg">
        <button type="button" data-repeat="daily" class="${repeatType === 'daily' ? 'on' : ''}">每天</button>
        <button type="button" data-repeat="workdays" class="${repeatType === 'workdays' ? 'on' : ''}">工作日</button>
        <button type="button" data-repeat="custom" class="${repeatType === 'custom' ? 'on' : ''}">自定义</button>
      </div>
      <div class="days-pick" id="daysPick" ${repeatType === 'custom' ? '' : 'hidden'}>
        ${DAY_LABELS.map(
          (label, i) =>
            `<button class="day-chip${customDays.includes(i + 1) ? ' on' : ''}" type="button" data-day="${i + 1}">${label}</button>`,
        ).join('')}
      </div>

      <div class="field-label">主题色</div>
      <div class="swatches" id="swatches">
        ${COLORS.map(
          (c) =>
            `<button class="swatch${c === color ? ' on' : ''}" type="button" data-color="${c}" style="background:${c}" aria-label="颜色 ${c}"></button>`,
        ).join('')}
      </div>

      ${
        existing
          ? '<button class="sheet-delete" type="button" data-action="delete">删除这个计划</button>'
          : ''
      }
    </div>
    <button class="sheet-cta" type="button" data-action="save">${editing ? '保存修改' : '创建计划'}</button>
  </div>`;

  const nameInput = root.querySelector<HTMLInputElement>('#planName')!;
  const daysPick = root.querySelector<HTMLElement>('#daysPick')!;

  nameInput.addEventListener('input', () => {
    name = nameInput.value;
  });
  nameInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      handleSave();
    }
  });

  root.querySelectorAll<HTMLButtonElement>('.emoji-opt').forEach((btn) => {
    btn.addEventListener('click', () => {
      emoji = btn.dataset.emoji ?? emoji;
      root.querySelectorAll('.emoji-opt').forEach((el) => el.classList.toggle('sel', el === btn));
    });
  });

  root.querySelectorAll<HTMLButtonElement>('#repeatSeg [data-repeat]').forEach((btn) => {
    btn.addEventListener('click', () => {
      repeatType = (btn.dataset.repeat as RepeatType) ?? 'daily';
      root.querySelectorAll<HTMLButtonElement>('#repeatSeg [data-repeat]').forEach((el) => {
        el.classList.toggle('on', el === btn);
      });
      daysPick.hidden = repeatType !== 'custom';
    });
  });

  root.querySelectorAll<HTMLButtonElement>('.day-chip[data-day]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const day = Number(btn.dataset.day);
      if (customDays.includes(day)) customDays = customDays.filter((d) => d !== day);
      else customDays = [...customDays, day];
      btn.classList.toggle('on', customDays.includes(day));
    });
  });

  root.querySelectorAll<HTMLButtonElement>('.swatch[data-color]').forEach((btn) => {
    btn.addEventListener('click', () => {
      color = btn.dataset.color ?? color;
      root.querySelectorAll('.swatch').forEach((el) => el.classList.toggle('on', el === btn));
    });
  });

  root.querySelector('[data-action="cancel"]')?.addEventListener('click', () => ctx.navigate(backTarget));
  root.querySelector('[data-action="save"]')?.addEventListener('click', handleSave);
  root.querySelector('[data-action="delete"]')?.addEventListener('click', () => {
    if (!existing) return;
    openModal({
      title: '删除计划',
      body: `删除「${existing.name}」后，它的所有打卡记录也会一起删除，且无法恢复。`,
      confirmText: '删除',
      cancelText: '取消',
      danger: true,
      onConfirm: () => {
        removePlan(appData, existing.id);
        ctx.save();
        showToast('已删除计划');
        ctx.navigate('#/plans');
      },
    });
  });

  function handleSave(): void {
    const trimmed = name.trim();
    if (!trimmed) {
      showToast('请填写计划名称');
      nameInput.focus();
      return;
    }
    let repeat: Repeat;
    if (repeatType === 'custom') {
      const days = [...new Set(customDays)].sort((a, b) => a - b);
      if (days.length === 0) {
        showToast('请至少选择一天');
        return;
      }
      repeat = { type: 'custom', days };
    } else if (repeatType === 'workdays') {
      repeat = { type: 'workdays' };
    } else {
      repeat = { type: 'daily' };
    }

    if (existing) {
      existing.name = trimmed;
      existing.emoji = emoji;
      existing.color = color;
      existing.repeat = repeat;
      ctx.save();
      showToast('已保存修改');
      ctx.navigate(`#/plan/${encodeURIComponent(existing.id)}`);
    } else {
      const plan = createPlan({ name: trimmed, emoji, color, repeat });
      appData.plans.push(plan);
      ctx.save();
      showToast('已创建计划');
      ctx.navigate('#/plans');
    }
  }
}
