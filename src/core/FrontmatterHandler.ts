import yaml from 'js-yaml';
import type { TFile, App } from 'obsidian';

export interface FrontmatterResult {
  frontmatter: Record<string, any> | null;
  content: string;
  hasFrontmatter: boolean;
}

export class FrontmatterHandler {
  /**
   * Parse frontmatter from markdown content
   */
  static parse(content: string): FrontmatterResult {
    const frontmatterRegex = /^---\s*\n([\s\S]*?)\n---\s*\n/;
    const match = content.match(frontmatterRegex);

    if (!match) {
      return {
        frontmatter: null,
        content: content,
        hasFrontmatter: false,
      };
    }

    const frontmatterStr = match[1];
    const bodyContent = content.slice(match[0].length);

    try {
      const frontmatter = yaml.load(frontmatterStr) as Record<string, any>;
      return {
        frontmatter,
        content: bodyContent,
        hasFrontmatter: true,
      };
    } catch (e) {
      console.error('Failed to parse frontmatter:', e);
      return {
        frontmatter: null,
        content: content,
        hasFrontmatter: false,
      };
    }
  }

  /**
   * Add or update tags in frontmatter
   */
  static updateTags(
    content: string,
    newTags: string[],
    preserveExisting: boolean = true
  ): string {
    const parsed = this.parse(content);
    let frontmatter = parsed.frontmatter || {};

    // Handle existing tags
    let existingTags: string[] = [];
    if (frontmatter.tags) {
      if (Array.isArray(frontmatter.tags)) {
        existingTags = frontmatter.tags.map(String);
      } else if (typeof frontmatter.tags === 'string') {
        existingTags = [frontmatter.tags];
      }
    }

    // Also check for inline tags in frontmatter (e.g., tag1, tag2)
    if (frontmatter.tag && typeof frontmatter.tag === 'string') {
      existingTags = existingTags.concat(
        frontmatter.tag.split(',').map((t: string) => t.trim())
      );
    }

    // Merge tags
    let finalTags: string[];
    if (preserveExisting) {
      // Combine and deduplicate
      finalTags = [...new Set([...existingTags, ...newTags])];
    } else {
      finalTags = newTags;
    }

    // Update frontmatter
    frontmatter = { ...frontmatter, tags: finalTags };
    delete frontmatter.tag; // Remove singular tag field if it exists

    // Reconstruct content
    const frontmatterYaml = yaml.dump(frontmatter, {
      lineWidth: -1,
      quotingType: '"',
      forceQuotes: false,
    });

    return `---\n${frontmatterYaml}---\n${parsed.content}`;
  }

  /**
   * Extract existing tags from frontmatter
   */
  static extractTags(content: string): string[] {
    const parsed = this.parse(content);
    if (!parsed.frontmatter) {
      return [];
    }

    const tags: string[] = [];

    // Check 'tags' field
    if (parsed.frontmatter.tags) {
      if (Array.isArray(parsed.frontmatter.tags)) {
        tags.push(...parsed.frontmatter.tags.map(String));
      } else if (typeof parsed.frontmatter.tags === 'string') {
        tags.push(parsed.frontmatter.tags);
      }
    }

    // Check 'tag' field (singular)
    if (parsed.frontmatter.tag) {
      if (typeof parsed.frontmatter.tag === 'string') {
        tags.push(
          ...parsed.frontmatter.tag.split(',').map((t: string) => t.trim())
        );
      }
    }

    return [...new Set(tags)];
  }

  /**
   * Check if content has frontmatter
   */
  static hasFrontmatter(content: string): boolean {
    return /^---\s*\n[\s\S]*?\n---\s*\n/.test(content);
  }

  /**
   * Get raw frontmatter string
   */
  static getFrontmatterString(content: string): string | null {
    const match = content.match(/^---\s*\n([\s\S]*?)\n---\s*\n/);
    return match ? match[1] : null;
  }

  /**
   * Set a field in frontmatter
   */
  static setField(content: string, key: string, value: any): string {
    const parsed = this.parse(content);
    const frontmatter = parsed.frontmatter || {};

    frontmatter[key] = value;

    const frontmatterYaml = yaml.dump(frontmatter, {
      lineWidth: -1,
      quotingType: '"',
      forceQuotes: false,
    });

    return `---\n${frontmatterYaml}---\n${parsed.content}`;
  }

  /**
   * Remove a field from frontmatter
   */
  static removeField(content: string, key: string): string {
    const parsed = this.parse(content);
    if (!parsed.frontmatter || !(key in parsed.frontmatter)) {
      return content;
    }

    delete parsed.frontmatter[key];

    if (Object.keys(parsed.frontmatter).length === 0) {
      // No more frontmatter, return just the content
      return parsed.content;
    }

    const frontmatterYaml = yaml.dump(parsed.frontmatter, {
      lineWidth: -1,
      quotingType: '"',
      forceQuotes: false,
    });

    return `---\n${frontmatterYaml}---\n${parsed.content}`;
  }
}