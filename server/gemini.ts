import { GoogleGenAI } from '@google/genai';

export function isGeminiConfigured(): boolean {
  const key = process.env.GEMINI_API_KEY;
  return Boolean(key && key.trim().length > 0 && key !== 'MY_GEMINI_API_KEY');
}

function getClient(): GoogleGenAI {
  if (!isGeminiConfigured()) {
    const err = new Error(
      'GEMINI_API_KEY is not configured on the server. Please add a valid Gemini API key in Settings > Secrets to enable AI generation.'
    );
    (err as Error & { statusCode?: number }).statusCode = 503;
    throw err;
  }
  return new GoogleGenAI({
    apiKey: process.env.GEMINI_API_KEY,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
}

const DEFAULT_MODEL = 'gemini-helium';

export async function generateStructuredNotesAI(params: {
  subjectName: string;
  topicTitle: string;
  sourceText: string;
  sourceTitle?: string;
  language?: string;
}) {
  const ai = getClient();
  const hasSource = params.sourceText.trim().length > 0;
  const trimmedSource = params.sourceText.slice(0, 24000);
  const lang = params.language || 'English';

  const systemInstruction = `You are Koko, an inclusive visual learning companion designed primarily for deaf and hard-of-hearing students.
Write all content in clear, simple, visually scannable ${lang}.
Never rely on audio metaphors or spoken instructions. Use short sentences, clear structure, concrete examples, and easy-to-scan steps.

CRITICAL SOURCE GROUNDING RULE:
- When source material is provided, DO NOT invent facts pretending they came from the source.
- Mark every definition, concept, step, and example with origin: "source" ONLY if directly supported by the provided study material.
- If you add helpful extra context or intuitive explanation beyond the source text, mark it explicitly as origin: "ai_explanation".
- If no source material is provided, mark all items as origin: "ai_explanation" and explain clearly in sourceNotice.`;

  const userPrompt = hasSource
    ? `Subject: ${params.subjectName}\nTopic: ${params.topicTitle}\nSource title: ${params.sourceTitle || 'Uploaded material'}\n\nSOURCE STUDY MATERIAL:\n"""\n${trimmedSource}\n"""\n\nGenerate comprehensive, easy-to-understand structured study notes strictly distinguishing source facts ("source") from helpful extra explanations ("ai_explanation").`
    : `Subject: ${params.subjectName}\nTopic: ${params.topicTitle}\nNo uploaded source file was provided.\nGenerate structured, beginner-friendly visual study notes for a deaf/hard-of-hearing learner. Mark every item origin as "ai_explanation" and state in sourceNotice that these notes were generated as an AI study guide (not extracted from an uploaded document).`;

  const interaction = await ai.interactions.create({
    model: DEFAULT_MODEL,
    system_instruction: systemInstruction,
    input: userPrompt,
    store: false,
    response_format: {
      type: 'text',
      mime_type: 'application/json',
      schema: {
        type: 'object',
        properties: {
          title: { type: 'string' },
          introduction: { type: 'string' },
          sourceNotice: { type: 'string' },
          definitions: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                term: { type: 'string' },
                definition: { type: 'string' },
                origin: { type: 'string', enum: ['source', 'ai_explanation'] },
              },
              required: ['term', 'definition', 'origin'],
            },
          },
          importantConcepts: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                heading: { type: 'string' },
                explanation: { type: 'string' },
                origin: { type: 'string', enum: ['source', 'ai_explanation'] },
              },
              required: ['heading', 'explanation', 'origin'],
            },
          },
          stepByStep: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                step: { type: 'integer' },
                title: { type: 'string' },
                detail: { type: 'string' },
                origin: { type: 'string', enum: ['source', 'ai_explanation'] },
              },
              required: ['step', 'title', 'detail', 'origin'],
            },
          },
          examples: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                title: { type: 'string' },
                explanation: { type: 'string' },
                origin: { type: 'string', enum: ['source', 'ai_explanation'] },
              },
              required: ['title', 'explanation', 'origin'],
            },
          },
          keyPoints: { type: 'array', items: { type: 'string' } },
          importantTerms: { type: 'array', items: { type: 'string' } },
          summary: { type: 'string' },
          practiceQuestions: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                question: { type: 'string' },
                hint: { type: 'string' },
              },
              required: ['question', 'hint'],
            },
          },
        },
        required: [
          'title',
          'introduction',
          'sourceNotice',
          'definitions',
          'importantConcepts',
          'stepByStep',
          'examples',
          'keyPoints',
          'importantTerms',
          'summary',
          'practiceQuestions',
        ],
      },
    },
  });

  const text = interaction.output_text?.trim();
  if (!text) throw new Error('Gemini returned an empty response while generating notes.');
  return JSON.parse(text);
}

