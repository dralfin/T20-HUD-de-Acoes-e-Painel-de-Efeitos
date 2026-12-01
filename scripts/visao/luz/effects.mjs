import { STATUS, setting, tokenFlags } from "./constants.mjs";
import { collectLights, lightLevelAt, classifyLevel, emEscuridaoMagica } from "./lighting.mjs";
import { emInterior } from "./interiores.mjs";

async function sync(actor, id, want) {
  if (actor.statuses.has(id) === want) return;
  try {
    await actor.toggleStatusEffect(id, { active: want });
  } catch (err) {
    console.warn(`t20-acoes-hud | falha ao alternar ${id}`, err);
  }
}

/** Aplica "Na penumbra" / "Na escuridão" conforme a iluminação do token. Só o GM ativo executa. */
export async function updateLightEffects() {
  if (!setting("lightEffects") || !canvas.ready) return;
  if (!game.users.activeGM?.isSelf) return;

  const lights = collectLights();
  for (const token of canvas.tokens.placeables) {
    const actor = token.actor;
    if (!actor || tokenFlags(token.document).noLightEffects) continue;
    const { x, y } = token.center;
    // Em interiores não se aplicam as camuflagens de luz (leve/total).
    // Fonte de escuridão (mágica): sempre Camuflagem total, mesmo em interiores.
    const state = emEscuridaoMagica(x, y, lights) ? "dark"
      : emInterior(x, y) ? "bright" : classifyLevel(lightLevelAt(x, y, lights));
    await sync(actor, STATUS.PENUMBRA, state === "dim");
    await sync(actor, STATUS.ESCURIDAO, state === "dark");
  }
}
