import {EvaluationManager} from "./evaluationManager";
import {MultiCheckboxEvaluationRenderer} from "../../renderers/evaluation/multiCheckboxEvaluationRenderer";

export class MultiCheckboxEvaluationManager extends EvaluationManager {
    options: string[];
    yesMeansOpportunity: boolean;
    response: boolean | null;
    renderer: MultiCheckboxEvaluationRenderer;

    constructor(options: string[], yesMeansOpportunity: boolean = true) {
        super();
        this.options = options;
        this.yesMeansOpportunity = yesMeansOpportunity;
        this.response = null;
        this.renderer = new MultiCheckboxEvaluationRenderer(this);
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

    getResultDetails(): string[] {
        return [...this.options];
    }

    render(): void {
        this.renderer.render();
    }


}
