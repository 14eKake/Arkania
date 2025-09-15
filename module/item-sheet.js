import { EntitySheetHelper } from "./helper.js";
import { ATTRIBUTE_TYPES } from "./constants.js";

/**
 * Feuille d'objet personnalisée pour Arkania
 * @extends {ItemSheet}
 */
export class SimpleItemSheet extends ItemSheet {

  /** @inheritdoc */
  static get defaultOptions() {
    return foundry.utils.mergeObject(super.defaultOptions, {
      classes : ["arkania", "sheet", "item"],
      width   : 520,
      height  : 480,
      tabs    : [
        { navSelector: ".sheet-tabs", contentSelector: ".sheet-body", initial: "description" }
      ],
      /* Scrollbar sur tout le corps : couvre les fiches qui n’ont plus de bloc .attributes */
      scrollY : [".sheet-body"]
    });
  }

  /** @inheritdoc */
  get template() {
    const type = this.item.type;
    console.log(`📦 Fiche chargée pour type d'objet : ${type}`);
    const knownTypes = ["item", "weapon", "armor"];
    const finalType  = knownTypes.includes(type) ? type : "item";
    return `systems/arkania/templates/item/item-${finalType}.hbs`;
  }

  /** @inheritdoc */
  async getData(options) {
    const context      = await super.getData(options);
    context.systemData = context.data.system;

    /* assure une chaîne */
    if (!context.systemData.description) context.systemData.description = "";

    EntitySheetHelper.getAttributeData(context.data);
    context.dtypes = ATTRIBUTE_TYPES;

  context.descriptionHTML = await TextEditor.enrichHTML(
    context.systemData.description ?? "",
    { secrets: this.document.isOwner, async: true }
  );

    return context;
  }


  /** @inheritdoc */
  activateListeners(html) {
    super.activateListeners(html);
    if (!this.isEditable) return;

    /* Gestion des attributs personnalisés */
    html.find(".attributes").on("click", ".attribute-control",
      EntitySheetHelper.onClickAttributeControl.bind(this));
    html.find(".groups").on("click", ".group-control",
      EntitySheetHelper.onClickAttributeGroupControl.bind(this));
    html.find(".attributes").on("click", "a.attribute-roll",
      EntitySheetHelper.onAttributeRoll.bind(this));

    /* Drag & drop de macros */
    html.find(".attributes a.attribute-roll").each((i, a) => {
      a.setAttribute("draggable", true);
      a.addEventListener("dragstart", ev => {
        const dragData = ev.currentTarget.dataset;
        ev.dataTransfer.setData("text/plain", JSON.stringify(dragData));
      }, false);
    });
  }

  /** @inheritdoc */
  _getSubmitData(updateData) {
    let formData = super._getSubmitData(updateData);
    formData     = EntitySheetHelper.updateAttributes(formData, this.object);
    formData     = EntitySheetHelper.updateGroups(formData, this.object);
    return formData;
  }
}
