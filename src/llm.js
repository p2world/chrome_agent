const OpenAI = require('openai');

const clickTool = require('./tool/click');
const keyTool = require('./tool/key');
const typeTool = require('./tool/type');
const { userMessage } = require('./prompts');

const askUserDefinition = {
  type: 'function',
  name: 'ask_user',
  description: '向用户请求帮助或额外指令。调用后本轮暂停，等待用户在 prompt.txt 写入内容并按回车。',
  strict: true,
  parameters: {
    type: 'object',
    properties: {
      question: { type: 'string' },
    },
    required: ['question'],
    additionalProperties: false,
  },
};

const finishRoundDefinition = {
  type: 'function',
  name: 'finish_round',
  description: '结束当前轮。需要新页面状态、跳转、等待、任务完成或达到限制时调用。',
  strict: true,
  parameters: {
    type: 'object',
    properties: {
      summary: { type: 'string' },
      nextUrl: { type: ['string', 'null'] },
      waitMs: { type: ['integer', 'null'] },
      waitSelector: { type: ['string', 'null'] },
      waitText: { type: ['string', 'null'] },
      allFinished: { type: 'boolean' },
    },
    required: ['summary', 'nextUrl', 'waitMs', 'waitSelector', 'waitText', 'allFinished'],
    additionalProperties: false,
  },
};

const toolDefinitions = [
  clickTool.definition,
  typeTool.definition,
  keyTool.definition,
  askUserDefinition,
  finishRoundDefinition,
];

const actionToolNames = new Set(['click', 'typeText', 'press']);

function parseArguments(call) {
  if (!call.arguments) return {};
  try {
    return JSON.parse(call.arguments);
  } catch (error) {
    return { _parseError: error.message, raw: call.arguments };
  }
}

function outputItem(callId, output) {
  return {
    type: 'function_call_output',
    call_id: callId,
    output: typeof output === 'string' ? output : JSON.stringify(output),
  };
}

function extractText(response) {
  if (response.output_text) return response.output_text;
  const parts = [];
  for (const item of response.output || []) {
    if (item.type !== 'message') continue;
    for (const content of item.content || []) {
      if (content.type === 'output_text') parts.push(content.text);
    }
  }
  return parts.join('\n');
}

class ResponsesAgent {
  constructor({ systemPrompt, model, logger, readUserPrompt }) {
    this.client = new OpenAI();
    this.systemPrompt = systemPrompt;
    this.model = model || process.env.OPENAI_MODEL || 'gpt-5.4-mini';
    this.logger = logger;
    this.readUserPrompt = readUserPrompt;
    this.history = [];
  }

  async runRound({ page, initialMessage, maxTurns, maxActions }) {
    let turns = 0;
    let actions = 0;
    let pendingInput = [initialMessage];
    let previousResponseId = null;

    while (true) {
      if (turns >= maxTurns) {
        return {
          summary: '达到 maxTurns，结束当前轮，等待下一轮继续。',
          allFinished: false,
          waitMs: 1000,
        };
      }

      const params = {
        model: this.model,
        instructions: this.systemPrompt,
        input: pendingInput,
        tools: toolDefinitions,
        truncation: 'auto',
      };
      if (previousResponseId) params.previous_response_id = previousResponseId;

      const response = await this.client.responses.create(params);
      turns += 1;
      previousResponseId = response.id;
      await this.logger.write({ kind: 'response', response });

      const calls = (response.output || []).filter((item) => item.type === 'function_call');
      if (calls.length === 0) {
        return {
          summary: extractText(response) || '模型没有调用工具，结束当前轮。',
          allFinished: false,
          waitMs: 1000,
        };
      }

      const resultItems = [];
      let userTextToAppend = '';
      const askUserCalls = [];

      for (const call of calls) {
        const args = parseArguments(call);
        await this.logger.write({ kind: 'tool_call', name: call.name, call_id: call.call_id, args });

        if (args._parseError) {
          resultItems.push(outputItem(call.call_id, { ok: false, error: args }));
          continue;
        }

        if (call.name === 'finish_round') {
          resultItems.push(outputItem(call.call_id, { ok: true }));
          return args;
        }

        if (call.name === 'ask_user') {
          askUserCalls.push({ call, args });
          continue;
        }

        if (actions >= maxActions || !actionToolNames.has(call.name)) {
          resultItems.push(outputItem(call.call_id, {
            ok: false,
            error: actions >= maxActions ? '达到 maxActions，必须 finish_round。' : `未知工具: ${call.name}`,
          }));
          continue;
        }

        const output = await this.executeAction(page, call.name, args);
        actions += 1;
        resultItems.push(outputItem(call.call_id, output));
        await this.logger.write({ kind: 'tool_result', name: call.name, call_id: call.call_id, output });
      }

      if (askUserCalls.length) {
        const questions = askUserCalls
          .map(({ args }) => args.question)
          .filter(Boolean)
          .join('\n');
        process.stdout.write(questions ? `\n${questions}\n` : '\n等待用户输入。\n');
        const userText = await this.readUserPrompt({ requireEnter: true });
        for (const { call } of askUserCalls) {
          resultItems.push(outputItem(call.call_id, {
            ok: true,
            userProvidedInput: Boolean(userText),
          }));
        }
        userTextToAppend = userText || '';
      }

      pendingInput = resultItems;
      if (userTextToAppend) {
        pendingInput.push(userMessage(userTextToAppend));
      }

      if (actions >= maxActions) {
        pendingInput.push(userMessage('已经达到 maxActions。只能调用 finish_round 结束当前轮。'));
      }
    }
  }

  async executeAction(page, name, args) {
    try {
      if (name === 'click') return await clickTool.execute(page, args);
      if (name === 'typeText') return await typeTool.execute(page, args);
      if (name === 'press') return await keyTool.execute(page, args);
      return { ok: false, error: `未知工具: ${name}` };
    } catch (error) {
      return { ok: false, error: error.message };
    }
  }
}

module.exports = {
  ResponsesAgent,
};
