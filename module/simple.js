// Import des modules
import { SimpleActor } from "./actor.js";
import { SimpleItem } from "./item.js";
import { SimpleItemSheet } from "./item-sheet.js";
import { SimpleActorSheet } from "./actor-sheet.js";
import { preloadHandlebarsTemplates } from "./templates.js";
import { createarkaniaMacro } from "./macro.js";
import { SimpleToken, SimpleTokenDocument } from "./token.js";

// Initialisation du système
Hooks.once("init", async function () {
  console.log("🛠️ Initialisation du système Arkania");

  // Formule d'initiative par défaut
  CONFIG.Combat.initiative = {
    formula: "1d10",
    decimals: 2
  };

  // Mise à disposition des classes pour debug ou macro
  game.arkania = {
    SimpleActor,
    createarkaniaMacro
  };

  // Définition des classes personnalisées
  CONFIG.Actor.documentClass = SimpleActor;
  CONFIG.Item.documentClass = SimpleItem;
  CONFIG.Token.documentClass = SimpleTokenDocument;
  CONFIG.Token.objectClass = SimpleToken;

  // Enregistrement des feuilles de personnage
  Actors.unregisterSheet("core", ActorSheet);
  Actors.registerSheet("arkania", SimpleActorSheet, {
    types: ["character","unite"],
    makeDefault: true
  });

  // Enregistrement des feuilles d’objet pour plusieurs types
  Items.unregisterSheet("core", ItemSheet);
  const itemTypes = ["item", "armor", "weapon"];
  for (const type of itemTypes) {
    Items.registerSheet("arkania", SimpleItemSheet, {
      types: [type],
      makeDefault: true
    });
  }

  // Paramètre système pour les macros
  game.settings.register("arkania", "macroShorthand", {
    name: "SETTINGS.SimpleMacroShorthandN",
    hint: "SETTINGS.SimpleMacroShorthandL",
    scope: "world",
    type: Boolean,
    default: true,
    config: true
  });

  // Paramètre système pour la formule d'initiative
  game.settings.register("arkania", "initFormula", {
    name: "SETTINGS.SimpleInitFormulaN",
    hint: "SETTINGS.SimpleInitFormulaL",
    scope: "world",
    type: String,
    default: "1d10",
    config: true,
    onChange: formula => _simpleUpdateInit(formula, true)
  });

  // Récupération et application de la formule d'initiative
  const initFormula = game.settings.get("arkania", "initFormula");
  _simpleUpdateInit(initFormula);

  // Fonction pour mettre à jour la formule d’initiative
  function _simpleUpdateInit(formula, notify = false) {
    const isValid = Roll.validate(formula);
    if (!isValid) {
      if (notify) ui.notifications.error(`${game.i18n.localize("SIMPLE.NotifyInitFormulaInvalid")}: ${formula}`);
      return;
    }
    CONFIG.Combat.initiative.formula = formula;
  }

  // Helper Handlebars : slugify
  Handlebars.registerHelper('slugify', function (value) {
    return value.slugify({ strict: true });
  });

  // Préchargement des templates
  await preloadHandlebarsTemplates();
  console.log("📦 Templates Handlebars préchargés");
});

// Ajout de macro via drag & drop
Hooks.on("hotbarDrop", (bar, data, slot) => {
  createarkaniaMacro(data, slot);
});

// Ajout menu contextuel pour définir comme template
Hooks.on("getActorDirectoryEntryContext", (html, options) => {
  options.push({
    name: game.i18n.localize("SIMPLE.DefineTemplate"),
    icon: '<i class="fas fa-stamp"></i>',
    condition: li => {
      const actor = game.actors.get(li.data("documentId"));
      return !actor.getFlag("arkania", "isTemplate");
    },
    callback: li => {
      const actor = game.actors.get(li.data("documentId"));
      actor.setFlag("arkania", "isTemplate", true);
    }
  });

  Handlebars.registerHelper("isObject", v => v && typeof v === "object");
Handlebars.registerHelper("capitalize", str => String(str).charAt(0).toUpperCase()+String(str).slice(1));


  options.push({
    name: game.i18n.localize("SIMPLE.UnsetTemplate"),
    icon: '<i class="fas fa-times"></i>',
    condition: li => {
      const actor = game.actors.get(li.data("documentId"));
      return actor.getFlag("arkania", "isTemplate");
    },
    callback: li => {
      const actor = game.actors.get(li.data("documentId"));
      actor.setFlag("arkania", "isTemplate", false);
    }
  });
});
