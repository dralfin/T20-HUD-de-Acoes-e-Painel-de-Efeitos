import { H } from "./hooks.mjs";
/**
 * Magia: Visão Mística (Tormenta20)
 *
 * Efeito base:
 *  - Os olhos do conjurador enxergam todas as auras mágicas em alcance médio e ele
 *    recebe todas as informações sobre elas, sem gastar ações.
 *  - Com uma ação de movimento, descobre se uma criatura que possa perceber em alcance
 *    médio é capaz de lançar magias e qual a aura gerada pelas magias de círculo mais
 *    alto que ela pode lançar.
 *
 * Ativação: automática, somente pela ficha (sentido ou efeito "Visão Mística").
 * Atalhos (reconfiguráveis): M = inspecionar conjurador; Shift+M = relatório de auras.
 *
 * Fontes de aura reconhecidas:
 *  1. Flag `t20-acoes-hud.auras` em tokens e tiles: [{ nome, escola, circulo }]
 *  2. Efeitos ativos do ator com flag `t20-acoes-hud.aura`: { escola, circulo }
 *  3. Conjuradores: magias do ator (itens do tipo "magia") ou flag `t20-acoes-hud.conjurador`
 *     no ator: { circulo: 3, escolas: ["Evocação"] }  (circulo 0 = não conjura)
 */

const MOD = "t20-acoes-hud";
const F = { AURAS: "auras", EFEITO: "aura", CONJ: "conjurador" };

export const ESCOLAS = {
  abjuracao:     { nome: "Abjuração",     cor: 0x3b82f6 },
  adivinhacao:   { nome: "Adivinhação",   cor: 0xfacc15 },
  convocacao:    { nome: "Convocação",    cor: 0xf97316 },
  encantamento:  { nome: "Encantamento",  cor: 0xec4899 },
  evocacao:      { nome: "Evocação",      cor: 0xef4444 },
  ilusao:        { nome: "Ilusão",        cor: 0xa855f7 },
  necromancia:   { nome: "Necromancia",   cor: 0x22c55e },
  transmutacao:  { nome: "Transmutação",  cor: 0x14b8a6 }
};
const COR_DESCONHECIDA = 0x9ca3af;

/* ------------------------------------------------------------------ */
/*  Utilidades                                                         */
/* ------------------------------------------------------------------ */

const t = (k, d) => game.i18n.format(`T20VISAO.VisaoMistica.${k}`, d);
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const valores = (c) => (c?.values ? Array.from(c.values()) : Array.from(c ?? []));

function chaveEscola(txt = "") {
  const s = String(txt).normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
  return Object.keys(ESCOLAS).find((k) => s.startsWith(k.slice(0, 4)));
}
const nomeEscola = (txt) => ESCOLAS[chaveEscola(txt)]?.nome ?? (txt ? String(txt) : t("EscolaDesconhecida"));
const corEscola = (txt) => ESCOLAS[chaveEscola(txt)]?.cor ?? COR_DESCONHECIDA;

/** Em Tormenta20 cada quadrado mede 1,5 m, independentemente da escala configurada na cena. */
export const QUADRADO_M = 1.5;

/**
 * Distância entre dois pontos em METROS, contada em quadrados de 1,5 m.
 * Independe da unidade/escala da cena (ex.: cena com 1 quadrado = 1 unidade).
 * Em grade quadrada usa a regra de diagonal escolhida nas configurações do módulo;
 * em hexagonal (ou "seguir o Foundry") usa a medição do Foundry; sem grade, linha reta.
 */
