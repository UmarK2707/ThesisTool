import { WorkspaceData } from './types';

export const SEED_DATA: WorkspaceData = {
  thesisTitle: 'My Thesis Workspace',
  folders: [
    {
      id: 'fld-lit',
      name: 'Literature Review',
      type: 'paper-review',
      color: 'slate',
      parentId: null,
      createdAt: '2026-10-01T09:00:00Z',
    },
    {
      id: 'fld-lit-core',
      name: 'Core Foundations',
      type: 'paper-review',
      color: 'teal',
      parentId: 'fld-lit',
      createdAt: '2026-10-03T10:00:00Z',
    },
    {
      id: 'fld-lit-methods',
      name: 'Evaluation Benchmarks',
      type: 'paper-review',
      color: 'slate',
      parentId: 'fld-lit',
      createdAt: '2026-10-05T11:30:00Z',
    },
    {
      id: 'fld-meetings',
      name: 'Advisor Meetings',
      type: 'meeting-log',
      color: 'sage',
      parentId: null,
      createdAt: '2026-10-01T09:05:00Z',
    },
    {
      id: 'fld-guides',
      name: 'Lab & Writing Guides',
      type: 'guides',
      color: 'plum',
      parentId: null,
      createdAt: '2026-10-01T09:10:00Z',
    },
    {
      id: 'fld-guides-latex',
      name: 'LaTeX & Figures',
      type: 'guides',
      color: 'rose',
      parentId: 'fld-guides',
      createdAt: '2026-10-12T14:00:00Z',
    },
    {
      id: 'fld-deadlines',
      name: 'Key Milestones',
      type: 'deadlines',
      color: 'terracotta',
      parentId: null,
      createdAt: '2026-10-01T09:15:00Z',
    },
    {
      id: 'fld-todos',
      name: 'Weekly Sprint',
      type: 'todos',
      color: 'amber',
      parentId: null,
      createdAt: '2026-10-01T09:20:00Z',
    },
  ],
  items: [
    {
      id: 'pr-1',
      folderId: 'fld-lit-core',
      type: 'paper-review',
      title: 'Attention Is All You Need',
      author: 'Vaswani, A., Shazeer, N., Parmar, N., et al. (2017)',
      tags: ['transformers', 'architecture', 'foundational'],
      summary: `## Core Contribution
Introduces the **Transformer** architecture, dispensing entirely with recurrence and convolutions in favor of multi-head self-attention.

### Key Takeaways
- **Scaled Dot-Product Attention**: Divides by $\\sqrt{d_k}$ (or \`sqrt(d_k)\`) to prevent vanishing softmax gradients.
- **Parallelizability**: Constant path length $O(1)$ between any two sequence positions enables dramatically faster training.
- **Positional Encodings**: Sinusoidal encodings inject order information without learned parameters.

> Relevance to Chapter 2: Establish this as the baseline encoder-decoder formulation before contrasting with efficient linear-attention variants.

### Open Questions
- [ ] Compare memory footprint at sequence length 8k vs. FlashAttention-2
- [x] Verify citation key \`vaswani2017attention\` in BibTeX`,
      updatedAt: '2026-12-02T16:40:00Z',
    },
    {
      id: 'pr-2',
      folderId: 'fld-lit-methods',
      type: 'paper-review',
      title: 'Evaluating Long-Context Faithfulness in Scientific QA',
      author: 'Chen, L., Patel, R., & Lindqvist, M. (2025)',
      tags: ['evaluation', 'faithfulness', 'long-context'],
      summary: `## Overview
Proposes a fine-grained rubric for measuring citation grounding across multi-document scientific queries.

### Methodology
1. Decomposes model answers into atomic claims.
2. Scores each claim against retrieved source spans (\`supported\`, \`partially supported\`, \`unsupported\`).
3. Reports **Precision-Recall** curves over context window lengths from 4k to 128k tokens.

| Metric | Baseline | Proposed |
| --- | --- | --- |
| Claim Precision | 71.4% | 84.2% |
| Attribution F1 | 68.0% | 81.9% |

### Notes for My Experiments
Adopt their atomic-claim decomposition prompt in Section 4.2 so our numbers are directly comparable.`,
      updatedAt: '2026-12-03T11:20:00Z',
    },
    {
      id: 'ml-1',
      folderId: 'fld-meetings',
      type: 'meeting-log',
      date: '2026-12-01',
      title: 'Weekly Check-in: Chapter 3 Methodology & Ablations',
      attendees: 'Dr. Elena Rostova, Alex (me)',
      summary:
        'Reviewed the preliminary ablation results on the validation split. Elena suggested tightening the framing of Research Question 2 so that it directly ties to sample efficiency rather than raw throughput. Agreed to drop the third synthetic baseline and instead include a human-annotated error taxonomy of 50 failure cases.',
      todo:
        '1. Re-run seed 42 & 123 with updated learning rate schedule.\n2. Draft error taxonomy table for Section 4.3.\n3. Share updated Chapter 3 PDF by Thursday evening.',
      updatedAt: '2026-12-01T15:00:00Z',
    },
    {
      id: 'ml-2',
      folderId: 'fld-meetings',
      type: 'meeting-log',
      date: '2026-11-24',
      title: 'Committee Pre-Review Sync',
      attendees: 'Dr. Elena Rostova, Prof. Marcus Vance, Alex (me)',
      summary:
        'Walked through the thesis outline and expected timeline through defense. Prof. Vance recommended adding a brief reproducibility appendix detailing hardware specs, dataset hashes, and random seeds.',
      todo:
        'Add Appendix B placeholder to thesis template and log GPU hours for each experiment.',
      updatedAt: '2026-11-24T17:15:00Z',
    },
    {
      id: 'gd-1',
      folderId: 'fld-guides',
      type: 'guides',
      title: 'Experiment Reproducibility Checklist',
      content: `# Reproducibility Protocol

Run through this checklist before locking any table or figure for the thesis manuscript.

## 1. Environment & Seeds
- Pin Python and CUDA versions in \`environment.lock\`.
- Always run at least **3 random seeds** (\`42\`, \`101\`, \`2026\`) and report mean ± std.

## 2. Logging Convention
\`\`\`bash
python run_eval.py --config configs/ablation_v2.yaml --seed 42 --out results/ch4/
\`\`\`

## 3. Artifact Archiving
- Save raw predictions as \`.jsonl\` alongside summary metrics.
- Record the exact Git commit SHA in the run metadata header.`,
      updatedAt: '2026-11-28T13:00:00Z',
    },
    {
      id: 'gd-2',
      folderId: 'fld-guides-latex',
      type: 'guides',
      title: 'Figure Export & Typography Standards',
      content: `## Vector Export Settings
Export all plots as **PDF** or **SVG** with embedded fonts so labels match the thesis body text.

- **Width**: \`3.25 in\` (single column) or \`6.5 in\` (full page width)
- **Font**: 9pt sans-serif for axis ticks, 10pt for axis titles
- **Palette**: Stick to muted colorblind-safe tones (slate, terracotta, sage, ochre)

> Tip: Avoid heavy gridlines; use subtle \`#E5E7EB\` horizontal rules at 0.5pt stroke.`,
      updatedAt: '2026-11-30T09:45:00Z',
    },
    {
      id: 'dl-1',
      folderId: 'fld-deadlines',
      type: 'deadlines',
      title: 'Chapter 3 Draft Submission',
      date: '2026-12-12',
      subtitle: 'Send complete Methodology draft to Dr. Rostova for feedback',
      completed: false,
      updatedAt: '2026-12-01T10:00:00Z',
    },
    {
      id: 'dl-2',
      folderId: 'fld-deadlines',
      type: 'deadlines',
      title: 'Committee Outline Sign-off',
      date: '2026-12-20',
      subtitle: 'Formal approval of final chapter structure and evaluation plan',
      completed: false,
      updatedAt: '2026-12-01T10:05:00Z',
    },
    {
      id: 'dl-3',
      folderId: 'fld-deadlines',
      type: 'deadlines',
      title: 'Full Thesis First Draft',
      date: '2027-02-15',
      subtitle: 'All chapters, bibliography, and appendices compiled in LaTeX',
      completed: false,
      updatedAt: '2026-12-01T10:10:00Z',
    },
    {
      id: 'td-1',
      folderId: 'fld-todos',
      type: 'todos',
      name: 'Clean up BibTeX entries for Chapter 2',
      estimatedTime: '45m',
      tags: ['writing', 'citations'],
      priority: 'high',
      completed: false,
      updatedAt: '2026-12-03T09:00:00Z',
    },
    {
      id: 'td-2',
      folderId: 'fld-todos',
      type: 'todos',
      name: 'Generate confusion matrix figure for ablation study',
      estimatedTime: '2h',
      tags: ['experiments', 'figures'],
      priority: 'urgent',
      completed: false,
      updatedAt: '2026-12-03T10:30:00Z',
    },
    {
      id: 'td-3',
      folderId: 'fld-todos',
      type: 'todos',
      name: 'Proofread abstract and introduction opening paragraphs',
      estimatedTime: '1h',
      tags: ['writing'],
      priority: 'medium',
      completed: false,
      updatedAt: '2026-12-03T11:00:00Z',
    },
    {
      id: 'td-4',
      folderId: 'fld-todos',
      type: 'todos',
      name: 'Back up dataset checksums to external drive',
      estimatedTime: '20m',
      tags: ['admin'],
      priority: 'low',
      completed: true,
      updatedAt: '2026-12-02T18:00:00Z',
    },
  ],
};
