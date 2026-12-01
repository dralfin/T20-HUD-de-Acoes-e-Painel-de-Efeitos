import { H } from "./hooks.mjs";
/**
 * Penalidades de camuflagem para o atacante (Tormenta20, p. 318).
 *
 * Alvo na penumbra = camuflagem leve; alvo na escuridão total = camuflagem total.
 * A visão do ATACANTE pode ignorá-las (Visão na Penumbra ignora a leve; Visão no Escuro
 * ignora a total e também a leve), dentro do alcance curto e fora de escuridão mágica.
 * Se houver camuflagem, o ataque tem uma chance de falha (padrão: leve 20%, total 50%).
 *
 * Funcionamento:
 *  - Automático: lê o cartão de ataque do sistema, rola a chance de falha para cada alvo
 *    marcado como ACERTOU e acrescenta o resultado ao próprio cartão.
 *  - Manual: atalho (Alt+C) ou api.testarCamuflagem(atacante, alvo).
 */

import { temPoder } from "./visao-mistica.mjs";

const MOD = "t20-acoes-hud";
let avaliarVisao = null;

const t = (k, d) => game.i18n.format(`T20VISAO.Ataque.${k}`, d);
const l = (k) => game.i18n.localize(`T20VISAO.${k}`);
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

/** O ator possui o poder Sentidos Aguçados (item/poder na ficha ou efeito ativo)? */
export const temSentidosAgucados = (actor) => temPoder(actor, "sentidosagucados");

/** Depuração: sussurra por que um ataque não gerou (ou gerou) teste de camuflagem. */
function depurar(html) {
  if (!game.settings.get(MOD, "depuracao")) return;
  console.log("t20-acoes-hud |", html);
  ChatMessage.create({
    content: `<b>[Camuflagem]</b> ${html}`,
    whisper: [game.user.id],
    flags: { [MOD]: { camuflagem: true } }
  });
}

const detalhes = (r) => t("Detalhes", {
  luz: l(`Luz.${r.real.nivel}`),
  origem: r.real.origem === "efeito" ? t("PorEfeito") : r.real.interior ? t("PorInterior") : "",
  percebida: l(`Luz.${r.percebida}`),
  visao: `${l(`Tipo.${r.tipo}`)} (${t("FonteVisao", { modo: r.info?.modoToken ?? "—", token: l(`Tipo.${r.info?.doToken ?? "nenhuma"}`), ficha: l(`Tipo.${r.info?.daFicha ?? "nenhuma"}`), faro: r.info?.faro ? "sim" : "não" })})`,
  d: r.distancia.toFixed(1),
  alc: Number(r.alcance).toFixed(1),
  esc: (canvas.darknessLevel ?? 0).toFixed(2)
});

export function iniciarCamuflagem(fnAvaliarVisao) {
  avaliarVisao = fnAvaliarVisao;
}

/**
 * Testa a camuflagem de um ataque de `atacante` contra `alvo` (ambos Token).
 * Retorna { camuflagem, chance, rolagem, falhou }.
 */