export function distanciaGrid(a, b) {
  const grid = canvas.grid;
  const { size, distance } = canvas.dimensions;
  let celulas;

  if (grid.type === CONST.GRID_TYPES.GRIDLESS) {
    celulas = Math.hypot(a.x - b.x, a.y - b.y) / size;
  } else {
    const regra = game.settings.get(MOD, "regraDiagonal");
    if (grid.type !== CONST.GRID_TYPES.SQUARE || regra === "foundry") {
      const medida = grid.measurePath ? grid.measurePath([a, b]).distance : grid.measureDistance(a, b, { gridSpaces: true });
      celulas = medida / distance;
    } else {
      const oa = grid.getOffset(a);
      const ob = grid.getOffset(b);
      const dx = Math.abs(oa.i - ob.i);
      const dy = Math.abs(oa.j - ob.j);
      const maior = Math.max(dx, dy);
      const menor = Math.min(dx, dy);
      celulas = {
        quadrado: maior,                          // diagonal = 1 quadrado
        alternada: maior + Math.floor(menor / 2),  // 1-2-1 (a segunda diagonal conta dobrado)
        alternada2: maior + Math.ceil(menor / 2),  // 2-1-2 (a primeira diagonal conta dobrado)
        losango: dx + dy,                         // sem diagonal
        euclidiana: Math.hypot(dx, dy)            // centro dentro do círculo
      }[regra] ?? maior;
    }
  }
  return celulas * QUADRADO_M;
}
const distanciaEntre = distanciaGrid;
const alcanceMedio = () => game.settings.get(MOD, "alcanceMedio");

/* ------------------------------------------------------------------ */
/*  Ativação automática pela ficha                                     */
/* ------------------------------------------------------------------ */

const normalizar = (s) => String(s ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/\s+/g, "");
const ehVisaoMistica = (s) => normalizar(s).includes("visaomistica");

function textoContem(valor, nivel = 0) {
  if (valor == null || nivel > 4) return false;
  if (typeof valor === "string") return ehVisaoMistica(valor);
  if (Array.isArray(valor) || valor instanceof Set) return [...valor].some((v) => textoContem(v, nivel + 1));
  if (typeof valor === "object") return Object.values(valor).some((v) => textoContem(v, nivel + 1));
  return false;
}

/** Procura "Visão Mística" em qualquer campo cujo nome lembre "sentido"/"sense". */
function buscarNosSentidos(obj, nivel = 0) {
  if (!obj || typeof obj !== "object" || nivel > 5) return false;
  for (const [chave, valor] of Object.entries(obj)) {
    if (/sentido|sense/i.test(chave) && textoContem(valor)) return true;
    if (valor && typeof valor === "object" && !Array.isArray(valor) && !(valor instanceof Set) && buscarNosSentidos(valor, nivel + 1)) return true;
  }
  return false;
}

/** O ator possui um poder (item na ficha ou efeito ativo) cujo nome normalizado contém (ou, com `exato`, é) `nome`? */
export function temPoder(actor, nome, exato = false) {
  if (!actor) return false;
  const bate = (n) => (exato ? normalizar(n) === nome : normalizar(n).includes(nome));
  return valores(actor.items).some((i) => bate(i.name)) ||
    valores(actor.effects).some((e) => !e.disabled && !e.isSuppressed && bate(e.name ?? e.label));
}

/**
 * A ficha tem `alvo` (texto normalizado, sem acento/espaço, ex.: "visaonoescuro") em um
 * efeito ativo ou nos sentidos? Usado para tipos de visão e Visão Mística.
 */
export function fichaTem(actor, alvo) {
  if (!actor) return false;
  const alvos = [].concat(alvo);
  const bate = (txt) => { const n = normalizar(txt); return alvos.some((a) => n.includes(a)); };
  const contem = (v, n = 0) => {
    if (v == null || n > 4) return false;
    if (typeof v === "string") return bate(v);
    if (Array.isArray(v) || v instanceof Set) return [...v].some((x) => contem(x, n + 1));
    if (typeof v === "object") {
      // texto nos valores OU chave ligada (ex.: { visaoPenumbra: true })
      return Object.entries(v).some(([chave, x]) => (x && bate(chave)) || contem(x, n + 1));
    }
    return false;
  };
  const busca = (obj, n = 0) => {
    if (!obj || typeof obj !== "object" || n > 5) return false;
    for (const [chave, v] of Object.entries(obj)) {
      if (/sentido|sense/i.test(chave) && contem(v)) return true;
      if (v === true && bate(chave)) return true; // campo booleano com o nome da visão
      if (v && typeof v === "object" && !Array.isArray(v) && !(v instanceof Set) && busca(v, n + 1)) return true;
    }
    return false;
  };
  if (valores(actor.effects).some((e) => !e.disabled && !e.isSuppressed && bate(e.name ?? e.label))) return true;
  const caminho = game.settings.get(MOD, "caminhoSentidos")?.trim();
  if (caminho && contem(foundry.utils.getProperty(actor, caminho))) return true;
  return busca(actor.system?.toObject?.(false) ?? actor.system);
}

