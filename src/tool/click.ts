import type { Page } from 'puppeteer-core';
import type { ToolDefinition, ToolResult } from '../types.js';

type ClickArgs = {
  x: number;
  y: number;
};

export const definition: ToolDefinition = {
  type: 'function',
  name: 'click',
  description: '按截图坐标点击当前页面。',
  strict: true,
  parameters: {
    type: 'object',
    properties: {
      x: { type: 'number' },
      y: { type: 'number' },
    },
    required: ['x', 'y'],
    additionalProperties: false,
  },
};

export async function execute(page: Page, args: ClickArgs): Promise<ToolResult> {
  await page.mouse.click(args.x, args.y);
  return { ok: true, clicked: { x: args.x, y: args.y } };
}