export async function generateTutorReplyAI(params: {
  subjectName: string;
  topicTitle: string;
  question: string;
  history: { role: 'user' | 'assistant'; content: string }[];
  sourceContext?: string;
  mode: 'text_visual' | 'isl';
  language?: string;
}) {
  const ai = getClient();
  const lang = params.language || 'English';

  const systemInstruction = `You are Koko, a warm, patient, visual-first AI tutor for deaf and hard-of-hearing students.
Always write in simple, crystal-clear ${lang}. Avoid idioms, wall-of-text paragraphs, and audio references.
Always structure your answer to maximize visual comprehension:
- Give a concise direct answer in "content".
- Provide 2 to 5 concrete step-by-step visual reasoning steps in "visualSteps".
- When comparing items, rules, or complexity, include a small helpful comparison table in "diagramTable" (or null if unnecessary).
- End with one clear sentence in "keyTakeaway".
${params.mode === 'isl' ? 'Note: The student currently has ISL (Indian Sign Language) mode selected. Provide clear written visual explanations and NEVER claim that animated text simulates actual sign language.' : ''}`;

  const historyLines = params.history
    .slice(-8)
    .map((m) => `${m.role === 'user' ? 'Student' : 'Koko'}: ${m.content}`)
    .join('\n');

  const prompt = `Current Subject: ${params.subjectName}
Current Topic: ${params.topicTitle}
${params.sourceContext ? `Relevant Study Context:\n"""\n${params.sourceContext.slice(0, 6000)}\n"""\n` : ''}
${historyLines ? `Conversation So Far:\n${historyLines}\n\n` : ''}Student Question: ${params.question}`;

  const interaction = await ai.interactions.create({
    model: DEFAULT_MODEL,
    system_instruction: systemInstruction,
    input: prompt,
    store: false,
    response_format: {
      type: 'text',
      mime_type: 'application/json',
      schema: {
        type: 'object',
        properties: {
          content: { type: 'string' },
          visualSteps: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                step: { type: 'integer' },
                title: { type: 'string' },
                detail: { type: 'string' },
              },
              required: ['step', 'title', 'detail'],
            },
          },
          diagramTable: {
            type: 'object',
            properties: {
              headers: { type: 'array', items: { type: 'string' } },
              rows: { type: 'array', items: { type: 'array', items: { type: 'string' } } },
            },
            required: ['headers', 'rows'],
          },
          keyTakeaway: { type: 'string' },
        },
        required: ['content', 'visualSteps', 'keyTakeaway'],
      },
    },
  });

  const text = interaction.output_text?.trim();
  if (!text) throw new Error('Gemini returned an empty tutor reply.');
  const parsed = JSON.parse(text);
  if (parsed.diagramTable && (!parsed.diagramTable.headers?.length || !parsed.diagramTable.rows?.length)) {
    parsed.diagramTable = null;
  }
  return parsed;
}

export async function generateQuizAI(params: {
  subjectName: string;
  topicTitle: string;
  sourceText: string;
  questionCount?: number;
  language?: string;
}) {
  const ai = getClient();
  const count = Math.min(8, Math.max(3, params.questionCount ?? 5));
  const lang = params.language || 'English';

  const systemInstruction = `You are Koko, creating clear, fair multiple-choice quizzes for deaf and hard-of-hearing students in ${lang}.
Use plain readable wording, exactly 4 distinct options per question, and a helpful explanation of why the correct option is right.`;

  const prompt = `Subject: ${params.subjectName}
Topic: ${params.topicTitle}
${params.sourceText ? `Study Material:\n"""\n${params.sourceText.slice(0, 12000)}\n"""\n` : ''}
Create ${count} multiple-choice questions that check real understanding of ${params.topicTitle}.`;

  const interaction = await ai.interactions.create({
    model: DEFAULT_MODEL,
    system_instruction: systemInstruction,
    input: prompt,
    store: false,
    response_format: {
      type: 'text',
      mime_type: 'application/json',
      schema: {
        type: 'object',
        properties: {
          title: { type: 'string' },
          questions: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                question: { type: 'string' },
                options: { type: 'array', items: { type: 'string' } },
                correctIndex: { type: 'integer' },
                explanation: { type: 'string' },
              },
              required: ['question', 'options', 'correctIndex', 'explanation'],
            },
          },
        },
        required: ['title', 'questions'],
      },
    },
  });

  const text = interaction.output_text?.trim();
  if (!text) throw new Error('Gemini returned an empty quiz.');
  return JSON.parse(text);
}