/** A ficha tem a Visão Mística nos sentidos ou em um efeito (ativo) com esse nome? */
export function temVisaoMisticaNaFicha(actor) {
  if (!actor) return false;
  if (valores(actor.effects).some((e) => !e.disabled && !e.isSuppressed && ehVisaoMistica(e.name ?? e.label))) return true;

  const caminho = game.settings.get(MOD, "caminhoSentidos")?.trim();
  if (caminho && textoContem(foundry.utils.getProperty(actor, caminho))) return true;

  const dados = actor.system?.toObject?.(false) ?? actor.system;
  return buscarNosSentidos(dados);
}

/** A Visão Mística é ativada somente pela ficha (sentido ou efeito). */
export const visaoMisticaAtiva = (tokenDoc) => temVisaoMisticaNaFicha(tokenDoc?.actor);

/* ------------------------------------------------------------------ */
/*  Coleta de auras                                                    */
/* ------------------------------------------------------------------ */

function fontesDeAura() {
  const lista = [];
  for (const tk of canvas.tokens.placeables) {
    if (tk.document.hidden && !game.user.isGM) continue;
    lista.push({ obj: tk, doc: tk.document, nome: tk.name, centro: tk.center, raio: Math.max(tk.w, tk.h) / 2 });
  }
  for (const tl of canvas.tiles?.placeables ?? []) {
    if (tl.document.hidden && !game.user.isGM) continue;
    lista.push({
      obj: tl, doc: tl.document, nome: tl.document.getFlag(MOD, "nome") ?? "Tile",
      centro: { x: tl.document.x + tl.document.width / 2, y: tl.document.y + tl.document.height / 2 },
      raio: Math.max(tl.document.width, tl.document.height) / 2
    });
  }
  return lista;
}

function aurasDe(doc) {
  const lista = [];
  const flag = doc.getFlag(MOD, F.AURAS);
  if (Array.isArray(flag)) lista.push(...flag);
  for (const ef of valores(doc.actor?.effects)) {
    if (ef.disabled) continue;
    const a = ef.getFlag(MOD, F.EFEITO);
    if (a) lista.push({ nome: ef.name, ...a });
  }
  return lista;
}

/** Todas as auras em alcance médio do observador (sem gastar ações). */
export function detectarAuras(observador) {
  const medio = alcanceMedio();
  const achadas = [];
  for (const fonte of fontesDeAura()) {
    if (fonte.doc === observador.document) continue;
    const distancia = distanciaEntre(observador.center, fonte.centro);
    if (distancia > medio) continue;
    for (const aura of aurasDe(fonte.doc)) achadas.push({ fonte, aura, distancia });
  }
  return achadas.sort((a, b) => a.distancia - b.distancia);
}

/* ------------------------------------------------------------------ */
/*  Relatório automático                                               */
/* ------------------------------------------------------------------ */

