import { MOD, setting } from "./constants.mjs";
import { darknessNoPonto } from "./interiores.mjs";

export function getDarkness() {
  return canvas.environment?.darknessLevel ?? canvas.scene?.environment?.darknessLevel ?? 0;
}

function sourceContains(source, x, y, dist, radius) {
  const shape = source?.shape;
  if (shape?.contains) return shape.contains(x, y); // respeita paredes
  return dist <= radius;
}

/** Coleta luzes de cena e de tokens em pixels. */
export function collectLights() {
  const dp = canvas.dimensions.distancePixels;
  const lights = [];

  for (const light of canvas.lighting.placeables) {
    const doc = light.document;
    const src = light.source;
    if (doc.hidden || src?.active === false || doc.flags?.[MOD]?.aberturaLuz) continue; // luzes simuladas das aberturas não contam
    const cfg = doc.config;
    const dim = Math.abs(cfg.dim) * dp;
    const bright = Math.abs(cfg.bright) * dp;
    const radius = Math.max(dim, bright);
    if (!radius) continue;
    lights.push({
      x: doc.x, y: doc.y, radius, bright,
      lum: cfg.luminosity ?? 0.5,
      negative: !!cfg.negative || !!light.isDarkness,
      animation: cfg.animation?.type ? cfg.animation : null,
      source: src, tokenId: null
    });
  }

  for (const token of canvas.tokens.placeables) {
    const doc = token.document;
    const l = doc.light;
    const src = token.light;
    if (doc.hidden || src?.active === false) continue;
    const dim = Math.abs(l.dim) * dp;
    const bright = Math.abs(l.bright) * dp;
    if (!dim && !bright) continue;
    const ext = token.externalRadius ?? 0;
    lights.push({
      x: token.center.x, y: token.center.y,
      radius: Math.max(dim, bright) + ext, bright: bright + ext,
      lum: l.luminosity ?? 0.5,
      negative: !!l.negative,
      animation: l.animation?.type ? l.animation : null,
      source: src, tokenId: doc.id
    });
  }
  return lights;
}

/** Nível de luz num ponto: 1 = luz plena, ~0.5 = luz fraca, 0 = escuro. */
export function lightLevelAt(x, y, lights) {
  const darkness = darknessNoPonto(x, y); // escuridão da cena ajustada por regiões ("Ajustar nível de escuridão")
  let level = 1 - darkness;
  // A iluminação global da cena não entra no cálculo: a luz segue a escuridão (da cena, do interior
  // ou da região), assim a Camuflagem leve aparece no caminho entre luz normal e escuridão total.

  let negCap = 1;
  let magica = false;
  for (const l of lights) {
    const d = Math.hypot(x - l.x, y - l.y);
    if (d > l.radius || !sourceContains(l.source, x, y, d, l.radius)) continue;
    if (l.negative) {
      negCap = Math.min(negCap, 1 - Math.min(1, Math.abs(l.lum)));
      magica = true; // fonte de escuridão: a área fica em escuridão total
      continue;
    }
    level = Math.max(level, d <= l.bright ? 1 : 0.5);
  }
  return magica ? 0 : Math.min(level, negCap);
}

/** O ponto está na área de uma fonte de escuridão (luz marcada como escuridão)? Escuridão mágica. */
export function emEscuridaoMagica(x, y, lights = collectLights()) {
  return lights.some((l) => {
    if (!l.negative) return false;
    const d = Math.hypot(x - l.x, y - l.y);
    return d <= l.radius && sourceContains(l.source, x, y, d, l.radius);
  });
}

/** "bright" | "dim" (penumbra) | "dark" (escuridão) */
export function classifyLevel(level) {
  if (level < setting("darknessThreshold")) return "dark";
  if (level < setting("penumbraThreshold")) return "dim";
  return "bright";
}