export async function testarCamuflagem(atacante, alvo, { auto = false } = {}) {
  const r = avaliarVisao(atacante, alvo);

  if (r.camuflagem === "nenhuma") {
    const resumo = `${t("SemCamuflagem", { atacante: esc(atacante.name), alvo: esc(alvo.name) })}<br><small>${detalhes(r)}</small>`;
    if (!auto) {
      await ChatMessage.create({ content: resumo, whisper: [game.user.id], flags: { [MOD]: { camuflagem: true } } });
    } else {
      depurar(resumo);
    }
    return { camuflagem: "nenhuma", falhou: false };
  }

  // Sentido Faro: contra inimigos em alcance curto que não pode ver, a camuflagem total
  // causa apenas a chance da camuflagem leve (20%).
  const faro = r.camuflagem === "total"
    && !!r.info?.faro
    && r.distancia <= Number(game.settings.get(MOD, "alcanceCurto"));
  const chance = Number(game.settings.get(MOD, (r.camuflagem === "leve" || faro) ? "chanceLeve" : "chanceTotal"));
  const rolagem = await new Roll("1d100").evaluate();
  let falhou = rolagem.total <= chance;

  // Sentidos Aguçados: ao errar por camuflagem, pode rolar o dado da chance de falha mais uma vez.
  let nova = null;
  if (falhou && temSentidosAgucados(atacante.actor)) {
    nova = await new Roll("1d100").evaluate();
    falhou = nova.total <= chance;
  }

  const flavor = `
    <b>${l(`Camuflagem.${r.camuflagem}`)}</b>: ${esc(atacante.name)} → ${esc(alvo.name)}<br>
    <small>${detalhes(r)}</small><br>
    ${faro ? `${t("FaroFlavor", { chance })}<br>` : ""}${t("Chance", { chance })}<br>
    ${nova ? `${t("Agucados", { n: rolagem.total, n2: nova.total })}<br>` : ""}
    <b>${falhou ? t("Falha") : t("Passa")}</b>`;

  if (auto) {
    // Modo automático: o resultado vai só dentro do cartão do ataque, sem mensagem extra.
    game.dice3d?.showForRoll?.(rolagem, game.user, true);
    if (nova) game.dice3d?.showForRoll?.(nova, game.user, true);
  } else {
    await rolagem.toMessage({
      speaker: ChatMessage.getSpeaker({ token: atacante.document }),
      flavor,
      flags: { [MOD]: { camuflagem: true } }
    });
  }
  return { camuflagem: r.camuflagem, chance, rolagem: rolagem.total, nova: nova?.total ?? null, faro, falhou };
}

/* ------------------------------------------------------------------ */
/*  Detecção automática de ataques (cartão do sistema Tormenta20)      */
/* ------------------------------------------------------------------ */
/*
 * Estrutura do cartão usada aqui:
 *   .chat-card.item-card[data-actor-id]
 *     .roll[data-roll-title="Ataque"]
 *       .t20-defense-check > .t20-result-banner  ("vs <b>Alvo</b> (Def N)" + "✓ ACERTOU" / "✗ ERROU")
 *     .roll--dano
 */

const emAndamento = new Set();

const acharToken = (nome) =>
  Array.from(game.user.targets).find((x) => x.name === nome) ??
  canvas.tokens.placeables.find((x) => x.name === nome);

function lerCartao(conteudo) {
  const tpl = document.createElement("template");
  tpl.innerHTML = conteudo ?? "";
  return tpl;
}

function htmlAviso(r) {
  const falhou = r.falhou;
  const cor = falhou ? "#b91c1c" : "#4b5563";
  const dados = { n: r.rolagem, n2: r.nova, chance: r.chance };
  const detalhe = r.nova != null
    ? t(falhou ? "AvisoNovaFalha" : "AvisoNovaPassa", dados)
    : t(falhou ? "AvisoFalha" : "AvisoPassa", dados);
  return `<div class="t20ah-camuflagem-aviso" style="margin-top:4px;padding:3px 8px;border:1px solid ${cor};border-radius:4px;font-size:0.9em;text-align:center">
    <b>${l(`Camuflagem.${r.camuflagem}`)}${r.faro ? ` (${t("FaroNome")})` : ""}</b>: ${detalhe}</div>`;
}

