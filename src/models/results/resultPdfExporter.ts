import {jsPDF} from "jspdf";
import type {
    IndicatorResult,
    ResultClassification,
    ResultSummary
} from "./resultModel";
import {
    DIMENSION_LABELS,
    getTotalScoreBand,
    TOTAL_SCORE_BANDS
} from "./resultCalculator";

type RGB = [number, number, number];

export interface ResultPdfOptions {
    summary: ResultSummary;
    sectorName: string;
    subsectorName: string;
    generatedAt?: Date;
}

const PDF_COLORS = {
    ink: [16, 32, 67] as RGB,
    muted: [83, 98, 122] as RGB,
    blue: [7, 74, 155] as RGB,
    border: [211, 222, 234] as RGB,
    card: [247, 250, 253] as RGB,
    opportunity: [45, 159, 67] as RGB,
    risk: [226, 51, 63] as RGB,
    neutral: [123, 135, 151] as RGB
};

const DIMENSION_COLORS: RGB[] = [
    [22, 119, 210],
    [109, 82, 199],
    [10, 166, 150],
    [242, 140, 0],
    [64, 95, 195]
];

const SCORE_BAND_COLORS: RGB[] = [
    [45, 159, 67],
    [159, 207, 53],
    [255, 138, 31],
    [226, 51, 63]
];

const CLASSIFICATION_LABELS: Record<ResultClassification, string> = {
    opportunity: "Opportunity",
    risk: "Risk",
    neutral: "Neutral"
};

const CLASSIFICATION_STYLES: Record<
    ResultClassification,
    {fill: RGB; text: RGB}
> = {
    opportunity: {
        fill: [225, 243, 223],
        text: [22, 120, 43]
    },
    risk: {
        fill: [249, 223, 226],
        text: [181, 24, 40]
    },
    neutral: {
        fill: [231, 234, 237],
        text: [79, 91, 106]
    }
};

const TABLE_LEFT = 14;
const TABLE_COLUMN_WIDTHS = [34, 158, 37, 40] as const;
const TABLE_HEADERS = ["Dimension", "Question", "Your answer", "Result"];
const TABLE_HEADER_HEIGHT = 8;
const TABLE_BOTTOM_LIMIT = 194;
const TABLE_LINE_HEIGHT = 3.25;

function normalizePdfText(value: string): string {
    return value
        .replace(/[\u2010-\u2015]/g, "-")
        .replace(/[\u2018\u2019]/g, "'")
        .replace(/[\u201c\u201d]/g, '"')
        .replace(/\u2026/g, "...")
        .replace(/\u00a0/g, " ");
}

function toPercentage(score: number): number {
    return Math.max(0, Math.min(100, Math.round(score * 100)));
}

function formatDate(date: Date): string {
    return new Intl.DateTimeFormat("en-GB", {
        day: "2-digit",
        month: "short",
        year: "numeric"
    }).format(date);
}

function sanitizeFileName(value: string): string {
    const normalized = normalizePdfText(value)
        .normalize("NFKD")
        .replace(/[\u0300-\u036f]/g, "")
        .replace(/[^a-zA-Z0-9]+/g, "-")
        .replace(/^-+|-+$/g, "");

    return normalized || "Assessment";
}

function interpolateColor(
    start: RGB,
    end: RGB,
    progress: number
): RGB {
    return start.map((channel, index) => Math.round(
        channel + (end[index] - channel) * progress
    )) as RGB;
}

function getScoreColor(percentage: number): RGB {
    if (percentage <= 50) {
        return interpolateColor(
            PDF_COLORS.risk,
            [255, 193, 31],
            percentage / 50
        );
    }

    return interpolateColor(
        [255, 193, 31],
        PDF_COLORS.opportunity,
        (percentage - 50) / 50
    );
}

function drawCard(
    document: jsPDF,
    x: number,
    y: number,
    width: number,
    height: number
): void {
    document.setFillColor(...PDF_COLORS.card);
    document.setDrawColor(...PDF_COLORS.border);
    document.setLineWidth(0.25);
    document.roundedRect(x, y, width, height, 2.5, 2.5, "FD");
}

