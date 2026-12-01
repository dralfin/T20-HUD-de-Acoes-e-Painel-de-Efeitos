import { MOD } from "./constants.mjs";

const L = (k) => game.i18n.localize(`T20LUZ.${k}`);

function inject(root, tab, markup, id) {
  if (root.querySelector(`#${id}`)) return;
  const target = root.querySelector(`.tab[data-tab="${tab}"]`);
  if (target) target.insertAdjacentHTML("beforeend", markup);
  else {
    const footer = root.querySelector("footer.form-footer, .form-footer");
    if (footer) footer.insertAdjacentHTML("beforebegin", markup);
    else root.querySelector("form")?.insertAdjacentHTML("beforeend", markup);
  }
}

/** Aba "Aparência" do token (e do token protótipo do ator): ignorar os efeitos de luz. */
export function onRenderTokenConfig(app, html) {
  const root = html instanceof HTMLElement ? html : html[0];
  const f = (app.document ?? app.token)?.flags?.[MOD] ?? {};
  const markup = `
  <fieldset id="${MOD}-token">
    <legend>${L("Title")}</legend>
    <div class="form-group">
      <label>${L("NoLightEffects")}</label>
      <div class="form-fields"><input type="checkbox" name="flags.${MOD}.noLightEffects" ${f.noLightEffects ? "checked" : ""}></div>
    </div>
  </fieldset>`;
  inject(root, "appearance", markup, `${MOD}-token`);
}
