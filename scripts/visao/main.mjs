import { H } from "./hooks.mjs";
/**
 * Tormenta20 - Visão na Penumbra e no Escuro
 *
 * Regras (Tormenta20, p. 318):
 *  - Visão na Penumbra: enxerga em escuridão leve em alcance curto (exceto mágica)
 *    e ignora camuflagem leve causada por ela.
 *  - Visão no Escuro: enxerga em escuridão total em alcance curto (exceto mágica)
 *    e ignora camuflagem total causada por ela.
 *  - Visão no Escuro INCLUI a penumbra; Visão na Penumbra NÃO inclui o escuro.
 *
 * Mapeamento para o Foundry (mesma classificação usada pelos efeitos Camuflagem leve/total
 * dos efeitos de luz, com os limites configurados em "Limite da penumbra/escuridão"):
 *  - Luz normal  = luz plena;  Penumbra = luz fraca;  Escuridão total = escuro.
 *  - Fonte de luz com luminosidade negativa = escuridão MÁGICA (nenhuma visão ajuda).
 */

import "./textos.mjs"; // textos embutidos (garantem o português mesmo sem o arquivo de idioma)
import { apiVisaoMistica, distanciaGrid, QUADRADO_M, fichaTem, temPoder } from "./visao-mistica.mjs";
import { iniciarCamuflagem, testarCamuflagem } from "./camuflagem.mjs";
import "./efeitos-luz.mjs";
import { collectLights, lightLevelAt, classifyLevel, emEscuridaoMagica } from "./luz/lighting.mjs";
import { emInterior } from "./luz/interiores.mjs";
import { diagnosticarLuz } from "./luz/index.mjs"; // efeitos de luz (Camuflagem leve/total)

const MOD = "t20-acoes-hud";
const IDS = { PENUMBRA: "t20LowLight", ESCURO: "t20Darkvision" };

// Camuflagem do atacante usa a avaliação de visão definida abaixo (função hoisted).
iniciarCamuflagem((o, a) => avaliarVisao(o, a));

/* ------------------------------------------------------------------ */
/*  Configurações                                                      */
/* ------------------------------------------------------------------ */

function registrarConfiguracoes() {
  game.settings.register(MOD, "alcanceCurto", {
    name: "T20VISAO.Config.Alcance.Nome",
    hint: "T20VISAO.Config.Alcance.Dica",
    scope: "world", config: true, type: Number, default: 9
  });
  game.settings.register(MOD, "fonteVisao", {
    name: "T20VISAO.Config.FonteVisao.Nome",
    hint: "T20VISAO.Config.FonteVisao.Dica",
    scope: "world", config: true, type: String, default: "token",
    choices: {
      token: "T20VISAO.Config.FonteVisao.token",
      ficha: "T20VISAO.Config.FonteVisao.ficha",
      ambos: "T20VISAO.Config.FonteVisao.ambos"
    }
  });
  game.settings.register(MOD, "usarEfeitosDeLuz", {
    name: "T20VISAO.Config.UsarEfeitos.Nome",
    hint: "T20VISAO.Config.UsarEfeitos.Dica",
    scope: "world", config: true, type: Boolean, default: true
  });
}

/* ------------------------------------------------------------------ */
/*  Modos de visão (renderização do Foundry)                           */
/* ------------------------------------------------------------------ */

function registrarModosDeVisao() {
  const VisionMode = foundry.canvas?.perception?.VisionMode ?? globalThis.VisionMode;
  const L = VisionMode.LIGHTING_LEVELS;
  const V = VisionMode.LIGHTING_VISIBILITY;
  const modos = CONFIG.Canvas.visionModes;

  // Ambos tratam a penumbra (luz fraca) como luz normal.
  const niveis = { [L.DIM]: L.BRIGHT, [L.BRIGHT]: L.BRIGHTEST };

  // Visão na Penumbra: continua DEPENDENTE da escuridão da cena (adaptive: true),
  // então NÃO enxerga em escuridão total. Só "clareia" a luz fraca.
  modos[IDS.PENUMBRA] = new VisionMode({
    id: IDS.PENUMBRA,
    label: "T20VISAO.Modo.Penumbra",
    tokenConfig: true,
    canvas: (modos.lightAmplification ?? modos.basic).canvas,
    lighting: { levels: niveis, background: { visibility: V.ENABLED } },
    vision: {
      darkness: { adaptive: true },
      defaults: { attenuation: 0, contrast: 0, saturation: -0.5, brightness: 0 }
    }
  });

  // Visão no Escuro: INDEPENDENTE da escuridão (adaptive: false) e também
  // trata a luz fraca como normal, logo cobre a penumbra e o escuro.
  modos[IDS.ESCURO] = new VisionMode({
    id: IDS.ESCURO,
    label: "T20VISAO.Modo.Escuro",
    tokenConfig: true,
    canvas: (modos.darkvision ?? modos.basic).canvas,
    lighting: { levels: niveis, background: { visibility: V.REQUIRED } },
    vision: {
      darkness: { adaptive: false },
      defaults: { attenuation: 0, contrast: 0, saturation: -1, brightness: 1 }
    }
  });
}

