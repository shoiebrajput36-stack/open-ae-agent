var OpenAeAgent = OpenAeAgent || {};

OpenAeAgent.getContext = function () {
  try {
    var item = app.project ? app.project.activeItem : null;
    if (!(item instanceof CompItem)) return JSON.stringify({ compName: null, layers: [] });
    var layers = [];
    for (var i = 1; i <= item.numLayers && i <= 80; i++) {
      layers.push({ name: item.layer(i).name, index: i });
    }
    return JSON.stringify({
      compName: item.name,
      width: item.width,
      height: item.height,
      duration: item.duration,
      layers: layers
    });
  } catch (error) {
    return 'OEA_ERROR:' + error.toString();
  }
};

OpenAeAgent.createText = function (text) {
  try {
    if (typeof text !== 'string' || !text.length || text.length > 500) throw new Error('Text must be 1–500 characters.');
    var comp = app.project ? app.project.activeItem : null;
    if (!(comp instanceof CompItem)) throw new Error('Open or select a composition first.');
    app.beginUndoGroup('Open AE Agent: Create Text');
    comp.layers.addText(text);
    app.endUndoGroup();
    return 'Text layer created in ' + comp.name + '.';
  } catch (error) {
    try { app.endUndoGroup(); } catch (_) {}
    return 'OEA_ERROR:' + error.toString();
  }
};

OpenAeAgent.createSolid = function (name, hexColor) {
  try {
    if (typeof name !== 'string' || !name.length || name.length > 120) throw new Error('Solid name must be 1–120 characters.');
    if (typeof hexColor !== 'string' || !/^#[0-9a-fA-F]{6}$/.test(hexColor)) throw new Error('Color must be a #RRGGBB value.');
    var comp = app.project ? app.project.activeItem : null;
    if (!(comp instanceof CompItem)) throw new Error('Open or select a composition first.');
    var color = [
      parseInt(hexColor.substring(1, 3), 16) / 255,
      parseInt(hexColor.substring(3, 5), 16) / 255,
      parseInt(hexColor.substring(5, 7), 16) / 255
    ];
    app.beginUndoGroup('Open AE Agent: Create Solid');
    comp.layers.addSolid(color, name, comp.width, comp.height, comp.pixelAspect, comp.duration);
    app.endUndoGroup();
    return 'Solid layer created in ' + comp.name + '.';
  } catch (error) {
    try { app.endUndoGroup(); } catch (_) {}
    return 'OEA_ERROR:' + error.toString();
  }
};