function drawDocumentHeader(
    document: jsPDF,
    sectorName: string,
    generatedAt: Date,
    continuation = false
): void {
    const pageWidth = document.internal.pageSize.getWidth();

    document.setFillColor(...PDF_COLORS.blue);
    document.rect(0, 0, pageWidth, 12, "F");
    document.setFont("helvetica", "bold");
    document.setFontSize(9);
    document.setTextColor(255, 255, 255);
    document.text("UN ESCAP FDI Sustainability Assessment", 14, 7.8);
    document.setFont("helvetica", "normal");
    document.setFontSize(7.5);
    document.text(
        `Generated ${formatDate(generatedAt)}`,
        pageWidth - 14,
        7.8,
        {align: "right"}
    );

    if (continuation) {
        document.setFont("helvetica", "bold");
        document.setFontSize(9);
        document.setTextColor(...PDF_COLORS.ink);
        document.text(
            `Answers - ${normalizePdfText(sectorName)}`,
            14,
            19
        );
    }
}

function drawScoreOverview(
    document: jsPDF,
    summary: ResultSummary,
    sectorName: string,
    subsectorName: string
): void {
    const overallPercentage = toPercentage(summary.overallScore);
    const activeScoreBand = getTotalScoreBand(overallPercentage);
    const context = subsectorName
        ? `Sector: ${sectorName}  |  Subsector: ${subsectorName}`
        : `Sector: ${sectorName}`;

    document.setFont("helvetica", "bold");
    document.setFontSize(18);
    document.setTextColor(...PDF_COLORS.ink);
    document.text("Results", 14, 23);
    document.setFont("helvetica", "normal");
    document.setFontSize(9);
    document.setTextColor(...PDF_COLORS.muted);
    document.text(normalizePdfText(context), 14, 29);

    drawCard(document, 14, 34, 130, 68);
    document.setFont("helvetica", "bold");
    document.setFontSize(10);
    document.setTextColor(...PDF_COLORS.ink);
    document.text("Overall Sustainability Score", 20, 42);
    document.setFontSize(27);
    document.setTextColor(...getScoreColor(overallPercentage));
    document.text(`${overallPercentage}%`, 20, 58);

    const railX = 20;
    const railY = 63;
    const railWidth = 118;
    const railHeight = 4.5;
    const segmentWidth = railWidth / 100;

    document.setFillColor(232, 237, 243);
    document.roundedRect(
        railX,
        railY,
        railWidth,
        railHeight,
        1.2,
        1.2,
        "F"
    );
    for (let segment = 0; segment < overallPercentage; segment++) {
        document.setFillColor(...getScoreColor(segment));
        document.rect(
            railX + segment * segmentWidth,
            railY,
            segmentWidth + 0.05,
            railHeight,
            "F"
        );
    }
    document.setDrawColor(180, 194, 210);
    document.roundedRect(
        railX,
        railY,
        railWidth,
        railHeight,
        1.2,
        1.2,
        "S"
    );
    document.setFont("helvetica", "normal");
    document.setFontSize(7.2);
    document.setTextColor(...PDF_COLORS.muted);
    document.text("High Risk", railX, 72);
    document.text("High Opportunity", railX + railWidth, 72, {
        align: "right"
    });

    document.setFont("helvetica", "bold");
    document.setFontSize(7.4);
    document.setTextColor(...getScoreColor(overallPercentage));
    document.text(activeScoreBand.range, 20, 82);
    document.setFont("helvetica", "normal");
    document.setFontSize(7.1);
    document.setTextColor(...PDF_COLORS.muted);
    const activeDescription = document.splitTextToSize(
        normalizePdfText(activeScoreBand.description),
        116
    );
    document.text(activeDescription, 20, 88, {lineHeightFactor: 1.3});

    drawCard(document, 150, 34, 133, 68);
    document.setFont("helvetica", "bold");
    document.setFontSize(10);
    document.setTextColor(...PDF_COLORS.ink);
    document.text("How the score works", 157, 43);
    document.setFont("helvetica", "normal");
    document.setFontSize(6.8);
    document.setTextColor(...PDF_COLORS.muted);
    const explanation = document.splitTextToSize(
        "The overall score is calculated from the five dimension scores " +
        "using the current opportunity and risk evaluation rules.",
        116
    );
    document.text(explanation, 157, 49, {lineHeightFactor: 1.3});

    let bandY = 58;
    TOTAL_SCORE_BANDS.forEach((band, index) => {
        document.setFont("helvetica", "normal");
        document.setFontSize(6.2);
        const descriptionLines = document.splitTextToSize(
            normalizePdfText(band.description),
            99
        ) as string[];
        const rowHeight = Math.max(
            7,
            descriptionLines.length * 2.55 + 1.7
        );

        if (band.id === activeScoreBand.id) {
            document.setFillColor(235, 244, 237);
            document.roundedRect(
                154,
                bandY - 3.5,
                125,
                rowHeight,
                1,
                1,
                "F"
            );
        }

        document.setFont("helvetica", "bold");
        document.setFontSize(6.4);
        document.setTextColor(...SCORE_BAND_COLORS[index]);
        document.text(band.range, 157, bandY);
        document.setFont("helvetica", "normal");
        document.setFontSize(6.2);
        document.setTextColor(...PDF_COLORS.muted);
        document.text(descriptionLines, 176, bandY, {
            lineHeightFactor: 1.18
        });

        bandY += rowHeight + 0.6;
    });
}