export async function relatorio(observador) {
  const achadas = detectarAuras(observador);
  const itens = achadas.map(({ fonte, aura, distancia }) => {
    const titulo = aura.nome ? `${esc(aura.nome)} (${esc(fonte.nome)})` : esc(fonte.nome);
    const desc = aura.descricao ? `<br><i>${esc(aura.descricao)}</i>` : "";
    return `<li><b>${titulo}</b>: ${esc(nomeEscola(aura.escola))}, ${esc(aura.circulo ?? "?")}º círculo — ${distancia.toFixed(1)} m (${Math.round(distancia / QUADRADO_M)} quadrados)${desc}</li>`;
  });
  const corpo = itens.length ? `<ul>${itens.join("")}</ul>` : `<p><i>${t("SemAuras")}</i></p>`;
  await ChatMessage.create({
    content: `<h3>${t("Titulo")}</h3><p>${t("Alcance", { m: alcanceMedio() })}</p>${corpo}`,
    whisper: [game.user.id]
  });
}

/* ------------------------------------------------------------------ */
/*  Ação de movimento: inspecionar conjurador                          */
/* ------------------------------------------------------------------ */

function conjuracaoDe(actor) {
  const manual = actor?.getFlag(MOD, F.CONJ);
  if (manual) {
    const circulo = Number(manual.circulo) || 0;
    return { conjurador: circulo > 0, circulo, escolas: manual.escolas ?? [] };
  }
  const tipos = new Set(["magia", "spell"]);
  const magias = valores(actor?.items).filter((i) => tipos.has(i.type));
  if (!magias.length) return { conjurador: false };

  const circ = (i) => Number(i.system?.circulo ?? i.system?.circle ?? i.system?.nivel ?? 0) || 0;
  const maximo = Math.max(...magias.map(circ));
  const topo = magias.filter((i) => circ(i) === maximo);
  const escolas = [...new Set(topo.map((i) => i.system?.escola ?? i.system?.school).filter(Boolean))];
  return { conjurador: true, circulo: maximo, escolas };
}

/** Alvo para a inspeção: criatura mirada (T) ou, se não houver, a que está sob o cursor. */
const alvoPadrao = (observador) => {
  const mirado = game.user.targets.first();
  if (mirado && mirado !== observador) return mirado;
  const sob = canvas.tokens.hover;
  return sob && sob !== observador ? sob : null;
};

/** Token controlado que possui Visão Mística (ou o primeiro controlado). */
const observadorControlado = () => {
  const ctrl = canvas.tokens?.controlled ?? [];
  return ctrl.find((tk) => visaoMisticaAtiva(tk.document)) ?? ctrl[0];
};

/** Consome uma ação de movimento (controle manual da mesa). */
export async function inspecionarConjurador(observador, alvo, { aoValidar = null, cor: corCard = "#4db6e6" } = {}) {
  if (alvo === observador) alvo = null;
  if (!observador || !visaoMisticaAtiva(observador.document)) return void ui.notifications.warn(t("Inativa"));
  if (!alvo) return void ui.notifications.warn(t("SemAlvo"));
  if (!(alvo.isVisible || game.user.isGM)) return void ui.notifications.warn(t("NaoPercebe"));

  const distancia = distanciaEntre(observador.center, alvo.center);
  if (distancia > alcanceMedio()) return void ui.notifications.warn(t("ForaDeAlcance", { m: alcanceMedio() }));
  // tudo certo: quem chama pode gastar a ação de movimento agora (se recusar, nada é revelado)
  if (aoValidar && !(await aoValidar())) return false;

  const info = conjuracaoDe(alvo.actor);
  let resultado;
  if (!info.conjurador) {
    resultado = `<p>${t("NaoConjura", { nome: esc(alvo.name) })}</p>`;
  } else {
    const escolas = info.escolas.length ? info.escolas.map(nomeEscola).join(", ") : t("EscolaDesconhecida");
    const cores = info.escolas.length
      ? info.escolas.map((e) => `<b style="color:#${corEscola(e).toString(16).padStart(6, "0")}">${esc(nomeEscola(e))}</b>`).join(", ")
      : esc(escolas);
    resultado = `<p>${t("Conjura", { nome: esc(alvo.name) })}</p>
      <p><b>${t("Aura")}:</b> ${cores} — ${info.circulo}º círculo</p>`;
  }
  const cor = corCard; // cor da categoria da ação (movimento)
  // Aviso público: quem analisou e quem foi analisado, sem revelar o resultado.
  await ChatMessage.create({
    speaker: ChatMessage.getSpeaker({ token: observador.document }),
    content: `<div class="t20ah-card" style="--cor:${cor}"><div class="tc-topo"><i class="fa-solid fa-eye tc-ico"></i><div class="tc-tit"><small>Ação de movimento</small><strong>Visão Mística</strong></div></div>` +
      `<div class="tc-desc"><p>${t("Publica", { observador: esc(observador.name), alvo: esc(alvo.name) })}</p></div></div>`,
    flags: { [MOD]: { card: true } }
  });
  // Resultado completo: sussurro para quem analisou e para o(s) mestre(s).
  const destinatarios = new Set([game.user.id, ...ChatMessage.getWhisperRecipients("GM").map((u) => u.id)]);
  await ChatMessage.create({
    content: `<div class="t20ah-card" style="--cor:${cor}"><div class="tc-topo"><i class="fa-solid fa-eye tc-ico"></i><div class="tc-tit"><small>Privado · ${esc(observador.name)} → ${esc(alvo.name)}</small><strong>Visão Mística</strong></div></div>` +
      `<div class="tc-desc">${resultado}</div></div>`,
    whisper: [...destinatarios],
    flags: { [MOD]: { card: true } }
  });
  return true;
}