export async function explainImageAI(params: {
  base64Data: string;
  mimeType: string;
  question?: string;
  language?: string;
}) {
  const ai = getClient();
  const lang = params.language || 'English';

  const interaction = await ai.interactions.create({
    model: DEFAULT_MODEL,
    system_instruction: `You are Koko, a visual learning teacher for deaf and hard-of-hearing students. Analyze the uploaded diagram, chart, or study image clearly in ${lang}. Identify visible components accurately with approximate percentage coordinates (xPercent 5..95, yPercent 5..95) so the UI can display interactive labelled markers on top of the image. Do not guess invisible details.`,
    input: [
      {
        type: 'image',
        mime_type: params.mimeType,
        data: params.base64Data,
      },
      {
        type: 'text',
        text: params.question?.trim()
          ? `Explain this educational visual clearly and answer: ${params.question}`
          : 'Identify the main visible components in this diagram or image, explain how they relate step by step, and give practical examples.',
      },
    ],
    store: false,
    response_format: {
      type: 'text',
      mime_type: 'application/json',
      schema: {
        type: 'object',
        properties: {
          title: { type: 'string' },
          summary: { type: 'string' },
          components: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                label: { type: 'string' },
                role: { type: 'string' },
                xPercent: { type: 'number' },
                yPercent: { type: 'number' },
              },
              required: ['label', 'role', 'xPercent', 'yPercent'],
            },
          },
          steps: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                step: { type: 'integer' },
                title: { type: 'string' },
                detail: { type: 'string' },
              },
              required: ['step', 'title', 'detail'],
            },
          },
          examples: { type: 'array', items: { type: 'string' } },
        },
        required: ['title', 'summary', 'components', 'steps', 'examples'],
      },
    },
  });

  const text = interaction.output_text?.trim();
  if (!text) throw new Error('Gemini returned an empty image explanation.');
  return JSON.parse(text);
}

export async function generateRecommendationAI(params: {
  studentName: string;
  subjectSummary: string;
  language?: string;
}) {
  const ai = getClient();
  const lang = params.language || 'English';

  const interaction = await ai.interactions.create({
    model: DEFAULT_MODEL,
    system_instruction: `You are Koko, an encouraging learning coach for deaf and hard-of-hearing students. Reply concisely in ${lang} with concrete next-step revision recommendations based only on the provided progress data.`,
    input: `Student: ${params.studentName}\nCurrent learning progress:\n${params.subjectSummary}\n\nProvide a short motivating headline and 3 clear, actionable next study steps.`,
    store: false,
    response_format: {
      type: 'text',
      mime_type: 'application/json',
      schema: {
        type: 'object',
        properties: {
          headline: { type: 'string' },
          recommendations: { type: 'array', items: { type: 'string' } },
        },
        required: ['headline', 'recommendations'],
      },
    },
  });

  const text = interaction.output_text?.trim();
  if (!text) throw new Error('Gemini returned an empty recommendation.');
  return JSON.parse(text);
}

export async function extractPdfTextWithGemini(base64Pdf: string): Promise<string[]> {
  const ai = getClient();
  const interaction = await ai.interactions.create({
    model: DEFAULT_MODEL,
    system_instruction:
      'Extract all readable text accurately from the provided PDF document. Return an array of page strings in order. Do not summarize or invent text.',
    input: [
      {
        type: 'document',
        mime_type: 'application/pdf',
        data: base64Pdf,
      },
      {
        type: 'text',
        text: 'Extract the text of each page in order into the pages array.',
      },
    ],
    store: false,
    response_format: {
      type: 'text',
      mime_type: 'application/json',
      schema: {
        type: 'object',
        properties: {
          pages: { type: 'array', items: { type: 'string' } },
        },
        required: ['pages'],
      },
    },
  });
  const text = interaction.output_text?.trim();
  if (!text) return [];
  const parsed = JSON.parse(text) as { pages?: string[] };
  return Array.isArray(parsed.pages) && parsed.pages.length > 0 ? parsed.pages : [];
}
