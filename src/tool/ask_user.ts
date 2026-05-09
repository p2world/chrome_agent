import type { ToolDefinition } from '../types.js';

export const definition: ToolDefinition = {
  type: 'function',
  name: 'ask_user',
  description: '向用户请求帮助或额外指令。调用后暂停，等待用户在 prompt.txt 写入内容并按回车。',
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
