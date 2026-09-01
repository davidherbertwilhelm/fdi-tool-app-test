import Chart, {type Plugin} from "chart.js/auto";
import {Renderer} from "./renderer";
import type {IndicatorResult, ResultSummary} from "../results/resultModel";
import {
    buildResultSummary,
    DIMENSION_LABELS,
    getTotalScoreBand,
    TOTAL_SCORE_BANDS
} from "../results/resultCalculator";
import {downloadResultPdf} from "../results/resultPdfExporter";

const INITIAL_VISIBLE_ANSWERS = 5;

export class ResultRenderer {
    subsectorName: string;
    sectorName: string;
    evaluations: IndicatorResult[];

    constructor(
        subsectorName: string,
        sectorName: string,
        evaluations: IndicatorResult[]
    ) {
        this.subsectorName = subsectorName;
        this.sectorName = sectorName;
        this.evaluations = evaluations;
    }

    private escapeHTML(value: string): string {
        return value
            .replaceAll("&", "&amp;")
            .replaceAll("<", "&lt;")
            .replaceAll(">", "&gt;")
            .replaceAll('"', "&quot;")
            .replaceAll("'", "&#039;");
    }

    private toPercentage(score: number): number {
        return Math.max(0, Math.min(100, Math.round(score * 100)));
    }

    private renderAnswerRow(
        answer: IndicatorResult,
        index: number
    ): string {
        const dimensionLabel = this.escapeHTML(
            DIMENSION_LABELS[answer.dimension]
        );
        const question = this.escapeHTML(answer.question);
        const displayResponse = this.escapeHTML(answer.displayResponse);
        const classificationLabels = {
            opportunity: "Opportunity",
            risk: "Risk",
            neutral: "Neutral"
        } as const;
        const classificationLabel = classificationLabels[
            answer.classification
        ];
        const isAdditional = index >= INITIAL_VISIBLE_ANSWERS;
        const additionalClass = isAdditional
            ? " result-answer-item--additional"
            : "";
        const hiddenAttribute = isAdditional ? " hidden" : "";
        const comment = answer.comment.trim();
        const hasDetails = comment.length > 0 || answer.details.length > 0;
        const rowContent = `
            <span class="result-dimension-badge result-dimension-badge--${answer.dimension}">
                ${dimensionLabel}
            </span>
            <span class="result-answer-question" data-label="Question">
                ${question}
            </span>
            <span class="result-answer-response" data-label="Your answer">
                ${displayResponse}
            </span>
            <span class="result-answer-result" data-label="Result">
                <span class="result-classification-badge result-classification-badge--${answer.classification}">
                    ${classificationLabel}
                </span>
            </span>
        `;

        if (!hasDetails) {
            return `
                <li class="result-answer-item${additionalClass}"${hiddenAttribute}>
                    <div class="result-answer-row result-answer-row--static">
                        ${rowContent}
                        <span class="result-answer-detail-placeholder" aria-hidden="true"></span>
                    </div>
                </li>
            `;
        }

        const commentHTML = comment
            ? `
                <div>
                    <h3>Additional information</h3>
                    <p>${this.escapeHTML(comment)}</p>
                </div>
            `
            : "";
        const optionsHTML = answer.details.length > 0
            ? `
                <div>
                    <h3>Criteria listed in the question</h3>
                    <ul>
                        ${answer.details.map(detail =>
                            `<li>${this.escapeHTML(detail)}</li>`
                        ).join("")}
                    </ul>
                </div>
            `
            : "";

        return `
            <li class="result-answer-item${additionalClass}"${hiddenAttribute}>
                <details class="result-answer-details">
                    <summary class="result-answer-row"
                             aria-label="Show details for answer ${index + 1}">
                        ${rowContent}
                        <span class="result-answer-chevron" aria-hidden="true"></span>
                    </summary>
                    <div class="result-answer-detail-panel">
                        ${commentHTML}
                        ${optionsHTML}
                    </div>
                </details>
            </li>
        `;
    }

