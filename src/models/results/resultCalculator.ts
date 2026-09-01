import type {Dimension} from "../managers/indicatorManager";
import type {
    DimensionResult,
    IndicatorResult,
    ResultClassification,
    ResultSummary
} from "./resultModel";

export const RESULT_DIMENSIONS: readonly Dimension[] = [
    "economic",
    "trade",
    "environmental",
    "social",
    "governance"
];

export const DIMENSION_LABELS: Record<Dimension, string> = {
    economic: "Economic",
    trade: "Trade Enhancing",
    environmental: "Environmental",
    social: "Social",
    governance: "Governance"
};

export type TotalScoreBandId =
    | "strong"
    | "revision"
    | "minimal"
    | "insufficient";

export interface TotalScoreBand {
    id: TotalScoreBandId;
    minimum: number;
    maximum: number;
    range: string;
    description: string;
}

export const TOTAL_SCORE_BANDS: readonly TotalScoreBand[] = [
    {
        id: "strong",
        minimum: 75,
        maximum: 100,
        range: "75%-100%",
        description:
            "The project is well contributing to the sustainable development " +
            "of the host economy throughout economic, social, governance and " +
            "environmental dimensions."
    },
    {
        id: "revision",
        minimum: 50,
        maximum: 74,
        range: "50%-74%",
        description:
            "The project is contributing to sustainable development but " +
            "could benefit from revision."
    },
    {
        id: "minimal",
        minimum: 25,
        maximum: 49,
        range: "25%-49%",
        description:
            "The project is minimally contributing to sustainable development " +
            "but needs serious revision to make a lasting impact."
    },
    {
        id: "insufficient",
        minimum: 0,
        maximum: 24,
        range: "0%-24%",
        description:
            "The project is not contributing to sustainable development and " +
            "should be severely revised."
    }
];

export function getTotalScoreBand(percentage: number): TotalScoreBand {
    const normalizedPercentage = Math.max(
        0,
        Math.min(100, Math.round(percentage))
    );

    return TOTAL_SCORE_BANDS.find(
        band => normalizedPercentage >= band.minimum &&
            normalizedPercentage <= band.maximum
    ) ?? TOTAL_SCORE_BANDS[TOTAL_SCORE_BANDS.length - 1];
}

export function classifyEvaluationResult(
    evaluationResult: boolean | null
): ResultClassification {
    if (evaluationResult === true) return "opportunity";
    if (evaluationResult === false) return "risk";
    return "neutral";
}

/**
 * Preserves the score formula used by the existing result page.
 * It is intentionally isolated here so that a later approved formula change
 * only needs to be implemented once.
 */
export function calculateCurrentScore(
    opportunities: number,
    risks: number
): number {
    if (opportunities === 0 && risks === 0) return 0;
    if (risks === 0) return 1;
    return (opportunities / risks) / (risks + opportunities);
}

function calculateDimensionResult(
    dimension: Dimension,
    answers: IndicatorResult[]
): DimensionResult {
    const dimensionAnswers = answers.filter(
        answer => answer.dimension === dimension
    );
    const opportunities = dimensionAnswers.filter(
        answer => answer.evaluationResult === true
    ).length;
    const risks = dimensionAnswers.filter(
        answer => answer.evaluationResult === false
    ).length;
    const neutral = dimensionAnswers.filter(
        answer => answer.evaluationResult === null
    ).length;

    return {
        dimension,
        label: DIMENSION_LABELS[dimension],
        opportunities,
        risks,
        neutral,
        score: calculateCurrentScore(opportunities, risks)
    };
}

export function buildResultSummary(
    answers: IndicatorResult[]
): ResultSummary {
    const dimensions = RESULT_DIMENSIONS.map(
        dimension => calculateDimensionResult(dimension, answers)
    );

    const totalOpportunities = dimensions.reduce(
        (total, result) => total + result.opportunities,
        0
    );
    const totalRisks = dimensions.reduce(
        (total, result) => total + result.risks,
        0
    );
    const totalNeutral = dimensions.reduce(
        (total, result) => total + result.neutral,
        0
    );
    const overallScore = dimensions.reduce(
        (total, result) => total + result.score,
        0
    ) / dimensions.length;

    return {
        answers,
        dimensions,
        totalOpportunities,
        totalRisks,
        totalNeutral,
        overallScore
    };
}