function drawDimensionScores(
    document: jsPDF,
    summary: ResultSummary
): void {
    drawCard(document, 14, 107, 269, 47);
    document.setFont("helvetica", "bold");
    document.setFontSize(10);
    document.setTextColor(...PDF_COLORS.ink);
    document.text("Scores by Dimension", 20, 116);

    const chartLeft = 30;
    const chartBaseline = 144;
    const maxBarHeight = 19;
    const slotWidth = 49;
    const barWidth = 22;

    document.setDrawColor(218, 226, 236);
    document.line(22, chartBaseline, 275, chartBaseline);

    summary.dimensions.forEach((dimension, index) => {
        const percentage = toPercentage(dimension.score);
        const barHeight = maxBarHeight * percentage / 100;
        const barX = chartLeft + index * slotWidth;
        const barY = chartBaseline - barHeight;

        document.setFillColor(...DIMENSION_COLORS[index]);
        document.roundedRect(
            barX,
            barY,
            barWidth,
            barHeight,
            1,
            1,
            "F"
        );
        document.setFont("helvetica", "bold");
        document.setFontSize(8);
        document.setTextColor(...PDF_COLORS.ink);
        document.text(
            `${percentage}%`,
            barX + barWidth / 2,
            Math.max(122, barY - 2),
            {align: "center"}
        );
        document.setFont("helvetica", "normal");
        document.setFontSize(6.8);
        const label = document.splitTextToSize(
            normalizePdfText(dimension.label),
            40
        );
        document.text(label, barX + barWidth / 2, 148.5, {
            align: "center",
            lineHeightFactor: 1.15
        });
    });
}

function buildQuestionText(answer: IndicatorResult): string {
    const sections = [normalizePdfText(answer.question)];
    const comment = answer.comment.trim();

    if (comment) {
        sections.push(`Additional information: ${normalizePdfText(comment)}`);
    }
    if (answer.details.length > 0) {
        const details = answer.details
            .map(detail => normalizePdfText(detail))
            .join("; ");
        sections.push(`Criteria listed in the question: ${details}`);
    }

    return sections.join("\n");
}

function drawAssessmentSummary(
    document: jsPDF,
    summary: ResultSummary
): void {
    drawCard(document, 14, 159, 269, 29);
    document.setFont("helvetica", "bold");
    document.setFontSize(10);
    document.setTextColor(...PDF_COLORS.ink);
    document.text("Assessment response summary", 20, 168);
    document.setFont("helvetica", "normal");
    document.setFontSize(8);
    document.setTextColor(...PDF_COLORS.muted);
    document.text(
        `${summary.answers.length} answers  |  ` +
        `${summary.totalOpportunities} Opportunities  |  ` +
        `${summary.totalRisks} Risks  |  ` +
        `${summary.totalNeutral} Neutral`,
        20,
        175
    );
    document.text(
        "All recorded questions, answers and classifications are listed " +
        "on the following pages.",
        20,
        181
    );
}

