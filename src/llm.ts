import OpenAI from 'openai';
import type { Page } from 'puppeteer-core';
import type {
  ChatCompletion,
  ChatCompletionAssistantMessageParam,
  ChatCompletionMessageFunctionToolCall,
  ChatCompletionMessageParam,
  ChatCompletionTool,
  ChatCompletionUserMessageParam,
} from 'openai/resources/chat/completions';

import { userMessage } from './prompts';
import { executeActionTool, toolDefinitions } from './tool';
import type { JsonObject, Logger, RoundMessage, RoundResult, ToolResult } from './types';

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
  initialMessage: RoundMessage;
  maxTurns: number;
  maxActions: number;
};

type AskUserCall = {
  call: ChatCompletionMessageFunctionToolCall;
  args: ParsedArguments;
};

const completionTools: ChatCompletionTool[] = toolDefinitions.map((tool) => ({
  type: 'function',
  function: {
    name: tool.name,
    description: tool.description,
    parameters: tool.parameters as Record<string, unknown>,
    strict: tool.strict,
  },
}));

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

function parseArguments(call: ChatCompletionMessageFunctionToolCall): ParsedArguments {
  if (!call.function.arguments) return {};
  try {
    const parsed: unknown = JSON.parse(call.function.arguments);
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
      return parsed;
    }
    return { _parseError: '工具参数必须是 JSON object。', raw: call.function.arguments };
  } catch (error) {
    return { _parseError: errorMessage(error), raw: call.function.arguments };
  }
}

function outputMessage(callId: string, output: string | ToolResult | ParsedArguments): ChatCompletionMessageParam {
  return {
    role: 'tool',
    tool_call_id: callId,
    content: typeof output === 'string' ? output : JSON.stringify(output),
  };
}

function extractText(completion: ChatCompletion): string {
  const message = completion.choices[0]?.message;
  return message?.content || message?.refusal || '';
}

function loggableMessage(message: ChatCompletionMessageParam): JsonObject {
  if (message.role === 'user' && Array.isArray(message.content)) {
    return {
      ...message,
      content: message.content.filter((content) => content.type === 'text'),
    };
  }
  return message as JsonObject;
}

function roundMessageToCompletionMessage(message: RoundMessage): ChatCompletionUserMessageParam {
  return {
    role: 'user',
    content: message.content.map((content) => {
      if (content.type === 'input_text') {
        return { type: 'text', text: content.text };
      }
      return {
        type: 'image_url',
        image_url: {
          url: content.image_url,
          detail: content.detail,
        },
      };
    }),
  };
}

function completionAssistantMessage(completion: ChatCompletion): ChatCompletionAssistantMessageParam {
  const message = completion.choices[0]?.message;
  return {
    role: 'assistant',
    content: message?.content || null,
    tool_calls: message?.tool_calls,
  };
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
    const messages: ChatCompletionMessageParam[] = [
      { role: 'system', content: this.systemPrompt },
    ];
    const pushMessages = (...items: ChatCompletionMessageParam[]): void => {
      messages.push(...items)
      for (const item of items) {
        this.logger.write(loggableMessage(item))
      }
    }
    pushMessages(roundMessageToCompletionMessage(initialMessage))

    while (true) {
      if (turns >= maxTurns) {
        return {
          summary: '达到 maxTurns，结束当前轮，等待下一轮继续。',
          allFinished: false,
          waitType: 'time',
          waitParam: 1000,
        };
      }

      const completion = await this.client.chat.completions.create({
        model: this.model,
        messages,
        tools: completionTools,
        reasoning_effort: 'low',
      });
      turns += 1;
      pushMessages(completionAssistantMessage(completion));

      const calls = (completion.choices[0]?.message.tool_calls || [])
        .filter((item): item is ChatCompletionMessageFunctionToolCall => item.type === 'function');
      if (calls.length === 0) {
        const res: RoundResult = {
          summary: extractText(completion) || '模型没有调用工具，结束当前轮。',
          allFinished: false,
          waitType: 'time',
          waitParam: 1000,
        };
        this.logger.write(res)
        return res;
      }

      const resultItems: ChatCompletionMessageParam[] = [];
      let userTextToAppend = '';
      const askUserCalls: AskUserCall[] = [];

      for (const call of calls) {
        const args = parseArguments(call);

        if (args._parseError) {
          resultItems.push(outputMessage(call.id, { ok: false, error: args }));
          continue;
        }

        const toolName = call.function.name;

        if (toolName === 'finish_round') {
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

        const output = await this.executeAction(page, toolName, args);
        actions += 1;
        resultItems.push(outputMessage(call.id, output));
      }

      if (askUserCalls.length) {
        const questions = askUserCalls
          .map(({ args }) => typeof args.question === 'string' ? args.question : '')
          .filter(Boolean)
          .join('\n');
        process.stdout.write(questions ? `\n${questions}\n` : '\n等待用户输入。\n');
        const userText = await this.readUserPrompt();
        for (const { call } of askUserCalls) {
          resultItems.push(outputMessage(call.id, {
            ok: true,
            userProvidedInput: Boolean(userText),
          }));
        }
        userTextToAppend = userText || '';
      }

      pushMessages(...resultItems);
      if (userTextToAppend) {
        pushMessages(roundMessageToCompletionMessage(userMessage(userTextToAppend)));
      }

      if (actions >= maxActions) {
        pushMessages(roundMessageToCompletionMessage(userMessage('已经达到 maxActions。只能调用 finish_round 结束当前轮。')));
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
