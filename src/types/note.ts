import type { TFile, FrontMatterCache } from 'obsidian';
import type { TagMatch } from './tag';

export interface NoteInfo {
  file: TFile;
  title: string;
  content: string;
  frontmatter: FrontMatterCache | null;
  existingTags: string[];
  hasFrontmatter: boolean;
}

export interface NoteProcessResult {
  file: TFile;
  success: boolean;
  tags?: TagMatch[];
  error?: string;
  skipped?: boolean;
  skipReason?: string;
}

export interface ScanProgress {
  total: number;
  processed: number;
  current: string;
  errors: string[];
  results: NoteProcessResult[];
}

export interface ScanOptions {
  includePattern?: string;
  excludePattern?: string;
  dryRun?: boolean;
  overwriteExisting?: boolean;
}

export interface FileFilter {
  (file: TFile): boolean;
}