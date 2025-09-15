/**
 * Define a set of template paths to pre-load
 * Pre-loaded templates are compiled and cached for fast access when rendering
 * @return {Promise}
 */
export const preloadHandlebarsTemplates = async function() {

  // Define template paths to load
  const templatePaths = [
    // Attribute list partials for Arkania system
    "systems/arkania/templates/parts/sheet-attributes.html",
    "systems/arkania/templates/parts/sheet-groups.html",
    "systems/arkania/templates/actors/actor-character.hbs",
    "systems/arkania/templates/actors/actor-unite.hbs"
  ];

  // Load the template parts
  return loadTemplates(templatePaths);
};