    private renderAnswers(summary: ResultSummary): string {
        if (summary.answers.length === 0) {
            return `
                <p class="result-answer-empty">
                    No answers were recorded for this assessment.
                </p>
            `;
        }

        const answerRows = summary.answers.map(
            (answer, index) => this.renderAnswerRow(answer, index)
        ).join("");
        const neutralStat = summary.totalNeutral > 0
            ? `
                <span class="result-answer-stat result-answer-stat--neutral">
                    ${summary.totalNeutral} Neutral
                </span>
            `
            : "";
        const toggleButton = summary.answers.length > INITIAL_VISIBLE_ANSWERS
            ? `
                <div class="result-answer-toggle-container">
                    <button class="result-answer-toggle" id="resultAnswerToggle"
                            type="button" aria-expanded="false">
                        <span class="result-answer-toggle-show">
                            Show all ${summary.answers.length} answers
                        </span>
                        <span class="result-answer-toggle-hide">
                            Show fewer answers
                        </span>
                        <span class="result-answer-toggle-chevron" aria-hidden="true"></span>
                    </button>
                </div>
            `
            : "";

        return `
            <div class="result-answer-summary" aria-label="Answer summary">
                <span>${summary.answers.length} answers</span>
                <span class="result-answer-stat result-answer-stat--opportunity">
                    ${summary.totalOpportunities} Opportunities
                </span>
                <span class="result-answer-stat result-answer-stat--risk">
                    ${summary.totalRisks} Risks
                </span>
                ${neutralStat}
            </div>
            <div class="result-answer-table">
                <div class="result-answer-table-header" aria-hidden="true">
                    <span>Dimension</span>
                    <span>Question</span>
                    <span>Your answer</span>
                    <span>Result</span>
                    <span></span>
                </div>
                <ol class="result-answer-list">
                    ${answerRows}
                </ol>
            </div>
            ${toggleButton}
        `;
    }

    private prepareResultContainer(): void {
        const questionnaireContainer = document.getElementById(
            "questionnaireContainer"
        );
        if (!questionnaireContainer) {
            throw new Error("Questionnaire container not found");
        }

        questionnaireContainer.classList.add(
            "questionnaire-container--results"
        );
        questionnaireContainer.closest(".containerBig")?.classList.add(
            "container-big--results"
        );
    }

