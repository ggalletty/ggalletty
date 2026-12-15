import { test } from "node:test";
import assert from "node:assert";
import { HttpStatusCode } from "../../src/interface/http-client";
import { GitHubContentService } from "../../src/services/github-content-service";
import * as mockedContributions from "../fixtures/contributions.json";
import * as mockedNoContributions from "../fixtures/no-contributions.json";

const createClient = () => ({
  get: async () => ({ statusCode: HttpStatusCode.OK, body: {} }),
  post: async () => ({ statusCode: HttpStatusCode.OK, body: {} }),
  getBinary: async () => ({
    statusCode: HttpStatusCode.OK,
    contentType: "image/png",
    data: Buffer.from("png-bytes"),
  }),
});

test("github content service parses contributions correctly", async (t: any) => {
  const client = createClient();
  t.mock.method(client, "get", () =>
    Promise.resolve({ statusCode: HttpStatusCode.OK, body: mockedContributions })
  );

  const service = new GitHubContentService(client, "user");
  const contributions = await service.getContributions();

  assert.equal(contributions.length, 2);
  assert.deepEqual(contributions, [
    "https://github.com/ggalletty/ggalletty/pull/1",
    "https://github.com/ggalletty/ggalletty/pull/0",
  ]);
});

test("github content service handles empty item response", async (t: any) => {
  const client = createClient();
  t.mock.method(client, "get", () =>
    Promise.resolve({
      statusCode: HttpStatusCode.OK,
      body: mockedNoContributions,
    })
  );

  const service = new GitHubContentService(client, "user");
  const contributions = await service.getContributions();

  assert.equal(contributions.length, 0);
  assert.deepEqual(contributions, []);
});

test("github content service fetches GraphQL status and base64 company avatar when token is present", async (t: any) => {
  const client = createClient();
  t.mock.method(client, "post", () =>
    Promise.resolve({
      statusCode: HttpStatusCode.OK,
      body: {
        data: {
          user: {
            company: "@miroapp",
            status: {
              emoji: ":zap:",
              emojiHTML: "<div>⚡</div>",
              message: "Shipping new features",
            },
          },
        },
      },
    })
  );
  t.mock.method(client, "get", (url: string) => {
    assert.ok(url.endsWith("/users/miroapp"));
    return Promise.resolve({
      statusCode: HttpStatusCode.OK,
      body: { avatar_url: "https://avatars.githubusercontent.com/u/48276018?v=4" },
    });
  });
  t.mock.method(client, "getBinary", (url: string) => {
    assert.ok(url.includes("&s=64"));
    return Promise.resolve({
      statusCode: HttpStatusCode.OK,
      contentType: "image/png; charset=utf-8",
      data: Buffer.from("avatar-bytes"),
    });
  });

  const service = new GitHubContentService(client, "ggalletty", "tok_123");
  const profile = await service.getProfile();

  assert.equal(profile.company, "@miroapp");
  assert.deepEqual(profile.status, {
    emoji: ":zap:",
    emojiHTML: "<div>⚡</div>",
    message: "Shipping new features",
  });
  assert.equal(
    profile.companyAvatarDataUri,
    `data:image/png;base64,${Buffer.from("avatar-bytes").toString("base64")}`
  );
});

test("github content service omits company avatar when company is absent or image fetch fails", async (t: any) => {
  const client = createClient();
  t.mock.method(client, "get", (url: string) => {
    if (url.endsWith("/users/ggalletty")) {
      return Promise.resolve({
        statusCode: HttpStatusCode.OK,
        body: { company: "@miroapp" },
      });
    }
    return Promise.resolve({
      statusCode: HttpStatusCode.OK,
      body: { avatar_url: "https://avatars.githubusercontent.com/u/48276018?v=4" },
    });
  });
  t.mock.method(client, "getBinary", () =>
    Promise.resolve({ statusCode: 404, contentType: "text/plain" })
  );

  const service = new GitHubContentService(client, "ggalletty");
  const profile = await service.getProfile();

  assert.equal(profile.company, "@miroapp");
  assert.equal(profile.status, null);
  assert.equal(profile.companyAvatarDataUri, null);
});

test("github content service skips avatar lookup for non-handle company strings", async (t: any) => {
  const client = createClient();
  let getCalls = 0;
  t.mock.method(client, "get", () => {
    getCalls += 1;
    return Promise.resolve({
      statusCode: HttpStatusCode.OK,
      body: { company: "Acme Corp" },
    });
  });

  const service = new GitHubContentService(client, "ggalletty");
  const profile = await service.getProfile();

  assert.equal(getCalls, 1);
  assert.equal(profile.companyAvatarDataUri, null);
});
