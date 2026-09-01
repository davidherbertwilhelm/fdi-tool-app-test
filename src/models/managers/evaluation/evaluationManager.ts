import {Manager} from "../manager";

interface MultiCheckboxCriteria {
    type: 'multicheckbox';
    options: string[]; // Options that can be checked
    yesMeansOpportunity?: boolean;
}

interface RangeCriteria {
    type: 'range';
    rangeOptions: RangeOptions;
}

interface CheckboxCriteria {
    type: 'checkbox';
    yesMeansOpportunity?: boolean;
}

export interface Range {
    operator: 'more' | 'moreOrEqual' | 'less';
    comparator: number;
    returnValue: boolean;
}

export interface RangeOptions {
    rangeType: "percentage" | "absoluteCanBeNegative" | "absoluteOnlyPositive";
    ranges: Range[];
}

export type EvaluationCriteria = MultiCheckboxCriteria | RangeCriteria | CheckboxCriteria;

export type EvaluationResponse = boolean | number | string | null;


export abstract class EvaluationManager extends Manager {
    abstract response: EvaluationResponse;
    abstract evaluate(): boolean | null;
    abstract formatResponse(): string;

    getResultDetails(): string[] {
        return [];
    }
}
