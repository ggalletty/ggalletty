#!/usr/bin/env node

import fs from "fs/promises";
import path from "path";
import { CONTRIBUTIONS_PLACEHOLDER } from "../constants/template.js";
import { FetchHttpClient } from "../infra/fetch-http-client.js";
import { GitHubContentService } from "../services/github-content-service.js";
import { WorkspaceSvgService } from "../services/workspace-svg-service.js";

(async function main() {
  const client = new FetchHttpClient();
  const githubContent = new GitHubContentService(
    client,
    "ggalletty",
    process.env.GITHUB_TOKEN
  );
  const workspaceSvg = new WorkspaceSvgService();

  try {
    const [template, svgTemplate, contributions, profile] = await Promise.all([
      fs.readFile("./src/TEMPLATE.md", { encoding: "utf-8" }).catch(() => {
        throw new Error("Error while reading README template");
      }),
      fs
        .readFile("./src/templates/workspace.template.svg", {
          encoding: "utf-8",
        })
        .catch(() => {
          throw new Error("Error while reading workspace SVG template");
        }),
      githubContent.getContributions(),
      githubContent.getProfile(),
    ]);

    console.log("Attempting to update README and workspace SVG...");
    const readme = template.replace(
      CONTRIBUTIONS_PLACEHOLDER,
      contributions.join(" • ")
    );
    const renderedSvg = workspaceSvg.render(svgTemplate, profile);

    await fs.mkdir("./assets", { recursive: true });
    await Promise.all([
      fs.writeFile("./README.md", readme, { encoding: "utf-8" }),
      fs.writeFile(path.join("./assets", "workspace.svg"), renderedSvg, {
        encoding: "utf-8",
      }),
    ]);

    console.log("Successfully updated README and workspace SVG.");
  } catch (error) {
    console.error(error);
    process.exitCode = 1;
  } finally {
    console.log("Process completed!");
  }
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
