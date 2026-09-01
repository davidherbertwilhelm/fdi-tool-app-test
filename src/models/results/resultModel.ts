import type {Dimension} from "../managers/indicatorManager";

export type StoredResponse = boolean | number | string | null;
export type ResultClassification = "opportunity" | "risk" | "neutral";

export interface IndicatorResult {
    dimension: Dimension;
    question: string;
    comment: string;
    rawResponse: StoredResponse;
    displayResponse: string;
    evaluationResult: boolean | null;
    classification: ResultClassification;
    details: string[];
}

export interface DimensionResult {
    dimension: Dimension;
    label: string;
    opportunities: number;
    risks: number;
    neutral: number;
    score: number;
}

export interface ResultSummary {
    answers: IndicatorResult[];
    dimensions: DimensionResult[];
    totalOpportunities: number;
    totalRisks: number;
    totalNeutral: number;
    overallScore: number;
}
