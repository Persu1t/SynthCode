import { IsString,  IsArray} from "class-validator";
import { TemplateSummary } from "../../interfaces/ITemplateService.js";

export class TemplateResponseDto {
    @IsArray()
    templates: TemplateSummary[]
} 

export class TemplateErrorResponseDto {
    @IsString()
    message: string;
}