/* ------------------------------------------------------------------ */
/*  Marcar auras (mestre)                                              */
/* ------------------------------------------------------------------ */

export async function adicionarAura(doc, { nome = "", escola, circulo = 1, descricao = "" }) {
  const atuais = foundry.utils.deepClone(doc.getFlag(MOD, F.AURAS) ?? []);
  atuais.push({ nome, escola, circulo: Number(circulo), descricao });
  return doc.setFlag(MOD, F.AURAS, atuais);
}
export const limparAuras = (doc) => doc.unsetFlag(MOD, F.AURAS);

/* ------------------------------------------------------------------ */
/*  Menu de auras (mestre): adicionar, editar e remover                */
/* ------------------------------------------------------------------ */

function linhaAuraHtml(a = {}) {
  const escolaAtual = chaveEscola(a.escola) ?? "";
  const opcoes = Object.entries(ESCOLAS)
    .map(([k, v]) => `<option value="${k}" ${k === escolaAtual ? "selected" : ""}>${v.nome}</option>`).join("");
  return `<div class="t20-aura-linha" style="display:grid;grid-template-columns:1.3fr 1fr 56px 1.6fr 30px;gap:4px;margin-bottom:4px;align-items:center">
    <input type="text" name="nome" value="${esc(a.nome)}" placeholder="${esc(t("Menu.Nome"))}">
    <select name="escola">${opcoes}</select>
    <input type="number" name="circulo" min="1" max="5" value="${esc(a.circulo ?? 1)}" title="${esc(t("Circulo"))}">
    <input type="text" name="descricao" value="${esc(a.descricao)}" placeholder="${esc(t("Menu.Descricao"))}">
    <button type="button" data-remover title="${esc(t("Menu.Remover"))}"><i class="fas fa-trash"></i></button>
  </div>`;
}

