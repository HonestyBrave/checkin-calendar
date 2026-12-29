/** 线性小图标（内联 SVG，颜色跟随 currentColor） */

export const iconToday = (active: boolean): string => `
<svg width="24" height="24" viewBox="0 0 24 24" fill="none">
  <rect x="3.2" y="4.8" width="17.6" height="16" rx="4.2" stroke="currentColor" stroke-width="${active ? 2 : 1.7}" ${active ? 'fill="currentColor" fill-opacity=".10"' : ''}/>
  <path d="M3.2 9.4h17.6" stroke="currentColor" stroke-width="1.7"/>
  <path d="M8 3v3.2M16 3v3.2" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"/>
  <path d="M8.4 14.6l2.3 2.3 4.7-4.7" stroke="currentColor" stroke-width="${active ? 2.1 : 1.8}" stroke-linecap="round" stroke-linejoin="round"/>
</svg>`;

export const iconPlans = (active: boolean): string => `
<svg width="24" height="24" viewBox="0 0 24 24" fill="none">
  <circle cx="12" cy="12" r="8.6" stroke="currentColor" stroke-width="${active ? 2 : 1.7}" ${active ? 'fill="currentColor" fill-opacity=".10"' : ''}/>
  <path d="M12 7.4V12l3.1 1.9" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/>
  <path d="M12 3.4v1.2M20.6 12h-1.2M12 20.6v-1.2M3.4 12h1.2" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" ${active ? '' : 'opacity="0"'}/>
</svg>`;

export const iconMe = (active: boolean): string => `
<svg width="24" height="24" viewBox="0 0 24 24" fill="none">
  <circle cx="12" cy="8.2" r="3.9" stroke="currentColor" stroke-width="${active ? 2 : 1.7}" ${active ? 'fill="currentColor" fill-opacity=".10"' : ''}/>
  <path d="M4.6 20c.7-3.6 3.6-5.6 7.4-5.6s6.7 2 7.4 5.6" stroke="currentColor" stroke-width="${active ? 2 : 1.7}" stroke-linecap="round"/>
</svg>`;

export const iconMail = `
<svg width="19" height="19" viewBox="0 0 24 24" fill="none">
  <rect x="3" y="5.5" width="18" height="13" rx="3.2" stroke="currentColor" stroke-width="1.7"/>
  <path d="M4 7.5l8 5.4 8-5.4" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/>
</svg>`;

export const iconDownload = `
<svg width="17" height="17" viewBox="0 0 24 24" fill="none">
  <path d="M12 4v10.5m0 0l-4-4m4 4l4-4" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>
  <path d="M4.5 17v1.2c0 1 .8 1.8 1.8 1.8h11.4c1 0 1.8-.8 1.8-1.8V17" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>
</svg>`;

export const iconCopy = `
<svg width="17" height="17" viewBox="0 0 24 24" fill="none">
  <rect x="8.5" y="8.5" width="11" height="11" rx="2.6" stroke="currentColor" stroke-width="1.7"/>
  <path d="M15.5 8.5V6.8c0-1.2-1-2.2-2.2-2.2H6.8c-1.2 0-2.2 1-2.2 2.2v6.5c0 1.2 1 2.2 2.2 2.2h1.7" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/>
</svg>`;

export const iconRestore = `
<svg width="19" height="19" viewBox="0 0 24 24" fill="none">
  <path d="M4.5 12a7.5 7.5 0 1 0 2.4-5.5" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>
  <path d="M4 5v4h4" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>
  <path d="M12 8.6V12l2.4 1.5" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>
</svg>`;

export const iconFile = `
<svg width="19" height="19" viewBox="0 0 24 24" fill="none">
  <path d="M7 3.5h6.6L18.5 8v10.5c0 1.1-.9 2-2 2H7c-1.1 0-2-.9-2-2v-13c0-1.1.9-2 2-2z" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"/>
  <path d="M13.2 3.8V8h4.4" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"/>
  <path d="M8.8 13.2h6.4M8.8 16.4h4.4" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/>
</svg>`;

export const iconPalette = `
<svg width="19" height="19" viewBox="0 0 24 24" fill="none">
  <path d="M12 3.5c-4.8 0-8.5 3.6-8.5 8.2 0 4.7 3.7 8.3 8.3 8.3 1.5 0 2.4-.8 2.4-1.9 0-.9-.5-1.4-.5-2.1 0-1 .8-1.7 1.9-1.7h2c2 0 3.4-1.4 3.4-3.5 0-4.1-3.7-7.3-9-7.3z" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"/>
  <circle cx="7.6" cy="11.2" r="1.2" fill="currentColor"/>
  <circle cx="10.2" cy="7.5" r="1.2" fill="currentColor"/>
  <circle cx="14.4" cy="7.5" r="1.2" fill="currentColor"/>
</svg>`;

export const iconChevron = `
<svg width="16" height="16" viewBox="0 0 24 24" fill="none">
  <path d="M9.5 5.5L16 12l-6.5 6.5" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
</svg>`;
