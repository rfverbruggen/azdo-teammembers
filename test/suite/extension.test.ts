import * as assert from "assert";
import * as sinon from "sinon";
import * as vscode from "vscode";
import { suite, test, beforeEach, afterEach } from "mocha";
import { activate } from "../../src/extension";
import { CredentialStore } from "../../src/azdo/CredentialStore";
import AzDOTeamMemberRepository from "../../src/repositories/AzDOTeamMemberRepository";
import { CacheObject } from "../../src/cache/Cache";
import {
  CACHE_KEY,
  EXTENSTION_ID,
  SETTINGS_CACHE_DURATION,
  SETTINGS_ORGURL,
  SETTINGS_SECTION,
} from "../../src/constants";
import { TeamMember } from "../../src/models/TeamMember";

suite("Extension Startup Caching", () => {
  const sampleMembers: TeamMember[] = [
    { guid: "11111111-1111-1111-1111-111111111111", name: "Alice" },
  ];

  let store: Record<string, CacheObject>;
  let updateSpy: sinon.SinonSpy;
  let context: vscode.ExtensionContext;
  let getTeamMembersStub: sinon.SinonStub;
  let isAuthenticatedStub: sinon.SinonStub;

  function createContext(initialCache?: CacheObject): vscode.ExtensionContext {
    store = initialCache ? { [EXTENSTION_ID]: initialCache } : {};
    updateSpy = sinon.spy(async (key: string, value: CacheObject) => {
      store[key] = value;
    });

    return {
      subscriptions: [],
      globalState: {
        get: (key: string, defaultValue?: any) =>
          key in store ? store[key] : defaultValue,
        update: updateSpy,
      },
    } as unknown as vscode.ExtensionContext;
  }

  function stubConfiguration(
    orgUrl: string | undefined,
    cacheDuration = 3600
  ) {
    sinon
      .stub(vscode.workspace, "getConfiguration")
      .withArgs(SETTINGS_SECTION)
      .returns({
        get: (key: string, defaultValue?: any) => {
          if (key === SETTINGS_ORGURL) {
            return orgUrl;
          }
          if (key === SETTINGS_CACHE_DURATION) {
            return cacheDuration;
          }
          return defaultValue;
        },
      } as unknown as vscode.WorkspaceConfiguration);
  }

  beforeEach(() => {
    sinon
      .stub(vscode.languages, "registerCompletionItemProvider")
      .returns({ dispose: sinon.spy() });
    sinon
      .stub(vscode.languages, "registerCodeLensProvider")
      .returns({ dispose: sinon.spy() });
    sinon
      .stub(vscode.languages, "registerHoverProvider")
      .returns({ dispose: sinon.spy() });

    sinon.stub(CredentialStore.prototype, "Initialize").resolves();
    isAuthenticatedStub = sinon
      .stub(CredentialStore.prototype, "IsAuthenticated")
      .returns(true);
    sinon.stub(AzDOTeamMemberRepository.prototype, "Ensure").callsFake(function (
      this: AzDOTeamMemberRepository
    ) {
      return Promise.resolve(this);
    });
    getTeamMembersStub = sinon
      .stub(AzDOTeamMemberRepository.prototype, "GetTeamMembers")
      .resolves(sampleMembers);
  });

  afterEach(() => {
    context?.subscriptions.forEach((d) => d.dispose());
    sinon.restore();
  });

  test("should retrieve and cache team members on startup when cache is empty", async () => {
    stubConfiguration("https://dev.azure.com/test");
    context = createContext();

    let resolveCached!: () => void;
    const cachedPromise = new Promise<void>((resolve) => {
      resolveCached = resolve;
    });
    context.globalState.update = sinon.spy(
      async (key: string, value: CacheObject) => {
        store[key] = value;
        resolveCached();
      }
    );

    await activate(context);
    await cachedPromise;

    assert.strictEqual(getTeamMembersStub.calledOnce, true);
    assert.deepStrictEqual(
      store[EXTENSTION_ID][CACHE_KEY].value,
      sampleMembers
    );
    assert.strictEqual(
      typeof store[EXTENSTION_ID][CACHE_KEY].expiration,
      "number"
    );
  });

  test("should refresh the cache on startup when cache is expired", async () => {
    stubConfiguration("https://dev.azure.com/test");
    const expiredCache = new CacheObject();
    expiredCache[CACHE_KEY] = {
      value: [{ guid: "old", name: "Stale User" }],
      expiration: Math.floor(Date.now() / 1000) - 60,
    };
    context = createContext(expiredCache);

    let resolveCached!: () => void;
    const cachedPromise = new Promise<void>((resolve) => {
      resolveCached = resolve;
    });
    context.globalState.update = sinon.spy(
      async (key: string, value: CacheObject) => {
        store[key] = value;
        resolveCached();
      }
    );

    await activate(context);
    await cachedPromise;

    assert.strictEqual(getTeamMembersStub.calledOnce, true);
    assert.deepStrictEqual(
      store[EXTENSTION_ID][CACHE_KEY].value,
      sampleMembers
    );
    assert.ok(
      (store[EXTENSTION_ID][CACHE_KEY].expiration ?? 0) >
        Math.floor(Date.now() / 1000)
    );
  });

  test("should not fetch team members on startup when cache is still valid", async () => {
    stubConfiguration("https://dev.azure.com/test");
    const validCache = new CacheObject();
    validCache[CACHE_KEY] = {
      value: [{ guid: "cached", name: "Cached User" }],
      expiration: Math.floor(Date.now() / 1000) + 3600,
    };
    context = createContext(validCache);

    await activate(context);
    await new Promise((resolve) => setImmediate(resolve));

    assert.strictEqual(getTeamMembersStub.notCalled, true);
    assert.strictEqual(updateSpy.notCalled, true);
  });

  test("should not preload team members on startup when not authenticated", async () => {
    stubConfiguration("https://dev.azure.com/test");
    isAuthenticatedStub.returns(false);
    context = createContext();

    await activate(context);
    await new Promise((resolve) => setImmediate(resolve));

    assert.strictEqual(getTeamMembersStub.notCalled, true);
    assert.strictEqual(updateSpy.notCalled, true);
  });

  test("should activate cleanly when startup preload fails", async () => {
    stubConfiguration("https://dev.azure.com/test");
    const unhandledRejections: unknown[] = [];
    const onUnhandledRejection = (reason: unknown) => {
      unhandledRejections.push(reason);
    };
    process.on("unhandledRejection", onUnhandledRejection);

    try {
      getTeamMembersStub.rejects(new Error("AzDO unreachable"));
      context = createContext();

      await activate(context);
      await new Promise((resolve) => setImmediate(resolve));

      assert.strictEqual(getTeamMembersStub.calledOnce, true);
      assert.strictEqual(updateSpy.notCalled, true);
      assert.strictEqual(context.subscriptions.length, 4);
      assert.deepStrictEqual(unhandledRejections, []);
    } finally {
      process.off("unhandledRejection", onUnhandledRejection);
    }
  });
});