/** Ao escolher uma visão T20, liga a visão e aplica o alcance curto se estiver zerado. */
function aplicarAlcancePadrao(doc, mudancas) {
  const modo = foundry.utils.getProperty(mudancas, "sight.visionMode");
  if (![IDS.PENUMBRA, IDS.ESCURO].includes(modo)) return;
  const alcance = foundry.utils.getProperty(mudancas, "sight.range") ?? doc.sight?.range;
  if (!alcance) {
    // O alcance configurado está em metros (quadrado = 1,5 m); o token usa as unidades da cena.
    const unidade = doc.parent?.grid?.distance ?? canvas.dimensions?.distance ?? QUADRADO_M;
    foundry.utils.setProperty(mudancas, "sight.range", (game.settings.get(MOD, "alcanceCurto") / QUADRADO_M) * unidade);
  }
  foundry.utils.setProperty(mudancas, "sight.enabled", true);
}

/* ------------------------------------------------------------------ */
/*  Regras: nível de luz, visão efetiva e camuflagem                   */
/* ------------------------------------------------------------------ */

const valores = (c) => (c?.values ? Array.from(c.values()) : Array.from(c ?? []));

const distanciaEntre = distanciaGrid;

/** Tipo de visão de um token: "escuro" | "penumbra" | "nenhuma". */
export function tipoDeVisao(token) {
  return infoVisao(token).tipo;
}

// Textos (normalizados) que identificam cada visão na ficha.
const ALVOS_ESCURO = ["visaonoescuro", "visaoescuro", "darkvision"];
const ALVOS_PENUMBRA = ["visaonapenumbra", "visaopenumbra", "lowlight"];

/** Entradas (normalizadas) do campo de sentidos da ficha: chaves de `value` e textos de `custom`. */
function sentidosNormalizados(actor) {
  const caminho = game.settings.get(MOD, "caminhoSentidos")?.trim() || "system.attributes.sentidos";
  const lista = [];
  const juntar = (v) => {
    if (v == null) return;
    if (typeof v === "string") v.split(/[,;\n]/).forEach((x) => { const n = normalizarNome(x); if (n) lista.push(n); });
    else if (Array.isArray(v) || v instanceof Set) [...v].forEach(juntar);
    else if (typeof v === "object") Object.values(v).forEach(juntar);
  };
  juntar(foundry.utils.getProperty(actor ?? {}, caminho));
  return lista;
}

