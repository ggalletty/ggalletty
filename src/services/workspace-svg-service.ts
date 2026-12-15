import { WORKSPACE_SVG_PLACEHOLDERS } from "../constants/template.js";
import type { GitHubProfile, GitHubStatus } from "../model/github-profile.js";

const EMOJI_SHORTCODES: Record<string, string> = {
  ":zap:": "⚡",
  ":rocket:": "🚀",
  ":computer:": "💻",
  ":coffee:": "☕",
  ":sparkles:": "✨",
  ":hammer_and_wrench:": "🛠️",
  ":wrench:": "🔧",
  ":bulb:": "💡",
  ":fire:": "🔥",
  ":palm_tree:": "🌴",
  ":house:": "🏠",
  ":books:": "📚",
  ":headphones:": "🎧",
  ":construction:": "🚧",
  ":bug:": "🐛",
  ":ship:": "🚢",
  ":dart:": "🎯",
  ":brain:": "🧠",
  ":eyes:": "👀",
  ":gear:": "⚙️",
  ":tada:": "🎉",
  ":thought_balloon:": "💭",
  ":green_heart:": "💚",
  ":calendar:": "📅",
  ":airplane:": "✈️",
  ":beach_umbrella:": "🏖️",
};

const MAX_STATUS_CHARS = 38;
const MAX_PILL_WIDTH = 336;
const MIN_PILL_WIDTH = 120;

export class WorkspaceSvgService {
  /**
   * Injects dynamic status pill and company sticker into the workspace SVG template.
   */
  public render(template: string, profile: GitHubProfile): string {
    const statusPill = this.buildStatusPill(profile.status);
    const companySticker = this.buildCompanySticker(
      profile.companyAvatarDataUri
    );
    const titleY = statusPill ? "106" : "122";
    const subtitleY = statusPill ? "136" : "152";

    return template
      .replace(WORKSPACE_SVG_PLACEHOLDERS.TITLE_Y, titleY)
      .replace(WORKSPACE_SVG_PLACEHOLDERS.SUBTITLE_Y, subtitleY)
      .replace(WORKSPACE_SVG_PLACEHOLDERS.STATUS_PILL, statusPill)
      .replace(WORKSPACE_SVG_PLACEHOLDERS.COMPANY_STICKER, companySticker);
  }

  public buildStatusPill(status?: GitHubStatus | null): string {
    if (!status) {
      return "";
    }

    const emoji = this.resolveEmoji(status);
    const rawMessage = status.message?.trim() ?? "";
    if (!emoji && !rawMessage) {
      return "";
    }

    const prefix = emoji ? `${emoji} ` : "";
    const maxMessageLen = Math.max(8, MAX_STATUS_CHARS - prefix.length);
    const message =
      rawMessage.length > maxMessageLen
        ? `${rawMessage.slice(0, maxMessageLen - 1).trimEnd()}…`
        : rawMessage;

    const label = `${prefix}${message}`.trim();
    const estimatedTextWidth = Math.ceil(label.length * 6.8);
    const pillWidth = Math.max(
      MIN_PILL_WIDTH,
      Math.min(MAX_PILL_WIDTH, 46 + estimatedTextWidth)
    );

    return [
      `    <g class="text-boot-3" transform="translate(56, 158)">`,
      `      <rect x="0" y="0" width="${pillWidth}" height="32" rx="16" class="pill-bg" />`,
      `      <circle cx="18" cy="16" r="4" class="status-dot" filter="url(#led-glow)" />`,
      `      <text x="32" y="20" class="pill-text">${this.escapeXml(label)}</text>`,
      `    </g>`,
    ].join("\n");
  }

  public buildCompanySticker(avatarDataUri?: string | null): string {
    if (!avatarDataUri || !avatarDataUri.startsWith("data:image/")) {
      return "";
    }

    return [
      `    <g transform="translate(698, 174) skewY(14.6)">`,
      `      <circle cx="0" cy="0" r="13" fill="#ffffff" stroke="#0f172a" stroke-width="1.2" />`,
      `      <image x="-11.5" y="-11.5" width="23" height="23" href="${this.escapeXml(avatarDataUri)}" clip-path="url(#sticker-clip)" preserveAspectRatio="xMidYMid slice" />`,
      `    </g>`,
    ].join("\n");
  }

  public resolveEmoji(status?: GitHubStatus | null): string {
    if (!status) {
      return "";
    }

    if (status.emojiHTML && !status.emojiHTML.includes("<img")) {
      const stripped = status.emojiHTML.replace(/<[^>]*>/g, "").trim();
      if (stripped) {
        return stripped;
      }
    }

    const raw = status.emoji?.trim() ?? "";
    if (!raw) {
      return "";
    }

    if (/^:[a-z0-9_+-]+:$/i.test(raw)) {
      return EMOJI_SHORTCODES[raw.toLowerCase()] ?? "";
    }

    return raw;
  }

  private escapeXml(value: string): string {
    return value
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&apos;");
  }
}