/** Abre o menu para adicionar, editar e remover as auras mágicas de um token (ou tile). */
export async function abrirMenuAuras(doc) {
  const Dialog2 = foundry.applications?.api?.DialogV2;
  if (!Dialog2) return ui.notifications.warn("DialogV2 indisponível: use api.visaoMistica.adicionarAura().");

  const atuais = foundry.utils.deepClone(doc.getFlag(MOD, F.AURAS) ?? []);
  const deEfeitos = valores(doc.actor?.effects)
    .filter((e) => !e.disabled && e.getFlag(MOD, F.EFEITO))
    .map((e) => `${esc(e.name)}: ${esc(nomeEscola(e.getFlag(MOD, F.EFEITO).escola))}, ${esc(e.getFlag(MOD, F.EFEITO).circulo ?? "?")}º`);

  const cabecalho = `<div style="display:grid;grid-template-columns:1.3fr 1fr 56px 1.6fr 30px;gap:4px;font-weight:bold;margin-bottom:2px">
    <span>${t("Menu.Nome")}</span><span>${t("Escola")}</span><span>${t("Circulo")}</span><span>${t("Menu.Descricao")}</span><span></span></div>`;
  const content = `
    ${cabecalho}
    <div class="t20-auras-lista">${atuais.map(linhaAuraHtml).join("")}</div>
    <p style="margin:6px 0"><button type="button" data-adicionar><i class="fas fa-plus"></i> ${t("Adicionar")}</button></p>
    ${deEfeitos.length ? `<p><b>${t("Menu.DeEfeitos")}</b><br><small>${deEfeitos.join("<br>")}</small></p>` : ""}`;

  const resultado = await Dialog2.wait({
    window: { title: `${t("Menu.Titulo")} — ${doc.name ?? doc.id}`, icon: "fa-solid fa-sparkles" },
    position: { width: 720 },
    content,
    rejectClose: false,
    render: (_evento, dialogo) => {
      const raiz = dialogo.element;
      const lista = raiz.querySelector(".t20-auras-lista");
      raiz.querySelector("[data-adicionar]")?.addEventListener("click", () => lista.insertAdjacentHTML("beforeend", linhaAuraHtml()));
      lista.addEventListener("click", (ev) => ev.target.closest("[data-remover]")?.closest(".t20-aura-linha")?.remove());
    },
    buttons: [
      {
        action: "salvar", label: t("Menu.Salvar"), icon: "fa-solid fa-floppy-disk", default: true,
        callback: (_ev, _botao, dialogo) => Array.from(dialogo.element.querySelectorAll(".t20-aura-linha")).map((linha) => ({
          nome: linha.querySelector('[name="nome"]').value.trim(),
          escola: linha.querySelector('[name="escola"]').value,
          circulo: Math.min(5, Math.max(1, Number(linha.querySelector('[name="circulo"]').value) || 1)),
          descricao: linha.querySelector('[name="descricao"]').value.trim()
        }))
      },
      { action: "cancelar", label: t("Menu.Cancelar"), icon: "fa-solid fa-xmark" }
    ]
  });

  if (!Array.isArray(resultado)) return;
  if (resultado.length) await doc.setFlag(MOD, F.AURAS, resultado);
  else await doc.unsetFlag(MOD, F.AURAS);
}

/* ------------------------------------------------------------------ */
/*  Desenho no canvas (somente para quem é dono do conjurador)         */
/* ------------------------------------------------------------------ */

let container = null;
let pulsantes = [];

function pulsar() {
  const a = 0.65 + 0.25 * Math.sin(performance.now() / 400);
  for (const g of pulsantes) g.alpha = a;
}

function destruir() {
  canvas.app?.ticker?.remove(pulsar);
  container?.destroy({ children: true });
  container = null;
  pulsantes = [];
}

function desenhar() {
  if (!canvas.ready) return;
  destruir();
  const observadores = canvas.tokens.placeables.filter((tk) => tk.document.isOwner && visaoMisticaAtiva(tk.document));
  if (!observadores.length) return;

  container = new PIXI.Container();
  canvas.interface.addChild(container);
  const Texto = foundry.canvas?.containers?.PreciseText ?? globalThis.PreciseText;
  const jaDesenhadas = new Set();

  for (const ob of observadores) {

    for (const { fonte, aura } of detectarAuras(ob)) {
      const chave = `${fonte.doc.uuid}:${aura.nome}:${aura.escola}:${aura.circulo}`;
      if (jaDesenhadas.has(chave)) continue;
      jaDesenhadas.add(chave);

      const indice = [...jaDesenhadas].filter((c) => c.startsWith(fonte.doc.uuid)).length - 1;
      const cor = corEscola(aura.escola);
      const raio = fonte.raio + 6 + indice * 6;

      const g = new PIXI.Graphics();
      g.lineStyle(3, cor, 1).beginFill(cor, 0.12).drawCircle(fonte.centro.x, fonte.centro.y, raio).endFill();
      container.addChild(g);
      pulsantes.push(g);

      const estilo = CONFIG.canvasTextStyle.clone();
      estilo.fontSize = 18;
      estilo.fill = cor;
      const rotulo = new Texto(`${nomeEscola(aura.escola)} ${aura.circulo ?? "?"}º`, estilo);
      rotulo.anchor.set(0.5, 0);
      rotulo.position.set(fonte.centro.x, fonte.centro.y + raio + 2 + indice * 16);
      container.addChild(rotulo);
    }
  }
  canvas.app.ticker.add(pulsar);
}
const redesenhar = foundry.utils.debounce(desenhar, 60);