const escHtml = (x) => String(x ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

function coletarSentidos(obj, caminho, nivel = 0, saida = []) {
  if (!obj || typeof obj !== "object" || nivel > 6) return saida;
  for (const [chave, v] of Object.entries(obj)) {
    const c = `${caminho}.${chave}`;
    if (/sentido|sense/i.test(chave)) saida.push(`${c} = ${JSON.stringify(v instanceof Set ? [...v] : v)?.slice(0, 300)}`);
    else if (v && typeof v === "object" && !Array.isArray(v) && !(v instanceof Set)) coletarSentidos(v, c, nivel + 1, saida);
  }
  return saida;
}

/** Diagnóstico da visão de um token: o que foi lido do token, da ficha e onde estão os sentidos. */
export async function diagnosticarFicha(token = canvas.tokens.controlled[0]) {
  if (!token) return ui.notifications.warn("Selecione um token.");
  const info = infoVisao(token);
  const efeitos = Array.from(token.actor?.effects?.values?.() ?? []).filter((e) => !e.disabled).map((e) => e.name ?? e.label);
  const campos = coletarSentidos(token.actor?.system?.toObject?.(false) ?? token.actor?.system, "system");
  const html = `<h3>Diagnóstico de visão — ${escHtml(token.name)}</h3>
    <p>Fonte configurada: <b>${info.fonte}</b><br>
    Modo de visão do token: ${escHtml(info.modoToken)} → ${info.doToken}<br>
    Lido da ficha: ${info.daFicha}<br>
    Faro: ${info.faro ? "sim" : "não"}<br>
    <b>Tipo usado: ${info.tipo}</b></p>
    <p>Efeitos ativos: ${escHtml(efeitos.join(", ") || "nenhum")}</p>
    <p>Campos de sentidos encontrados:</p>
    <ul>${campos.map((c) => `<li><small>${escHtml(c)}</small></li>`).join("") || "<li><i>nenhum campo com “sentido”/“sense” no nome</i></li>"}</ul>`;
  await ChatMessage.create({ content: html, whisper: [game.user.id] });
}

/**
 * Tipo de visão e de onde ele veio. A fonte é escolhida nas configurações:
 *  - "token": modo de visão do token (nosso ou o "darkvision" do Foundry);
 *  - "ficha": "Visão no Escuro"/"Visão na Penumbra" nos sentidos ou em efeito da ficha;
 *  - "ambos": vale o mais forte dos dois.
 */
export function infoVisao(token) {
  const sight = token.document.sight;
  const modo = sight?.visionMode;
  let doToken = "nenhuma";
  if (sight?.enabled) {
    if (modo === IDS.ESCURO || modo === "darkvision") doToken = "escuro";
    else if (modo === IDS.PENUMBRA) doToken = "penumbra";
  }
  const doAtor = token.actor;
  // Sentidos da ficha (ex.: system.attributes.sentidos = { value: ["penumbra"], custom: "..." }).
  const sentidos = sentidosNormalizados(doAtor);
  const temSentido = (alvos) => sentidos.some((s) => alvos.some((a) => s.includes(a)));
  const daFicha =
    temSentido(["escuro", "visaonoescuro", "darkvision"]) || fichaTem(doAtor, ALVOS_ESCURO) ? "escuro"
    : temSentido(["penumbra", "lowlight"]) || fichaTem(doAtor, ALVOS_PENUMBRA) ? "penumbra"
    : "nenhuma";

  const forca = { nenhuma: 0, penumbra: 1, escuro: 2 };
  const fonte = game.settings.get(MOD, "fonteVisao");
  const tipo = fonte === "ficha" ? daFicha
    : fonte === "ambos" ? (forca[daFicha] > forca[doToken] ? daFicha : doToken)
    : doToken;
  // O poder Sentidos Selvagens não age sobre a camuflagem: ele CONCEDE os sentidos
  // Visão na Penumbra e Faro, e são esses sentidos que valem (qualquer que seja a fonte configurada).
  const selvagens = temPoder(doAtor, "sentidosselvagens");
  const final = selvagens && forca[tipo] < forca.penumbra ? "penumbra" : tipo;

  // Faro: sentido na ficha (ex.: system.attributes.sentidos.value contém "faro"), efeito/poder "Faro"
  // ou concedido por poder (Sentidos Selvagens).
  const faro = temSentido(["faro"]) || temPoder(doAtor, "faro", true) || selvagens;
  return { tipo: final, faro, modoToken: modo ?? "—", doToken, daFicha, fonte };
}

const normalizarNome = (s) => String(s ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/\s+/g, "");

/**
 * Efeitos ativos "Camuflagem leve" / "Camuflagem total" (antes "Na penumbra" / "Na escuridão") no ator (aplicados pelos efeitos de luz).
 * Retorna "penumbra", "total" ou null.
 */
export function luzPorEfeito(actor) {
  let nivel = null;
  for (const e of Array.from(actor?.effects?.values?.() ?? [])) {
    if (e.disabled || e.isSuppressed) continue;
    const ids = e.statuses ?? new Set();
    const nome = normalizarNome(e.name ?? e.label);
    if (ids.has("camuflagem-total") || ids.has("na-escuridao") || nome.includes("camuflagemtotal") || nome.includes("naescuridao")) return "total";
    if (ids.has("camuflagem-leve") || ids.has("na-penumbra") || nome.includes("camuflagemleve") || nome.includes("napenumbra")) nivel = "penumbra";
  }
  return nivel;
}

/** Iluminação "real" em um ponto: { nivel: "normal"|"penumbra"|"total", magica } */
export function iluminacaoEm({ x, y }) {
  // Mesma classificação dos efeitos Camuflagem leve/total (luz da cena, luzes, luz global e limites).
  const classe = classifyLevel(lightLevelAt(x, y, collectLights()));
  let ordem = { bright: 2, dim: 1, dark: 0 }[classe]; // 2 = normal, 1 = penumbra, 0 = total

  // Escuridão mágica (fontes de luz negativas) vence tudo.
  let magica = false;
  for (const fonte of valores(canvas.effects.darknessSources)) {
    if (fonte.active === false || fonte.disabled) continue;
    if (fonte.shape?.contains(x, y)) { magica = true; break; }
  }
  if (!magica) magica = emEscuridaoMagica(x, y); // luz marcada como fonte de escuridão
  if (magica) ordem = 0;

  // Em interiores (regiões) não se aplicam camuflagens de luz, salvo escuridão mágica.
  const interior = !magica && emInterior(x, y);
  if (interior) ordem = 2;

  return { nivel: ["total", "penumbra", "normal"][ordem], magica, interior };
}

/**
 * Iluminação percebida pelo observador no alvo, aplicando a visão dele.
 *  - Penumbra  -> normal                       (Visão na Penumbra e no Escuro)
 *  - Total     -> normal                       (somente Visão no Escuro)
 *  - Tudo isso apenas dentro do alcance curto e fora de escuridão mágica.
 */
export function avaliarVisao(observador, alvo) {
  let real = iluminacaoEm(alvo.center);
  // Os efeitos "Na penumbra"/"Na escuridão" do alvo têm prioridade sobre o cálculo do módulo.
  const porEfeito = game.settings.get(MOD, "usarEfeitosDeLuz") ? luzPorEfeito(alvo.actor) : null;
  if (porEfeito && !real.magica && !real.interior) real = { ...real, nivel: porEfeito, origem: "efeito" };
  const info = infoVisao(observador);
  const tipo = info.tipo;
  const distancia = distanciaEntre(observador.center, alvo.center);
  const alcanceCena = observador.document.sight?.range;
  const alcance = alcanceCena
    ? (alcanceCena / canvas.dimensions.distance) * QUADRADO_M
    : game.settings.get(MOD, "alcanceCurto");

  let percebida = real.nivel;
  if (!real.magica && distancia <= alcance) {
    if (percebida === "penumbra" && (tipo === "penumbra" || tipo === "escuro")) percebida = "normal";
    if (percebida === "total" && tipo === "escuro") percebida = "normal";
  }

  const camuflagem = { normal: "nenhuma", penumbra: "leve", total: "total" }[percebida];
  return { tipo, info, real, percebida, camuflagem, distancia, alcance };
}

/** Avalia (token controlado -> alvo mirado) e sussurra o resultado ao usuário. */
export async function avaliar(observador = canvas.tokens.controlled[0], alvo = game.user.targets.first()) {
  const t = (k) => game.i18n.localize(`T20VISAO.${k}`);
  if (!observador || !alvo) return ui.notifications.warn(t("Chat.FaltaToken"));

  const r = avaliarVisao(observador, alvo);
  const html = `
    <h3>${t("Chat.Titulo")}</h3>
    <p><b>${t("Chat.Observador")}:</b> ${observador.name} (${t(`Tipo.${r.tipo}`)})<br>
       <b>${t("Chat.Alvo")}:</b> ${alvo.name}<br>
       <b>${t("Chat.Distancia")}:</b> ${r.distancia.toFixed(1)} / ${r.alcance}<br>
       <b>${t("Chat.Iluminacao")}:</b> ${t(`Luz.${r.real.nivel}`)}<br>
       <b>${t("Chat.Percebida")}:</b> ${t(`Luz.${r.percebida}`)}<br>
       <b>${t("Chat.Resultado")}:</b> ${t(`Camuflagem.${r.camuflagem}`)}</p>
    ${r.real.magica ? `<p><i>${t("Chat.Magica")}</i></p>` : ""}`;
  await ChatMessage.create({ content: html, whisper: [game.user.id] });
  return r;
}

/* ------------------------------------------------------------------ */
/*  Hooks                                                              */
/* ------------------------------------------------------------------ */

H.once("init", () => {
  registrarConfiguracoes();
  registrarModosDeVisao();
});

H.on("preCreateToken", (doc, dados) => aplicarAlcancePadrao(doc, dados));
H.on("preUpdateToken", (doc, mudancas) => aplicarAlcancePadrao(doc, mudancas));

H.once("ready", () => {
  game.modules.get(MOD).api = { avaliar, avaliarVisao, iluminacaoEm, tipoDeVisao, IDS, testarCamuflagem, luzPorEfeito, infoVisao, diagnosticarFicha, diagnosticarLuz, visaoMistica: apiVisaoMistica };
});
