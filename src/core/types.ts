export const KINDS = ['mcp', 'skill', 'cli', 'library', 'repo', 'app'] as const;
export type Kind = (typeof KINDS)[number];

export const SOURCES = ['mcp-registry', 'github', 'npm', 'pypi', 'skills'] as const;
export type SourceName = (typeof SOURCES)[number];

export type Evidence = {
  stars?: number;
  weeklyDownloads?: number;
  installs?: number;
  lastActivity?: string;
  license?: string;
  official?: boolean;
  archived?: boolean;
};

/** What a source adapter returns, before scoring. */
export type RawCandidate = {
  /** Every kind it qualifies as, most specific first. */
  kinds: Kind[];
  name: string;
  url: string;
  source: SourceName;
  description: string;
  keywords?: string[];
  repoUrl?: string;
  /** The product's own site, when it differs from the repo. */
  homepage?: string;
  /** Command or endpoint to start using it. Only set when built from a validated name. */
  install?: string;
  evidence: Evidence;
};

export type Candidate = RawCandidate & {
  kind: Kind;
  /** Other places the same project was found. */
  alsoAt: string[];
  relevance: number;
  quality: number;
  freshness: number;
  score: number;
};

export type BlockModule = { name: string; path: string; summary: string };
export type Block = {
  id: string;
  path: string;
  name: string;
  summary: string;
  modules: BlockModule[];
  tags: string[];
  updatedAt: string;
};
export type BlockMatch = {
  block: string;
  blockPath: string;
  module?: string;
  path: string;
  summary: string;
  score: number;
};

export type CheckResult = {
  brief: string;
  queries: Partial<Record<SourceName, string[]>>;
  candidates: Candidate[];
  ownBlocks: BlockMatch[];
  warnings: string[];
};