/* ------------------------------------------------------------------ */
/*  Hooks                                                              */
/* ------------------------------------------------------------------ */

H.once("init", () => {
  // Atalho do ícone do chapéu de mago: inspecionar conjurador (ação de movimento).
  game.keybindings.register(MOD, "inspecionarConjurador", {
    name: "T20VISAO.VisaoMistica.Atalho.Inspecionar.Nome",
    hint: "T20VISAO.VisaoMistica.Atalho.Inspecionar.Dica",
    editable: [{ key: "KeyM" }],
    onDown: () => {
      const ob = observadorControlado();
      if (!ob) { ui.notifications.warn(t("SemToken")); return true; }
      inspecionarConjurador(ob, alvoPadrao(ob));
      return true;
    },
    precedence: CONST.KEYBINDING_PRECEDENCE.NORMAL
  });

  // Atalho extra: reexibir o relatório de auras em alcance médio.
  game.keybindings.register(MOD, "relatorioAuras", {
    name: "T20VISAO.VisaoMistica.Atalho.Relatorio.Nome",
    hint: "T20VISAO.VisaoMistica.Atalho.Relatorio.Dica",
    editable: [{ key: "KeyM", modifiers: ["Shift"] }],
    onDown: () => {
      const ob = observadorControlado();
      if (!ob) { ui.notifications.warn(t("SemToken")); return true; }
      if (!visaoMisticaAtiva(ob.document)) { ui.notifications.warn(t("Inativa")); return true; }
      relatorio(ob);
      return true;
    },
    precedence: CONST.KEYBINDING_PRECEDENCE.NORMAL
  });

  game.settings.register(MOD, "alcanceMedio", {
    name: "T20VISAO.VisaoMistica.Config.Nome",
    hint: "T20VISAO.VisaoMistica.Config.Dica",
    scope: "world", config: true, type: Number, default: 30, onChange: redesenhar
  });
  game.settings.register(MOD, "regraDiagonal", {
    name: "T20VISAO.VisaoMistica.Regra.Nome",
    hint: "T20VISAO.VisaoMistica.Regra.Dica",
    scope: "world", config: true, type: String, default: "foundry",
    choices: {
      foundry: "T20VISAO.VisaoMistica.Regra.foundry",
      alternada: "T20VISAO.VisaoMistica.Regra.alternada",
      alternada2: "T20VISAO.VisaoMistica.Regra.alternada2",
      quadrado: "T20VISAO.VisaoMistica.Regra.quadrado",
      euclidiana: "T20VISAO.VisaoMistica.Regra.euclidiana",
      losango: "T20VISAO.VisaoMistica.Regra.losango"
    },
    onChange: redesenhar
  });
  game.settings.register(MOD, "caminhoSentidos", {
    name: "T20VISAO.VisaoMistica.ConfigCaminho.Nome",
    hint: "T20VISAO.VisaoMistica.ConfigCaminho.Dica",
    scope: "world", config: true, type: String, default: "", onChange: redesenhar
  });
});

H.on("canvasReady", desenhar);
H.on("canvasTearDown", destruir);
for (const h of ["updateToken", "createToken", "deleteToken", "updateTile", "createTile", "deleteTile",
                 "createActiveEffect", "updateActiveEffect", "deleteActiveEffect",
                 "updateActor", "createItem", "updateItem", "deleteItem"]) {
  H.on(h, redesenhar);
}

