import { H } from "./hooks.mjs";
/**
 * Efeitos de luz: "Camuflagem leve" (alvo na penumbra) e "Camuflagem total" (alvo em escuridão
 * total). São registrados aqui como efeitos de status e aplicados automaticamente aos tokens
 * por scripts/luz/effects.mjs.
 */

import { STATUS } from "./luz/constants.mjs";

const MOD = "t20-acoes-hud";

const TIPOS = {
  leve:  { id: STATUS.PENUMBRA,  nome: "Camuflagem leve",  icone: "iconeCamuflagemLeve" },
  total: { id: STATUS.ESCURIDAO, nome: "Camuflagem total", icone: "iconeCamuflagemTotal" }
};

export function dadosDoEfeito(tipo) {
  const leve = Number(game.settings.get(MOD, "chanceLeve"));
  const total = Number(game.settings.get(MOD, "chanceTotal"));
  const descricao = tipo === "leve"
    ? `<p><strong>Camuflagem leve.</strong> O alvo está na penumbra (escuridão leve). Ataques contra ele têm ${leve}% de chance de falha. Quem tem Visão na Penumbra ou Visão no Escuro, em alcance curto, ignora esta camuflagem.</p>`
    : `<p><strong>Camuflagem total.</strong> O alvo está em escuridão total. Ataques contra ele têm ${total}% de chance de falha. Quem tem Visão no Escuro, em alcance curto, ignora esta camuflagem; o sentido Faro reduz a chance para ${leve}%.</p>`;
  return { name: TIPOS[tipo].nome, img: game.settings.get(MOD, TIPOS[tipo].icone), description: descricao };
}

H.once("init", () => {
  game.settings.register(MOD, "iconeCamuflagemLeve", {
    name: "T20VISAO.Efeitos.IconeLeve.Nome", hint: "T20VISAO.Efeitos.Icone.Dica",
    scope: "world", config: true, type: String, filePicker: "image", requiresReload: true,
    default: `modules/${MOD}/icons/camuflagem-leve.svg`
  });
  game.settings.register(MOD, "iconeCamuflagemTotal", {
    name: "T20VISAO.Efeitos.IconeTotal.Nome", hint: "T20VISAO.Efeitos.Icone.Dica",
    scope: "world", config: true, type: String, filePicker: "image", requiresReload: true,
    default: `modules/${MOD}/icons/camuflagem-total.svg`
  });
});

// Registra os efeitos de status (aparecem no HUD do token e são aplicados por scripts/luz/effects.mjs).
H.once("setup", () => {
  for (const tipo of Object.keys(TIPOS)) {
    if (CONFIG.statusEffects.some((s) => s.id === TIPOS[tipo].id)) continue;
    CONFIG.statusEffects.push({ id: TIPOS[tipo].id, ...dadosDoEfeito(tipo) });
  }
});
