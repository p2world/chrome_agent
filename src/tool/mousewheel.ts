import type { Page } from 'puppeteer-core';
import type { ToolDefinition, ToolResult } from '../types.js';

type MouseWheelArgs = {
  dx?: number;
  dy?: number;
};

export const definition: ToolDefinition = {
  type: 'function',
  name: 'mousewheel',
  description: '',
  strict: true,
  parameters: {
    type: 'object',
    properties: {
      dy: { type: 'number' },
      dx: { type: 'number' },
    },
    required: ['dx', 'dy'],
    additionalProperties: false,
  },
};

export async function execute(page: Page, args: MouseWheelArgs): Promise<ToolResult> {
  if (args.dy === undefined && args.dx === undefined) {
    return { ok: false, error: '需要至少提供 dy 或 dx。' };
  }
  const dy = args.dy || 0;
  const dx = args.dx || 0;
  await page.mouse.wheel({ deltaY: dy, deltaX: dx });
  return { ok: true, wheel: { dy, dx } };
}
