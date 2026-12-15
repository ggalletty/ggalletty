import { test } from "node:test";
import assert from "node:assert";
import fs from "node:fs";
import path from "node:path";
import { WorkspaceSvgService } from "../../src/services/workspace-svg-service";

const templatePath = path.resolve(
  process.cwd(),
  "src/templates/workspace.template.svg"
);
const svgTemplate = fs.readFileSync(templatePath, "utf-8");

test("workspace svg renders status pill with emoji and company sticker when both exist", () => {
  const service = new WorkspaceSvgService();
  const output = service.render(svgTemplate, {
    company: "@miroapp",
    companyAvatarDataUri: "data:image/png;base64,AAAA",
    status: { emoji: ":zap:", message: "Shipping <fast> & clean" },
  });

  assert.ok(output.includes('y="106"'));
  assert.ok(output.includes('y="136"'));
  assert.ok(output.includes('class="text-boot-3"'));
  assert.ok(output.includes("⚡ Shipping &lt;fast&gt; &amp; clean"));
  assert.ok(output.includes('href="data:image/png;base64,AAAA"'));
  assert.ok(output.includes('clip-path="url(#sticker-clip)"'));
  assert.ok(!output.includes("{{STATUS_PILL}}"));
  assert.ok(!output.includes("{{COMPANY_STICKER}}"));
});

test("workspace svg omits status pill and centers text when status is missing", () => {
  const service = new WorkspaceSvgService();
  const output = service.render(svgTemplate, {
    company: null,
    companyAvatarDataUri: null,
    status: null,
  });

  assert.ok(output.includes('y="122"'));
  assert.ok(output.includes('y="152"'));
  assert.ok(!output.includes('class="text-boot-3"'));
  assert.ok(!output.includes('clip-path="url(#sticker-clip)"'));
});

test("workspace svg truncates long status messages so pill width stays bounded", () => {
  const service = new WorkspaceSvgService();
  const pill = service.buildStatusPill({
    emoji: "🚀",
    message:
      "Deep in a very long refactoring session across multiple frontend packages",
  });

  const widthMatch = pill.match(/width="(\d+)"/);
  assert.ok(widthMatch);
  assert.ok(Number(widthMatch[1]) <= 336);
  assert.ok(pill.includes("…"));
});

test("workspace svg generation is deterministic across identical inputs", () => {
  const service = new WorkspaceSvgService();
  const profile = {
    company: "@miroapp",
    companyAvatarDataUri: "data:image/png;base64,BBBB",
    status: { emoji: ":coffee:", emojiHTML: "<div>☕</div>", message: "Focus" },
  };

  const first = service.render(svgTemplate, profile);
  const second = service.render(svgTemplate, profile);
  assert.equal(first, second);
});
