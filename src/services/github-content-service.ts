import { HttpStatusCode, type IHttpClient } from "../interface/http-client.js";
import type { GitHubProfile, GitHubStatus } from "../model/github-profile.js";
import type { GithubSearchIssuesResult } from "../model/github-search-issues-result.js";

enum GITHUB_API_ENDPOINT {
  SEARCH_ISSUES = "https://api.github.com/search/issues",
  USERS = "https://api.github.com/users",
  GRAPHQL = "https://api.github.com/graphql",
}

type GraphQLUserResponse = {
  data?: {
    user?: {
      company?: string | null;
      status?: GitHubStatus | null;
    } | null;
  };
};

type RestUserResponse = {
  company?: string | null;
  avatar_url?: string | null;
};

const PROFILE_STATUS_QUERY = `
  query($login: String!) {
    user(login: $login) {
      company
      status {
        emoji
        emojiHTML
        message
      }
    }
  }
`;

export class GitHubContentService {
  constructor(
    private http: IHttpClient,
    private username: string,
    private token?: string
  ) {}

  /**
   * Returns a list with the most recent public contributions URLs.
   *
   * URL references are automatically shortened by GitHub.
   * @see {@link https://docs.github.com/en/get-started/writing-on-github/working-with-advanced-formatting/autolinked-references-and-urls Autolinked references and URLs - GitHub Docs}
   * @returns Array of contribution URLs.
   */
  public async getContributions(): Promise<string[]> {
    const res = await this.http
      .get<GithubSearchIssuesResult>(
        this.composeContributionsUrl(),
        this.authHeaders()
      )
      .catch(() => {
        throw new Error("Error while fetching contributions");
      });

    return (res?.body?.items || []).map((item) => item.html_url);
  }

  /**
   * Fetches profile metadata (company, status) and resolves the company avatar
   * as an inline data URI when the profile specifies a retrievable GitHub org/user.
   */
  public async getProfile(): Promise<GitHubProfile> {
    const baseProfile = await this.fetchBaseProfile();
    const companyAvatarDataUri = await this.resolveCompanyAvatar(
      baseProfile.company
    );

    return {
      ...baseProfile,
      companyAvatarDataUri,
    };
  }

  private async fetchBaseProfile(): Promise<
    Pick<GitHubProfile, "company" | "status">
  > {
    if (this.token && this.http.post) {
      try {
        const res = await this.http.post<GraphQLUserResponse>(
          GITHUB_API_ENDPOINT.GRAPHQL,
          { query: PROFILE_STATUS_QUERY, variables: { login: this.username } },
          this.authHeaders()
        );
        const user = res?.body?.data?.user;
        if (res.statusCode === HttpStatusCode.OK && user) {
          return {
            company: user.company ?? null,
            status: user.status ?? null,
          };
        }
      } catch {
        // Fall through to REST profile lookup so missing/expired tokens degrade gracefully.
      }
    }

    try {
      const res = await this.http.get<RestUserResponse>(
        `${GITHUB_API_ENDPOINT.USERS}/${encodeURIComponent(this.username)}`,
        this.authHeaders()
      );
      if (res.statusCode === HttpStatusCode.OK && res.body) {
        return {
          company: res.body.company ?? null,
          status: null,
        };
      }
    } catch {
      // Return empty profile so SVG generation still succeeds without network.
    }

    return { company: null, status: null };
  }

  private async resolveCompanyAvatar(
    company?: string | null
  ): Promise<string | null> {
    const handle = this.extractCompanyHandle(company);
    if (!handle || !this.http.getBinary) {
      return null;
    }

    try {
      const userRes = await this.http.get<RestUserResponse>(
        `${GITHUB_API_ENDPOINT.USERS}/${encodeURIComponent(handle)}`,
        this.authHeaders()
      );
      const avatarUrl = userRes?.body?.avatar_url;
      if (userRes.statusCode !== HttpStatusCode.OK || !avatarUrl) {
        return null;
      }

      const sizedUrl = `${avatarUrl}${avatarUrl.includes("?") ? "&" : "?"}s=64`;
      const imgRes = await this.http.getBinary(sizedUrl);
      const mime = imgRes.contentType?.split(";")[0].trim().toLowerCase();
      if (
        imgRes.statusCode !== HttpStatusCode.OK ||
        !mime?.startsWith("image/") ||
        !imgRes.data?.length
      ) {
        return null;
      }

      return `data:${mime};base64,${imgRes.data.toString("base64")}`;
    } catch {
      return null;
    }
  }

  private extractCompanyHandle(company?: string | null): string | null {
    if (!company) {
      return null;
    }
    const match = company
      .trim()
      .match(/^@([a-zA-Z0-9](?:[a-zA-Z0-9-]*[a-zA-Z0-9])?)/);
    return match ? match[1] : null;
  }

  private authHeaders(): Record<string, string> | undefined {
    const base: Record<string, string> = {
      Accept: "application/vnd.github+json",
      "User-Agent": "ggalletty-profile-generator",
    };
    if (this.token) {
      base.Authorization = `Bearer ${this.token}`;
    }
    return base;
  }

  /**
   * Compose endpoint URL to fetch user contributions, ignores contributions to own repos.
   * @param limit Maximum number of contributions to return.
   * @returns Composed URL string.
   */
  private composeContributionsUrl(limit = 10) {
    return `${GITHUB_API_ENDPOINT.SEARCH_ISSUES}?q=author:${this.username}+-user:${this.username}+is:pr&sort=updated&per_page=${limit}`;
  }
}
