// actor.js
import { EntitySheetHelper } from "./helper.js";
/**
 * Extend the base Actor document to support attributes and groups
 * with a custom template‐choice creation dialog.
 * @extends {Actor}
 */
export class SimpleActor extends Actor {

  /** @inheritdoc */
  prepareDerivedData() {
    super.prepareDerivedData();
    this.system.groups     = this.system.groups     || {};
    this.system.attributes = this.system.attributes || {};
    EntitySheetHelper.clampResourceValues(this.system.attributes);
  }

  /* -------------------------------------------- */

  /** @override */
  static async createDialog(data = {}, options = {}) {
    const documentName = this.documentName;                                      // "Actor"
    const folders      = game.folders.filter(f => f.type === documentName && f.displayed);
    const label        = game.i18n.localize(this.metadata.label);
    const title        = game.i18n.format("DOCUMENT.Create", { type: label });

    // 1) Types disponibles
    const actorTypes = {
      character: "Personnage",
      unite:      "Unité"
    };

    // 2) Rendu du formulaire standard
    const html = await renderTemplate("templates/sidebar/document-create.html", {
      name:       data.name   || game.i18n.format("DOCUMENT.New", { type: label }),
      folder:     data.folder || null,
      folders:    folders,
      hasFolders: folders.length > 1,
      type:       data.type   || "character",
      types:      actorTypes,
      hasTypes:   true
    });

    // 3) Afficher la boîte de dialogue
    return Dialog.prompt({
      title,
      content: html,
      label: title,
      callback: async (dlgHtml) => {
        const form       = dlgHtml[0].querySelector("form");
        const fd         = new FormDataExtended(form);
        const createData = fd.object;

        // 4) Initialiser `system` selon le type sélectionné
        switch (createData.type) {
          case "unite":
            createData.system = {
              categorie: "infanterie",
              attributes: {
                attaque:   { value: 0, min: 0, max: 100 },
                defense:   { value: 0, min: 0, max: 100 },
                pv:        { value: 0, min: 0, max: 100 },
                vitesse:   { value: 0, min: 0, max: 20 }
              },
              groups: {
                archerie: {
                  portee:    { value: 0, min: 0, max: 30 },
                  munitions: { value: 0, min: 0, max: 50 }
                }
              },
              capacites: []
            };
            break;

          case "character":
          default:
            // Utilise les valeurs par défaut de template.json pour "character"
            createData.system = this.schema?.character
              ? foundry.utils.duplicate(this.schema.character)
              : {};
            break;
        }

        // 5) Création de l’Actor et ouverture de sa fiche
        return this.create(createData, { renderSheet: true });
      },
      rejectClose: false,
      options
    });
  }

  /* -------------------------------------------- */

  /** @type {boolean} */
  get isTemplate() {
    return !!this.getFlag("arkania", "isTemplate");
  }

  /* -------------------------------------------- */
  /*  Roll Data Preparation                       */
  /* -------------------------------------------- */

  /** @inheritdoc */
  getRollData() {
    const data              = this.toObject(false).system;
    const shorthand         = game.settings.get("arkania", "macroShorthand");
    const formulaAttributes = [];
    const itemAttributes    = [];

    this._applyShorthand(data, formulaAttributes, shorthand);
    this._applyItems(data, itemAttributes, shorthand);
    this._applyItemsFormulaReplacements(data, itemAttributes, shorthand);
    this._applyFormulaReplacements(data, formulaAttributes, shorthand);

    if ( shorthand ) {
      delete data.attributes;
      delete data.attr;
      delete data.groups;
    }
    return data;
  }

  /* -------------------------------------------- */

  _applyShorthand(data, formulaAttributes, shorthand) {
    for ( let [k, v] of Object.entries(data.attributes || {}) ) {
      if ( v.dtype === "Formula" ) formulaAttributes.push(k);
      if ( shorthand && !(k in data) ) {
        if ( v.dtype ) {
          data[k] = v.value;
        } else {
          data[k] = {};
          for ( let [gk, gv] of Object.entries(v) ) {
            data[k][gk] = gv.value;
            if ( gv.dtype === "Formula" ) formulaAttributes.push(`${k}.${gk}`);
          }
        }
      }
    }
  }