    private renderLayout(summary: ResultSummary): void {
        this.prepareResultContainer();

        const sectorName = this.escapeHTML(this.sectorName);
        const subsectorName = this.escapeHTML(this.subsectorName);
        const overallPercentage = this.toPercentage(summary.overallScore);
        const overallScoreHue = Math.round(overallPercentage * 1.2);
        const activeScoreBand = getTotalScoreBand(overallPercentage);
        const scoreBandItems = TOTAL_SCORE_BANDS.map(band => `
            <li class="result-score-band result-score-band--${band.id}${
                band.id === activeScoreBand.id
                    ? " result-score-band--active"
                    : ""
            }"${band.id === activeScoreBand.id
                ? ' aria-current="true"'
                : ""}>
                <strong class="result-score-band-range">${band.range}</strong>
                <span>${this.escapeHTML(band.description)}</span>
            </li>
        `).join("");
        const subsectorElement = subsectorName
            ? `<span class="result-context-divider" aria-hidden="true">•</span>
               <span>Subsector: <strong>${subsectorName}</strong></span>`
            : "";

        const downloadIcon = `
            <svg aria-hidden="true" viewBox="0 0 24 24" width="20" height="20">
                <path d="M12 3v12m0 0 5-5m-5 5-5-5M5 20h14"
                      fill="none" stroke="currentColor" stroke-width="2"
                      stroke-linecap="round" stroke-linejoin="round" />
            </svg>
        `;
        const restartIcon = `
            <svg aria-hidden="true" viewBox="0 0 24 24" width="20" height="20">
                <path d="M4 11a8 8 0 1 1 2.3 6.1M4 11V5m0 6h6"
                      fill="none" stroke="currentColor" stroke-width="2"
                      stroke-linecap="round" stroke-linejoin="round" />
            </svg>
        `;
        const landingPageIcon = `
            <svg aria-hidden="true" viewBox="0 0 24 24" width="20" height="20">
                <path d="M3 11.5 12 4l9 7.5M5.5 10v10h13V10M9.5 20v-6h5v6"
                      fill="none" stroke="currentColor" stroke-width="2"
                      stroke-linecap="round" stroke-linejoin="round" />
            </svg>
        `;

        const resultHTML = `
            <main class="result-page" aria-labelledby="result-page-title">
                <header class="result-header">
                    <div>
                        <h1 id="result-page-title">Results</h1>
                        <p class="result-context">
                            <span>Sector: <strong>${sectorName}</strong></span>
                            ${subsectorElement}
                        </p>
                    </div>
                    <button class="result-action-button result-action-button--primary"
                            type="button" data-result-pdf-download
                            aria-label="Download results as PDF">
                        ${downloadIcon}
                        <span class="result-action-button-label">Download PDF</span>
                    </button>
                </header>

                <div class="result-overview-grid">
                    <section class="result-card result-score-card"
                             aria-labelledby="overall-score-title"
                             style="--result-score-position: ${overallPercentage}%;
                                    --result-score-color: hsl(${overallScoreHue} 72% 35%)">
                        <h2 id="overall-score-title">Overall Sustainability Score</h2>
                        <p class="result-score-value">${overallPercentage}%</p>
                        <div class="result-score-rail"
                             role="img"
                             aria-label="Overall sustainability score: ${overallPercentage} percent">
                            <span class="result-score-rail-mask"></span>
                        </div>
                        <div class="result-score-scale" aria-hidden="true">
                            <span>High Risk</span>
                            <span>High Opportunity</span>
                        </div>
                    </section>

                    <section class="result-card result-explanation-card"
                             aria-labelledby="score-explanation-title">
                        <span class="result-info-icon" aria-hidden="true">i</span>
                        <div>
                            <h2 id="score-explanation-title">How the score works</h2>
                            <p>
                                The overall score is calculated from the five dimension
                                scores using the current opportunity and risk evaluation
                                rules.
                            </p>
                            <ul class="result-score-bands"
                                aria-label="Overall score interpretation">
                                ${scoreBandItems}
                            </ul>
                        </div>
                    </section>
                </div>

                <section class="result-card result-chart-card"
                         aria-labelledby="dimension-score-title">
                    <h2 id="dimension-score-title">Scores by Dimension</h2>
                    <div class="result-chart-container">
                        <canvas id="detailedChart" class="chart"></canvas>
                    </div>
                </section>

                <section class="result-card result-answers-card"
                         aria-labelledby="answers-title">
                    <h2 id="answers-title">Your Answers</h2>
                    ${this.renderAnswers(summary)}
                </section>

                <footer class="result-footer">
                    <a href="http://localhost:8080/"
                       class="result-action-button result-action-button--secondary">
                        ${landingPageIcon}
                        <span>Back to landing page</span>
                    </a>
                    <a href="index.html"
                       class="result-action-button result-action-button--secondary">
                        ${restartIcon}
                        <span>Restart assessment</span>
                    </a>
                    <button class="result-action-button result-action-button--primary"
                            type="button" data-result-pdf-download
                            aria-label="Download results as PDF">
                        ${downloadIcon}
                        <span class="result-action-button-label">Download PDF</span>
                    </button>
                </footer>
            </main>
        `;

        Renderer.attachHTMLToElementWithId(
            "questionnaireContainer",
            resultHTML
        );
    }

    private bindAnswerToggle(): void {
        const toggleButton = document.getElementById("resultAnswerToggle");
        if (!toggleButton) return;

        const additionalAnswers = document.querySelectorAll<HTMLElement>(
            ".result-answer-item--additional"
        );

        toggleButton.addEventListener("click", () => {
            const isExpanded = toggleButton.getAttribute("aria-expanded")
                === "true";
            const shouldExpand = !isExpanded;

            toggleButton.setAttribute(
                "aria-expanded",
                String(shouldExpand)
            );
            additionalAnswers.forEach(answer => {
                answer.hidden = !shouldExpand;
            });
        });
    }

