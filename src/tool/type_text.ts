import type { Page } from 'puppeteer-core';
import type { ToolDefinition, ToolResult } from '../types.js';

type TypeTextArgs = {
  text: string;
  isFill: boolean;
};

export const definition: ToolDefinition = {
  type: 'function',
  name: 'typeText',
  description: '向当前焦点输入文本。isFill=true 时先全选并清空。',
  strict: true,
  parameters: {
    type: 'object',
    properties: {
      text: { type: 'string' },
      isFill: { type: 'boolean' },
    },
    required: ['text', 'isFill'],
    additionalProperties: false,
  },
};

export async function execute(page: Page, args: TypeTextArgs): Promise<ToolResult> {
  if (args.isFill) {
    const modifier = process.platform === 'darwin' ? 'Meta' : 'Control';
    await page.keyboard.down(modifier);
    await page.keyboard.press('A');
    await page.keyboard.up(modifier);
    // await page.keyboard.press('Backspace');
  }
  await page.keyboard.type(args.text);
  return { ok: true, typedLength: args.text.length, filled: args.isFill };
}
