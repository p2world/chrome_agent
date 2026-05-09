import type { Page, KeyInput } from 'puppeteer-core';
import type { ToolDefinition, ToolResult } from '../types.js';

type KeyArgs = {
  key: KeyInput;
};

export const definition: ToolDefinition = {
  type: 'function',
  name: 'press',
  description: '按下一个键，例如 Enter、Tab、Escape、ArrowDown。',
  strict: true,
  parameters: {
    type: 'object',
    properties: {
      key: { type: 'string' },
    },
    required: ['key'],
    additionalProperties: false,
  },
};

export async function execute(page: Page, args: KeyArgs): Promise<ToolResult> {
  await page.keyboard.press(args.key);
  return { ok: true, key: args.key };
}