function getColumnX(columnIndex: number): number {
    return TABLE_COLUMN_WIDTHS
        .slice(0, columnIndex)
        .reduce((position, width) => position + width, TABLE_LEFT);
}

function drawAnswerTableHeader(document: jsPDF, y: number): number {
    document.setFont("helvetica", "bold");
    document.setFontSize(7.5);
    document.setTextColor(...PDF_COLORS.ink);
    document.setLineWidth(0.2);
    document.setDrawColor(...PDF_COLORS.border);

    TABLE_HEADERS.forEach((header, index) => {
        const x = getColumnX(index);
        const width = TABLE_COLUMN_WIDTHS[index];
        document.setFillColor(224, 234, 245);
        document.rect(x, y, width, TABLE_HEADER_HEIGHT, "FD");
        document.text(header, x + 2, y + 5.1);
    });

    return y + TABLE_HEADER_HEIGHT;
}

interface AnswerRowLayout {
    dimensionLines: string[];
    questionLines: string[];
    responseLines: string[];
    resultLines: string[];
    dimensionColor: RGB;
    classificationFill: RGB;
    classificationText: RGB;
    height: number;
}

function measureAnswerRow(
    document: jsPDF,
    summary: ResultSummary,
    answer: IndicatorResult
): AnswerRowLayout {
    document.setFont("helvetica", "normal");
    document.setFontSize(7.4);
    const dimensionLines = document.splitTextToSize(
        normalizePdfText(DIMENSION_LABELS[answer.dimension]),
        TABLE_COLUMN_WIDTHS[0] - 4
    ) as string[];
    const questionLines = document.splitTextToSize(
        buildQuestionText(answer),
        TABLE_COLUMN_WIDTHS[1] - 4
    ) as string[];
    const responseLines = document.splitTextToSize(
        normalizePdfText(answer.displayResponse),
        TABLE_COLUMN_WIDTHS[2] - 4
    ) as string[];
    const resultLines = document.splitTextToSize(
        CLASSIFICATION_LABELS[answer.classification],
        TABLE_COLUMN_WIDTHS[3] - 4
    ) as string[];
    const maximumLines = Math.max(
        dimensionLines.length,
        questionLines.length,
        responseLines.length,
        resultLines.length
    );
    const dimensionIndex = summary.dimensions.findIndex(
        dimension => dimension.dimension === answer.dimension
    );
    const classificationStyle = CLASSIFICATION_STYLES[
        answer.classification
    ];

    return {
        dimensionLines,
        questionLines,
        responseLines,
        resultLines,
        dimensionColor: DIMENSION_COLORS[Math.max(0, dimensionIndex)],
        classificationFill: classificationStyle.fill,
        classificationText: classificationStyle.text,
        height: Math.max(9, maximumLines * TABLE_LINE_HEIGHT + 4)
    };
}

function getCenteredTextY(
    rowY: number,
    rowHeight: number,
    lineCount: number
): number {
    const textHeight = lineCount * TABLE_LINE_HEIGHT;
    return rowY + (rowHeight - textHeight) / 2 + 2.6;
}

function drawAnswerRow(
    document: jsPDF,
    layout: AnswerRowLayout,
    y: number,
    alternate: boolean
): number {
    const background: RGB = alternate
        ? [250, 252, 254]
        : [255, 255, 255];

    document.setDrawColor(...PDF_COLORS.border);
    document.setLineWidth(0.2);
    TABLE_COLUMN_WIDTHS.forEach((width, index) => {
        document.setFillColor(
            ...(index === 3 ? layout.classificationFill : background)
        );
        document.rect(getColumnX(index), y, width, layout.height, "FD");
    });

    document.setFontSize(7.4);
    document.setFont("helvetica", "bold");
    document.setTextColor(...layout.dimensionColor);
    document.text(
        layout.dimensionLines,
        getColumnX(0) + 2,
        getCenteredTextY(y, layout.height, layout.dimensionLines.length),
        {lineHeightFactor: 1.24}
    );

    document.setFont("helvetica", "normal");
    document.setTextColor(...PDF_COLORS.ink);
    document.text(
        layout.questionLines,
        getColumnX(1) + 2,
        getCenteredTextY(y, layout.height, layout.questionLines.length),
        {lineHeightFactor: 1.24}
    );
    document.text(
        layout.responseLines,
        getColumnX(2) + 2,
        getCenteredTextY(y, layout.height, layout.responseLines.length),
        {lineHeightFactor: 1.24}
    );

    document.setFont("helvetica", "bold");
    document.setTextColor(...layout.classificationText);
    document.text(
        layout.resultLines,
        getColumnX(3) + TABLE_COLUMN_WIDTHS[3] / 2,
        getCenteredTextY(y, layout.height, layout.resultLines.length),
        {align: "center", lineHeightFactor: 1.24}
    );

    return y + layout.height;
}

