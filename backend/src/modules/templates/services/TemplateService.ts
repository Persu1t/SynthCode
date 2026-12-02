import { injectable } from "inversify";
import {
  ITemplateService,
  TemplateCategory,
  TemplateDefinition,
  TemplateSummary,
} from "../interfaces/ITemplateService.js";
import { NotFoundError } from "routing-controllers";
import { TEMPLATE_REGISTRY } from "../data/registry.js";

@injectable()
export class TemplateService implements ITemplateService {
  listTemplates(category?: TemplateCategory): TemplateSummary[] {
    const list = category
      ? TEMPLATE_REGISTRY.filter((t) => t.category === category)
      : TEMPLATE_REGISTRY;

    const templateList =  list.map(({ files: _files, ...summary }) => summary);
    return templateList;
  }

  getTemplateById(id: string): TemplateDefinition {
    const template = TEMPLATE_REGISTRY.find((t) => t.id === id);
    if (!template) throw new NotFoundError(`Template "${id}" not found`);
    return template;
  }
}