async function processar(msg, { fallback = false } = {}) {
  if (!avaliarVisao || !canvas?.ready) return;
  if (!game.settings.get(MOD, "camuflagemAuto")) return;
  if (msg.flags?.[MOD]?.camuflagem || msg.flags?.[MOD]?.processado) return;
  if (emAndamento.has(msg.id)) return;

  const tpl = lerCartao(msg.content);
  const raiz = tpl.content;
  // cartão de ataque: o título pode vir como atributo, como classe (roll--ataque) ou só no rótulo da rolagem
  const ehAtaque = !!raiz.querySelector('.roll[data-roll-title="Ataque"], .roll[class*="ataque" i], .roll[class*="attack" i]')
    || [...raiz.querySelectorAll(".dice-flavor, .roll-title, .roll-flavor")].some((x) => /^\s*(teste de )?ataque\b/i.test(x.textContent));
  if (!ehAtaque) return depurar("Mensagem ignorada: não parece um cartão de ataque (sem rolagem de Ataque).");

  // Alvos que o sistema marcou como ACERTOU (quem errou não precisa de teste).
  const alvos = [];
  const blocos = raiz.querySelectorAll(".t20-defense-check");
  for (const bloco of blocos) {
    const banner = bloco.querySelector(".t20-result-banner");
    if (!banner || !/acertou/i.test(banner.textContent)) continue;
    const nome = banner.querySelector(".t20-result-label b")?.textContent.trim();
    const token = acharToken(nome);
    if (token) alvos.push({ token, bloco });
  }

  if (!blocos.length) {
    // O sistema ainda não acrescentou o resultado do ataque: aguarda (updateChatMessage).
    // Se passou o tempo e há uma única criatura mirada, usa-a como alvo.
    if (!fallback) return;
    const mirados = Array.from(game.user.targets);
    if (!mirados.length) return depurar("Ataque detectado, mas não há nenhum alvo mirado (tecla T) nem resultado do sistema.");
    for (const m of mirados) alvos.push({ token: m, bloco: null });
  }
  if (!fallback) depurar(t("DepDetectado", { n: alvos.length, b: blocos.length }));
  if (!alvos.length) {
    if (fallback) depurar(t("DepNenhumAlvo"));
    return;
  }

  const idAtor = raiz.querySelector(".chat-card")?.dataset.actorId;
  const atacante = canvas.tokens.get(msg.speaker?.token) ?? game.actors.get(idAtor)?.getActiveTokens()[0];
  if (!atacante) {
    if (fallback) depurar(t("DepSemAtacante"));
    return;
  }

  emAndamento.add(msg.id);
  try {
    let houve = false;
    for (const { token, bloco } of alvos) {
      const r = await testarCamuflagem(atacante, token, { auto: true });
      if (r.camuflagem === "nenhuma") continue;
      houve = true;
      (bloco ?? raiz.firstElementChild)?.insertAdjacentHTML("beforeend", htmlAviso(r));
    }
    if (houve) await msg.update({ content: tpl.innerHTML, [`flags.${MOD}.processado`]: true });
  } catch (err) {
    console.error("t20-acoes-hud |", err);
    depurar(`Erro: ${esc(err?.message)}`);
  } finally {
    emAndamento.delete(msg.id);
  }
}

H.on("createChatMessage", (msg, _opcoes, userId) => {
  if (userId !== game.user.id) return;
  processar(msg);
  setTimeout(() => processar(msg, { fallback: true }), 1500);
});

// A faixa de camuflagem aumenta o cartão: rola o chat para baixo em todos os clientes.
H.on("updateChatMessage", (_msg, mudancas) => {
  if (!mudancas?.flags?.[MOD]?.processado) return;
  const rolar = () => ui.chat?.scrollBottom?.({ popout: true, waitImages: true });
  setTimeout(rolar, 100);
  setTimeout(rolar, 500);
});

H.on("updateChatMessage", (msg, mudancas, _opcoes, userId) => {
  if (userId !== game.user.id || !("content" in mudancas)) return;
  processar(msg);
});

/* ------------------------------------------------------------------ */
/*  Configurações e atalho                                             */
/* ------------------------------------------------------------------ */

H.once("init", () => {
  const cfg = (chave, def, extra = {}) => game.settings.register(MOD, chave, {
    name: `T20VISAO.Ataque.${extra.chave ?? chave}.Nome`,
    hint: `T20VISAO.Ataque.${extra.chave ?? chave}.Dica`,
    scope: "world", config: true, default: def, ...extra.opts
  });
  cfg("camuflagemAuto", true, { chave: "Auto", opts: { type: Boolean } });
  cfg("depuracao", false, { chave: "Depuracao", opts: { type: Boolean } });
  cfg("chanceLeve", 20, { chave: "ChanceLeve", opts: { type: Number, range: { min: 0, max: 100, step: 5 } } });
  cfg("chanceTotal", 50, { chave: "ChanceTotal", opts: { type: Number, range: { min: 0, max: 100, step: 5 } } });

  game.keybindings.register(MOD, "testarCamuflagem", {
    name: "T20VISAO.Ataque.Atalho.Nome",
    hint: "T20VISAO.Ataque.Atalho.Dica",
    editable: [{ key: "KeyC", modifiers: ["Alt"] }],
    onDown: () => {
      const atacante = canvas.tokens?.controlled[0];
      const alvo = game.user.targets.first();
      if (!atacante || !alvo) { ui.notifications.warn(t("FaltaToken")); return true; }
      testarCamuflagem(atacante, alvo);
      return true;
    },
    precedence: CONST.KEYBINDING_PRECEDENCE.NORMAL
  });
});
