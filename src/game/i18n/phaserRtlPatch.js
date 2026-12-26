/**
 * Phaser 3 RTL & multilingual font patch.
 * Ensures every Text object renders connected Arabic letters with proper BiDi direction,
 * zero letter-spacing (letterSpacing breaks Arabic ligatures in Canvas 2D),
 * and Cairo / Noto Sans SC fonts with extra vertical padding so glyphs never clip.
 */
import Phaser from 'phaser';
import { getFontFamily, getLang, hasArabic, isRtl } from './index.js';

let patched = false;

function normalizeTextInput(text) {
  if (Array.isArray(text)) return text.join('\n');
  if (text == null) return '';
  return String(text);
}

function applyRtlAndFontToStyle(rawText, style) {
  const str = normalizeTextInput(rawText);
  const lang = getLang();
  const textHasArabic = hasArabic(str);
  const nextStyle = style ? { ...style } : {};

  if (textHasArabic) {
    nextStyle.rtl = true;
    nextStyle.letterSpacing = 0;
    nextStyle.fontFamily = getFontFamily('ui', 'ar');
    const pad = nextStyle.padding || {};
    nextStyle.padding = {
      left: Math.max(4, pad.left || 0),
      right: Math.max(4, pad.right || 0),
      top: Math.max(6, pad.top || 0),
      bottom: Math.max(8, pad.bottom || 0),
    };
  } else if (isRtl(lang)) {
    // Keep pure Latin/number labels (like "Jewel Vault", "30:00", "+5") LTR even in Arabic UI
    if (nextStyle.rtl === undefined) {
      nextStyle.rtl = false;
    }
    if (!nextStyle.fontFamily || nextStyle.fontFamily.includes('Cairo')) {
      nextStyle.fontFamily =
        str === 'Jewel Vault'
          ? '"Fraunces", Georgia, serif'
          : getFontFamily('ui', 'ar');
    }
  } else if (lang === 'zh') {
    nextStyle.rtl = false;
    nextStyle.fontFamily =
      str === 'Jewel Vault'
        ? '"Fraunces", Georgia, serif'
        : getFontFamily('ui', 'zh');
  }

  return nextStyle;
}

export function installPhaserRtlPatch() {
  if (patched) return;
  patched = true;

  const origFactoryText = Phaser.GameObjects.GameObjectFactory.prototype.text;
  Phaser.GameObjects.GameObjectFactory.prototype.text = function patchedText(x, y, text, style) {
    const nextStyle = applyRtlAndFontToStyle(text, style);
    return origFactoryText.call(this, x, y, text, nextStyle);
  };

  const origSetText = Phaser.GameObjects.Text.prototype.setText;
  Phaser.GameObjects.Text.prototype.setText = function patchedSetText(value) {
    const str = normalizeTextInput(value);
    const textHasArabic = hasArabic(str);
    if (this.style) {
      if (textHasArabic) {
        this.style.rtl = true;
        this.letterSpacing = 0;
        const arFont = getFontFamily('ui', 'ar');
        if (this.style.fontFamily !== arFont && typeof this.style.setFontFamily === 'function') {
          this.style.setFontFamily(arFont);
        }
        const pad = this.padding || {};
        this.padding = {
          left: Math.max(4, pad.left || 0),
          right: Math.max(4, pad.right || 0),
          top: Math.max(6, pad.top || 0),
          bottom: Math.max(8, pad.bottom || 0),
        };
      } else if (this.style.rtl === true) {
        this.style.rtl = false;
      }
    }
    return origSetText.call(this, value);
  };
}
