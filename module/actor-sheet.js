// actor-sheet.js
import { EntitySheetHelper } from "./helper.js";
import { ATTRIBUTE_TYPES } from "./constants.js";

/**
 * ActorSheet personnalisé pour Arkania
 *  – gère les fiches Personnage (character) et Unité (unite)
 */
export class SimpleActorSheet extends ActorSheet {

  /** @inheritdoc */
  static get defaultOptions() {
    return foundry.utils.mergeObject(super.defaultOptions, {
      classes: ["arkania", "sheet", "actor"],
      width  : 700,
      height : 700,
      styles : ["systems/arkania/styles/actor.css"],
      tabs   : [{ navSelector: ".sheet-tabs", contentSelector: ".sheet-body", initial: "stats" }],
      scrollY: [".sheet-body"],
      dragDrop: [{ dragSelector: ".item-list .item", dropSelector: null }]
    });
  }

  /** @inheritdoc */
  get template() {
    const known   = ["character", "unite"];
    const type    = known.includes(this.actor.type) ? this.actor.type : "character";
    console.log(`▶️ Chargement de la fiche Actor type: ${type}`);
    return `systems/arkania/templates/actors/actor-${type}.hbs`;
  }

  /** @inheritdoc */
  async getData(options) {
    const context          = await super.getData(options);
    context.shorthand      = !!game.settings.get("arkania", "macroShorthand");
    context.systemData     = context.data.system;
    context.dtypes         = ATTRIBUTE_TYPES;
    context.biographyHTML  = await TextEditor.enrichHTML(context.systemData.biography || "",
                              { secrets: this.document.isOwner, async: true });
    return context;
  }

  /** @inheritdoc */
  activateListeners(html) {
    super.activateListeners(html);
    if (!this.isEditable) return;

    /* --- toggle Archerie (unités) --- */
    if ( this.actor.type === "unite" ) {
      const selectCat = html.find('select[name="system.categorie"]');
      const archery   = html.find('.archery-section');
      const refresh   = () => selectCat.val() === "archer"
                             ? archery.addClass("visible")
                             : archery.removeClass("visible");
      refresh();
      selectCat.on("change", refresh);

      // Capacités spéciales
      html.find(".add-capacity").click(this._onAddCapacity.bind(this));
      html.find(".delete-capacity").click(this._onDeleteCapacity.bind(this));
    }

    /* Embedded items */
    html.find(".item-control").click(this._onItemControl.bind(this));
    html.find(".items .rollable").on("click", this._onItemRoll.bind(this));

    /* Drag-&-drop de macros */
    html.find(".attributes a.attribute-roll").each((i, a) => {
      a.setAttribute("draggable", true);
      a.addEventListener("dragstart", ev => {
        ev.dataTransfer.setData("text/plain", JSON.stringify(ev.currentTarget.dataset));
      }, false);
    });

    /* Jet de caractéristique */
    html.find(".characteristic-roll").on("click", this._onCharacteristicRoll.bind(this));

    /* Sorts / compétences (personnage) */
    html.find(".add-spell").click(this._onAddSpell.bind(this));
    html.find(".delete-spell").click(this._onDeleteSpell.bind(this));
  }

  /** @inheritdoc */
  _getSubmitData(updateData) {
    let formData = super._getSubmitData(updateData);

    /* On laisse les helpers uniquement pour les personnages,
       parce qu’ils écrasent les champs simples utilisés par les unités. */
    if ( this.actor.type !== "unite" ) {
      formData = EntitySheetHelper.updateAttributes(formData, this.object);
      formData = EntitySheetHelper.updateGroups   (formData, this.object);
    }
    return formData;
  }

  /* ---------- Helpers spécifiques ---------- */

  /* Jet D100 d’une caractéristique */
  async _onCharacteristicRoll(event) {
    if ($(event.target).is("input")) return;
    event.preventDefault();
    const key   = $(event.currentTarget).data("char");
    const val   = this.actor.system.characteristics[key].value;
    const roll  = await new Roll("1d100").evaluate({ async: true });
    const ok    = roll.total <= val;
    roll.toMessage({
      speaker: ChatMessage.getSpeaker({ actor: this.actor }),
      flavor : `<h2>Jet de ${key.toUpperCase()}</h2>
                <p>Résultat : <strong>${roll.total}</strong> / ${val}</p>
                <p>${ ok ? "✅ Réussite" : "❌ Échec" }</p>`
    });
    $(event.currentTarget).addClass("roll-animation");
    setTimeout(() => $(event.currentTarget).removeClass("roll-animation"), 600);
  }

/* ------------------------------------------------------------------ */
/*  Capacités spéciales – ajoute / supprime                           */
/*  Accepte indifféremment Array  ou  Object                          */
/* ------------------------------------------------------------------ */

/** Ajoute une capacité spéciale */
async _onAddCapacity() {
  // 1. on récupère
  const current = foundry.utils.duplicate(this.actor.system.capacites ?? []);

  // 2. on bascule en tableau si besoin
  const caps = Array.isArray(current)
                ? current
                : Object.values(current);  // vieux format objet → tableau

  // 3. on pousse la nouvelle entrée
  caps.push({ nom: "Nouvelle capacité", description: "" });

  // 4. on enregistre (toujours en tableau)
  await this.actor.update({ "system.capacites": caps });
}

/** Supprime une capacité spéciale */
async _onDeleteCapacity(event) {
  const idx     = Number(event.currentTarget.dataset.index);
  const current = foundry.utils.duplicate(this.actor.system.capacites ?? []);

  // Toujours convertir en tableau
  const caps = Array.isArray(current) ? current : Object.values(current);

  // Protection indice
  if (idx >= 0 && idx < caps.length) caps.splice(idx, 1);

  await this.actor.update({ "system.capacites": caps });
}


  /* ------------- Sorts / Compétences ------------- */
  async _onAddSpell() {
    const spells = foundry.utils.duplicate(this.actor.system.spells || {});
    spells[foundry.utils.randomID()] = { name: "Nouveau sort", effect: "", cost: "" };
    await this.actor.update({ "system.spells": spells });
  }

  async _onDeleteSpell(event) {
    const key    = event.currentTarget.dataset.key;
    const spells = foundry.utils.duplicate(this.actor.system.spells || {});
    delete spells[key];
    await this.actor.update({ "system.spells": spells });
  }

  /* ------------- Embedded Items ------------- */
  _onItemControl(event) {
    event.preventDefault();
    const action = event.currentTarget.dataset.action;
    const li     = event.currentTarget.closest(".item");
    const item   = this.actor.items.get(li?.dataset.itemId);
    switch (action) {
      case "create": return getDocumentClass("Item")
                        .create({ name: "Nouvel objet", type: "item" }, { parent: this.actor });
      case "edit"  : return item.sheet.render(true);
      case "delete": return item.delete();
    }
  }

  _onItemRoll(event) {
    const button = $(event.currentTarget);
    const li     = button.parents(".item");
    const item   = this.actor.items.get(li.data("itemId"));
    const roll   = new Roll(button.data("roll"), this.actor.getRollData());
    roll.toMessage({
      user   : game.user.id,
      speaker: ChatMessage.getSpeaker({ actor: this.actor }),
      flavor : `<h2>${item.name}</h2><h3>${button.text()}</h3>`
    });
  }
}
