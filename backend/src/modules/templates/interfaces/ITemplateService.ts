export type TemplateCategory = "frontend" | "backend" | "fullstack";

export interface TemplateFile {
  path: string;      // e.g. "src/App.tsx"
  content: string;
  language: string;  // e.g. "typescript", "tsx", "json", "html", "css"
}

export interface TemplateSummary {
  id: string;
  name: string;
  category: TemplateCategory;
  description: string;
  techStack: string[];
  defaultFile: string; // file to open first in Monaco, e.g. "src/App.tsx"
}

export interface TemplateDefinition extends TemplateSummary {
  files: TemplateFile[];
}

export interface ITemplateService {
  listTemplates(category?: TemplateCategory): TemplateSummary[];
  getTemplateById(id: string): TemplateDefinition;
}