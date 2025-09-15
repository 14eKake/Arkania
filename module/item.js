export class SimpleItem extends Item {
  /** @override */
  static async createDialog(data = {}, options = {}) {
    const documentName = this.documentName;
    const folders = game.folders.filter(f => (f.type === documentName) && f.displayed);
    const label = game.i18n.localize(this.metadata.label);
    const title = game.i18n.format("DOCUMENT.Create", { type: label });

    const itemTypes = {
      "item": "Objet simple",
      "weapon": "Arme",
      "armor": "Armure"
    };

    const html = await renderTemplate("templates/sidebar/document-create.html", {
      name: data.name || game.i18n.format("DOCUMENT.New", { type: label }),
      folder: data.folder,
      folders: folders,
      hasFolders: folders.length > 1,
      type: data.type || "item",
      types: itemTypes,
      hasTypes: true
    });

    return Dialog.prompt({
      title,
      content: html,
      label: title,
      callback: async (html) => {
        const form = html[0].querySelector("form");
        const fd = new FormDataExtended(form);
        let createData = fd.object;

        // Données forcées par type
        const type = createData.type;
        switch (type) {
          case "weapon":
            createData.system = {
              description: "",
              damage: "1d6",
              range: "Corps à corps",
              weaponType: "Tranchante",
              weight: 1,
              attributes: {},
              groups: {}
            };
            break;
          case "armor":
            createData.system = {
              description: "",
              armorValue: 2,
              slot: "Torse",
              weight: 2,
              attributes: {},
              groups: {}
            };
            break;
          default:
            createData.system = {
              description: "",
              quantity: 1,
              weight: 0,
              attributes: {},
              groups: {}
            };
            break;
        }

        return this.create(createData, { renderSheet: true });
      },
      rejectClose: false,
      options
    });
  }
}
