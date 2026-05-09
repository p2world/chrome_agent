import OpenAI from 'openai';
import type { Page } from 'puppeteer-core';
import type {
  FunctionTool,
  Response,
  ResponseFunctionToolCall,
  ResponseInputItem,
} from 'openai/resources/responses/responses';

import { userMessage } from './prompts';
import { executeActionTool, toolDefinitions } from './tool';
import type { JsonObject, Logger, RoundResult, ToolResult } from './types';

type ParsedArguments = JsonObject & {
  _parseError?: string;
  raw?: string;
  question?: unknown;
};

type ResponsesAgentOptions = {
  systemPrompt: string;
  model?: string;
  logger: Logger;
  readUserPrompt: () => Promise<string>;
};

type RunRoundOptions = {
  page: Page;
  initialMessage: ResponseInputItem;
  maxTurns: number;
  maxActions: number;
};

type AskUserCall = {
  call: ResponseFunctionToolCall;
  args: ParsedArguments;
};

const responseTools: FunctionTool[] = toolDefinitions.map((tool) => ({
  ...tool,
  parameters: tool.parameters as Record<string, unknown>,
}));

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

function parseArguments(call: ResponseFunctionToolCall): ParsedArguments {
  if (!call.arguments) return {};
  try {
    const parsed: unknown = JSON.parse(call.arguments);
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
      return parsed;
    }
    return { _parseError: '工具参数必须是 JSON object。', raw: call.arguments };
  } catch (error) {
    return { _parseError: errorMessage(error), raw: call.arguments };
  }
}

function outputItem(callId: string, output: string | ToolResult | ParsedArguments): ResponseInputItem {
  return {
    type: 'function_call_output',
    call_id: callId,
    output: typeof output === 'string' ? output : JSON.stringify(output),
  };
}

function extractText(response: Response): string {
  if (response.output_text) return response.output_text;
  const parts: string[] = [];
  for (const item of response.output || []) {
    if (item.type !== 'message') continue;
    for (const content of item.content || []) {
      if (content.type === 'output_text') parts.push(content.text);
    }
  }
  return parts.join('\n');
}

function loggableItem(item: ResponseInputItem): JsonObject {
  if ('role' in item && item.role === 'user' && Array.isArray(item.content)) {
    return {
      ...item,
      content: item.content.filter((content) => content.type === 'input_text'),
    };
  }
  return item as JsonObject;
}

function responseOutputAsInputItems(response: Response): ResponseInputItem[] {
  return response.output as unknown as ResponseInputItem[];
}

export class ResponsesAgent {
  private readonly client: OpenAI;
  private readonly systemPrompt: string;
  private readonly model: string;
  public logger: Logger;
  private readonly readUserPrompt: () => Promise<string>;

  constructor({ systemPrompt, model, logger, readUserPrompt }: ResponsesAgentOptions) {
    this.client = new OpenAI({
      baseURL: process.env.OPENAI_API_BASE || undefined,
    });
    this.systemPrompt = systemPrompt;
    this.model = model || process.env.OPENAI_MODEL || 'gpt-5.4-mini';
    this.logger = logger;
    this.readUserPrompt = readUserPrompt;
  }

  async runRound({ page, initialMessage, maxTurns, maxActions }: RunRoundOptions): Promise<RoundResult> {
    let turns = 0;
    let actions = 0;
    const roundInput: ResponseInputItem[] = [];
    const pushRoundInput = (...items: ResponseInputItem[]): void => {
      roundInput.push(...items)
      for (const item of items) {
        this.logger.write(loggableItem(item))
      }
    }
    pushRoundInput(initialMessage)

    while (true) {
      if (turns >= maxTurns) {
        return {
          summary: '达到 maxTurns，结束当前轮，等待下一轮继续。',
          allFinished: false,
          waitType: 'time',
          waitParam: 1000,
        };
      }

      const response = await this.client.responses.create({
        model: this.model,
        instructions: this.systemPrompt,
        input: roundInput,
        tools: responseTools,
        truncation: 'auto',
        reasoning: {
          effort: 'low'
        }
      });
      turns += 1;
      pushRoundInput(...responseOutputAsInputItems(response));

      const calls = (response.output || []).filter((item): item is ResponseFunctionToolCall => item.type === 'function_call');
      if (calls.length === 0) {
        const res: RoundResult = {
          summary: extractText(response) || '模型没有调用工具，结束当前轮。',
          allFinished: false,
          waitType: 'time',
          waitParam: 1000,
        };
        this.logger.write(res)
        return res;
      }

      const resultItems: ResponseInputItem[] = [];
      let userTextToAppend = '';
      const askUserCalls: AskUserCall[] = [];

      for (const call of calls) {
        const args = parseArguments(call);

        if (args._parseError) {
          resultItems.push(outputItem(call.call_id, { ok: false, error: args }));
          continue;
        }

        if (call.name === 'finish_round') {
          return args as RoundResult;
        }

        // if (call.name === 'ask_user') {
        //   askUserCalls.push({ call, args });
        //   continue;
        // }

        // if (actions >= maxActions || !actionToolNames.has(call.name)) {
        //   resultItems.push(outputItem(call.call_id, {
        //     ok: false,
        //     error: actions >= maxActions ? '达到 maxActions，必须 finish_round。' : `未知工具: ${call.name}`,
        //   }));
        //   continue;
        // }

        const output = await this.executeAction(page, call.name, args);
        actions += 1;
        resultItems.push(outputItem(call.call_id, output));
      }

      if (askUserCalls.length) {
        const questions = askUserCalls
          .map(({ args }) => typeof args.question === 'string' ? args.question : '')
          .filter(Boolean)
          .join('\n');
        process.stdout.write(questions ? `\n${questions}\n` : '\n等待用户输入。\n');
        const userText = await this.readUserPrompt();
        for (const { call } of askUserCalls) {
          resultItems.push(outputItem(call.call_id, {
            ok: true,
            userProvidedInput: Boolean(userText),
          }));
        }
        userTextToAppend = userText || '';
      }

      pushRoundInput(...resultItems);
      if (userTextToAppend) {
        pushRoundInput(userMessage(userTextToAppend));
      }

      if (actions >= maxActions) {
        pushRoundInput(userMessage('已经达到 maxActions。只能调用 finish_round 结束当前轮。'));
      }
    }
  }

  async executeAction(page: Page, name: string, args: JsonObject): Promise<ToolResult> {
    try {
      const result = await executeActionTool(page, name, args);
      // console.debug('call', name, args)
      return result
    } catch (error) {
      return { ok: false, error: errorMessage(error) };
    }
  }
}
