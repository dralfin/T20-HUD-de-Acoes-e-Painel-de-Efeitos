import { MOD } from "./constants.mjs";

export function registerSettings(onChange) {
  const reg = (key, scope, type, def, extra = {}) =>
    game.settings.register(MOD, key, {
      name: `T20LUZ.Settings.${key}.Name`,
      hint: `T20LUZ.Settings.${key}.Hint`,
      scope, config: true, type, default: def, onChange, ...extra
    });

  reg("lightEffects", "world", Boolean, true);
  reg("penumbraThreshold", "world", Number, 0.65, { range: { min: 0.3, max: 0.95, step: 0.05 } });
  reg("darknessThreshold", "world", Number, 0.25, { range: { min: 0.05, max: 0.5, step: 0.05 } });
}