    private bindPdfDownload(summary: ResultSummary): void {
        const downloadButtons = Array.from(
            document.querySelectorAll<HTMLButtonElement>(
                "[data-result-pdf-download]"
            )
        );

        downloadButtons.forEach(button => {
            button.addEventListener("click", () => {
                downloadButtons.forEach(downloadButton => {
                    downloadButton.disabled = true;
                    downloadButton.setAttribute("aria-busy", "true");
                    const label = downloadButton.querySelector<HTMLElement>(
                        ".result-action-button-label"
                    );
                    if (label) label.textContent = "Preparing PDF...";
                });

                window.setTimeout(() => {
                    try {
                        downloadResultPdf({
                            summary,
                            sectorName: this.sectorName,
                            subsectorName: this.subsectorName
                        });
                    } catch (error) {
                        console.error("PDF export failed", error);
                        window.alert(
                            "The PDF could not be created. Please try again."
                        );
                    } finally {
                        downloadButtons.forEach(downloadButton => {
                            downloadButton.disabled = false;
                            downloadButton.removeAttribute("aria-busy");
                            const label = downloadButton.querySelector<HTMLElement>(
                                ".result-action-button-label"
                            );
                            if (label) label.textContent = "Download PDF";
                        });
                    }
                }, 0);
            });
        });
    }

    private renderChart(summary: ResultSummary): void {
        const results = summary.dimensions;
        const scoreLabelPlugin: Plugin<"bar"> = {
            id: "scoreLabels",
            afterDatasetsDraw(chart) {
                const {ctx} = chart;
                const values = chart.data.datasets[0].data;

                ctx.save();
                ctx.fillStyle = "#102043";
                ctx.font = "600 13px system-ui, sans-serif";
                ctx.textAlign = "center";
                ctx.textBaseline = "bottom";

                chart.getDatasetMeta(0).data.forEach((element, index) => {
                    const value = Number(values[index]);
                    const position = element.tooltipPosition(false);
                    ctx.fillText(
                        `${Math.round(value)}%`,
                        position.x,
                        position.y - 8
                    );
                });
                ctx.restore();
            }
        };
        const dimensionColors = [
            "#1677d2",
            "#6d52c7",
            "#0aa696",
            "#f28c00",
            "#405fc3"
        ];
        const canvas = document.getElementById(
            "detailedChart"
        ) as HTMLCanvasElement | null;
        if (!canvas) throw new Error("Detailed chart canvas not found");

        new Chart(canvas, {
            type: "bar",
            plugins: [scoreLabelPlugin],
            data: {
                labels: results.map(result => result.label.split(" ")),
                datasets: [
                    {
                        label: "Dimension score",
                        data: results.map(result =>
                            this.toPercentage(result.score)
                        ),
                        backgroundColor: dimensionColors,
                        borderRadius: 4,
                        borderSkipped: false,
                        barPercentage: 0.5,
                        categoryPercentage: 0.72
                    }
                ]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                layout: {
                    padding: {
                        top: 24
                    }
                },
                scales: {
                    x: {
                        grid: {
                            display: false
                        },
                        ticks: {
                            autoSkip: false,
                            maxRotation: 0,
                            minRotation: 0,
                            color: "#24334d",
                            font: {
                                size: 12,
                                weight: 500
                            }
                        }
                    },
                    y: {
                        beginAtZero: true,
                        min: 0,
                        max: 100,
                        ticks: {
                            stepSize: 20,
                            color: "#53627a",
                            callback(value) {
                                return `${value}%`;
                            }
                        },
                        grid: {
                            color: "rgba(83, 98, 122, 0.15)"
                        }
                    }
                },
                plugins: {
                    legend: {
                        display: false
                    },
                    tooltip: {
                        mode: "index",
                        intersect: false,
                        callbacks: {
                            label(context) {
                                const value = context.parsed.y;
                                return `Score: ${value}%`;
                            }
                        }
                    }
                }
            }
        });
    }

    render(): void {
        const summary = buildResultSummary(this.evaluations);
        this.renderLayout(summary);
        this.bindAnswerToggle();
        this.renderChart(summary);
        this.bindPdfDownload(summary);
    }
}
