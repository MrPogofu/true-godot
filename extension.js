// Godot 4.6+ colours a script's own members wherever they're used, which a colour theme can't
// do on its own. This marks them with the "gdscriptMember" semantic token. Only the Modern
// themes give it a colour, so the 4.4 themes stay as Godot 4.4 shows them.
const vscode = require("vscode");
const { findMembers } = require("./gdscript-members");

const legend = new vscode.SemanticTokensLegend(["gdscriptMember"], []);

function provideDocumentSemanticTokens(document) {
  const lines = [];
  for (let n = 0; n < document.lineCount; n++) lines.push(document.lineAt(n).text);
  const builder = new vscode.SemanticTokensBuilder(legend);
  for (const [line, start, length] of findMembers(lines)) builder.push(line, start, length, 0, 0);
  return builder.build();
}

function activate(context) {
  const gdscript = [{ language: "gdscript", scheme: "file" }, { language: "gdscript", scheme: "untitled" }];
  context.subscriptions.push(vscode.languages.registerDocumentSemanticTokensProvider(gdscript, { provideDocumentSemanticTokens }, legend));
}

module.exports = { activate };
