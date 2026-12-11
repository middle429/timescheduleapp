import React, { useMemo } from 'react';
import { motion } from 'framer-motion';
import { Pipette, RotateCcw, Check } from 'lucide-react';
import { ColorPalette, DEFAULT_PALETTES, getPaletteById } from '../types';

function hexToHsl(hex: string): { h: number; s: number; l: number } {
  const clean = hex.replace('#', '');
  const full =
    clean.length === 3
      ? clean
          .split('')
          .map((c) => c + c)
          .join('')
      : clean.padEnd(6, '0');
  const r = parseInt(full.slice(0, 2), 16) / 255;
  const g = parseInt(full.slice(2, 4), 16) / 255;
  const b = parseInt(full.slice(4, 6), 16) / 255;

  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  let h = 0;
  let s = 0;
  const l = (max + min) / 2;

  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    switch (max) {
      case r:
        h = (g - b) / d + (g < b ? 6 : 0);
        break;
      case g:
        h = (b - r) / d + 2;
        break;
      case b:
        h = (r - g) / d + 4;
        break;
    }
    h /= 6;
  }

  return {
    h: Math.round(h * 360),
    s: Math.round(s * 100),
    l: Math.round(l * 100),
  };
}

function hslToHex(h: number, s: number, l: number): string {
  const sNorm = s / 100;
  const lNorm = l / 100;
  const c = (1 - Math.abs(2 * lNorm - 1)) * sNorm;
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
  const m = lNorm - c / 2;
  let r = 0;
  let g = 0;
  let b = 0;

  if (h >= 0 && h < 60) {
    r = c;
    g = x;
  } else if (h >= 60 && h < 120) {
    r = x;
    g = c;
  } else if (h >= 120 && h < 180) {
    g = c;
    b = x;
  } else if (h >= 180 && h < 240) {
    g = x;
    b = c;
  } else if (h >= 240 && h < 300) {
    r = x;
    b = c;
  } else {
    r = c;
    b = x;
  }

  const toHex = (v: number) =>
    Math.round((v + m) * 255)
      .toString(16)
      .padStart(2, '0');

  return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
}

interface TagColorPickerProps {
  palettes: ColorPalette[];
  selectedPaletteId: string;
  customColor?: string;
  onSelectPreset: (paletteId: string) => void;
  onChangeCustomColor: (hex: string) => void;
  onUpdatePresetColor?: (paletteId: string, hex: string) => void;
  onResetPresets?: () => void;
}

export const TagColorPicker: React.FC<TagColorPickerProps> = ({
  palettes,
  selectedPaletteId,
  customColor,
  onSelectPreset,
  onChangeCustomColor,
  onUpdatePresetColor,
  onResetPresets,
}) => {
  const currentPreset = getPaletteById(selectedPaletteId, palettes);
  const effectiveHex =
    customColor && customColor.startsWith('#')
      ? customColor
      : currentPreset.primary;

  const hsl = useMemo(() => hexToHsl(effectiveHex), [effectiveHex]);

  const isPresetModified = useMemo(() => {
    return palettes.some((p) => {
      const def = DEFAULT_PALETTES.find((d) => d.id === p.id);
      return def && def.primary.toLowerCase() !== p.primary.toLowerCase();
    });
  }, [palettes]);

  const canSaveToCurrentPreset =
    Boolean(onUpdatePresetColor) &&
    Boolean(customColor) &&
    effectiveHex.toLowerCase() !== currentPreset.primary.toLowerCase();

  return (
    <div className="tag-color-picker-wrap">
      {/* Preset Swatches Row */}
      <div className="palette-swatches-row">
        {palettes.map((pal) => {
          const isSelected =
            !customColor
              ? selectedPaletteId === pal.id
              : customColor.toLowerCase() === pal.primary.toLowerCase() &&
                selectedPaletteId === pal.id;
          return (
            <motion.button
              key={pal.id}
              type="button"
              whileTap={{ scale: 0.88 }}
              className={`palette-swatch-btn ${isSelected ? 'selected' : ''}`}
              style={{ background: pal.primary }}
              onClick={() => onSelectPreset(pal.id)}
              aria-label={pal.id}
            />
          );
        })}
      </div>

      {/* Free Color Slider & Native Color Picker */}
      <div className="custom-color-control-row">
        <label className="native-color-trigger" aria-label="自由色選択">
          <input
            type="color"
            className="hidden-color-input"
            value={effectiveHex}
            onChange={(e) => onChangeCustomColor(e.target.value)}
          />
          <span
            className="native-color-preview"
            style={{ background: effectiveHex }}
          />
          <Pipette size={13} />
        </label>

        <input
          type="range"
          min={0}
          max={359}
          value={hsl.h}
          className="hue-range-slider"
          aria-label="色相"
          onChange={(e) => {
            const nextHue = Number(e.target.value);
            // Ensure grayscale swatches become colorful when sliding Hue
            const nextSat = hsl.s < 28 ? 78 : hsl.s;
            const nextLight = hsl.l < 35 || hsl.l > 82 ? 64 : hsl.l;
            onChangeCustomColor(hslToHex(nextHue, nextSat, nextLight));
          }}
        />
      </div>

      {(canSaveToCurrentPreset || (onResetPresets && isPresetModified)) && (
        <div className="preset-sync-actions">
          {canSaveToCurrentPreset && onUpdatePresetColor && (
            <button
              type="button"
              className="mini-action-btn is-primary-subtle"
              onClick={() => {
                onUpdatePresetColor(selectedPaletteId, effectiveHex);
              }}
            >
              <Check size={12} />
              プリセット更新
            </button>
          )}

          {onResetPresets && isPresetModified && (
            <button
              type="button"
              className="mini-action-btn"
              onClick={onResetPresets}
            >
              <RotateCcw size={12} />
              初期色
            </button>
          )}
        </div>
      )}
    </div>
  );
};
