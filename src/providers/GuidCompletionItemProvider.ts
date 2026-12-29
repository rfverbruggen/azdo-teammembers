import * as vscode from "vscode";
import { ITeamMemberFactory } from "../interfaces/ITeamMemberFactory";
import { SETTINGS_COMPLETION_GUID_CASE, SETTINGS_SECTION } from "../constants";

export class GuidCompletionItemProvider
  implements vscode.CompletionItemProvider
{
  constructor(private readonly _teamMemberFactory: ITeamMemberFactory) {}

  public async provideCompletionItems(
    document: vscode.TextDocument,
    _position: vscode.Position,
    _token: vscode.CancellationToken,
    _context: vscode.CompletionContext
  ) {
    let items: vscode.CompletionItem[] = [];

    const teamMembers = await this._teamMemberFactory.GetTeamMembers();
    const casing = vscode.workspace
      .getConfiguration(SETTINGS_SECTION, document.uri)
      .get<string>(SETTINGS_COMPLETION_GUID_CASE, "preserve");

    teamMembers.forEach((member) => {
      const item = new vscode.CompletionItem(
        member.name,
        vscode.CompletionItemKind.Text
      );
      let guid = member.guid;
      if (casing === "uppercase") {
        guid = guid.toUpperCase();
      } else if (casing === "lowercase") {
        guid = guid.toLowerCase();
      }
      item.insertText = `<${guid}>`;
      items.push(item);
    });

    return items;
  }
}
