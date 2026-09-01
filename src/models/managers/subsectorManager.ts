import { IndicatorManager } from "./indicatorManager";
import {Manager} from "./manager";
import {SubsectorRenderer} from "../renderers/subsectorRenderer";
import type {IndicatorResult} from "../results/resultModel";
import {classifyEvaluationResult} from "../results/resultCalculator";

export class SubsectorManager extends Manager {
    name: string;
    indicators: IndicatorManager[];
    currentIndicator: IndicatorManager | null;
    currentIndicatorIndex: number;
    isRealSubsector: boolean;
    renderer: SubsectorRenderer;

    constructor(name: string, indicators: IndicatorManager[]) {
        super();
        this.name = name;
        this.indicators = indicators;
        this.currentIndicator = indicators[0];
        this.currentIndicatorIndex = 0;
        this.isRealSubsector = !name.endsWith("_direct");
        this.renderer = new SubsectorRenderer(this);
    }

    resetIndicators(): void {
        this.indicators.forEach(indicator => indicator.resetResponse());
        this.currentIndicatorIndex = 0;
        this.currentIndicator = this.indicators[0];
    }

    evaluateIndicators(): IndicatorResult[] {
        return this.indicators.map(indicator => {
            const evaluationResult = indicator.evaluateStoredResponse();

            return {
                dimension: indicator.dimension,
                question: indicator.text,
                comment: indicator.comment,
                rawResponse: indicator.evaluation.response,
                displayResponse: indicator.evaluation.formatResponse(),
                evaluationResult,
                classification: classifyEvaluationResult(evaluationResult),
                details: indicator.evaluation.getResultDetails()
            };
        });
    }


    isCompleted(): boolean {
        return this.indicators.every(indicator => indicator.isCompleted());
    }

    nextIndicator() {
        if (this.currentIndicatorIndex < this.indicators.length - 1) {
            this.currentIndicatorIndex++;
            this.currentIndicator = this.indicators[this.currentIndicatorIndex];
        }
    }

    previousIndicator() {
        if (this.currentIndicatorIndex > 0) {
            this.currentIndicatorIndex--;
            this.currentIndicator = this.indicators[this.currentIndicatorIndex];
        }
    }

    render(): void {
        this.renderer.render();
    }

}