// Efeito "Visão Mística" criado: quem aplicou recebe o relatório de auras.
H.on("createActiveEffect", (efeito, _opcoes, userId) => {
  if (userId !== game.user.id || !ehVisaoMistica(efeito.name ?? efeito.label)) return;
  const token = efeito.parent?.getActiveTokens?.()[0];
  if (token?.document.isOwner) relatorio(token);
});

H.on("renderTokenHUD", (hud, html) => {
  const token = hud.object;
  const raiz = html instanceof HTMLElement ? html : html[0];
  const coluna = raiz?.querySelector(".col.right");
  if (!coluna) return;

  const botao = (icone, dica, ativo, acao) => {
    const el = document.createElement("div");
    el.className = `control-icon${ativo ? " active" : ""}`;
    el.dataset.tooltip = dica;
    el.innerHTML = `<i class="fas ${icone}"></i>`;
    el.addEventListener("click", async () => { await acao(); hud.render(); });
    coluna.appendChild(el);
  };

  if (token.document.isOwner && visaoMisticaAtiva(token.document)) {
    botao("fa-hat-wizard", t("BotaoInspecionar"), false, () => inspecionarConjurador(token, alvoPadrao(token)));
  }
  if (game.user.isGM) botao("fa-sparkles", t("Menu.Titulo"), false, () => abrirMenuAuras(token.document));
});

/**
 * Diagnóstico: mostra, em sussurro, quem está com Visão Mística e como cada aura foi medida.
 * Uso: game.modules.get("t20-acoes-hud").api.visaoMistica.diagnosticar()
 */
export async function diagnosticar() {
  const grid = canvas.grid;
  const { size, distance } = canvas.dimensions;
  const medio = alcanceMedio();
  const observadores = canvas.tokens.placeables.filter((tk) => tk.document.isOwner && visaoMisticaAtiva(tk.document));

  let html = `<h3>Diagnóstico — Visão Mística</h3>
    <p>Grade: tipo ${grid.type}, ${size}px, ${distance} ${esc(canvas.scene.grid.units ?? "")} por quadrado<br>
    Regra de diagonal: ${esc(game.settings.get(MOD, "regraDiagonal"))}<br>
    Alcance médio: ${medio} m (${Math.round(medio / QUADRADO_M)} quadrados)<br>
    Observadores com Visão Mística: ${observadores.length}</p>`;

  for (const ob of observadores) {
    html += `<h4>${esc(ob.name)} (${ob.document.width}x${ob.document.height})</h4><ul>`;
    let alguma = false;
    for (const fonte of fontesDeAura()) {
      if (fonte.doc === ob.document) continue;
      const auras = aurasDe(fonte.doc);
      if (!auras.length) continue;
      alguma = true;
      const d = distanciaGrid(ob.center, fonte.centro);
      const f = grid.measurePath ? grid.measurePath([ob.center, fonte.centro]).distance : null;
      const foundry = f == null ? "" : ` (Foundry mede ${f.toFixed(1)} ${esc(canvas.scene.grid.units ?? "")})`;
      html += `<li>${esc(fonte.nome)} (${auras.length} aura(s)): ${d.toFixed(1)} m = ${Math.round(d / QUADRADO_M)} quadrados${foundry} — <b>${d <= medio ? "DENTRO" : "fora"}</b></li>`;
    }
    html += alguma ? "</ul>" : "<li><i>nenhuma fonte de aura na cena</i></li></ul>";
  }
  await ChatMessage.create({ content: html, whisper: [game.user.id] });
}

export const apiVisaoMistica = {
  diagnosticar,
  relatorio, detectarAuras, inspecionarConjurador,
  adicionarAura, limparAuras, abrirMenuAuras, distanciaGrid, temVisaoMisticaNaFicha, visaoMisticaAtiva, ESCOLAS
};
