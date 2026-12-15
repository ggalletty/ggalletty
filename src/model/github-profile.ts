export type GitHubStatus = {
  emoji?: string | null;
  emojiHTML?: string | null;
  message?: string | null;
};

export type GitHubProfile = {
  company?: string | null;
  companyAvatarDataUri?: string | null;
  status?: GitHubStatus | null;
};
