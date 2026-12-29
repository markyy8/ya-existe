export const KINDS = ['mcp', 'skill', 'cli', 'library', 'repo', 'app', 'api'] as const;
export type Kind = (typeof KINDS)[number];

export const SOURCES = ['mcp-registry', 'github', 'npm', 'pypi', 'skills', 'community'] as const;
export type SourceName = (typeof SOURCES)[number];

export type Evidence = {
  stars?: number;
  weeklyDownloads?: number;
  installs?: number;
  lastActivity?: string;
  license?: string;
  official?: boolean;
  archived?: boolean;
  /** False when there is a licence but the source cannot tell which one. */
  licenseIdentified?: boolean;
  language?: string;
  openIssues?: number;
  /** When someone from the community last tried it. */
  checked?: string;
};

/** What a result lets you do, best first. With none of these left, you build. */
export type Way = 'use' | 'part' | 'fork';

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
  /** Worked out from its kind, licence and state. A hint, not a verdict. */
  ways: Way[];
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

export const RETO_X_STATUS = ['disponible', 'en desarrollo', 'lista de espera', 'no responde'] as const;
export type RetoXStatus = (typeof RETO_X_STATUS)[number];

/** A Reto X entry: people building something similar, to talk to or join. Not something to install. */
export type RetoXProject = {
  name: string;
  user: string;
  url: string;
  summary: string;
  /** How close it is to the idea: 0.65 or more with meaning, and 1 is not the top. */
  similarity?: number;
  /** The post on X. */
  post: string;
  repo?: string;
  license?: string;
  install?: string;
  /** Whether an agent can use it: it has an MCP server, CLI, skill or API. */
  agent?: boolean;
  status?: RetoXStatus;
  /** As in a candidate, for the projects somebody has looked into. */
  ways?: Way[];
};

export type CheckResult = {
  brief: string;
  queries: Partial<Record<SourceName, string[]>>;
  candidates: Candidate[];
  /** Missing when the page could not be read. */
  retoX?: RetoXProject[];
  ownBlocks: BlockMatch[];
  /** Sources that failed or took too long. The rest of the answer stands. */
  incomplete: string[];
  warnings: string[];
};
