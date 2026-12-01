// Efeitos de luz e interiores usam o mesmo id do módulo de visão.
export const MOD = "t20-acoes-hud";
// Efeitos de luz: Camuflagem leve (penumbra) e Camuflagem total (escuridão total).
export const STATUS = { PENUMBRA: "camuflagem-leve", ESCURIDAO: "camuflagem-total" };
export const setting = (key) => game.settings.get(MOD, key);
export const tokenFlags = (doc) => doc?.flags?.[MOD] ?? {};
export const sceneFlags = (scene) => scene?.flags?.[MOD] ?? {};
export const clamp = (v, min, max) => Math.min(max, Math.max(min, v));
