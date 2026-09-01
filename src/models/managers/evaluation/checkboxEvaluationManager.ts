import {EvaluationManager} from "./evaluationManager";
import {CheckboxEvaluationRenderer} from "../../renderers/evaluation/checkboxEvaluationRenderer";

export class CheckboxEvaluationManager extends EvaluationManager {
    response: boolean | null;
    yesMeansOpportunity: boolean;
    renderer: CheckboxEvaluationRenderer;

    constructor(yesMeansOpportunity: boolean = true) {
        super();
        this.yesMeansOpportunity = yesMeansOpportunity;
        this.response = null;
        this.renderer = new CheckboxEvaluationRenderer(this);
    }

    evaluate(): boolean {
        if (this.response === null) {
            throw new Error("No response stored for evaluation.");
        }
        return this.response === this.yesMeansOpportunity;
    }

    formatResponse(): string {
        if (this.response === null) return "Not answered";
        return this.response ? "Yes" : "No";
    }

    render(): void {
        this.renderer.render();
    }
}
