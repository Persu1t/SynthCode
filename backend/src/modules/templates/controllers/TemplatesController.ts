import { inject, injectable } from "inversify";
import { Get, JsonController, QueryParam, UseBefore } from "routing-controllers";
import {
  OpenAPI,
  ResponseSchema,
} from "routing-controllers-openapi/build/decorators.js";
import {
  TemplateErrorResponseDto,
  TemplateResponseDto,
} from "../classes/validators/TemplatesValidators.js";
import {
  ITemplateService,
  TemplateSummary,
} from "../interfaces/ITemplateService.js";
import { TEMPLATE_TYPES } from "../types.js";
import { AuthMiddleware } from "../../auth/middleware/AuthMiddleware.js";

@JsonController("/templates")
@UseBefore(AuthMiddleware)
@injectable()
export class TemplateController {
  constructor(
    @inject(TEMPLATE_TYPES.TemplateService)
    private readonly templateService: ITemplateService,
  ) {}

  @Get("/")
  @UseBefore(AuthMiddleware)
  @OpenAPI({
    summary: "get a list of available templates",
    description:
      "Retrieves a list of available templates, optionally filtered by category.",
  })
  @ResponseSchema(TemplateResponseDto, {
    statusCode: 200,
    description: "List of templates",
  })
  @ResponseSchema(TemplateErrorResponseDto, {
    statusCode: 401,
    description: "Unauthorized",
  })
  @ResponseSchema(TemplateErrorResponseDto, {
    statusCode: 403,
    description: "Forbidden",
  })
  async listTemplates(
    @QueryParam("category") category?: string,
  ): Promise<TemplateSummary[]> {
    return this.templateService.listTemplates(category as any);
  }

  @Get("/:id")
  @UseBefore(AuthMiddleware)
  @OpenAPI({
    summary: "get a template by ID",
    description: "Retrieves a template by its ID.",
  })
  @ResponseSchema(TemplateResponseDto, {
    statusCode: 200,
    description: "Template found",
  })
  @ResponseSchema(TemplateErrorResponseDto, {
    statusCode: 404,
    description: "Template not found",
  })
  async getTemplateById(
    @QueryParam("id") id: string
  ): Promise<TemplateSummary> {
    return this.templateService.getTemplateById(id);
  }
}
