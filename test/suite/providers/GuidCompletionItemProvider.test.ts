import * as assert from "assert";
import * as vscode from "vscode";
import { GuidCompletionItemProvider } from "../../../src/providers";
import * as helper from "../../helper";
import TeamMemberFactory from "../../../src/factories/TeamMemberFactory";
import ConfigurationTeamMemberRepository from "../../../src/repositories/ConfigurationTeamMemberRepository";
import { SETTINGS_SECTION } from "../../../src/constants";

suite("GuidCompletionItemProvider Test Suite", () => {
  test("NoConfig_ZeroCompletionItems_Success", async () => {
    // Arrange.
    await helper.clearConfig();

    const teamMemberRepository = new ConfigurationTeamMemberRepository();
    const teamMemberFactory = new TeamMemberFactory();
    teamMemberFactory.AddTeamMemberRepository(teamMemberRepository);

    const guidCompletionItemProvider = new GuidCompletionItemProvider(
      teamMemberFactory
    );

    // Act.
    const completionItems =
      (await guidCompletionItemProvider.provideCompletionItems(
        {} as any,
        {} as any,
        {} as any,
        {} as any
      )) as vscode.CompletionItem[];

    // Assert.
    assert.strictEqual(completionItems.length, 0);
  });

  test("ValidConfig_OneCompletionItem_Success", async () => {
    // Arrange.
    const johnGuid = "f5b3c8dd-1c9d-4ddf-92f4-c52b195da01a";
    const johnName = "John Doe";

    await helper.changeConfig([{ guid: johnGuid, name: johnName }]);

    const teamMemberRepository = new ConfigurationTeamMemberRepository();
    const teamMemberFactory = new TeamMemberFactory();
    teamMemberFactory.AddTeamMemberRepository(teamMemberRepository);

    const guidCompletionItemProvider = new GuidCompletionItemProvider(
      teamMemberFactory
    );

    // Act.
    const completionItems =
      (await guidCompletionItemProvider.provideCompletionItems(
        {} as any,
        {} as any,
        {} as any,
        {} as any
      )) as vscode.CompletionItem[];

    // Assert.
    assert.strictEqual(completionItems.length, 1);
    assert.strictEqual(completionItems[0].insertText, `<${johnGuid}>`);
    assert.strictEqual(completionItems[0].label, johnName);
  });

  for (const [casing, expected] of [
    ["preserve", "F5b3c8Dd-1c9d-4ddf-92f4-c52b195da01a"],
    ["uppercase", "F5B3C8DD-1C9D-4DDF-92F4-C52B195DA01A"],
    ["lowercase", "f5b3c8dd-1c9d-4ddf-92f4-c52b195da01a"],
  ]) {
    test(`Configurable GUID casing: ${casing}`, async () => {
      const original = "F5b3c8Dd-1c9d-4ddf-92f4-c52b195da01a";
      const config = vscode.workspace.getConfiguration(SETTINGS_SECTION);
      const target = vscode.ConfigurationTarget.Global;
      await helper.changeConfig([{ guid: original, name: "John Doe" }]);
      const memberFactory = new TeamMemberFactory();
      memberFactory.AddTeamMemberRepository(new ConfigurationTeamMemberRepository());
      const provider = new GuidCompletionItemProvider(memberFactory);

      await config.update("completion-guid-case", casing, target);
      try {
        const [item] = await provider.provideCompletionItems(
          {} as vscode.TextDocument,
          {} as vscode.Position,
          {} as vscode.CancellationToken,
          {} as vscode.CompletionContext
        );
        assert.strictEqual(item.insertText, `<${expected}>`);
        assert.strictEqual(item.label, "John Doe");
        assert.strictEqual((await memberFactory.GetTeamMembers())[0].guid, original);
      } finally {
        await config.update("completion-guid-case", undefined, target);
        await helper.clearConfig();
      }
    });
  }

  test("ValidConfig_TwoCompletionItems_Success", async () => {
    // Arrange.
    const johnGuid = "f5b3c8dd-1c9d-4ddf-92f4-c52b195da01a";
    const johnName = "John Doe";

    const janeGuid = "8ebfe6b2-f151-4797-9956-0b5300db89f2";
    const janeName = "Jane Doe";

    await helper.changeConfig([
      { guid: johnGuid, name: johnName },
      { guid: janeGuid, name: janeName },
    ]);

    const teamMemberRepository = new ConfigurationTeamMemberRepository();
    const teamMemberFactory = new TeamMemberFactory();
    teamMemberFactory.AddTeamMemberRepository(teamMemberRepository);

    const guidCompletionItemProvider = new GuidCompletionItemProvider(
      teamMemberFactory
    );

    // Act.
    const completionItems =
      (await guidCompletionItemProvider.provideCompletionItems(
        {} as any,
        {} as any,
        {} as any,
        {} as any
      )) as vscode.CompletionItem[];

    // Assert.
    assert.strictEqual(completionItems.length, 2);
    assert.strictEqual(completionItems[0].insertText, `<${johnGuid}>`);
    assert.strictEqual(completionItems[0].label, johnName);
    assert.strictEqual(completionItems[1].insertText, `<${janeGuid}>`);
    assert.strictEqual(completionItems[1].label, janeName);
  });
});
