import { H } from "../hooks.mjs";
// Efeitos de luz: aplica Camuflagem leve/total aos tokens conforme a iluminação.
import { MOD, setting, STATUS } from "./constants.mjs";
import { registerSettings } from "./settings.mjs";
import { updateLightEffects } from "./effects.mjs";
import { onRenderTokenConfig } from "./config-ui.mjs";
import { analisarPonto, darknessNoPonto, emInterior } from "./interiores.mjs";
import { collectLights, lightLevelAt, classifyLevel, emEscuridaoMagica } from "./lighting.mjs";

const effectsRefresh = foundry.utils.debounce(() => updateLightEffects(), 400);

H.once("init", () => {
  registerSettings(() => effectsRefresh());
});

H.on("canvasReady", effectsRefresh);
H.on("lightingRefresh", effectsRefresh);

H.on("updateScene", (scene) => {
  if (scene.id === canvas.scene?.id) effectsRefresh();
});

H.on("updateToken", (doc, change) => {
  if (["x", "y", "elevation", "hidden", "light"].some((k) => k in change)) effectsRefresh();
});

// Regiões de interior, paredes e portas: reavalia os efeitos de luz.
for (const h of ["createRegion", "updateRegion", "deleteRegion", "createRegionBehavior", "updateRegionBehavior", "deleteRegionBehavior",
                 "createWall", "updateWall", "deleteWall"]) {
  H.on(h, effectsRefresh);
}

/** Diagnóstico da luz no local do token: escuridão, regiões, nível, classificação e efeitos. */
export async function diagnosticarLuz(token = canvas.tokens.controlled[0]) {
  if (!token) return ui.notifications.warn("Selecione um token.");
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const { x, y } = token.center;
  const base = canvas.environment?.darknessLevel ?? canvas.scene?.environment?.darknessLevel ?? 0;
  const a = analisarPonto(x, y);
  const local = darknessNoPonto(x, y);
  const gl = canvas.scene?.environment?.globalLight;
  const nivel = lightLevelAt(x, y, collectLights());
  const classe = classifyLevel(nivel);
  const rotulo = { bright: "luz normal (sem camuflagem)", dim: "penumbra (Camuflagem leve)", dark: "escuridão total (Camuflagem total)" }[classe];
  const ef = token.actor?.statuses;
  const linhas = [
    `Escuridão da cena: ${base.toFixed(2)}`,
    `Regiões com “Ajustar nível de escuridão” neste ponto: ${a.ajustes.length ? a.ajustes.map((b) => `modo ${b.system?.mode}, modificador ${b.system?.modifier}`).join(" | ") : "nenhuma"}`,
    `Escuridão no ponto: ${local.toFixed(2)}`,
    `Iluminação global: ${gl?.enabled ? `ligada (escuridão de ${gl.darkness?.min ?? 0} a ${gl.darkness?.max ?? 1}), não influi na camuflagem` : "desligada"}`,
    `Em interior: ${a.dentro ? "sim" : "não"}${a.dentro ? (a.semCamuflagem && !a.ajustes.length ? " (camuflagem de luz desligada no comportamento)" : " (camuflagem pela escuridão do interior e das aberturas)") : ""}`,
    `Nível de luz: ${nivel.toFixed(2)} (limite da penumbra ${setting("penumbraThreshold")}, da escuridão ${setting("darknessThreshold")})`,
    `Fonte de escuridão (escuridão mágica) neste ponto: ${emEscuridaoMagica(x, y) ? "SIM" : "não"}`,
    `Classificação: ${emEscuridaoMagica(x, y) ? "escuridão mágica (Camuflagem total; as visões não ajudam)" : emInterior(x, y) ? "interior sem ajuste: sem camuflagem" : rotulo}`,
    `Efeitos no ator: leve ${ef?.has(STATUS.PENUMBRA) ? "SIM" : "não"}, total ${ef?.has(STATUS.ESCURIDAO) ? "SIM" : "não"}`
  ];
  await ChatMessage.create({
    content: `<h3>Diagnóstico de luz — ${esc(token.name)}</h3><ul>${linhas.map((l) => `<li>${esc(l)}</li>`).join("")}</ul>`,
    whisper: [game.user.id]
  });
}

H.on("renderTokenConfig", onRenderTokenConfig);
