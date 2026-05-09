import type { Page } from 'puppeteer-core';
import type { ToolDefinition, ToolResult } from '../types';
import { count } from 'console';

type ClickArgs = {
  x: number;
  y: number;
  count: number;
};

export const definition: ToolDefinition = {
  type: 'function',
  name: 'click',
  description: '按截图坐标点击当前页面。count：1单击 2双击 3输入框全选',
  strict: true,
  parameters: {
    type: 'object',
    properties: {
      x: { type: 'number' },
      y: { type: 'number' },
      count: { type: 'number' },
    },
    required: ['x', 'y', 'count'],
    additionalProperties: false,
  },
};

export async function execute(page: Page, args: ClickArgs): Promise<ToolResult> {
  await page.mouse.click(args.x, args.y, {count: args.count});
  return { ok: true, clicked: { x: args.x, y: args.y, count: args.count } };
}