function drawAnswersTable(
    document: jsPDF,
    summary: ResultSummary,
    sectorName: string,
    generatedAt: Date
): void {
    const startAnswerPage = (showSummary: boolean): number => {
        document.addPage();
        drawDocumentHeader(document, sectorName, generatedAt, true);
        drawPageFooter(document, document.getNumberOfPages());

        if (showSummary) {
            document.setFont("helvetica", "normal");
            document.setFontSize(7.5);
            document.setTextColor(...PDF_COLORS.muted);
            document.text(
                `${summary.answers.length} answers  |  ` +
                `${summary.totalOpportunities} Opportunities  |  ` +
                `${summary.totalRisks} Risks  |  ` +
                `${summary.totalNeutral} Neutral`,
                14,
                24
            );
        }

        return drawAnswerTableHeader(document, showSummary ? 29 : 25);
    };

    let y = startAnswerPage(true);
    if (summary.answers.length === 0) {
        document.setFont("helvetica", "normal");
        document.setFontSize(9);
        document.setTextColor(...PDF_COLORS.muted);
        document.text("No answers were recorded.", 14, y + 7);
        return;
    }

    summary.answers.forEach((answer, index) => {
        const layout = measureAnswerRow(document, summary, answer);
        if (y + layout.height > TABLE_BOTTOM_LIMIT) {
            y = startAnswerPage(false);
        }
        y = drawAnswerRow(document, layout, y, index % 2 === 1);
    });
}

function drawPageFooter(document: jsPDF, pageNumber: number): void {
    const pageWidth = document.internal.pageSize.getWidth();
    const pageHeight = document.internal.pageSize.getHeight();

    document.setDrawColor(...PDF_COLORS.border);
    document.line(14, pageHeight - 10, pageWidth - 14, pageHeight - 10);
    document.setFont("helvetica", "normal");
    document.setFontSize(7);
    document.setTextColor(...PDF_COLORS.muted);
    document.text(
        "UN ESCAP FDI Tool",
        14,
        pageHeight - 5.5
    );
    document.text(
        `Page ${pageNumber}`,
        pageWidth - 14,
        pageHeight - 5.5,
        {align: "right"}
    );
}

export function createResultPdf(options: ResultPdfOptions): jsPDF {
    const generatedAt = options.generatedAt ?? new Date();
    const document = new jsPDF({
        orientation: "landscape",
        unit: "mm",
        format: "a4",
        compress: true
    });

    document.setProperties({
        title: `FDI Sustainability Assessment - ${options.sectorName}`,
        subject: "FDI sustainability assessment results",
        author: "UN ESCAP FDI Tool",
        creator: "UN ESCAP FDI Tool"
    });

    drawDocumentHeader(document, options.sectorName, generatedAt);
    drawScoreOverview(
        document,
        options.summary,
        options.sectorName,
        options.subsectorName
    );
    drawDimensionScores(document, options.summary);
    drawAssessmentSummary(document, options.summary);
    drawPageFooter(document, 1);
    drawAnswersTable(
        document,
        options.summary,
        options.sectorName,
        generatedAt
    );

    return document;
}

export function getResultPdfFileName(sectorName: string): string {
    return `FDI-Assessment-${sanitizeFileName(sectorName)}.pdf`;
}

export function downloadResultPdf(options: ResultPdfOptions): void {
    const document = createResultPdf(options);
    document.save(getResultPdfFileName(options.sectorName));
}
