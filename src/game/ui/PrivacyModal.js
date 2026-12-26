import { getFontFamily, getLang, isRtl, t } from '../i18n/index.js';

const MODAL_ID = 'jv-privacy-modal';

/**
 * Opens the standalone English privacy policy page inside an accessible in-app overlay
 * so it works smoothly inside iframes without calling window.open or losing game state.
 */
export function openPrivacyPolicyModal() {
  if (typeof document === 'undefined') return;
  const existing = document.getElementById(MODAL_ID);
  if (existing) {
    existing.focus();
    return;
  }

  const rtl = isRtl();
  const lang = getLang();
  const uiFont = getFontFamily('ui', lang);

  const overlay = document.createElement('div');
  overlay.id = MODAL_ID;
  overlay.setAttribute('role', 'dialog');
  overlay.setAttribute('aria-modal', 'true');
  overlay.setAttribute('aria-label', t('settings.privacyPolicy'));
  overlay.setAttribute('dir', rtl ? 'rtl' : 'ltr');
  overlay.setAttribute('lang', lang);
  overlay.tabIndex = -1;
  overlay.style.cssText = [
    'position:fixed',
    'inset:0',
    'z-index:9999',
    'display:flex',
    'align-items:center',
    'justify-content:center',
    'padding:16px',
    'background:rgba(12,24,18,0.72)',
    'backdrop-filter:blur(4px)',
  ].join(';');

  const panel = document.createElement('div');
  panel.style.cssText = [
    'width:min(680px,96vw)',
    'height:min(84vh,780px)',
    'display:flex',
    'flex-direction:column',
    'background:#fffaf0',
    'border:3px solid #8a5627',
    'border-radius:18px',
    'overflow:hidden',
    'box-shadow:0 20px 60px rgba(0,0,0,0.45)',
    `font-family:${uiFont}`,
  ].join(';');

  const header = document.createElement('div');
  header.style.cssText = [
    'display:flex',
    'align-items:center',
    'justify-content:space-between',
    'padding:12px 16px',
    'background:#6f4019',
    'color:#fff8e7',
    'border-bottom:2px solid #d9b27a',
  ].join(';');

  const title = document.createElement('strong');
  title.textContent = t('settings.privacyPolicy');
  title.style.cssText = 'font-size:17px;letter-spacing:0.01em;';

  const actions = document.createElement('div');
  actions.style.cssText = 'display:flex;align-items:center;gap:10px;';

  const standaloneLink = document.createElement('a');
  standaloneLink.href = '/privacy-policy.html';
  standaloneLink.textContent = t('common.openPage');
  standaloneLink.rel = 'noopener';
  standaloneLink.style.cssText = [
    'color:#ffe7b3',
    'font-size:13px',
    'font-weight:700',
    'text-decoration:underline',
  ].join(';');

  const closeBtn = document.createElement('button');
  closeBtn.type = 'button';
  closeBtn.textContent = t('common.close');
  closeBtn.style.cssText = [
    'cursor:pointer',
    'border:2px solid #ffdfad',
    'background:#1b8c47',
    'color:#ffffff',
    'font-size:14px',
    'font-weight:800',
    'padding:6px 14px',
    'border-radius:10px',
    `font-family:${uiFont}`,
  ].join(';');

  const iframe = document.createElement('iframe');
  iframe.src = '/privacy-policy.html';
  iframe.title = 'Jewel Vault Privacy Policy';
  iframe.style.cssText = 'flex:1;width:100%;border:0;background:#f6eedc;';

  const close = () => {
    window.removeEventListener('keydown', onKeyDown);
    overlay.remove();
  };

  const onKeyDown = (event) => {
    if (event.key === 'Escape') close();
  };

  closeBtn.addEventListener('click', close);
  overlay.addEventListener('click', (event) => {
    if (event.target === overlay) close();
  });
  window.addEventListener('keydown', onKeyDown);

  actions.append(standaloneLink, closeBtn);
  header.append(title, actions);
  panel.append(header, iframe);
  overlay.append(panel);
  document.body.appendChild(overlay);
  closeBtn.focus();
}