  /* -------------------------------------------- */

  _applyItems(data, itemAttributes, shorthand) {
    data.items = this.items.reduce((obj, item) => {
      const key      = item.name.slugify({ strict: true });
      const itemData = item.toObject(false).system;
      for ( let [k, v] of Object.entries(itemData.attributes) ) {
        if ( v.dtype === "Formula" ) itemAttributes.push(`${key}..${k}`);
        if ( shorthand && !(k in itemData) ) {
          if ( v.dtype ) {
            itemData[k] = v.value;
          } else {
            itemData[k] = {};
            for ( let [gk, gv] of Object.entries(v) ) {
              itemData[k][gk] = gv.value;
              if ( gv.dtype === "Formula" ) itemAttributes.push(`${key}..${k}.${gk}`);
            }
          }
        }
      }
      if ( shorthand ) delete itemData.attributes;
      obj[key] = itemData;
      return obj;
    }, {});
  }

  /* -------------------------------------------- */

  _applyItemsFormulaReplacements(data, itemAttributes, shorthand) {
    for ( let k of itemAttributes ) {
      let [item, attrKey] = k.split("..");
      let gk = null;
      if ( attrKey.includes(".") ) {
        [attrKey, gk] = attrKey.split(".");
      }
      let formula = "";
      if ( shorthand ) {
        if ( data.items[item][attrKey]?.[gk] ) {
          formula = data.items[item][attrKey][gk].replace("@item.", `@items.${item}.`);
          data.items[item][attrKey][gk] = Roll.replaceFormulaData(formula, data);
        } else if ( data.items[item][attrKey] ) {
          formula = data.items[item][attrKey].replace("@item.", `@items.${item}.`);
          data.items[item][attrKey] = Roll.replaceFormulaData(formula, data);
        }
      } else {
        const attrs = data.items[item].attributes;
        if ( attrs?.[attrKey]?.[gk]?.value ) {
          formula = attrs[attrKey][gk].value.replace("@item.", `@items.${item}.attributes.`);
          attrs[attrKey][gk].value = Roll.replaceFormulaData(formula, data);
        } else if ( attrs?.[attrKey]?.value ) {
          formula = attrs[attrKey].value.replace("@item.", `@items.${item}.attributes.`);
          attrs[attrKey].value = Roll.replaceFormulaData(formula, data);
        }
      }
    }
  }

  /* -------------------------------------------- */

  _applyFormulaReplacements(data, formulaAttributes, shorthand) {
    for ( let k of formulaAttributes ) {
      let attr = null;
      if ( k.includes(".") ) {
        [k, attr] = k.split(".");
      }
      if ( data.attributes[k]?.value ) {
        data.attributes[k].value = Roll.replaceFormulaData(String(data.attributes[k].value), data);
      } else if ( attr ) {
        data.attributes[k][attr].value = Roll.replaceFormulaData(String(data.attributes[k][attr].value), data);
      }
      if ( shorthand ) {
        if ( data.attributes[k]?.value ) {
          data[k] = data.attributes[k].value;
        } else if ( attr ) {
          data[k] = data[k] || {};
          data[k][attr] = data.attributes[k][attr].value;
        }
      }
    }
  }

  /* -------------------------------------------- */

  /** @inheritdoc */
  async modifyTokenAttribute(attribute, value, isDelta = false, isBar = true) {
    const current = foundry.utils.getProperty(this.system, attribute);
    if ( !isBar || !isDelta || current?.dtype !== "Resource" ) {
      return super.modifyTokenAttribute(attribute, value, isDelta, isBar);
    }
    const updates = { [`system.${attribute}.value`]: Math.clamped(current.value + value, current.min, current.max) };
    const allowed = Hooks.call("modifyTokenAttribute", { attribute, value, isDelta, isBar }, updates);
    return allowed !== false ? this.update(updates) : this;
  }
}
