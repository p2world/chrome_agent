import type { ToolDefinition } from '../types.js';

export const definition: ToolDefinition = {
  type: 'function',
  name: 'finish_round',
  description: '结束当前轮。需要新页面状态、跳转、等待、任务完成或达到限制时调用。',
  strict: false,
  parameters: {
    type: 'object',
    properties: {
      summary: { type: 'string' },
      allFinished: { type: 'boolean' },
      nextUrl: { type: 'string' },
      waitType: {
        type: 'string',
        enum: ['time', 'selector', 'text'],
        description: '等待类型。省略表示不额外等待。',
      },
      waitParam: {
        description: '等待参数。time 使用毫秒数字；selector/text 使用字符串。',
        anyOf: [{ type: 'string' }, { type: 'integer' }],
      },
    },
    required: ['summary', 'allFinished'],
    additionalProperties: false,
  },
};
