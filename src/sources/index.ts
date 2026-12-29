import type { SourceName } from '../core/types.ts';
import { community } from './community.ts';
import { github } from './github.ts';
import { mcpRegistry } from './mcpRegistry.ts';
import { npm } from './npm.ts';
import { pypi } from './pypi.ts';
import type { Adapter } from './shared.ts';
import { skills } from './skills.ts';

export const adapters: Record<SourceName, Adapter> = {
  'mcp-registry': mcpRegistry, github, npm, pypi, skills, community,
};
