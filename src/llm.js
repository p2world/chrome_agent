import OpenAI from 'openai';

import { userMessage } from './prompts.js';
import { actionToolNames, executeActionTool, toolDefinitions } from './tool/index.js';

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

export class ResponsesAgent {
  constructor({ systemPrompt, model, logger, readUserPrompt }) {
    this.client = new OpenAI({
      baseURL: process.env.OPENAI_API_BASE || undefined,
    });
    this.systemPrompt = systemPrompt;
    this.model = model || process.env.OPENAI_MODEL || 'gpt-5.4-mini';
    this.logger = logger;
    this.readUserPrompt = readUserPrompt;
  }

  async runRound({ page, initialMessage, maxTurns, maxActions }) {
    let turns = 0;
    let actions = 0;
    const roundInput = [];
    const pushRoundInput = (...arr) => {
      roundInput.push(...arr)
      for (let it of arr) {
        if (it.role === 'user' && Array.isArray(it.content)) {
          it = {
            role: 'user',
            content: it.content.filter(it => it.type === 'input_text')
          }
        }
        console.log(JSON.stringify(it, null, 2))
        this.logger.write(it)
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
        tools: toolDefinitions,
        truncation: 'auto',
        reasoning: {
          effort: 'low'
        }
      });
      turns += 1;
      pushRoundInput(...(response.output || []));

      const calls = (response.output || []).filter((item) => item.type === 'function_call');
      if (calls.length === 0) {
        const res = {
          summary: extractText(response) || '模型没有调用工具，结束当前轮。',
          allFinished: false,
          waitType: 'time',
          waitParam: 1000,
        };
        this.logger.write(res)
        return res;
      }

      const resultItems = [];
      let userTextToAppend = '';
      const askUserCalls = [];

      for (const call of calls) {
        const args = parseArguments(call);

        if (args._parseError) {
          resultItems.push(outputItem(call.call_id, { ok: false, error: args }));
          continue;
        }

        if (call.name === 'finish_round') {
          return args;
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
          .map(({ args }) => args.question)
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

  async executeAction(page, name, args) {
    try {
      return await executeActionTool(page, name, args);
    } catch (error) {
      return { ok: false, error: error.message };
    }
  }
}
