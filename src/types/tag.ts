export interface TagDefinition {
  id: string;
  name: string;
  description: string;
  examples: string[];
  aliases: string[];
  category?: string;
}

export interface TagMatch {
  tag: string;
  confidence: number;
  reason?: string;
}

export interface TagCategory {
  name: string;
  description?: string;
  tags: TagDefinition[];
}

export interface ParsedTagFile {
  categories: TagCategory[];
  allTags: TagDefinition[];
}

export interface TagSuggestion {
  tag: string;
  confidence: number;
  reason: string;
  isNew?: boolean;
}