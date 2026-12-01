/**
 * Camada de ativação do recurso Visão e Camuflagem: os hooks dos arquivos desta pasta só são registrados
 * quando o Mestre liga a opção. Os hooks "init" pedidos antes da ativação rodam na hora (a ativação ocorre dentro do init).
 */
const fila = [];
let ativo = false;
function registrar(tipo, nome, fn) {
  if (!ativo) { fila.push([tipo, nome, fn]); return; }
  if (tipo === "once") Hooks.once(nome, fn); else Hooks.on(nome, fn);
}
export const H = {
  on: (nome, fn) => registrar("on", nome, fn),
  once: (nome, fn) => registrar("once", nome, fn)
};
export function ativarHooks() {
  ativo = true;
  for (const [tipo, nome, fn] of fila.splice(0)) {
    if (nome === "init") { try { fn(); } catch (err) { console.error("t20-acoes-hud | visão (init)", err); } }
    else if (tipo === "once") Hooks.once(nome, fn);
    else Hooks.on(nome, fn);
  }
}
