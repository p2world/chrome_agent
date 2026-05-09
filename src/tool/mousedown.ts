import type { MouseButton, Page } from 'puppeteer-core';
import type { ToolDefinition, ToolResult } from '../types.js';

type MouseButtonArgs = {
  isRight?: boolean;
};

export const definition: ToolDefinition = {
  type: 'function',
  name: 'mousedown',
  description: '在当前鼠标位置按下鼠标按钮',
  strict: true,
  parameters: {
    type: 'object',
    properties: {
      // isRight: { type: 'boolean' },
    },
    required: [],
    additionalProperties: false,
  },
};

export async function execute(page: Page, args: MouseButtonArgs): Promise<ToolResult> {
  const button = args.isRight ? 'right' : 'left';
  await page.mouse.down({ button: button as MouseButton });
  return { ok: true, isRight: Boolean(args.isRight), button };
}
