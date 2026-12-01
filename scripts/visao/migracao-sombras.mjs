import { H } from "./hooks.mjs";
/**
 * Migração dos dados do antigo módulo "t20-sombras" que ainda são usados aqui:
 *  - configurações do mundo dos efeitos de luz (aplicar efeitos, limites da penumbra e da escuridão);
 *  - a opção "ignorar efeitos de luz" dos tokens (cenas e tokens protótipo).
 * Roda uma vez, pelo mestre ativo. Os dados antigos não são apagados.
 */

import { MOD } from "./luz/constants.mjs";

const ANTIGO = "t20-sombras";
const CHAVES = ["lightEffects", "penumbraThreshold", "darknessThreshold"];
const tem = (flags) => flags?.[ANTIGO]?.noLightEffects !== undefined;

export async function migrarSombras() {
  if (!game.user.isGM) return 0;
  let n = 0;

  const armazem = game.settings.storage.get("world");
  for (const chave of CHAVES) {
    const antigo = armazem?.find?.((s) => s.key === `${ANTIGO}.${chave}`);
    if (!antigo) continue;
    try {
      await game.settings.set(MOD, chave, JSON.parse(antigo.value));
      n++;
    } catch (err) {
      console.warn(`${MOD} | não foi possível migrar a configuração ${chave}`, err);
    }
  }

  for (const cena of game.scenes) {
    const tokens = cena.tokens.filter((tk) => tem(tk.flags))
      .map((tk) => ({ _id: tk.id, flags: { [MOD]: { noLightEffects: tk.flags[ANTIGO].noLightEffects } } }));
    if (tokens.length) {
      await cena.updateEmbeddedDocuments("Token", tokens);
      n += tokens.length;
    }
  }
  for (const ator of game.actors) {
    const flags = ator.prototypeToken?.flags;
    if (tem(flags)) {
      await ator.update({ prototypeToken: { flags: { [MOD]: { noLightEffects: flags[ANTIGO].noLightEffects } } } });
      n++;
    }
  }
  return n;
}

H.once("init", () => {
  game.settings.register(MOD, "sombrasMigradas", { scope: "world", config: false, type: Boolean, default: false });
});

H.once("ready", async () => {
  if (game.modules.get(ANTIGO)?.active) {
    ui.notifications.warn("T20 Visão: desative o módulo antigo “t20-sombras”; os efeitos de luz agora fazem parte deste módulo.", { permanent: true });
  }
  if (!game.user.isGM || game.users.activeGM !== game.user || game.settings.get(MOD, "sombrasMigradas")) return;
  const n = await migrarSombras();
  await game.settings.set(MOD, "sombrasMigradas", true);
  if (n) ui.notifications.info(`T20 Visão: ${n} item(ns) migrado(s) do módulo t20-sombras.`);
});
