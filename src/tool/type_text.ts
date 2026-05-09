import type { Page } from 'puppeteer-core';
import type { ToolDefinition, ToolResult } from '../types';

type TypeTextArgs = {
  text: string;
  isFill: boolean;
};

export const definition: ToolDefinition = {
  type: 'function',
  name: 'typeText',
  description: '向当前焦点输入文本。',
  strict: true,
  parameters: {
    type: 'object',
    properties: {
      text: { type: 'string' },
    },
    required: ['text'],
    additionalProperties: false,
  },
};

export async function execute(page: Page, args: TypeTextArgs): Promise<ToolResult> {
  await page.keyboard.type(args.text);
  return { ok: true, typedLength: args.text.length };
}
